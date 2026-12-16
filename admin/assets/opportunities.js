"use strict";

window.createCareerStepsOpportunities = (context) => {
  const { state, escapeHtml: e, money, shortDate, today, uid, dialogFrame, optionList, saveRow, apiRequest, refreshAfterSave } = context;
  const stages = ["New", "In Conversation", "Proposal Sent", "Negotiating", "Signed", "Lost", "On Hold"];
  const filters = { search: "", stage: "", follow: "" };
  const companyKey = value => String(value || "").trim().toLowerCase();
  const follow = item => {
    if (item.converted_at || item.stage === "Lost") return "Closed";
    if (!item.follow_up_date) return "Unscheduled";
    if (item.follow_up_date < today()) return "Overdue";
    if (item.follow_up_date === today()) return "Today";
    const end = new Date(`${today()}T12:00:00`);
    end.setDate(end.getDate() + 7);
    return item.follow_up_date <= `${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,"0")}-${String(end.getDate()).padStart(2,"0")}` ? "Upcoming" : "Later";
  };
  const selectOptions = (values, selected, all) => `${all ? `<option value="">${e(all)}</option>` : ""}${values.map(value => `<option ${selected === value ? "selected" : ""}>${e(value)}</option>`).join("")}`;
  const input = (label, name, value, type = "text", extra = "") => `<label class="field">${label}<input name="${name}" type="${type}" value="${e(value ?? "")}" ${extra}></label>`;
  const footer = label => `<p class="form-error" data-form-error hidden role="alert"></p><div class="form-footer"><button class="secondary-button" type="button" data-action="close-dialog">Cancel</button><button class="button" type="submit">${label}</button></div>`;
  const history = item => item.client_id ? `<p>Converted ${e(shortDate(item.converted_at.slice(0,10)))} · <button class="text-button" type="button" data-action="edit-client" data-id="${e(item.client_id)}">${e(state.clients.find(c => c.id === item.client_id)?.name || "Linked client")}</button>${item.project_id ? ` · <button class="text-button" type="button" data-action="edit-project" data-id="${e(item.project_id)}">${e(state.projects.find(p => p.id === item.project_id)?.name || "Linked project")}</button>` : ""}</p>` : "";

  function rows() {
    const items = state.opportunities.filter(item => (!filters.stage || item.stage === filters.stage) && (!filters.follow || follow(item) === filters.follow) && [item.company,item.contact_name,item.email,item.phone,item.title,item.notes,item.stage].join(" ").toLowerCase().includes(filters.search.toLowerCase()));
    items.sort((a,b) => (a.follow_up_date || "9999").localeCompare(b.follow_up_date || "9999"));
    return items.length ? items.map(item => `<tr>
      <td><strong>${e(item.company)}</strong><small>${e(item.title)}</small>${history(item)}</td>
      <td>${e(item.contact_name || "—")}<small>${e(item.email || "")}</small><small>${e(item.phone || "")}</small></td>
      <td>${e(item.stage)}</td><td class="number">${money(item.estimated_value)}</td>
      <td>${shortDate(item.proposal_deadline)}<small>Submitted: ${shortDate(item.submitted_date)}</small></td>
      <td><span class="status-badge ${follow(item) === "Overdue" ? "status-unpaid" : ["Today","Upcoming"].includes(follow(item)) ? "status-needs_review" : ""}">${e(follow(item))}</span><small>${shortDate(item.follow_up_date)}</small></td>
      <td class="row-actions"><button type="button" data-action="edit-opportunity" data-id="${e(item.id)}">View / Edit</button>${item.stage === "Signed" && !item.converted_at ? `<button type="button" data-action="convert-opportunity" data-id="${e(item.id)}">Convert to Client</button>` : ""}</td>
    </tr>`).join("") : '<tr><td colspan="7">No opportunities match. Add an opportunity or adjust the filters.</td></tr>';
  }
  function render() {
    return `<section class="view opportunities-view"><div class="section-heading-row"><div><p class="section-kicker">Relationships</p><h2>Potential clients</h2><p>Track proposals and follow-ups. Estimated values stay separate from income and billing.</p></div></div>
      <div class="page-toolbar opportunities-toolbar"><label class="table-search"><span class="sr-only">Search potential clients</span><input type="search" data-opportunity-filter="search" placeholder="Search company, contact, title, or notes" value="${e(filters.search)}"></label><div class="toolbar-actions"><label class="field">Stage<select data-opportunity-filter="stage">${selectOptions(stages,filters.stage,"All stages")}</select></label><label class="field">Follow-up<select data-opportunity-filter="follow">${selectOptions(["Overdue","Today","Upcoming","Later","Unscheduled","Closed"],filters.follow,"All follow-ups")}</select></label><button class="button" type="button" data-action="add-opportunity">+ Add opportunity</button></div></div>
      <p>${state.opportunities.filter(o=>follow(o)==="Overdue").length} overdue · ${state.opportunities.filter(o=>["Today","Upcoming"].includes(follow(o))).length} due today or within 7 days</p>
      <div class="panel table-panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Company / opportunity</th><th>Contact</th><th>Stage</th><th class="number">Estimated value</th><th>Proposal dates</th><th>Follow-up</th><th>Actions</th></tr></thead><tbody id="opportunity-rows">${rows()}</tbody></table></div></div></section>`;
  }
  function form(item = {}) {
    let documentsLink = "";
    try {
      if (["https:", "http:"].includes(new URL(item.documents_url).protocol)) documentsLink = `<p><a href="${e(item.documents_url)}" target="_blank" rel="noopener noreferrer">Open supporting documents</a></p>`;
    } catch { /* Empty or invalid links have no navigation action. */ }
    dialogFrame(item.id ? "Opportunity details" : "Add opportunity", "Keep proposal notes, documents, and follow-ups together.", `<form class="record-form" data-form="opportunity" data-id="${e(item.id || "")}"><div class="form-section"><div class="form-grid">
      ${input("Company","company",item.company,"text",'required maxlength="180"')}${input("Opportunity title","title",item.title,"text",'required maxlength="160"')}
      ${input("Contact name","contact_name",item.contact_name,"text",'maxlength="160"')}${input("Email","email",item.email,"email",'maxlength="254"')}${input("Phone","phone",item.phone,"tel",'maxlength="60"')}
      <label class="field">Stage<select name="stage" ${item.converted_at ? "disabled" : ""}>${selectOptions(stages,item.stage || "New")}</select></label>
      ${input("Estimated value ($)","estimated_value",item.estimated_value ?? 0,"number",'required min="0" max="999999999.99" step="0.01"')}
      ${input("Proposal deadline","proposal_deadline",item.proposal_deadline,"date")}${input("Submitted date","submitted_date",item.submitted_date,"date")}${input("Next follow-up","follow_up_date",item.follow_up_date,"date")}
      ${input("Supporting documents link","documents_url",item.documents_url,"url",'maxlength="2000" placeholder="https://…"')}
      <label class="field field-wide">Notes<textarea name="notes" rows="5" maxlength="10000">${e(item.notes || "")}</textarea></label></div>${history(item)}${documentsLink}${item.created_at ? `<p class="audit-line">Created ${e(new Date(item.created_at).toLocaleString())} · Updated ${e(new Date(item.updated_at).toLocaleString())}</p>` : ""}
      ${item.stage === "Signed" && !item.converted_at ? `<button class="secondary-button" type="button" data-action="convert-opportunity" data-id="${e(item.id)}">Convert to Client</button>` : ""}</div>${footer("Save opportunity")}</form>`, "dialog-wide");
  }
  function conversionForm(item) {
    if (item.converted_at) { form(item); return; }
    const matches = state.clients.filter(c=>companyKey(c.company)===companyKey(item.company) || companyKey(c.name)===companyKey(item.company));
    dialogFrame("Convert to Client", `${item.company} · ${item.title}`, `<form class="record-form" data-form="opportunity-conversion" data-id="${e(item.id)}"><div class="form-section"><p>Review billing details. Existing clients keep their current contact details; inactive clients will be reactivated. Matching company names are linked automatically when creating a client.</p><div class="form-grid">
      <label class="field field-wide">Client<select name="client_id">${optionList(state.clients,matches[0]?.id || "","Create client (or reuse matching company)")}</select></label>
      ${input("Billing client name","name",item.company,"text",'required maxlength="160"')}${input("Billing company","company",item.company,"text",'required maxlength="180"')}${input("Billing email","email",item.email,"email",'maxlength="254"')}${input("Billing phone","phone",item.phone,"tel",'maxlength="60"')}
      <label class="field field-wide">Billing notes / address<textarea name="notes" rows="3" maxlength="10000">${e(item.contact_name ? `Contact: ${item.contact_name}` : "")}</textarea></label>
      <label class="field field-wide"><span class="check-label"><input type="checkbox" name="create_project"> Create a project for this engagement</span></label>${input("Project name","project_name",item.title,"text",'maxlength="160"')}
      </div><p>Conversion preserves this opportunity. No invoice, income, or expense will be created or sent.</p></div>${footer("Convert to Client")}</form>`, "dialog-wide");
    handleChange({target:document.querySelector('[data-form="opportunity-conversion"] select[name="client_id"]')});
  }
  async function save(formElement) {
    const data = new FormData(formElement);
    const payload = Object.fromEntries(data);
    if (payload.documents_url && !["https:", "http:"].includes(new URL(payload.documents_url).protocol)) throw new Error("Supporting documents must use an http or https URL.");
    payload.stage ||= "Signed";
    payload.estimated_value = Number(payload.estimated_value);
    for (const field of ["proposal_deadline","submitted_date","follow_up_date","documents_url"]) payload[field] ||= null;
    await saveRow("opportunities",payload,formElement.dataset.id || null);
    await refreshAfterSave("Opportunity saved.");
  }
  async function convert(formElement) {
    const payload = Object.fromEntries(new FormData(formElement));
    payload.create_project = new FormData(formElement).has("create_project");
    payload.client_id ||= null;
    if (payload.create_project && !payload.project_name?.trim()) throw new Error("Enter a project name.");
    const item = state.opportunities.find(o=>o.id===formElement.dataset.id);
    if (state.demo) {
      if (!item.converted_at) {
        if (item.stage !== "Signed") throw new Error("Mark this opportunity Signed first.");
        let client = state.clients.find(c=>c.id===payload.client_id) || state.clients.find(c=>companyKey(c.company)===companyKey(payload.company) || companyKey(c.name)===companyKey(payload.company));
        if (!client) client = await saveRow("clients",{name:payload.name,company:payload.company,email:payload.email,phone:payload.phone,notes:payload.notes,is_active:true});
        client.is_active = true;
        const project = payload.create_project ? await saveRow("projects",{client_id:client.id,name:payload.project_name,description:"Created from signed opportunity",is_active:true}) : null;
        Object.assign(item,{client_id:client.id,project_id:project?.id || null,converted_at:new Date().toISOString(),updated_at:new Date().toISOString()});
      }
    } else await apiRequest(`/opportunities/${encodeURIComponent(item.id)}/convert`,{method:"POST",body:payload});
    await refreshAfterSave("Opportunity linked to client. Available in invoice and expense forms.");
  }
  function filter(event) {
    const key = event.target.dataset.opportunityFilter;
    if (!key) return;
    filters[key] = event.target.value;
    document.querySelector("#opportunity-rows").innerHTML = rows();
  }
  // Only called in the existing localhost-only, in-memory preview.
  function seedDemoData() {
    state.opportunities = [
      {id:uid(),company:"Thornburg Foundation",title:"AI, Data & Operations proposal",stage:"Proposal Sent",estimated_value:72000,submitted_date:"2026-12-16",follow_up_date:"2026-12-23",notes:"Local example only. Submitted proposal; not an active client or revenue."},
      {id:uid(),company:"Sample Discovery Co",contact_name:"Alex Sample",email:"alex@example.test",title:"Operations discovery",stage:"In Conversation",estimated_value:5000,follow_up_date:"2026-12-15",notes:"Fictional local example."},
    ].map(item=>({...item,created_at:new Date().toISOString(),updated_at:new Date().toISOString()}));
  }
  function handleChange(event) {
    if (event.target.name !== "client_id" || event.target.form?.dataset.form !== "opportunity-conversion") return;
    const client = state.clients.find(c=>c.id === event.target.value);
    const item = state.opportunities.find(o=>o.id === event.target.form.dataset.id);
    const values = client || {name:item.company,company:item.company,email:item.email,phone:item.phone,notes:item.contact_name ? `Contact: ${item.contact_name}` : ""};
    for (const field of ["name","company","email","phone","notes"]) {
      const input = event.target.form.elements[field];
      input.value = values[field] || "";
      input.readOnly = Boolean(client);
      input.required = !client && ["name","company"].includes(field);
    }
  }
  return {render,form,conversionForm,save,convert,filter,handleChange,seedDemoData};
};
