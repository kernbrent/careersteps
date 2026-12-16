import { AdminError, adminJson, readAdminJson } from "./security";
import { normalizeRecordPayload } from "./records";

type Opportunity = { id: string; stage: string; client_id: string | null; project_id: string | null; converted_at: string | null };

export async function convertOpportunity(request: Request, env: Env, id: string): Promise<Response> {
  const opportunity = await env.DB.prepare("SELECT * FROM opportunities WHERE id=?1").bind(id).first<Opportunity>();
  if (!opportunity) throw new AdminError(404, "NOT_FOUND", "That opportunity no longer exists.");
  if (opportunity.converted_at) return adminJson({ opportunity, alreadyConverted: true });
  if (opportunity.stage !== "Signed") throw new AdminError(409, "NOT_SIGNED", "Mark the opportunity Signed before converting it.");
  const body = await readAdminJson(request);
  const existingId = body.client_id;
  if (existingId !== null && existingId !== undefined && typeof existingId !== "string") throw new AdminError(422, "INVALID_RECORD", "Choose a valid client.");
  const billing = normalizeRecordPayload("clients", body);
  const project = normalizeRecordPayload("projects", body.create_project ? { name: body.project_name } : {});
  if (typeof body.create_project !== "boolean") throw new AdminError(422, "INVALID_RECORD", "Choose whether to create a project.");
  if (!existingId && (!billing.name || !billing.company)) throw new AdminError(422, "INVALID_RECORD", "Complete the billing name and company.");
  if (existingId && !await env.DB.prepare("SELECT id FROM clients WHERE id=?1").bind(existingId).first()) throw new AdminError(422, "INVALID_RECORD", "The selected client no longer exists.");
  const clientId = crypto.randomUUID();
  const projectId = `opp-${id}`;
  const now = new Date().toISOString();
  // Each conditional statement runs inside the same D1 transaction. Concurrent conversions
  // see the completed link, and matching companies are resolved again inside the transaction.
  const match = "(lower(trim(company))=lower(trim(?3)) OR lower(trim(name))=lower(trim(?3)))";
  const selected = `(SELECT id FROM clients WHERE id=?2 OR (?2 IS NULL AND ${match}) ORDER BY CASE WHEN is_active=1 THEN 0 ELSE 1 END, created_at, id LIMIT 1)`;
  const eligible = "EXISTS(SELECT 1 FROM opportunities WHERE id=?1 AND stage='Signed' AND converted_at IS NULL)";
  const bindings = [id, existingId || null, billing.company || null, clientId, billing.name || null, billing.email || null, billing.phone || null, billing.notes || null, now];
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO clients(id,owner_id,name,company,email,phone,notes,is_active,created_at,updated_at)
      SELECT ?4,'primary',?5,?3,?6,?7,?8,1,?9,?9 WHERE ?2 IS NULL AND ${eligible} AND ${selected} IS NULL`).bind(...bindings),
    env.DB.prepare(`UPDATE clients SET is_active=1,updated_at=?4 WHERE id=${selected} AND ${eligible}`).bind(id, existingId || null, billing.company || null, now),
    env.DB.prepare(`INSERT INTO projects(id,owner_id,client_id,name,description,is_active,created_at,updated_at)
      SELECT ?4,'primary',${selected},?5,'Created from signed opportunity',1,?6,?6 WHERE ${eligible} AND ?7=1`).bind(id, existingId || null, billing.company || null, projectId, project.name || "Engagement", now, body.create_project ? 1 : 0),
    env.DB.prepare(`UPDATE opportunities SET client_id=${selected},project_id=?4,converted_at=?5,updated_at=?5 WHERE id=?1 AND stage='Signed' AND converted_at IS NULL`).bind(id, existingId || null, billing.company || null, body.create_project ? projectId : null, now),
    env.DB.prepare(`INSERT INTO audit_events(id,entity_type,entity_id,event_type,metadata_json,created_at)
      SELECT ?1,'opportunities',?2,'converted',json_object('client_id',client_id,'project_id',project_id),?3 FROM opportunities WHERE id=?2 AND converted_at=?3
      AND NOT EXISTS(SELECT 1 FROM audit_events WHERE entity_id=?2 AND event_type='converted')`).bind(crypto.randomUUID(), id, now),
  ]);
  const converted = await env.DB.prepare("SELECT * FROM opportunities WHERE id=?1").bind(id).first<Opportunity>();
  if (!converted?.converted_at) throw new AdminError(409, "NOT_SIGNED", "The opportunity changed. Refresh and review it before converting.");
  return adminJson({ opportunity: converted });
}
