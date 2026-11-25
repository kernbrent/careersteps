import { groupSites } from './domain-groups.js';
import { siteLogo } from './site-logos.js';
const $=s=>document.querySelector(s);let sites=[],csrf='',filter='all',selected=null,clearTimer;
function passwordVisibility(input){
 input.setAttribute('aria-label',input.labels?.[0]?.firstChild?.textContent.trim()||'Password');
 const control=document.createElement('span');control.className='password-control';
 input.id||='password-'+crypto.randomUUID();input.before(control);control.append(input);
 const button=document.createElement('button');button.type='button';button.className='password-toggle';button.setAttribute('aria-controls',input.id);button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Show password');button.title='Show password';
 button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3l18 18"/></svg>';
 const hide=()=>{input.type='password';button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Show password');button.title='Show password';};
 button.onclick=()=>{const show=input.type==='password';input.type=show?'text':'password';button.setAttribute('aria-pressed',String(show));button.setAttribute('aria-label',show?'Hide password':'Show password');button.title=show?'Hide password':'Show password';};
 control.append(button);input.form.addEventListener('reset',hide);input.form.addEventListener('submit',hide);
}
passwordVisibility($('#login-form').elements.password);
passwordVisibility($('#reset-form').elements.newPassword);
passwordVisibility($('#reset-form').elements.confirm);
let resetToken='';
function openResetLink(){const value=new URLSearchParams(location.hash.slice(1)).get('reset');if(!value)return;resetToken=value;history.replaceState(null,'',location.pathname+location.search);$('#reset-form').reset();message($('#reset-form'));$('#reset-dialog').showModal();}
openResetLink();window.addEventListener('hashchange',openResetLink);
const forgotButton=document.createElement('button');forgotButton.type='button';forgotButton.className='forgot-password';forgotButton.textContent='Forgot password?';$('#login-form').append(forgotButton);
forgotButton.onclick=()=>{const f=$('#forgot-form');f.reset();f.elements.username.value=$('#login-form').elements.username.value;message(f);$('#forgot-dialog').showModal();};
$('#forgot-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{const result=await api('/api/password/request-reset',{method:'POST',body:JSON.stringify({username:f.elements.username.value})});message(f,result.message);});};
$('#reset-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{if(f.elements.newPassword.value!==f.elements.confirm.value)throw Error('The new passwords do not match.');await api('/api/password/reset',{method:'POST',body:JSON.stringify({token:resetToken,newPassword:f.elements.newPassword.value})});clearWorkspace();$('#workspace').hidden=true;$('#login').hidden=false;f.reset();$('#reset-dialog').close();$('#login-form').elements.password.value='';message($('#login-form'),'Your dashboard password has been reset. Sign in with your new password.');});};
$('#reset-dialog').addEventListener('close',()=>{resetToken='';$('#reset-form').reset();message($('#reset-form'));});
async function api(path,options={}){const r=await fetch(path,{...options,headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':csrf}:{}),...options.headers},credentials:'same-origin',cache:'no-store'});const b=await r.json();if(!r.ok){if(r.status===401&&path!=='/api/login'){clearWorkspace();$('#workspace').hidden=true;$('#login').hidden=false;document.querySelectorAll('dialog[open]').forEach(d=>d.close());}throw Error(b.error||'Please try again.');}return b;}
function message(form,text=''){form.querySelector('.message').textContent=text;}
async function submit(form,work){const button=form.querySelector('button[type=submit]');button.disabled=true;message(form);try{await work();}catch(e){message(form,e.message);}finally{button.disabled=false;}}
function afterLogin(){const next=new URLSearchParams(location.search).get('continue');if(next&&/^\/connect\?/.test(next)){location.replace(next);return true;}return false;}
async function load(){try{const [registry, shortcuts]=await Promise.all([api('/api/sites'),api('/api/saved-links')]);sites=registry.sites;savedLinks=shortcuts.links;renderDomainNav();$('#page-message').textContent='';render();}catch(e){$('#page-message').textContent=e.message;throw e;}}
let savedLinks = [], savedLinkDomain = '', linkToRemove = null;
function openSavedLinkDialog(domain) {
  const f = $('#saved-link-form');
  savedLinkDomain = domain;
  f.reset();
  message(f);
  $('#saved-link-domain').textContent = domain;
  $('#saved-link-dialog').showModal();
}
function appendSavedLinks(tile, domain) {
  if (!domain.includes('.')) return;
  const section = document.createElement('section');
  section.className = 'saved-links';
  const heading = document.createElement('div'), label = document.createElement('h3'), add = document.createElement('button');
  heading.className = 'saved-links-heading';
  label.textContent = 'Saved links';
  add.type = 'button';
  add.className = 'saved-link-add';
  add.textContent = '+ Add link';
  add.setAttribute('aria-label','Add link for '+domain);
  add.onclick = () => openSavedLinkDialog(domain);
  heading.append(label,add);
  section.append(heading);
  const links = savedLinks.filter(link => link.domain === domain);
  if (links.length) {
    const list = document.createElement('ul');
    for (const link of links) {
      const row = document.createElement('li'), anchor = document.createElement('a'), remove = document.createElement('button');
      const host = document.createElement('small');
      anchor.href = link.url;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = link.title;
      host.textContent = new URL(link.url).hostname;
      anchor.append(host);
      remove.type = 'button';
      remove.className = 'saved-link-remove';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label','Remove '+link.title);
      remove.onclick = () => {
        const f = $('#remove-link-form');
        linkToRemove = link;
        message(f);
        $('#remove-link-description').textContent = 'Remove the shortcut for '+link.title+'? The linked page will not change.';
        $('#remove-link-dialog').showModal();
      };
      row.append(anchor,remove);
      list.append(row);
    }
    section.append(list);
  } else {
    const empty = document.createElement('p');
    empty.className = 'saved-links-empty';
    empty.textContent = 'Keep useful pages and staff shortcuts here.';
    section.append(empty);
  }
  tile.append(section);
}
$('#saved-link-form').onsubmit = e => {
  e.preventDefault();
  const f = e.currentTarget;
  void submit(f, async () => {
    const {link} = await api('/api/saved-links', {method:'POST', body:JSON.stringify({
      domain:savedLinkDomain,title:f.elements.title.value,url:f.elements.url.value,
    })});
    savedLinks.push(link);
    $('#saved-link-dialog').close();
    renderDomainNav();
    render();
    $('#page-message').textContent = 'Saved link added.';
  });
};
$('#remove-link-form').onsubmit = e => {
  e.preventDefault();
  const f = e.currentTarget, id = linkToRemove?.id;
  if (!id) return;
  void submit(f, async () => {
    await api('/api/saved-links/'+encodeURIComponent(id), {method:'DELETE'});
    savedLinks = savedLinks.filter(link => link.id !== id);
    $('#remove-link-dialog').close();
    renderDomainNav();
    render();
    $('#page-message').textContent = 'Saved link removed.';
  });
};
$('#saved-link-dialog').addEventListener('close',() => $('#saved-link-form').reset());
$('#remove-link-dialog').addEventListener('close',() => { linkToRemove = null; });

function showWorkspace(){ $('#login').hidden=true;$('#workspace').hidden=false; }
function fillSiteCard(s, nested = false) {
  const card = $('#site-template').content.firstElementChild.cloneNode(true);
  card.dataset.siteId = s.id;
  paintIcon(card.querySelector('.site-icon'), s);
  const status = card.querySelector('.status');
  status.textContent = s.mode === 'placeholder' ? 'In development' : s.mode === 'public' ? 'Public website' : s.mode === 'external' ? 'External sign-in' : s.ready ? 'One-click configured' : 'Connection setup';
  status.classList.toggle('ready', s.ready);
  status.classList.toggle('public', ['public','placeholder'].includes(s.mode));
  card.querySelector('.category').textContent = s.category;
  const heading = card.querySelector('h2');
  if (nested) {
    card.classList.replace('site-card', 'site-member');
    const subheading = document.createElement('h3');
    subheading.textContent = s.name;
    heading.replaceWith(subheading);
  } else heading.textContent = s.name;
  const domain = card.querySelector('.domain');
  domain.textContent = new URL(s.publicUrl).hostname;
  domain.href = s.publicUrl;
  card.querySelector('.site-note').textContent = s.notes || (s.mode === 'bridge' ? 'Your private admin workspace.' : 'A website in your workspace.');
  card.querySelector('.credential-line strong').textContent = s.username || (s.adminUrl ? 'No username saved' : 'No admin portal');
  card.querySelector('.credentials').onclick = () => credentials(s);
  card.querySelector('.edit').ariaLabel = 'Edit ' + s.name;
  card.querySelector('.edit').onclick = () => edit(s);
  card.querySelector('.remove').onclick = () => remove(s);
  card.querySelector('.public-link').href = s.publicUrl;
  const admin = card.querySelector('.admin-link');
  if (!s.adminUrl) {
    admin.hidden = true;
  } else if (s.ready) {
    admin.href = new URL('/dashboard-connect', s.publicUrl).href;
    admin.textContent = 'Open admin \u2197';
  } else {
    admin.href = s.adminUrl;
    admin.textContent = (s.mode === 'bridge' ? 'Sign in' : 'Open admin') + ' \u2197';
  }
  return card;
}
function paintIcon(icon, site) {
  const logo = site && siteLogo(site);
  // Assets are verified and served from the dashboard origin; never fetch from registrants' domains.
  const fallback = () => {
    icon.classList.remove('has-logo');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>';
  };
  if (!logo) { fallback(); return; }
  const img = document.createElement('img');
  img.alt = '';
  img.addEventListener('error', fallback, { once: true });
  icon.classList.add('has-logo');
  icon.replaceChildren(img);
  img.src = logo;
}
const expandedDomains = new Set();
const domainNavToggle = $('#domain-nav-toggle');
function setMobileDomains(open) {
  domainNavToggle.setAttribute('aria-expanded', String(open));
}
domainNavToggle.onclick = () => setMobileDomains(domainNavToggle.getAttribute('aria-expanded') !== 'true');

function clearWorkspace() {
  csrf = '';
  sites = [];
  savedLinks = [];
  savedLinkDomain = '';
  linkToRemove = null;
  expandedDomains.clear();
  setMobileDomains(false);
  renderDomainNav();
  $('#sites').replaceChildren();
}

function focusDomain(key) {
  if (filter !== 'all' || $('#search').value) $('#all-sites').click();
  const tile = document.getElementById('tile-' + key);
  if (!tile) return;
  tile.focus({ preventScroll: true });
  setMobileDomains(false);
  tile.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

function renderDomainNav() {
  const list = $('#domain-list');
  const groups = groupSites(sites);
  $('#domain-nav').hidden = !groups.length;
  list.replaceChildren();
  for (const {key, domain, primary, members} of groups) {
    const name = primary?.name ?? domain;
    const row = document.createElement('li');
    const controls = document.createElement('div');
    controls.className = 'domain-nav-row';
    const jump = document.createElement('button');
    jump.type = 'button';
    jump.className = 'domain-jump';
    jump.onclick = () => focusDomain(key);
    const icon = document.createElement('span'), label = document.createElement('span');
    icon.className = 'site-icon';
    icon.setAttribute('aria-hidden', 'true');
    paintIcon(icon, primary ?? { publicUrl: 'https://' + domain });
    label.textContent = name;
    jump.append(icon, label);

    const links = new Map();
    for (const site of members) {
      if (site === primary) continue;
      const url = new URL(site.publicUrl);
      links.set(url.href, url.hostname + (url.pathname === '/' ? '' : url.pathname));
    }
    for (const link of savedLinks) {
      if (link.domain === domain) links.set(new URL(link.url).href, link.title);
    }
    const children = document.createElement('ul');
    children.className = 'domain-children';
    children.id = 'domain-links-' + key;
    for (const [url, title] of links) {
      const item = document.createElement('li'), anchor = document.createElement('a');
      anchor.href = url;
      anchor.title = url;
      anchor.textContent = title;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      item.append(anchor);
      children.append(item);
    }
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'domain-expand';
    toggle.setAttribute('aria-controls', children.id);
    toggle.disabled = !links.size;
    const chevron = document.createElement('span');
    chevron.className = 'nav-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    toggle.append(chevron);
    const setExpanded = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', (toggle.disabled ? 'No links for ' : open ? 'Hide links for ' : 'Show links for ') + name);
      children.hidden = !open;
      if (open) expandedDomains.add(key);
      else expandedDomains.delete(key);
    };
    setExpanded(links.size > 0 && expandedDomains.has(key));
    toggle.onclick = () => setExpanded(children.hidden);
    controls.append(jump, toggle);
    row.append(controls, children);
    list.append(row);
  }
}

function render() {
  const groups = groupSites(sites, { query: $('#search').value, mode: filter });
  const grid = $('#sites');
  grid.replaceChildren();
  for (const group of groups) {
    const primary = group.primary;
    const primaryVisible = primary && group.visible.includes(primary);
    let tile;
    if (primaryVisible) tile = fillSiteCard(primary);
    else {
      tile = document.createElement('article');
      tile.className = 'site-card';
      const header = document.createElement('div'), icon = document.createElement('div');
      header.className = 'card-top';
      icon.className = 'site-icon';
      icon.setAttribute('aria-hidden', 'true');
      paintIcon(icon, primary ?? { publicUrl: 'https://' + group.domain });
      header.append(icon);
      const heading = document.createElement('h2'), domain = document.createElement('span');
      heading.textContent = primary?.name ?? group.domain;
      domain.className = 'domain';
      domain.textContent = primary ? group.domain : 'Grouped by domain';
      tile.append(header, heading, domain);
    }
    tile.dataset.domain = group.domain;
    tile.id = 'tile-' + group.key;
    tile.tabIndex = -1;
    tile.setAttribute('aria-labelledby', tile.id + '-title');
    tile.querySelector('h2').id = tile.id + '-title';
    const nested = group.visible.filter(site => site !== primary);
    if (nested.length) {
      const section = document.createElement('section');
      section.className = 'site-members';
      const label = document.createElement('p');
      label.className = 'member-label';
      label.textContent = primaryVisible ? 'More sites on this domain' : 'Sites on this domain';
      section.append(label);
      for (const site of nested) section.append(fillSiteCard(site, true));
      tile.append(section);
    }
    appendSavedLinks(tile,group.domain);
    grid.append(tile);
  }
  $('#empty').hidden = !!groups.length;
  $('#total-count').textContent = sites.length;
  $('#nav-count').textContent = sites.length;
  $('#ready-count').textContent = sites.filter(s => s.ready).length;
  $('#planned-count').textContent = sites.filter(s => s.mode === 'placeholder').length;
}

function edit(site=null){selected=site;const f=$('#site-form');f.reset();message(f);$('#site-dialog-title').textContent=site?'Edit website':'Add website';const values=site||{mode:'public',sortOrder:sites.length+1};for(const [key,value] of Object.entries(values))if(f.elements.namedItem(key)&&!['password','connectorKey'].includes(key))f.elements.namedItem(key).value=value;f.elements.password.value='';f.elements.connectorKey.value='';$('#connection-fields').hidden=f.elements.mode.value!=='bridge';$('#site-dialog').showModal();}
function remove(site){selected=site;const f=$('#remove-form');f.reset();message(f);$('#remove-description').textContent='Remove '+site.name+' from your workspace?';$('#remove-dialog').showModal();}
function clearCredentials(){clearTimeout(clearTimer);$('#credentials-form').reset();$('#saved-username').value='';$('#saved-password').value='';$('#saved-key').value='';$('#saved-password').type=$('#saved-key').type='password';$('#reauth-fields').hidden=false;$('#credential-result').hidden=true;$('#unlock-credentials').hidden=false;$('#credentials-form').elements.currentPassword.required=true;message($('#credentials-form'));}
function credentials(site){selected=site;clearCredentials();$('#credentials-title').textContent=site.name+' credentials';$('#credentials-dialog').showModal();}
$('#credentials-dialog').addEventListener('close',clearCredentials);
$('#site-dialog').addEventListener('close',()=>$('#site-form').reset());
$('#site-form').elements.mode.onchange=e=>{$('#connection-fields').hidden=e.target.value!=='bridge';};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#login-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{const b=await api('/api/login',{method:'POST',body:JSON.stringify({username:f.elements.username.value,password:f.elements.password.value,remember:f.elements.remember.checked})});f.elements.password.value='';csrf=b.csrf;$('#account-name').textContent=b.username;if(afterLogin())return;showWorkspace();await load();});};
$('#site-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{const b=Object.fromEntries(new FormData(f));b.sortOrder=Number(b.sortOrder);b.clearCredentials=f.elements.clearCredentials.checked;const id=b.id;delete b.id;await api('/api/sites'+(id?'/'+id:''),{method:id?'PUT':'POST',body:JSON.stringify(b)});f.reset();$('#site-dialog').close();await load();});};
$('#remove-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{await api('/api/sites/'+selected.id,{method:'DELETE',body:JSON.stringify({confirm:f.elements.confirm.value})});$('#remove-dialog').close();await load();});};
$('#credentials-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{const b=await api('/api/sites/'+selected.id+'/credentials',{method:'POST',body:JSON.stringify({currentPassword:f.elements.currentPassword.value})});f.elements.currentPassword.value='';f.elements.currentPassword.required=false;$('#saved-username').value=b.username;$('#saved-password').value=b.password;$('#saved-key').value=b.connectorKey;$('#reauth-fields').hidden=true;$('#credential-result').hidden=false;$('#unlock-credentials').hidden=true;clearTimer=setTimeout(()=>$('#credentials-dialog').close(),60000);});};
$('#show-secret').onchange=e=>{$('#saved-password').type=$('#saved-key').type=e.target.checked?'text':'password';};
for(const [button,input] of [['#copy-password','#saved-password'],['#copy-key','#saved-key']])$(button).onclick=async()=>{try{await navigator.clipboard.writeText($(input).value);message($('#credentials-form'),'Copied.');}catch{message($('#credentials-form'),'Clipboard access is unavailable. Use Show to copy the value manually.');}};
$('#generate-key').onclick=()=>{const b=crypto.getRandomValues(new Uint8Array(32));$('#site-form').elements.connectorKey.value=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');message($('#site-form'),'Connection key generated. Save, then use View credentials to copy it for installation.');};
$('#password-form').onsubmit=e=>{e.preventDefault();const f=e.currentTarget;void submit(f,async()=>{if(f.elements.newPassword.value!==f.elements.confirm.value)throw Error('The new passwords do not match.');await api('/api/password',{method:'POST',body:JSON.stringify({currentPassword:f.elements.currentPassword.value,newPassword:f.elements.newPassword.value})});f.reset();$('#password-dialog').close();$('#page-message').textContent='Your dashboard password has been updated.';});};
$('#password-button').onclick=()=>{$('#password-form').reset();message($('#password-form'));$('#password-dialog').showModal();};
$('#signout').onclick=async()=>{try{await api('/api/logout',{method:'POST',body:'{}'});clearWorkspace();$('#workspace').hidden=true;$('#login').hidden=false;}catch(e){$('#page-message').textContent=e.message;}};
$('#activity-button').onclick=async()=>{try{const b=await api('/api/activity');$('#activity-list').replaceChildren();for(const event of b.events){const p=document.createElement('p');p.textContent=event.action.replaceAll('_',' ')+(event.site_id?' · '+(sites.find(s=>s.id===event.site_id)?.name||'Removed website'):'');const date=document.createElement('small');date.textContent=new Date(event.created_at).toLocaleString();p.append(date);$('#activity-list').append(p);}if(!b.events.length)$('#activity-list').textContent='Your workspace activity will appear here.';$('#activity-dialog').showModal();}catch(e){$('#page-message').textContent=e.message;}};
$('#all-sites').onclick=()=>{filter='all';$('#search').value='';document.querySelector('[data-filter=all]').click();};$('#add-site').onclick=()=>edit();$('#search').oninput=render;document.querySelectorAll('[data-filter]').forEach(button=>button.onclick=()=>{filter=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));render();});
void (async()=>{try{const b=await api('/api/session');csrf=b.csrf;$('#account-name').textContent=b.username;if(afterLogin())return;showWorkspace();await load();}catch(e){$('#workspace').hidden=true;$('#login').hidden=false;if(!/session|Sign in/.test(e.message))message($('#login-form'),e.message);}})();
