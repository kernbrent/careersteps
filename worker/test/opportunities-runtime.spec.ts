import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { expect, it } from "vitest";
import { normalizeRecordPayload } from "../src/records";

it("validates opportunity stages, dates, values and document URLs without accepting conversion links", () => {
  for (const body of [{stage:"Awarded"},{estimated_value:-1},{follow_up_date:"2026-02-30"},{documents_url:"javascript:alert(1)"}]) {
    expect(()=>normalizeRecordPayload("opportunities",body)).toThrow();
  }
  expect(normalizeRecordPayload("opportunities",{company:" Test ",client_id:"forged-id",converted_at:"forged"})).toEqual({company:"Test"});
});

it("protects prospects and converts Signed work atomically using the existing billing records", async () => {
  const bundled = await build({ entryPoints:["src/index.ts"],bundle:true,write:false,format:"esm",platform:"browser",external:["node:buffer"] });
  let outbound = 0;
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules:true,script:bundled.outputFiles[0]!.text,compatibilityDate:"2026-09-01",compatibilityFlags:["nodejs_compat"],
    d1Databases:["DB"],r2Buckets:["ATTACHMENTS"],bindings:{ALLOWED_ORIGINS:"https://careersteps.net"},
    outboundService:async()=>{outbound++;return new Response("Blocked",{status:500});},
  }));
  try {
    const db = await mf.getD1Database("DB");
    for (const name of readdirSync("migrations").filter(n=>n.endsWith(".sql")).sort()) {
      const sql = readFileSync(`migrations/${name}`,"utf8").replace(/--[^\n]*/g,"");
      for (const statement of sql.match(/\s*CREATE TRIGGER[\s\S]*?END;|[^;]+;/gi) || []) await db.prepare(statement.trim()).run();
    }
    const token="b".repeat(48),stamp=new Date().toISOString();
    await db.prepare("INSERT INTO admin_sessions(id,token_hash,csrf_token,created_at,expires_at,last_seen_at) VALUES ('test-session',?1,'test-csrf',?2,?3,?2)").bind(createHash("sha256").update(token).digest("hex"),stamp,new Date(Date.now()+3600000).toISOString()).run();
    const headers={Origin:"https://careersteps.net",Cookie:`__Secure-careersteps_admin_session=${token}`,"X-CSRF-Token":"test-csrf","Content-Type":"application/json"};
    const call=(path:string,body?:object,method=body?"POST":"GET",override:Record<string,string>={})=>mf.dispatchFetch(`https://careersteps.net/api/admin${path}`,{method,headers:{...headers,...override},...(body?{body:JSON.stringify(body)}:{})});
    const json = async (response:Awaited<ReturnType<typeof mf.dispatchFetch>>) => {
      expect(response.status,await response.clone().text()).toBeLessThan(300);
      return await response.json() as any;
    };
    expect((await call("/data",undefined,"GET",{Cookie:""})).status).toBe(401);
    expect((await call("/records/opportunities",{},"POST",{"X-CSRF-Token":"bad"})).status).toBe(403);
    expect((await call("/records/opportunities",{},"POST",{Origin:"https://evil.example"})).status).toBe(403);
    const create=async(company:string,stage="New")=>(await json(await call("/records/opportunities",{company,title:"Sample engagement",stage,estimated_value:72000,submitted_date:"2026-12-16",follow_up_date:"2026-12-23"}))).record;
    const example=await create("Thornburg Foundation","Proposal Sent");
    const prospect=await create("Local Test Company");
    const conversion={name:"Local Test Company",company:"Local Test Company",email:"billing@example.test",phone:"555-0100",notes:"Billing address for review",create_project:true,project_name:"Sample engagement"};
    expect((await call(`/opportunities/${prospect.id}/convert`,conversion,"POST",{Cookie:""})).status).toBe(401);
    expect((await call(`/opportunities/${prospect.id}/convert`,conversion)).status).toBe(409);
    await json(await call(`/records/opportunities/${prospect.id}`,{stage:"Signed"},"PATCH"));
    const before=await json(await call("/data"));
    const attempts=await Promise.all([call(`/opportunities/${prospect.id}/convert`,conversion),call(`/opportunities/${prospect.id}/convert`,conversion)]);
    const converted=await json(attempts[0]);
    const duplicate=await json(attempts[1]);
    expect(duplicate.opportunity.client_id).toBe(converted.opportunity.client_id);
    await json(await call(`/opportunities/${prospect.id}/convert`,conversion));
    let data=await json(await call("/data"));
    expect(data.clients).toHaveLength(before.clients.length+1);
    expect(data.projects).toHaveLength(before.projects.length+1);
    const client=data.clients.find((c:any)=>c.id===converted.opportunity.client_id);
    expect(client.email).toBe("billing@example.test");
    expect(client.is_active).toBe(1);
    expect(data.projects.find((p:any)=>p.id===converted.opportunity.project_id).client_id).toBe(client.id);
    expect(data.opportunities.find((o:any)=>o.id===example.id).stage).toBe("Proposal Sent");
    expect(data.clients.some((c:any)=>c.company==="Thornburg Foundation")).toBe(false);
    // Separate signed engagements from the same company reuse the same client, even concurrently.
    const others=await Promise.all([create("local test company","Signed"),create("local test company","Signed")]);
    for (const response of await Promise.all(others.map(o=>call(`/opportunities/${o.id}/convert`,{...conversion,company:" local test company ",create_project:false})))) {
      expect((await json(response)).opportunity.client_id).toBe(client.id);
    }
    const existing=await json(await call("/records/clients",{name:"Another Client",company:"Another Company",is_active:false}));
    const linked=await create("Different Trading Name","Signed");
    const linkedResponse=await json(await call(`/opportunities/${linked.id}/convert`,{client_id:existing.record.id,create_project:false}));
    expect(linkedResponse.opportunity.client_id).toBe(existing.record.id);
    data=await json(await call("/data"));
    expect(data.clients).toHaveLength(before.clients.length+2);
    expect(data.clients.find((c:any)=>c.id===existing.record.id).is_active).toBe(1);
    expect((await call(`/records/opportunities/${prospect.id}`,{stage:"Lost"},"PATCH")).status).toBe(422);
    expect((await call(`/records/clients/${client.id}`,undefined,"DELETE")).status).toBe(409);
    expect((await call(`/records/opportunities/${prospect.id}`,undefined,"DELETE")).status).toBe(409);
    expect(data.invoices).toEqual(before.invoices);
    expect(data.income).toEqual(before.income);
    expect(data.expenses).toEqual(before.expenses);
    expect(outbound).toBe(0);
    // A project failure must roll back the client insert and leave conversion retryable.
    const retryable=await create("Rollback Sample","Signed");
    await db.prepare("CREATE TRIGGER test_project_failure BEFORE INSERT ON projects WHEN NEW.name='Forced failure' BEGIN SELECT RAISE(ABORT,'test rollback'); END").run();
    expect((await call(`/opportunities/${retryable.id}/convert`,{...conversion,company:"Rollback Sample",name:"Rollback Sample",project_name:"Forced failure"})).status).toBe(500);
    expect(await db.prepare("SELECT id FROM clients WHERE company='Rollback Sample'").first()).toBeNull();
    expect((await db.prepare("SELECT converted_at FROM opportunities WHERE id=?1").bind(retryable.id).first<{converted_at:string|null}>())?.converted_at).toBeNull();
    await db.prepare("DROP TRIGGER test_project_failure").run();
    expect((await json(await call(`/opportunities/${retryable.id}/convert`,{...conversion,company:"Rollback Sample",name:"Rollback Sample"}))).opportunity.converted_at).toBeTruthy();
    const audit=await db.prepare("SELECT * FROM audit_events WHERE entity_id=?1 AND event_type='converted'").bind(prospect.id).all();
    expect(audit.results).toHaveLength(1);
  } finally { await mf.dispose(); }
},60000);
