// MRB Cleaning & Services — staff web app (role dashboards).
(function () {
  const cfg = window.MRB_CONFIG;
  const $ = (s, r) => (r || document).querySelector(s);
  const app = $('#app');
  const S = { data: null, view: null, jobId: null, weekStart: monday(new Date()), busy: false };

  /* ---------------------------------------------------------------- utils */
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  const money = (n) => new Intl.NumberFormat(cfg.LOCALE, { style: 'currency', currency: cfg.CURRENCY, maximumFractionDigits: 0 }).format(Number(n) || 0);
  const ymd = (d) => d.toLocaleDateString('en-CA');
  const today = () => ymd(new Date());
  function monday(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
  function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const niceDate = (s) => parseYmd(s).toLocaleDateString(cfg.LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  const niceTime = (iso) => new Date(iso).toLocaleString(cfg.LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const hoursOf = (j) => { if (!j.start || !j.end) return 0; const [a, b] = j.start.split(':').map(Number); const [c, d] = j.end.split(':').map(Number); return Math.max(0, (c * 60 + d - a * 60 - b) / 60); };
  const emails = (j) => String(j.assignedEmails || '').split(/[,;\s]+/).filter(Boolean);
  const staffName = (e) => { const s = (S.data.staff || []).find((x) => x.email === e); return s ? s.name : e; };
  const initials = (n) => String(n).replace(/\(.*?\)/g, '').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const statusClass = (s) => ({ Scheduled: 'st-sched', 'In progress': 'st-prog', Completed: 'st-done', Cancelled: 'st-cancel' }[s] || '');
  const me = () => S.data.user;
  const isTop = () => me().roles.includes('superadmin') || me().roles.includes('executive'); // sees and approves everything
  const has = (...r) => isTop() || r.some((x) => me().roles.includes(x));
  // A worker with no lead role: no clock-in and no customer sign-off.
  const cleanerOnly = () => !has('teamleader', 'admin');
  const isSuper = () => me().roles.includes('superadmin'); // also manages the team and previews other roles
  // Roles as the Mr. B folder names them.
  const ROLE_INFO = {
    superadmin: { label: 'Super Admin', desc: 'Everything, plus the Team page (add staff, set roles) and previewing the app as any person or role.' },
    executive: { label: 'Executive', desc: 'Like a manager: sees everything, reviews any report (including their own) and sends client reports.' },
    admin: { label: 'Admin', desc: 'Schedules and assigns jobs, manages clients, records sales and payments, sees photos, sign-offs and all site reports. Completes the Cleaning Supervisor Shift Report and Handover and the Daily Shift Report & Handover (client), reviews Team Leader checks and client service reports, sends client reports once reviewed, and assigns who receives each site\'s handover.' },
    teamleader: { label: 'Team Leader', desc: 'Completes the Daily Site Inspection (opening check and closing inspection) and the Stock Count, and can write a Cleaning Service Report.' },
    worker: { label: 'Worker', desc: 'Sees their own jobs, takes photos, logs supplies used, flags low stock and can write a Cleaning Service Report.' },
    restocker: { label: 'Restocker', desc: 'Manages supplies, restocks, the shopping list and stock counts.' },
  };
  const roleLabel = (r) => (ROLE_INFO[r] || { label: r }).label;
  const canReview = () => has('admin');
  // Job statuses set by the system, not by a button: Submitted (work report sent in) and Completed (report reviewed).
  const AUTO_STATUS = ['Submitted', 'Completed'];
  const CLIENT_FACING = ['client', 'service'];
  const needsReview = (r) => !r.reviewedBy && (['shift', 'client', 'service'].includes(r.type) || r.urgent);

  function toast(msg, bad) {
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, bad ? 6000 : 3000);
  }
  async function run(label, fn) {
    if (S.busy) return;
    S.busy = true;
    document.body.classList.add('busy');
    const b = $('#busy-label'); if (b) b.textContent = label || 'Working…';
    try { return await fn(); } catch (e) {
      toast(e.message || String(e), true);
      if (/sign in/i.test(e.message || '')) signOut();
    } finally { S.busy = false; document.body.classList.remove('busy'); }
  }
  function modal(title, body, opts) {
    closeModal();
    const m = document.createElement('div');
    m.className = 'modal-wrap';
    m.innerHTML = `<div class="modal ${opts && opts.wide ? 'wide' : ''} ${opts && opts.full ? 'full' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="icon-btn" data-act="close" aria-label="Close">✕</button></div>
      <div class="modal-body">${body}</div></div>`;
    m.addEventListener('click', (e) => { if (e.target === m) closeModal(); });
    document.body.appendChild(m);
    const f = m.querySelector('input,select,textarea'); if (f && !(opts && opts.noFocus)) f.focus();
    return m;
  }
  function closeModal() { document.querySelectorAll('.modal-wrap').forEach((m) => m.remove()); }
  function formData(form) {
    const o = {};
    new FormData(form).forEach((v, k) => { if (o[k] !== undefined) o[k] = [].concat(o[k], v); else o[k] = v; });
    return o;
  }

  /* ------------------------------------------------------------ sign in */
  function showLogin(msg) {
    const demo = API.DEMO;
    app.innerHTML = `<div class="login">
      <div class="login-card">
        <img src="assets/logo.png" alt="MRB Cleaning & Services logo" class="login-logo">
        <h1>MR. B Portal</h1>
        <p class="muted">${esc(cfg.BUSINESS.name)}</p>
        ${msg ? `<p class="alert">${esc(msg)}</p>` : ''}
        ${demo ? `<div class="demo-note"><strong>Demo mode.</strong> The app isn't connected to Google yet, so it uses sample data saved only in this browser. Pick a person to see their dashboard.</div>
          <div class="demo-people">${API.Demo.people().map((p) => `<button class="person" data-act="demo-login" data-email="${esc(p.email)}">
            <span class="avatar">${esc(initials(p.name))}</span><span><strong>${esc(p.name)}</strong><small>${esc(p.roles.map(roleLabel).join(' + '))}</small></span></button>`).join('')}</div>
          <button class="link-btn" data-act="demo-reset">Reset demo data</button>`
        : `<p>Sign in with your work Google account.</p><p class="muted small">Can't get in? Ask your manager to add you.</p><div id="gsi-btn" class="gsi"></div>`}
        <p class="small muted"><a href="index.html">← Back to website</a></p>
      </div></div>`;
    if (!demo) initGoogle();
  }

  function initGoogle() {
    const go = () => {
      // No One Tap / auto-select: staff often have several Google accounts
      // (work + business) and must pick the right one themselves.
      if (!window.__gsiInit) {
        google.accounts.id.initialize({ client_id: cfg.GOOGLE_CLIENT_ID, callback: (r) => startSession(r.credential), auto_select: false });
        window.__gsiInit = true;
      }
      google.accounts.id.disableAutoSelect();
      const el = $('#gsi-btn'); if (el) google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', locale: 'en' });
    };
    if (window.google && google.accounts) return go();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client?hl=en'; s.async = true; s.onload = go;
    document.head.appendChild(s);
  }

  function tokenValid(t) {
    try { const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.exp * 1000 > Date.now() + 60000; } catch (e) { return false; }
  }

  // Name, email and photo from the Google sign-in token (shown before the Staff sheet has the photo).
  function googleProfile(token) {
    try {
      const p = JSON.parse(decodeURIComponent(escape(atob(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))));
      return { email: String(p.email || '').toLowerCase(), picture: /^https:\/\//.test(p.picture || '') ? p.picture : '' };
    } catch (e) { return null; }
  }
  // Reports, stock changes, photos and sign-offs keep the name used when they were saved.
  // Show each person's current name from the Staff list instead (matched by email).
  function currentNames(d) {
    const low = (v) => String(v || '').trim().toLowerCase();
    const by = {};
    (d.staff || []).forEach((s) => { if (s.email && s.name) by[low(s.email)] = s.name; });
    // Old names: every saved record pairs a name with an email, so an old name leads to the person.
    const alias = {}, clash = {};
    const learn = (name, email) => { const n = low(name), e = low(email); if (!n || !by[e]) return; if (alias[n] && alias[n] !== e) clash[n] = 1; else alias[n] = e; };
    [[d.reports, 'name', 'email'], [d.reports, 'reviewedBy', 'reviewedByEmail'], [d.reports, 'sentBy', 'sentByEmail'], [d.moves, 'name', 'email'], [d.photos, 'name', 'email'],
      [d.timelog, 'name', 'email'], [d.signoffs, 'staffName', 'staffEmail'], [d.sales, 'name', 'email'], [d.inventory, 'flaggedBy', 'flaggedByEmail'], [d.feedback, 'requestedBy', 'requestedByEmail']]
      .forEach(([list, nk, ek]) => (list || []).forEach((x) => learn(x[nk], x[ek])));
    Object.values(by).forEach((n) => { delete clash[low(n)]; });
    const now = (name, email) => {
      if (email && by[low(email)]) return by[low(email)];
      const n = low(name);
      if (!n || clash[n] || Object.values(by).some((c) => low(c) === n)) return name;
      return alias[n] ? by[alias[n]] : name;
    };
    const fixBy = (list, nk, ek) => (list || []).forEach((x) => { if (x[nk]) x[nk] = now(x[nk], x[ek]); });
    fixBy(d.reports, 'reviewedBy', 'reviewedByEmail'); fixBy(d.reports, 'sentBy', 'sentByEmail');
    fixBy(d.inventory, 'flaggedBy', 'flaggedByEmail'); fixBy(d.feedback, 'requestedBy', 'requestedByEmail');
    // Names typed or filled in on forms (Prepared by, Completed by, attendance, handover…)
    const deep = (v) => typeof v === 'string' ? now(v) : Array.isArray(v) ? v.map(deep) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v;
    (d.reports || []).forEach((r) => { if (r.data && typeof r.data === 'object') r.data = deep(r.data); });
    if (d.settings) Object.keys(d.settings).forEach((k) => { if (/^handover:/.test(k)) d.settings[k] = now(d.settings[k]); });
    const fix = (list, emailKey, nameKey) => (list || []).forEach((x) => { const n = by[low(x[emailKey])]; if (n) x[nameKey] = n; });
    fix(d.reports, 'email', 'name'); fix(d.moves, 'email', 'name'); fix(d.photos, 'email', 'name');
    fix(d.timelog, 'email', 'name'); fix(d.signoffs, 'staffEmail', 'staffName'); fix(d.sales, 'email', 'name');
    if (d.user && by[String(d.user.email).toLowerCase()]) d.user.name = by[String(d.user.email).toLowerCase()];
    return d;
  }
  async function startSession(credential) {
    if (S.starting) return;               // ignore a second sign-in while one is loading
    S.starting = true;
    S.full = null; S.previewKey = ''; API.setReadOnly(false);
    if (credential) { API.setToken(credential); sessionStorage.setItem('mrb_token', credential); }
    S.google = googleProfile(credential || sessionStorage.getItem('mrb_token'));
    const card = $('.login-card');
    if (card) card.insertAdjacentHTML('beforeend', '<p class="muted small" id="signing-in">Signing you in… this can take up to 10 seconds.</p>');
    let err = null;
    try {
      S.data = currentNames(await API.call('load'));
      S.view = S.view || defaultView();
      render();
    } catch (e) {
      err = e.message || String(e);
      S.data = null;
      sessionStorage.removeItem('mrb_token');
      API.setToken(null);
    } finally { S.starting = false; }
    if (!S.data) showLogin(err ? err + ' If you have more than one Google account, sign in again and choose the right one.' : '');
  }

  /* ------------------------------------- Super Admin: preview as a role */
  // A Super Admin can see exactly what each role sees. The data is narrowed with the same
  // rules the server uses, and saving is switched off until the preview ends.
  const realSuper = () => (S.full ? S.full.user : S.data.user).roles.includes('superadmin');
  function previewChoices() {
    const all = S.full || S.data;
    const out = [];
    all.staff.filter((s) => s.active && !s.roles.includes('superadmin')).sort((a, b) => a.name.localeCompare(b.name))
      .forEach((p) => out.push({ key: 'p|' + p.email, group: 'People', label: `${p.name} — ${p.roles.map(roleLabel).join(' + ')}`, user: { email: p.email, name: p.name, roles: p.roles } }));
    API.ROLES.filter((r) => r !== 'superadmin').forEach((r) => out.push({ key: 'r|' + r, group: 'One role only', label: roleLabel(r) + ' only', user: { email: 'example-' + r + '@preview', name: 'Example ' + roleLabel(r), roles: [r] } }));
    return out;
  }
  function enterPreview(key) {
    if (!key) return exitPreview();
    const c = previewChoices().find((x) => x.key === key);
    if (!c) return;
    if (!S.full) S.full = S.data;
    S.previewKey = key;
    S.data = API.scope(S.full, c.user);
    API.setReadOnly(true);
    S.view = null;
    render();
    window.scrollTo(0, 0);
  }
  function exitPreview() {
    if (S.full) S.data = S.full;
    S.full = null; S.previewKey = '';
    API.setReadOnly(false);
    S.view = null;
    render();
  }

  function signOut() {
    S.full = null; S.previewKey = ''; API.setReadOnly(false);
    sessionStorage.removeItem('mrb_token');
    API.setToken(null);
    S.data = null; S.view = null;
    if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
    showLogin();
  }

  /* --------------------------------------------------------------- shell */
  // Line icons for the sidebar only (drawn for this app), stroked with the text colour.
  const svg = (d) => `<svg class="ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICON = {
    overview: svg('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
    checks: svg('<rect x="5" y="4.5" width="14" height="16" rx="2.5"/><path d="M9 4.5V3.8c0-.7.6-1.3 1.3-1.3h3.4c.7 0 1.3.6 1.3 1.3v.7"/><path d="m8.8 13 2.2 2.2 4.4-4.6"/>'),
    schedule: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h2M14 14h2M8 17.2h2"/>'),
    myjobs: svg('<rect x="3.5" y="7" width="17" height="13" rx="2.5"/><path d="M9 7V5.5C9 4.7 9.7 4 10.5 4h3c.8 0 1.5.7 1.5 1.5V7"/><path d="M3.5 12.5h17"/>'),
    stock: svg('<path d="M12 3 20 7.3v9.4L12 21l-8-4.3V7.3L12 3Z"/><path d="m4 7.3 8 4.4 8-4.4M12 11.7V21"/>'),
    sales: svg('<path d="M4.5 20V11M10 20V6M15.5 20v-7M21 20V9"/>'),
    records: svg('<path d="M4 8.5c0-1.1.9-2 2-2h2l1.5-2h5L16 6.5h2c1.1 0 2 .9 2 2V18c0 1.1-.9 2-2 2H6c-1.1 0-2-.9-2-2V8.5Z"/><circle cx="12" cy="13" r="3.5"/>'),
    team: svg('<circle cx="9" cy="8.5" r="3.5"/><path d="M2.8 19.5c.6-3.3 3.1-5.3 6.2-5.3s5.6 2 6.2 5.3"/><path d="M15.5 5.3a3.4 3.4 0 0 1 0 6.4M17.6 14.6c1.9.8 3.2 2.5 3.6 4.9"/>'),
    refresh: svg('<path d="M20 11.5A8 8 0 1 0 17.7 17"/><path d="M20.5 5v6.5H14"/>'),
    signout: svg('<path d="M14 4.5h3.5c1.1 0 2 .9 2 2v11c0 1.1-.9 2-2 2H14"/><path d="M10 16.5 5.5 12 10 7.5M5.5 12H15"/>'),
  };

  // Profile photos are stored on the Staff sheet as a small JPEG.
  // Their own uploaded photo, else their Google account photo.
  const ownPhotoOf = (email) => { const all = S.full || S.data; const s = all && all.staff.find((x) => x.email === email); return (s && s.photo) || ''; };
  const photoOf = (email) => {
    const all = S.full || S.data; const s = all && all.staff.find((x) => x.email === email);
    return (s && (s.photo || s.googlePhoto)) || (S.google && S.google.email === email ? S.google.picture : '') || '';
  };
  const av = (email, name, cls) => {
    const p = photoOf(email);
    return p ? `<img class="avatar ${cls || ''}" src="${esc(p)}" alt="" title="${esc(name)}" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:this.className,textContent:${esc(JSON.stringify(initials(name)))}}))">` : `<span class="avatar ${cls || ''}" title="${esc(name)}">${esc(initials(name))}</span>`;
  };
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const n = 192, c = document.createElement('canvas'); c.width = c.height = n;
        const side = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, n, n);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('That file is not a picture this browser can open.'));
      img.src = URL.createObjectURL(file);
    });
  }
  // Whole years since a yyyy-mm-dd date of birth, or null.
  function ageOf(dob) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dob || ''));
    if (!m) return null;
    const n = new Date(), a = n.getFullYear() - Number(m[1]) - ((n.getMonth() + 1 < Number(m[2]) || (n.getMonth() + 1 === Number(m[2]) && n.getDate() < Number(m[3]))) ? 1 : 0);
    return a >= 0 && a < 120 ? a : null;
  }
  function profileForm() {
    const u = me(), p = ownPhotoOf(u.email), g = !p && photoOf(u.email);
    const s = ((S.full || S.data).staff || []).find((x) => x.email === u.email) || {};
    const age = ageOf(s.dob);
    const m = modal('My profile', `<div class="profile">
        ${av(u.email, u.name, 'xl')}
        <div><strong>${esc(u.name)}</strong><small>${esc(u.email)}</small><small>${esc(u.roles.map(roleLabel).join(' + '))}</small></div></div>
      <div class="row"><button type="button" class="btn sm ghost" id="pf-pick">${p || g ? 'Change photo' : 'Add profile photo'}</button>${p ? '<button type="button" class="btn sm ghost" id="pf-remove">Use Google photo</button>' : ''}</div>
      <input type="file" accept="image/*" id="pf-file" hidden>
      <form class="form" id="pf-info">
        <div class="cols2"><label>Mobile number<input name="phone" type="tel" inputmode="tel" value="${esc(s.phone || '')}" placeholder="04xx xxx xxx"></label>
        <label>Date of birth<input name="dob" type="date" value="${esc(s.dob || '')}" max="${today()}"><small class="muted" id="pf-age">${age != null ? 'Age ' + age : ''}</small></label></div>
        <label>Home address<input name="address" value="${esc(s.address || '')}" autocomplete="street-address"></label>
        <div class="cols2"><label>Emergency contact name<input name="emergencyName" value="${esc(s.emergencyName || '')}"></label>
        <label>Emergency contact number<input name="emergencyPhone" type="tel" inputmode="tel" value="${esc(s.emergencyPhone || '')}"></label></div>
        <p class="small muted">Only you and Admins can see these details.</p>
        <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Close</button><button class="btn">Save details</button></div>
      </form>`, { noFocus: true });
    const dobIn = m.querySelector('[name=dob]');
    dobIn.addEventListener('input', () => { const a = ageOf(dobIn.value); m.querySelector('#pf-age').textContent = a != null ? 'Age ' + a : ''; });
    m.querySelector('#pf-info').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formData(e.target);
      run('Saving…', async () => {
        const rec = await API.call('saveMyProfile', d);
        [S.data, S.full].forEach((x) => { const t = x && x.staff.find((y) => y.email === u.email); if (t) Object.assign(t, rec); });
        closeModal(); toast('Details saved');
      });
    });
    const input = m.querySelector('#pf-file');
    const save = (photo) => run('Saving photo…', async () => {
      await API.call('setMyPhoto', { photo });
      [S.data, S.full].forEach((d) => { const s = d && d.staff.find((x) => x.email === u.email); if (s) s.photo = photo; });
      closeModal(); render(); toast(photo ? 'Photo saved' : 'Using your Google photo');
    });
    m.querySelector('#pf-pick').addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      if (!input.files[0]) return;
      try { save(await shrinkPhoto(input.files[0])); } catch (e) { toast(e.message, true); }
    });
    const rm = m.querySelector('#pf-remove'); if (rm) rm.addEventListener('click', () => save(''));
  }

  const TABS = [
    { id: 'overview', label: 'Overview', icon: '◎', ok: () => true },
    { id: 'checks', label: 'Site checks', icon: '✔', ok: () => has('teamleader', 'admin') },
    { id: 'schedule', label: 'Schedule', icon: '▦', ok: () => has('admin') },
    { id: 'myjobs', label: 'My jobs', icon: '✓', ok: () => me().roles.includes('worker') || S.data.jobs.some((j) => emails(j).includes(me().email)) },
    { id: 'stock', label: 'Stock', icon: '▤', ok: () => has('restocker', 'teamleader', 'admin') },
    { id: 'sales', label: 'Sales', icon: '$', ok: () => has('admin') },
    { id: 'records', label: 'Photos & sign-offs', icon: '◉', ok: () => has('admin') },
    { id: 'team', label: 'Team', icon: '☺', ok: () => isSuper() },
  ];
  const tabs = () => TABS.filter((t) => t.ok());
  // Which pages someone with only role r would get (for the Team page's role table).
  function roleSees(r, t) {
    const saved = S.data.user;
    S.data.user = { email: '-', name: '-', roles: [r] };
    try { return r === 'worker' && t.id === 'myjobs' ? true : t.ok(); } finally { S.data.user = saved; }
  }
  const defaultView = () => (tabs()[0] || { id: 'myjobs' }).id;

  function render() {
    const u = me();
    const view = S.view === 'job' ? 'job' : (tabs().some((t) => t.id === S.view) ? S.view : defaultView());
    S.view = view;
    app.innerHTML = `
      ${S.full ? `<div class="preview-bar" role="status"><span>Previewing as <strong>${esc(u.name)}</strong> · ${esc(u.roles.map(roleLabel).join(', '))}. This is what they see; nothing is saved.</span>
        <button class="btn sm" data-act="exit-preview">Exit preview</button></div>` : ''}
      <div class="shell${localStorage.getItem('mrb_rail_min') === '1' ? ' rail-min' : ''}">
        <nav class="rail" aria-label="Sections">
          <div class="rail-logo"><img src="assets/logo.png" alt=""><span>MR. B <b>Portal</b></span>
            <button type="button" class="rail-toggle" data-act="toggle-rail" aria-label="Collapse or expand the menu" title="Collapse / expand menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/><path class="chev" d="M15.5 10l-2 2 2 2"/></svg></button></div>
          ${tabs().map((t) => `<button class="tab ${t.id === view || (view === 'job' && t.id === S.back) ? 'on' : ''}" data-act="nav" data-view="${t.id}" ${t.id === view ? 'aria-current="page"' : ''} title="${esc(t.label)}">${ICON[t.id] || ''}<span class="tl">${esc(t.label)}</span></button>`).join('')}
          <div class="rail-foot">
            <button class="tab" data-act="refresh" title="Reload data">${ICON.refresh}<span class="tl">Reload data</span></button>
            <button class="tab" data-act="signout" title="Sign out">${ICON.signout}<span class="tl">Sign out</span></button>
          </div>
        </nav>
        <div class="panel">
          <header class="top">
            <span class="bar-title">${esc((TABS.find((t) => t.id === (view === 'job' ? S.back : view)) || { label: 'Job' }).label)}</span>
            ${API.DEMO ? '<span class="pill demo">Demo data</span>' : ''}
            <div class="who">
              ${realSuper() ? `<label class="preview-pick"><span class="sr-only">Preview the app as</span><select data-act-preview aria-label="Preview the app as another role">
                <option value="">Preview as…</option>${['People', 'One role only'].map((g) => `<optgroup label="${g}">${previewChoices().filter((c) => c.group === g).map((c) => `<option value="${esc(c.key)}" ${S.previewKey === c.key ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}</optgroup>`).join('')}</select></label>` : ''}
              <button type="button" class="who-btn" data-act="profile" title="My profile and photo">${av(u.email, u.name, 'sm')}<span class="who-text"><strong>${esc(u.name)}</strong></span></button>
              <button class="btn ghost sm m-only" data-act="signout">Sign out</button></div>
          </header>
          <main class="main" id="main">${VIEWS[view]()}</main>
        </div>
      </div>
      <div class="busy-overlay"><div class="spinner"></div><span id="busy-label">Working…</span></div>`;
    after[view] && after[view]();
    enhanceTables(view);
  }


  /* ------------------------------------------- table views: columns, sort, filter */
  const TV_KEY = 'mrb_table_views';
  const tvAll = (() => { try { return JSON.parse(localStorage.getItem(TV_KEY)) || {}; } catch (e) { return {}; } })();
  const tvSave = () => { try { localStorage.setItem(TV_KEY, JSON.stringify(tvAll)); } catch (e) { /* storage full or blocked */ } };
  const cellVal = (td) => {
    const raw = ((td && (td.dataset.sort != null ? td.dataset.sort : td.textContent)) || '').trim();
    const n = raw.replace(/[$,\s]/g, '').match(/^-?\d+(\.\d+)?/);
    return n && /^[-$\d]/.test(raw) ? Number(n[0]) : raw.toLowerCase();
  };
  function enhanceTables(view) {
    document.querySelectorAll('#main table').forEach((t) => {
      if (t.classList.contains('mini-t') || !t.tHead || !t.tBodies[0]) return;
      const heads = [...t.tHead.rows[0].cells];
      const body = t.tBodies[0];
      const rows = [...body.rows].filter((r) => r.cells.length === heads.length);
      if (!rows.length) return;
      const orig = rows.slice();
      const labels = heads.map((h) => ((h.childNodes[0] && h.childNodes[0].textContent) || '').trim());
      const key = view + '|' + labels.join('|');
      const st = tvAll[key] || (tvAll[key] = { hide: [], sort: null, dir: 1 });
      const bar = document.createElement('div');
      bar.className = 'tv-bar';
      bar.innerHTML = `<input type="search" class="tv-q" placeholder="Filter rows" aria-label="Filter rows">
        <label class="tv-sort"><span>Sort by</span><select aria-label="Sort by"><option value="">Default order</option>${labels.map((l, i) => l ? `<option value="${i}">${esc(l)}</option>` : '').join('')}</select></label>
        <button type="button" class="btn sm ghost tv-dir"></button>
        <details class="tv-cols"><summary class="btn sm ghost">Columns</summary><div class="tv-menu">${labels.map((l, i) => l ? `<label class="check"><input type="checkbox" value="${i}"> ${esc(l)}</label>` : '').join('')}<button type="button" class="link-btn tv-reset">Reset view</button></div></details>`;
      if (rows.length >= 4) (t.closest('.table-wrap') || t).before(bar); // short tables: just click a heading to sort
      const sel = bar.querySelector('select'), dirBtn = bar.querySelector('.tv-dir'), q = bar.querySelector('.tv-q');
      const sync = () => {
        sel.value = st.sort == null ? '' : String(st.sort);
        dirBtn.textContent = st.dir > 0 ? 'Ascending' : 'Descending';
        dirBtn.disabled = st.sort == null;
        bar.querySelectorAll('.tv-menu input').forEach((c) => { c.checked = !st.hide.includes(Number(c.value)); });
      };
      const apply = () => {
        heads.forEach((h, i) => {
          const hidden = st.hide.includes(i);
          h.hidden = hidden;
          rows.forEach((r) => { r.cells[i].hidden = hidden; });
          if (labels[i]) h.setAttribute('aria-sort', st.sort === i ? (st.dir > 0 ? 'ascending' : 'descending') : 'none');
        });
        const order = st.sort == null || !labels[st.sort] ? orig : rows.slice().sort((a, b) => {
          const x = cellVal(a.cells[st.sort]), y = cellVal(b.cells[st.sort]);
          return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * st.dir;
        });
        order.forEach((r) => body.appendChild(r));
        const term = q.value.trim().toLowerCase();
        rows.forEach((r) => r.classList.toggle('hide', !!term && !r.textContent.toLowerCase().includes(term)));
        sync();
        tvSave();
      };
      heads.forEach((h, i) => {
        if (!labels[i]) return;
        h.classList.add('sortable');
        h.tabIndex = 0;
        h.title = 'Sort by ' + labels[i];
        const go = () => { st.dir = st.sort === i ? -st.dir : 1; st.sort = i; apply(); };
        h.addEventListener('click', go);
        h.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
      sel.addEventListener('change', () => { st.sort = sel.value === '' ? null : Number(sel.value); st.dir = 1; apply(); });
      dirBtn.addEventListener('click', () => { st.dir = -st.dir; apply(); });
      q.addEventListener('input', apply);
      bar.querySelectorAll('.tv-menu input').forEach((c) => c.addEventListener('change', () => {
        const hide = [...bar.querySelectorAll('.tv-menu input')].filter((x) => !x.checked).map((x) => Number(x.value));
        if (hide.length >= labels.filter(Boolean).length) { c.checked = true; return; } // keep at least one column
        st.hide = hide; apply();
      }));
      bar.querySelector('.tv-reset').addEventListener('click', () => { st.hide = []; st.sort = null; st.dir = 1; q.value = ''; apply(); });
      apply();
    });
  }
  document.addEventListener('click', (e) => {
    document.querySelectorAll('.tv-cols[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  });


  /* ------------------------------------------------------ client feedback */
  const stars = (n) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  const canAskFeedback = () => has('admin', 'teamleader');
  function feedbackCard() {
    if (!canAskFeedback()) return '';
    const list = (S.data.feedback || []).slice().sort((a, b) => String(b.submittedAt || b.requestedAt).localeCompare(String(a.submittedAt || a.requestedAt)));
    const done = list.filter((f) => Number(f.rating) > 0);
    const avg = done.length ? done.reduce((a, f) => a + Number(f.rating), 0) / done.length : 0;
    return `<section class="card"><div class="page-head"><h2>Client feedback${done.length ? ` <span class="stars-sm" title="Average ${avg.toFixed(1)} of 5">${stars(Math.round(avg))}</span> <small class="inline muted">${avg.toFixed(1)} from ${done.length}</small>` : ''}</h2>
      <button class="btn sm" data-act="ask-feedback">Ask a client</button></div>
      ${list.length ? `<ul class="list">${list.slice(0, 8).map((f) => `<li><div><strong>${esc(f.clientName || f.clientEmail)}</strong> · ${esc(f.site)}
        ${Number(f.rating) > 0 ? `<span class="stars-sm">${stars(Number(f.rating))}</span>${f.comment ? `<small>${esc(f.comment)}</small>` : ''}${f.request ? `<small><strong>Request:</strong> ${esc(f.request)}</small>` : ''}` : '<small class="muted">Sent, waiting for reply</small>'}</div>
        <small class="inline muted">${esc(niceDate(String(f.submittedAt || f.requestedAt).slice(0, 10)))}</small></li>`).join('')}</ul>` : '<p class="empty">No feedback yet.</p>'}
    </section>`;
  }
  /* ---------------------------------------------------- handover assignment */
  const handoverNames = () => S.data.staff.filter((s) => s.active && s.roles.some((r) => ['admin', 'teamleader', 'executive', 'superadmin'].includes(r))).map((s) => s.name).sort();
  function handoverCard() {
    if (!has('admin')) return '';
    const set = S.data.settings || {};
    return `<section class="card"><div class="page-head"><h2>Shift handover</h2><button class="btn sm" data-act="edit-handover">Assign</button></div>
      <p class="muted">Who receives the Cleaning Supervisor Shift Report and Handover at each site. The person filling in the form sees this name and cannot change it.</p>
      <ul class="list">${cfg.SITES.map((s) => `<li><div><strong>${esc(s)}</strong><small>${set['handover:' + s] ? esc(set['handover:' + s]) : 'Not assigned'}</small></div></li>`).join('')}</ul></section>`;
  }
  function handoverForm() {
    const set = S.data.settings || {}, names = handoverNames();
    const m = modal('Shift handover', `<form class="form" id="ho-form"><p class="muted">Pick who receives the shift handover at each site.</p>
      ${cfg.SITES.map((s, i) => `<label>${esc(s)}<select name="s${i}"><option value="">Not assigned</option>${[...new Set(names.concat(set['handover:' + s] || []))].filter(Boolean).map((n) => `<option ${n === set['handover:' + s] ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`).join('')}
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn ok">Save</button></div></form>`);
    m.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      run('Saving…', async () => {
        S.data.settings = S.data.settings || {};
        for (let i = 0; i < cfg.SITES.length; i++) {
          const key = 'handover:' + cfg.SITES[i], value = fd.get('s' + i) || '';
          if ((S.data.settings[key] || '') === value) continue;
          await API.call('saveSetting', { key, value });
          S.data.settings[key] = value;
        }
        closeModal(); render(); toast('Handover assignments saved');
      });
    });
  }
  function askFeedbackForm() {
    const sites = [...new Set(cfg.SITES.concat((S.data.clients || []).map((c) => c.name)).filter(Boolean))];
    const m = modal('Ask a client for feedback', `<form class="form" id="fb-form">
      <label>Site / client<select name="site" required><option value="">Select…</option>${sites.map((s) => `<option>${esc(s)}</option>`).join('')}</select></label>
      <div class="cols2"><label>Client name<input name="clientName" autocomplete="off"></label>
      <label>Client email<input name="email" type="email" required autocomplete="off" placeholder="client@example.com"></label></div>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn">Send</button></div></form>`);
    m.querySelector('#fb-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = formData(e.target);
      if (!f.site) return toast('Pick the site.', true);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email || '')) return toast('Check the email address.', true);
      run('Sending…', async () => {
        const rec = await API.call('requestFeedback', { site: f.site, clientName: f.clientName, email: f.email });
        (S.data.feedback = S.data.feedback || []).push(rec);
        closeModal(); render();
        if (API.DEMO && rec.link) modal('Demo: feedback link', `<p>In demo mode no email is sent. Open the client's form here:</p><p><a class="btn" href="${esc(rec.link)}" target="_blank" rel="noopener">Open feedback form</a></p>`);
        else toast('Feedback form sent to ' + f.email);
      });
    });
  }

  /* -------------------------------------------------------------- views */
  const after = {};
  const VIEWS = {
    overview() {
      const d = S.data, t = today(), u = me(), own = isTop();
      const wk = ymd(monday(new Date())), wkEnd = ymd(addDays(monday(new Date()), 6));
      const todays = d.jobs.filter((j) => j.date === t && j.status !== 'Cancelled');
      const mineToday = todays.filter((j) => emails(j).includes(u.email));
      const working = workingNow();
      const weekSales = d.sales.filter((s) => s.date >= wk && s.date <= wkEnd).reduce((a, s) => a + Number(s.amount), 0);
      const unpaid = d.sales.filter((s) => s.status !== 'Paid').reduce((a, s) => a + Number(s.amount), 0);
      const low = d.inventory.filter((i) => Number(i.qty) <= Number(i.minQty));
      const weekJobs = d.jobs.filter((j) => j.date >= wk && j.date <= wkEnd && j.status !== 'Cancelled');
      const dist = distribution(weekJobs);
      const weeks = [];
      for (let i = 7; i >= 0; i--) {
        const s = addDays(monday(new Date()), -7 * i), e = addDays(s, 6);
        weeks.push({ label: s.toLocaleDateString(cfg.LOCALE, { day: 'numeric', month: 'short' }), v: d.sales.filter((x) => x.date >= ymd(s) && x.date <= ymd(e)).reduce((a, x) => a + Number(x.amount), 0) });
      }
      // Each role adds its own parts, so someone with several roles sees all of them on one page.
      const show = {
        mine: !own && (u.roles.includes('worker') || mineToday.length > 0),
        jobs: has('admin'),
        checks: has('teamleader', 'admin'),
        sales: has('admin'),
        stock: has('restocker', 'teamleader', 'admin'),
      };
      const clock = myClock();
      const k = [];
      if (show.mine) k.push(kpi('My jobs today', mineToday.length, clock ? 'clocked in since ' + niceTime(clock.timestamp) : 'not clocked in'));
      if (show.jobs) k.push(kpi('Jobs today', todays.length, `${todays.filter((j) => j.status === 'Completed').length} done`), kpi('Working now', working.length, working.map((w) => w.name.split(' ')[0]).join(', ') || 'nobody clocked in'));
      if (show.sales) k.push(kpi('Sales this week', money(weekSales), `${d.sales.filter((s) => s.date >= wk).length} sales`), kpi('Unpaid', money(unpaid), `${d.sales.filter((s) => s.status !== 'Paid').length} invoices`, unpaid > 0 ? 'warn' : ''));
      if (show.stock) k.push(kpi('Low stock', low.length, low.map((i) => i.item).slice(0, 2).join(', ') || 'all good', low.length ? 'warn' : ''));
      const cards = [];
      if (show.mine) cards.push(`<section class="card"><h2>My jobs today</h2>${jobList(mineToday, false, true)}</section>`);
      if (show.jobs) cards.push(
        `<section class="card"><h2>Who is working now</h2>${working.length ? `<ul class="list">${working.map((w) => `<li>${av(w.email, w.name, 'sm')}<div><strong>${esc(w.name)}</strong><small>since ${esc(niceTime(w.timestamp))}${w.jobId ? ' · ' + esc(jobLabel(w.jobId)) : ''}</small>${w.address ? `<small class="muted">${esc(w.address)}</small>` : ''}</div></li>`).join('')}</ul>` : '<p class="empty">Nobody is clocked in right now.</p>'}</section>`,
        `<section class="card"><h2>Today's jobs</h2>${jobList(todays, true)}</section>`,
        `<section class="card"><h2>Work distribution this week</h2>${bars(dist.map((x) => ({ label: x.name, v: x.hours, note: `${x.jobs} jobs · ${x.hours.toFixed(1)} h` })))}</section>`);
      if (show.sales) cards.push(`<section class="card"><h2>Sales, last 8 weeks</h2>${bars(weeks.map((w) => ({ label: w.label, v: w.v, note: money(w.v) })))}</section>`);
      if (show.stock) cards.push(`<section class="card"><h2>Low stock</h2>${low.length ? `<ul class="list">${low.map((i) => `<li><div><strong>${esc(i.item)}</strong><small>${esc(i.qty)} ${esc(i.unit)} left · reorder at ${esc(i.minQty)}${i.site ? ' · ' + esc(i.site) : ''}</small></div><span class="pill warn">Low</span></li>`).join('')}</ul>` : '<p class="empty">Everything is above its minimum.</p>'}</section>`);
      if (show.jobs) cards.push(`<section class="card"><h2>Latest sign-offs</h2>${signoffList(d.signoffs.slice(-5).reverse())}</section>`);
      return `
        <h1 class="page-title">Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${esc(u.name.split(' ')[0])}</h1>
        ${k.length ? `<div class="kpis">${k.join('')}</div>` : ''}
        ${show.checks && urgentReports().length ? `<section class="card warn-card"><h2>Needs attention</h2>${reportList(urgentReports())}</section>` : ''}
        ${reviewCard()}
        ${show.checks ? `<section class="card"><h2>Site checks today</h2>${siteStatusTable()}</section>` : ''}
        ${feedbackCard()}
        ${cards.length ? `<div class="grid2">${cards.join('')}</div>` : ''}`;
    },

    checks() {
      const forms = Object.entries(Forms.DEFS).filter(([, d]) => d.roles.some((r) => has(r)));
      const site = S.siteFilter || '';
      const type = S.typeFilter || '';
      const reports = S.data.reports.filter((r) => (!site || r.site === site) && (!type || r.type === type))
        .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp))).slice(0, 40);
      return `
        <h1 class="page-title">Site checks</h1>
        <div class="form-launch">${forms.map(([id, d]) => id === 'inspection'
          ? `<button class="launch" data-act="open-form" data-form="inspection" data-preset="Pre-start"><strong>${esc(d.title)} · Start of Shift</strong></button><button class="launch" data-act="open-form" data-form="inspection" data-preset="Closing Inspection"><strong>${esc(d.title)} · End of Shift</strong></button>`
          : `<button class="launch" data-act="open-form" data-form="${id}"><strong>${esc(d.title)}</strong>${Forms.draftSavedAt(id, me()) ? '<small class="draft-tag">Draft saved · tap to continue</small>' : ''}</button>`).join('')}</div>
        ${reviewCard()}
        ${feedbackCard()}
        ${handoverCard()}
        <section class="card"><h2>Today at each site</h2>${siteStatusTable()}</section>
        <section class="card"><div class="page-head"><h2>Submitted reports</h2>
          <div class="row"><select data-act-filter="site" aria-label="Filter by site"><option value="">All sites</option>${cfg.SITES.map((s) => `<option ${s === site ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
          <select data-act-filter="type" aria-label="Filter by form"><option value="">All forms</option>${Object.entries(Forms.DEFS).map(([id, d]) => `<option value="${id}" ${id === type ? 'selected' : ''}>${esc(d.title)}</option>`).join('')}</select></div></div>
          ${reportList(reports)}</section>`;
    },

    schedule() {
      const days = [...Array(7)].map((_, i) => addDays(S.weekStart, i));
      const from = ymd(days[0]), to = ymd(days[6]);
      const jobs = S.data.jobs.filter((j) => j.date >= from && j.date <= to).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
      const dist = distribution(jobs.filter((j) => j.status !== 'Cancelled'));
      const idle = S.data.staff.filter((s) => s.active && s.roles.includes('worker') && !dist.some((d) => d.email === s.email));
      return `
        <div class="page-head"><h1 class="page-title">Schedule</h1>
          <div class="row"><button class="btn ghost" data-act="week" data-d="-7" aria-label="Previous week">‹</button>
          <button class="btn ghost" data-act="week" data-d="0">This week</button>
          <button class="btn ghost" data-act="week" data-d="7" aria-label="Next week">›</button>
          <button class="btn" data-act="new-job">+ New job</button></div></div>
        <p class="muted">${esc(days[0].toLocaleDateString(cfg.LOCALE, { day: 'numeric', month: 'long' }))} – ${esc(days[6].toLocaleDateString(cfg.LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }))}${API.DEMO ? '' : ' · every job is also on the “MRB Cleaning Jobs” Google Calendar'}</p>
        <div class="week">${days.map((d) => {
          const ds = ymd(d), list = jobs.filter((j) => j.date === ds);
          return `<div class="day ${ds === today() ? 'is-today' : ''}"><div class="day-head"><strong>${esc(d.toLocaleDateString(cfg.LOCALE, { weekday: 'short' }))}</strong> ${d.getDate()}</div>
            ${list.map((j) => `<button class="job-chip ${statusClass(j.status)}" data-act="open-job" data-id="${esc(j.jobId)}">
              <span class="t">${esc(j.start || '')}${j.end ? '–' + esc(j.end) : ''}</span><span class="c">${esc(j.clientName)}</span>
              <span class="s">${esc(j.service || '')}</span><span class="who-row">${emails(j).map((e) => av(e, staffName(e), 'xs')).join('') || '<em>unassigned</em>'}</span></button>`).join('') || '<span class="none">—</span>'}
            <button class="add-day" data-act="new-job" data-date="${ds}" aria-label="Add job on ${esc(niceDate(ds))}">+</button></div>`;
        }).join('')}</div>
        <div class="grid2">
          <section class="card"><h2>How work is distributed this week</h2>${bars(dist.map((x) => ({ label: x.name, v: x.hours, note: `${x.jobs} jobs · ${x.hours.toFixed(1)} h` })))}
            ${idle.length ? `<p class="muted small">No jobs yet: ${idle.map((s) => esc(s.name)).join(', ')}</p>` : ''}</section>
          <section class="card"><h2>Who is working now</h2>${workingNow().length ? `<ul class="list">${workingNow().map((w) => `<li>${av(w.email, w.name, 'sm')}<div><strong>${esc(w.name)}</strong><small>since ${esc(niceTime(w.timestamp))}${w.jobId ? ' · ' + esc(jobLabel(w.jobId)) : ''}</small></div></li>`).join('')}</ul>` : '<p class="empty">Nobody is clocked in.</p>'}</section>
        </div>`;
    },

    myjobs() {
      const mine = S.data.jobs.filter((j) => emails(j).includes(me().email) && j.status !== 'Cancelled');
      const t = today();
      const now = mine.filter((j) => j.date === t), next = mine.filter((j) => j.date > t).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
      const past = mine.filter((j) => j.date < t).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
      const clock = myClock();
      return `
        <div class="page-head"><h1 class="page-title">My jobs</h1>
          ${Forms.DEFS.service.roles.some((r) => has(r)) ? '<button class="btn ghost" data-act="open-form" data-form="service">Cleaning service report</button>' : ''}</div>
        ${cleanerOnly() ? '' : `<section class="card clock-card ${clock ? 'in' : ''}">
          <div><h2>${clock ? 'You are clocked in' : 'You are clocked out'}</h2>
          <p class="muted">${clock ? 'Since ' + esc(niceTime(clock.timestamp)) + (clock.jobId ? ' · ' + esc(jobLabel(clock.jobId)) : '') : 'Clock in when you arrive at a job. Your location is saved with it.'}</p></div>
          ${clock ? `<button class="btn danger" data-act="clock" data-type="out" data-job="${esc(clock.jobId || '')}">Clock out</button>` : ''}
        </section>`}
        <section class="card"><h2>Today</h2>${jobList(now, false, true)}</section>
        <section class="card"><h2>Coming up</h2>${jobList(next, false, true)}</section>
        ${past.length ? `<section class="card"><h2>Recent</h2>${jobList(past, false, true)}</section>` : ''}`;
    },

    job() {
      const j = S.data.jobs.find((x) => x.jobId === S.jobId);
      if (!j) return '<p class="empty">That job is no longer available.</p>';
      const photos = S.data.photos.filter((p) => p.jobId === j.jobId);
      const signs = S.data.signoffs.filter((s) => s.jobId === j.jobId);
      const assigned = emails(j).includes(me().email);
      const canWork = assigned || has('admin');
      const clock = myClock();
      const hereIn = clock && clock.jobId === j.jobId;
      const usedItems = (S.data.moves || []).filter((m) => m.jobId === j.jobId);
      const workReports = (S.data.reports || []).filter((r) => r.jobId === j.jobId);
      return `
        <button class="link-btn" data-act="nav" data-view="${esc(S.back || defaultView())}">← Back</button>
        <div class="page-head"><div><h1 class="page-title">${esc(j.clientName)}</h1><p class="muted">${esc(j.service || '')} · ${esc(niceDate(j.date))} ${esc(j.start || '')}${j.end ? '–' + esc(j.end) : ''} · <span class="pill ${statusClass(j.status)}">${esc(j.status)}</span></p></div>
          ${has('admin') ? `<button class="btn ghost" data-act="edit-job" data-id="${esc(j.jobId)}">Edit job</button>` : ''}</div>
        <div class="grid2">
          <section class="card"><h2>Details</h2><dl class="dl">
            <dt>Address</dt><dd>${j.address ? `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(j.address)}" target="_blank" rel="noopener">${esc(j.address)}</a>` : '—'}</dd>
            <dt>Staff</dt><dd>${emails(j).map((e) => esc(staffName(e))).join(', ') || 'Unassigned'}</dd>
            ${has('admin') ? `<dt>Price</dt><dd>${money(j.price)}</dd>` : ''}
            <dt>Job ID</dt><dd>${esc(j.jobId)}</dd>
            ${j.notes ? `<dt>Notes</dt><dd>${esc(j.notes)}</dd>` : ''}</dl></section>
          ${canWork ? `<section class="card"><h2>On site</h2>
            <div class="actions">
              ${assigned && !cleanerOnly() ? (hereIn ? `<button class="btn danger" data-act="clock" data-type="out" data-job="${esc(j.jobId)}">Clock out</button>` : `<button class="btn" data-act="clock" data-type="in" data-job="${esc(j.jobId)}" ${clock ? 'disabled title="Clock out of your other job first"' : ''}>Clock in here</button>`) : ''}
              <button class="btn" data-act="photo" data-job="${esc(j.jobId)}">Take photo</button>
              ${j.status !== 'Completed' && !cleanerOnly() ? `<button class="btn ok" data-act="signoff" data-job="${esc(j.jobId)}">Customer sign-off</button>` : ''}
            </div>
            ${assigned && ['Scheduled', 'In progress'].includes(j.status) ? `<button class="btn ok" data-act="submit-work" data-job="${esc(j.jobId)}">Submit work</button>` : ''}
            ${cleanerOnly() ? `<p class="status-line">Status <span class="pill ${{ Completed: 'st-done', Submitted: 'st-prog', 'In progress': 'st-prog', Cancelled: 'warn' }[j.status] || ''}">${esc(j.status)}</span><small class="muted">${{ Scheduled: 'Your Team Leader starts the job.', 'In progress': 'Tap Submit work when you finish.', Submitted: 'Waiting for review.', Completed: 'Reviewed and completed.', Cancelled: '' }[j.status] || ''}</small></p>` : `<div class="status-row">${S.data.statuses.filter((s) => s !== 'Cancelled' || has('admin') || j.status === 'Cancelled').map((s) => AUTO_STATUS.includes(s) || j.status === 'Submitted' || j.status === 'Completed'
              ? `<span class="chip static ${s === j.status ? 'on' : ''}" title="${s === 'Submitted' ? 'Set when the work report is submitted' : s === 'Completed' ? 'Set when the work report is reviewed' : ''}">${esc(s)}</span>`
              : `<button class="chip ${s === j.status ? 'on' : ''}" data-act="status" data-job="${esc(j.jobId)}" data-status="${esc(s)}">${esc(s)}</button>`).join('')}</div>`}
            ${workReports.length ? `<p class="small">${workReports.map((r) => `<a href="#" data-act="open-report" data-id="${esc(r.reportId)}">Work report ${esc(niceDate(r.date))}</a> · ${r.reviewedBy ? 'reviewed by ' + esc(r.reviewedBy) : 'waiting for review'}`).join('<br>')}</p>` : ''}
            ${S.data.inventory.length && !cleanerOnly() ? `<button class="link-btn" data-act="use-stock" data-job="${esc(j.jobId)}">Log supplies used on this job</button>` : ''}
          </section>` : ''}
        </div>
        <section class="card"><h2>Photos (${photos.length})</h2>${photoGrid(photos)}</section>
        <section class="card"><h2>Sign-off</h2>${signoffList(signs)}</section>
        ${usedItems.length ? `<section class="card"><h2>Supplies used</h2><ul class="list">${usedItems.map((m) => `<li><div><strong>${esc(m.item)}</strong><small>${esc(m.change)} · ${esc(m.name)} · ${esc(niceTime(m.timestamp))}</small></div></li>`).join('')}</ul></section>` : ''}`;
    },

    stock() {
      const sites = [...new Set(cfg.SITES.concat(S.data.inventory.map((i) => i.site).filter(Boolean)))];
      if (!S.stockSite || !sites.includes(S.stockSite)) S.stockSite = sites[0];
      const inv = S.data.inventory.filter((i) => (i.site || sites[0]) === S.stockSite).sort((a, b) => (Number(a.qty) <= Number(a.minQty) ? 0 : 1) - (Number(b.qty) <= Number(b.minQty) ? 0 : 1) || a.item.localeCompare(b.item));
      const isLow = (i) => Number(i.qty) <= Number(i.minQty);
      const low = inv.filter((i) => isLow(i) || i.flagged);
      const canFlag = has('restocker', 'worker', 'teamleader', 'admin');
      const flagBtn = (i) => canFlag ? `<button class="btn sm ghost flag-btn ${i.flagged ? 'on' : ''}" data-act="flag" data-id="${esc(i.itemId)}" title="${i.flagged ? 'Clear the low-stock flag' : 'Flag as running low'}">${i.flagged ? '⚑ Flagged' : '⚑ Flag low'}</button>` : '';
      const siteMoves = (S.data.moves || []).filter((m) => (m.site || (S.data.inventory.find((x) => x.itemId === m.itemId) || {}).site || S.stockSite) === S.stockSite);
      const moveLine = (m) => {
        const n = Number(m.change);
        const what = !n ? (m.reason || 'Flag') : n > 0 ? `<span class="pos">+${esc(n)}</span> added` : `<span class="neg">${esc(n)}</span> used`;
        return `<li><div><strong>${esc(m.item)}</strong><small>${what} by <b>${esc(m.name)}</b> · ${esc(niceTime(m.timestamp))}${n && m.reason && !/^(Restock|Used|Used on job)$/.test(m.reason) ? ' · ' + esc(m.reason) : ''}${m.jobId ? ' · ' + esc(jobLabel(m.jobId)) : ''}</small></div></li>`;
      };
      return `
        <div class="page-head"><h1 class="page-title">Stock</h1><div class="row">
          ${has('teamleader', 'restocker', 'admin') ? '<button class="btn ghost" data-act="open-form" data-form="stock">Stock count</button>' : ''}
          <button class="btn ghost" data-act="stock-history">Stock history</button>
          ${has('restocker') ? '<button class="btn" data-act="edit-item">+ New item</button>' : ''}</div></div>
        <div class="row site-tabs">${sites.map((s) => `<button class="chip ${s === S.stockSite ? 'on' : ''}" data-act="stock-site" data-site="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        <div class="kpis">${kpi('Items', inv.length, '')}${kpi('Low', low.length, '', low.length ? 'warn' : '')}${kpi('Last count', (() => { const r = lastReport(S.stockSite, (x) => x.type === 'stock'); return r ? niceDate(r.date) : '—'; })(), (() => { const r = lastReport(S.stockSite, (x) => x.type === 'stock'); return r ? r.name : ''; })())}</div>
        ${low.length ? `<section class="card warn-card"><h2>Restock</h2><ul class="list">${low.map((i) => `<li><div class="grow"><strong>${esc(i.item)}</strong>${levelBar(i)}${i.flagged ? `<small class="flag-note">⚑ ${esc(i.flaggedBy || 'Flagged')}${i.flaggedAt ? ' · ' + esc(niceTime(i.flaggedAt)) : ''}</small>` : ''}</div><div class="row-actions">${flagBtn(i)}${has('restocker') ? `<button class="btn sm" data-act="restock" data-id="${esc(i.itemId)}">Restock</button>` : ''}</div></li>`).join('')}</ul></section>` : ''}
        <section class="card"><h2>All supplies</h2><div class="table-wrap"><table><thead><tr><th>Item</th><th>Category</th><th>Level</th><th></th></tr></thead><tbody>
          ${inv.map((i) => `<tr class="${isLow(i) || i.flagged ? 'low' : ''}"><td><strong>${esc(i.item)}</strong>${i.supplier ? `<small class="muted block">${esc(i.supplier)}</small>` : ''}</td><td>${esc(i.category)}</td>
            <td class="lvl-cell">${levelBar(i)}</td>
            <td class="row-actions"><button class="btn sm ghost" data-act="use" data-id="${esc(i.itemId)}" aria-label="Use one ${esc(i.item)}">−1</button>${flagBtn(i)}${has('restocker') ? `<button class="btn sm" data-act="restock" data-id="${esc(i.itemId)}">Restock</button><button class="btn sm ghost" data-act="edit-item" data-id="${esc(i.itemId)}">Edit</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No items yet.</td></tr>'}
        </tbody></table></div></section>
        <section class="card"><h2>Recent changes</h2>${siteMoves.length ? `<ul class="list">${siteMoves.slice(S.allMoves ? 0 : -15).reverse().map(moveLine).join('')}</ul>${siteMoves.length > 15 ? `<button class="link-btn" data-act="all-moves">${S.allMoves ? 'Show less' : 'Show all ' + siteMoves.length}</button>` : ''}` : '<p class="empty">Nothing added or used yet.</p>'}<p><button class="btn ghost" data-act="stock-history">Full stock history</button></p></section>`;
    },

    sales() {
      const s = S.data.sales.slice().sort((a, b) => b.date.localeCompare(a.date));
      const wk = ymd(monday(new Date())), mo = today().slice(0, 7) + '-01';
      const sum = (arr) => arr.reduce((a, x) => a + Number(x.amount), 0);
      const unpaid = s.filter((x) => x.status !== 'Paid');
      const doneNoSale = S.data.jobs.filter((j) => j.status === 'Completed' && !s.some((x) => x.jobId === j.jobId));
      return `
        <div class="page-head"><h1 class="page-title">Sales</h1><button class="btn" data-act="edit-sale">+ New sale</button></div>
        <div class="kpis">${kpi('This week', money(sum(s.filter((x) => x.date >= wk))), '')}${kpi('This month', money(sum(s.filter((x) => x.date >= mo))), '')}${kpi('Unpaid', money(sum(unpaid)), `${unpaid.length} open`, unpaid.length ? 'warn' : '')}${kpi('Avg. job value', money(s.length ? sum(s) / s.length : 0), `${s.length} sales`)}</div>
        ${doneNoSale.length ? `<section class="card warn-card"><h2>Completed jobs not invoiced</h2><ul class="list">${doneNoSale.map((j) => `<li><div><strong>${esc(j.clientName)}</strong><small>${esc(j.service)} · ${esc(niceDate(j.date))} · ${money(j.price)}</small></div><button class="btn sm" data-act="edit-sale" data-job="${esc(j.jobId)}">Record sale</button></li>`).join('')}</ul></section>` : ''}
        <section class="card"><h2>All sales</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Client</th><th>For</th><th>Method</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody>
          ${s.map((x) => `<tr><td>${esc(niceDate(x.date))}</td><td>${esc(x.clientName)}</td><td>${esc(x.description)}</td><td>${esc(x.method)}</td><td class="num">${money(x.amount)}</td>
            <td><span class="pill ${x.status === 'Paid' ? 'st-done' : 'warn'}">${esc(x.status)}</span></td>
            <td class="row-actions">${x.status !== 'Paid' ? `<button class="btn sm" data-act="mark-paid" data-id="${esc(x.saleId)}">Mark paid</button>` : ''}<button class="btn sm ghost" data-act="edit-sale" data-id="${esc(x.saleId)}">Edit</button></td></tr>`).join('') || '<tr><td colspan="7" class="empty">No sales yet.</td></tr>'}
        </tbody></table></div></section>`;
    },

    records() {
      return `
        <h1 class="page-title">Photos &amp; sign-offs</h1>
        <p class="muted">Every photo carries its address, GPS, time and staff in the image, plus a SHA-256 fingerprint. Every sign-off records the signer, the location and the device used${API.DEMO ? '' : ', and creates a Google Docs job report'}.</p>
        <section class="card"><h2>Sign-offs (${S.data.signoffs.length})</h2>${signoffList(S.data.signoffs.slice().reverse(), true)}</section>
        <section class="card"><h2>Photos (${S.data.photos.length})</h2>${photoGrid(S.data.photos.slice().reverse(), true)}</section>`;
    },

    team() {
      const staff = S.data.staff.slice().sort((a, b) => (b.active - a.active) || a.name.localeCompare(b.name));
      const wk = ymd(monday(new Date())), wkEnd = ymd(addDays(monday(new Date()), 6));
      const dist = distribution(S.data.jobs.filter((j) => j.date >= wk && j.date <= wkEnd && j.status !== 'Cancelled'));
      const working = workingNow();
      return `
        <div class="page-head"><h1 class="page-title">Team</h1><button class="btn" data-act="edit-staff">+ Add staff</button></div>
        <p class="muted">Staff sign in with the Google account listed here. Their roles decide which dashboards they see.</p>
        <section class="card"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Google account</th><th>Roles</th><th>This week</th><th>Status</th><th></th></tr></thead><tbody>
          ${staff.map((s) => { const d = dist.find((x) => x.email === s.email); const w = working.find((x) => x.email === s.email);
            return `<tr class="${s.active ? '' : 'inactive'}"><td>${av(s.email, s.name, 'xs')} <strong>${esc(s.name)}</strong></td><td>${esc(s.email)}</td>
            <td>${s.roles.map((r) => `<span class="pill role">${esc(roleLabel(r))}</span>`).join(' ')}</td><td>${d ? `${d.jobs} jobs · ${d.hours.toFixed(1)} h` : '—'}</td>
            <td>${!s.active ? '<span class="pill">Inactive</span>' : w ? '<span class="pill st-prog">Working</span>' : '<span class="pill">Off</span>'}</td>
            <td class="row-actions">${s.active && !s.roles.includes('superadmin') ? `<button class="btn sm ghost" data-act="preview-role" data-key="${esc('p|' + s.email)}">Preview</button>` : ''}<button class="btn sm ghost" data-act="edit-staff" data-email="${esc(s.email)}">Edit</button></td></tr>`; }).join('')}
        </tbody></table></div></section>
        <section class="card"><h2>What each role can do</h2>
          <p class="small muted">A person can have several roles; they then see every page and form those roles allow, combined. Use <strong>Preview as…</strong> at the top, or Preview on a person above, to see exactly what someone sees.</p>
          <div class="table-wrap"><table class="roles-t"><thead><tr><th>Role</th><th>What they do</th><th>Forms they fill in</th><th>Pages</th><th></th></tr></thead><tbody>
          ${API.ROLES.map((r) => {
            const forms = Object.values(Forms.DEFS).filter((d) => d.roles.includes(r) || r === 'superadmin' || r === 'executive').map((d) => d.title);
            const pages = TABS.filter((t) => roleSees(r, t)).map((t) => t.label);
            return `<tr><td><strong>${esc(roleLabel(r))}</strong></td><td>${esc(ROLE_INFO[r].desc)}</td><td>${esc(forms.join(', ') || '—')}</td><td>${esc(pages.join(', '))}</td>
              <td>${r !== 'superadmin' ? `<button class="btn sm ghost" data-act="preview-role" data-key="${esc('r|' + r)}">Preview</button>` : ''}</td></tr>`;
          }).join('')}</tbody></table></div></section>`;
    },
  };

  /* ------------------------------------------------------- site reports */
  function urgentReports() {
    const since = ymd(addDays(new Date(), -2));
    return S.data.reports.filter((r) => r.urgent && r.date >= since);
  }
  function lastReport(site, pred) {
    return S.data.reports.filter((r) => r.site === site && pred(r)).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)))[0];
  }
  function siteStatusTable() {
    const t = today();
    const cell = (r, okText) => r ? `<button class="link-btn" data-act="open-report" data-id="${esc(r.reportId)}">${r.urgent ? '⚠ ' : r.issues ? '• ' : '✓ '}${esc(okText(r))}</button>` : '<span class="pill warn">Not done</span>';
    return `<div class="table-wrap"><table><thead><tr><th>Site</th><th>Opening check</th><th>Closing inspection</th><th>Shift report</th><th>Client report</th><th>Last stock count</th></tr></thead><tbody>
      ${cfg.SITES.map((s) => {
        const open = lastReport(s, (r) => r.type === 'inspection' && r.title === 'Opening Check' && r.date === t);
        const close = lastReport(s, (r) => r.type === 'inspection' && r.title === 'Closing Inspection' && r.date === t);
        const shift = lastReport(s, (r) => r.type === 'shift' && r.date === t);
        const client = lastReport(s, (r) => r.type === 'client' && r.date === t);
        const stock = lastReport(s, (r) => r.type === 'stock');
        return `<tr><td><strong>${esc(s)}</strong></td><td>${cell(open, (r) => r.name.split(' ')[0] + ' · ' + niceTime(r.timestamp).split(', ').pop())}</td>
          <td>${cell(close, (r) => r.issues ? r.issues + ' issue' + (r.issues > 1 ? 's' : '') : 'All done')}</td>
          <td>${cell(shift, (r) => r.name.split(' ')[0] + ' · ' + reviewState(r))}</td>
          <td>${cell(client, (r) => reviewState(r))}</td>
          <td>${stock ? cell(stock, (r) => niceDate(r.date)) : '<span class="pill">None yet</span>'}</td></tr>`;
      }).join('')}</tbody></table></div>`;
  }
  function reviewState(r) {
    if (r.status === 'Sent' || r.sentAt) return 'Sent';
    if (r.reviewedBy) return 'Reviewed';
    return ['shift', 'client', 'service'].includes(r.type) ? 'Awaiting review' : 'Submitted';
  }
  function reviewQueue() {
    if (!canReview()) return [];
    return S.data.reports.filter((r) => needsReview(r) && (isTop() || r.email !== me().email))
      .sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  }
  function toSend() {
    if (!canReview()) return [];
    return S.data.reports.filter((r) => CLIENT_FACING.includes(r.type) && r.reviewedBy && !r.sentAt);
  }
  function reviewCard() {
    const q = reviewQueue(), s = toSend();
    if (!canReview()) return '';
    return `<section class="card ${q.length ? 'warn-card' : ''}"><h2>Waiting for your review (${q.length})</h2>
      ${q.length ? reportList(q) : '<p class="empty">Nothing waiting.</p>'}
      ${s.length ? `<h3 class="rsec">Reviewed, ready to send to the client (${s.length})</h3>${reportList(s)}` : ''}</section>`;
  }
  function reportList(list) {
    if (!list.length) return '<p class="empty">No reports yet.</p>';
    return `<ul class="list">${list.map((r) => `<li><span class="avatar sm ${r.urgent ? 'bad' : r.issues ? 'warn' : 'ok'}">${r.urgent ? '!' : r.issues ? r.issues : '✓'}</span>
      <div><button class="link-btn strong" data-act="open-report" data-id="${esc(r.reportId)}">${esc(r.title)} · ${esc(r.site)}</button>
      <span class="pill ${{ Sent: 'st-done', Reviewed: 'st-prog', 'Awaiting review': 'warn' }[reviewState(r)] || ''}">${esc(reviewState(r))}</span>
      <small>${esc(niceDate(r.date))} · ${esc(r.name)}${r.reviewedBy ? ' · reviewed by ' + esc(r.reviewedBy) : ''}${r.pdfUrl ? ` · <a href="${esc(r.pdfUrl)}" target="_blank" rel="noopener">PDF</a>` : ''}${r.docUrl ? ` · <a href="${esc(r.docUrl)}" target="_blank" rel="noopener">Google Doc</a>` : ''}</small>
      <small class="muted">${esc(r.summary)}</small></div></li>`).join('')}</ul>`;
  }
  function valueHtml(f, v) {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '<span class="muted">—</span>';
    const photoLink = (p) => p && p.fileId ? `<a href="https://drive.google.com/file/d/${esc(p.fileId)}/view" target="_blank" rel="noopener">photo</a>` : (p ? 'photo' : '');
    switch (f.type) {
      case 'checklist': return `<ul class="mini">${v.map((x) => `<li class="${/Not completed|Issue/.test(x.value) ? 'neg' : ''}">${esc(x.item)}: <strong>${esc(x.value)}</strong>${x.note ? ' — ' + esc(x.note) : ''}</li>`).join('')}</ul>`;
      case 'counts': return `<ul class="mini cols">${v.map((x) => `<li>${esc(x.item)}: <strong>${x.qty === '' ? '—' : esc(x.qty)}</strong></li>`).join('')}</ul>`;
      case 'table': return `<ul class="mini vrows">${v.map((r) => `<li>${f.columns.filter((c) => String(r[c.id] || '').trim()).map((c) => `<span><small>${esc(c.label)}</small> ${esc(r[c.id])}</span>`).join('')}</li>`).join('')}</ul>`;
      case 'photolog': return `<ul class="mini">${v.map((p, i) => `<li>${photoLink(p) || 'Photo ' + (i + 1)} · ${esc([p.time, p.location, p.description, p.related].filter(Boolean).join(' · '))}</li>`).join('')}</ul>`;
      case 'selfie': return photoLink(v) || 'Taken';
      case 'handover': return esc(v);
      case 'photos': return `${v.length} photo${v.length > 1 ? 's' : ''}: ${v.map(photoLink).join(', ')}`;
      case 'pairs': return v.map((p, i) => `Pair ${i + 1}${p.location ? ' · ' + esc(p.location) : ''}: before ${photoLink(p.before) || '—'}, after ${photoLink(p.after) || '—'}. ${esc(p.left)} → ${esc(p.right)}`).join('<br>');
      case 'checks': return esc(v.join(', '));
      case 'declaration': return v ? '☑ Confirmed' : '☐ Not confirmed';
      case 'signature': return v ? 'Signed' : '—';
      default: return esc(v);
    }
  }
  // One field that can't be shown must not stop the whole report from opening.
  function safeValue(f, v) {
    try { return valueHtml(f, v); } catch (e) { console.error('Field ' + f.id, e); return `<span class="muted">${esc(typeof v === 'string' ? v : JSON.stringify(v) || '—')}</span>`; }
  }
  function openReport(id) {
    const r = S.data.reports.find((x) => x.reportId === id);
    if (!r) return;
    const def = Forms.DEFS[r.type];
    const d = r.data || {};
    const body = def ? def.sections.map((s) => {
      const fields = s.fields.filter((f) => d[f.id] !== undefined);
      if (!fields.length) return '';
      return `<h3 class="rsec">${esc(s.title)}</h3><dl class="dl">${fields.map((f) => `<dt>${esc(f.label || (f.type === 'declaration' ? 'Declaration' : f.type === 'counts' ? 'Quantities' : ''))}</dt><dd>${safeValue(f, d[f.id])}</dd>`).join('')}</dl>`;
    }).join('') : '';
    const own = r.email === me().email;
    const mayReview = canReview() && (isTop() || !own);
    const clientFacing = CLIENT_FACING.includes(r.type);
    const review = `<section class="review-box"><h3>${clientFacing ? 'Report Review' : 'Manager Review'}</h3><dl class="dl">
        <dt>Prepared by</dt><dd>${esc(r.name)} · ${esc(niceTime(r.timestamp))}</dd>
        <dt>Reviewed by</dt><dd>${r.reviewedBy ? `${esc(r.reviewedBy)} · ${esc(niceTime(r.reviewedAt))}` : '<span class="pill warn">Not reviewed yet</span>'}</dd>
        ${r.reviewedBy ? `<dt>Follow up closed</dt><dd>${esc(r.followUpClosed || '—')}${r.closeOutRef ? ' · ref ' + esc(r.closeOutRef) : ''}</dd>${r.reviewNote ? `<dt>Review note</dt><dd>${esc(r.reviewNote)}</dd>` : ''}` : ''}
        ${clientFacing ? `<dt>Date sent</dt><dd>${r.sentAt ? `${esc(niceTime(r.sentAt))} by ${esc(r.sentBy)}${r.sentTo ? ' to ' + esc(r.sentTo) : ''}` : '<span class="muted">Not sent</span>'}</dd>` : ''}</dl>
      <div class="actions">
        ${mayReview && !r.reviewedBy ? `<button class="btn ok" data-act="review-report" data-id="${esc(r.reportId)}">Review this report</button>` : ''}
        ${canReview() && clientFacing && r.reviewedBy && !r.sentAt ? `<button class="btn" data-act="send-report" data-id="${esc(r.reportId)}">Send to client</button>` : ''}
        ${canReview() && own && !isTop() && !r.reviewedBy ? '<small class="muted">Waiting for another reviewer.</small>' : ''}
      </div></section>`;
    modal(`${r.title} · ${r.site}`, `<p><strong>${esc(niceDate(r.date))}</strong> · ${esc(r.name)} · submitted ${esc(niceTime(r.timestamp))}${r.urgent ? ' · <span class="pill warn">Urgent</span>' : ''} · <span class="pill">${esc(reviewState(r))}</span></p>
      <p>${esc(r.summary)}</p>
      ${r.pdfUrl || r.docUrl ? `<p class="row">${r.pdfUrl ? `<a class="btn" href="${esc(r.pdfUrl)}" target="_blank" rel="noopener">Open PDF</a>` : ''}${r.docUrl ? `<a class="btn ghost" href="${esc(r.docUrl)}" target="_blank" rel="noopener">Open Google Doc</a>` : ''}</p>` : ''}
      ${review}
      ${(() => { try { return reportGallery(r); } catch (e) { console.error(e); return ''; } })()}
      ${body || '<p class="muted">Sample report (no details in demo data).</p>'}
      ${r.address ? `<p class="small muted">Submitted at ${esc(r.address)} (${esc(r.lat)}, ${esc(r.lng)})</p>` : ''}`, { wide: true });
  }
  // Thumbnails of every photo taken for a report (tap to open it full size).
  function reportGallery(r) {
    const list = (S.data.photos || []).filter((p) => p.jobId === r.reportId);
    if (!list.length) return '';
    const src = (p) => p.preview || (p.fileId ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.fileId)}&sz=w400` : '');
    const href = (p) => p.fileId ? `https://drive.google.com/file/d/${encodeURIComponent(p.fileId)}/view` : (p.preview || '#');
    const label = (p) => ({ before: 'Before', after: 'After', selfie: 'Sign-off selfie', extra: 'Additional', issue: 'Issue', closing: 'Closing', stock: 'Stock' }[p.kind] || p.kind || 'Photo');
    return `<h3 class="rsec">All photos (${list.length})</h3><div class="gallery">${list.map((p) => `<a class="gal-item" href="${esc(href(p))}" target="_blank" rel="noopener"><img src="${esc(src(p))}" alt="${esc(label(p))}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'gal-missing',textContent:'Open photo'}))"><span>${esc(label(p))} · ${esc(niceTime(p.timestamp))}</span></a>`).join('')}</div>`;
  }
  function reviewForm(id) {
    const r = S.data.reports.find((x) => x.reportId === id);
    if (!r) return;
    const m = modal('Review · ' + r.title, `<form class="form">
      <p class="muted">${esc(r.site)} · ${esc(niceDate(r.date))} · prepared by ${esc(r.name)}</p>
      <fieldset class="opts"><legend>Follow up closed</legend><div class="opt-row">${['Yes', 'No', 'Not applicable'].map((o, i) => `<label class="opt"><input type="radio" name="followUpClosed" value="${o}" ${i === (r.issues ? 1 : 2) ? 'checked' : ''}><span>${o}</span></label>`).join('')}</div></fieldset>
      <label>Close out reference<input name="closeOutRef" placeholder="Optional, e.g. work order or email reference"></label>
      <label>Review note<textarea name="note" rows="3" placeholder="Optional comments for the supervisor"></textarea></label>
      <p class="small muted">Saves your name and the review date on the report${API.DEMO ? '' : ' and adds a Manager Review block to its Google Doc'}.</p>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn ok">Save review</button></div></form>`);
    m.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const d = formData(e.target);
      run('Saving review…', async () => {
        const rec = await API.call('reviewReport', { reportId: id, followUpClosed: d.followUpClosed, closeOutRef: d.closeOutRef, note: d.note });
        Object.assign(r, rec);
        if (r.jobId) { const jb = S.data.jobs.find((x) => x.jobId === r.jobId); if (jb) jb.status = 'Completed'; }
        closeModal(); render(); toast('Review saved'); openReport(id);
      });
    });
  }
  function sendForm(id) {
    const r = S.data.reports.find((x) => x.reportId === id);
    if (!r) return;
    const client = (S.data.clients || []).find((c) => c.name === r.site);
    const to = (r.data && r.data.clientEmail) || (client ? client.email : '') || '';
    const msg = `Hello,\n\nPlease find attached the ${r.title} for ${r.site} on ${niceDate(r.date)}.`;
    const m = modal('Send to client', `<form class="form">
      <p class="muted">${esc(r.title)} · ${esc(r.site)} · ${esc(niceDate(r.date))}</p>
      <label>To<input name="to" type="email" multiple required value="${esc(to)}" placeholder="client@example.com" autocomplete="off"></label>
      <label>Cc<input name="cc" type="email" multiple placeholder="Optional" autocomplete="off"></label>
      <label>Message<textarea name="message" rows="4">${esc(msg)}</textarea></label>
      <p class="small attach">📎 PDF report attached${r.pdfUrl ? ` · <a href="${esc(r.pdfUrl)}" target="_blank" rel="noopener">Preview</a>` : ''}</p>
      <label class="check"><input type="checkbox" name="askFeedback" checked> Add "Rate our service" link</label>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button>
        <button type="button" class="btn ghost" data-act="mark-sent" data-id="${esc(id)}">Sent another way</button><button class="btn ok">Send email</button></div></form>`);
    m.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const F = e.target;
      const d = { reportId: id, to: F.to.value, cc: F.cc.value, message: F.message.value, askFeedback: F.askFeedback.checked };
      if (!d.to.trim()) return toast('Enter the client\'s email.', true);
      run('Sending…', async () => {
        const res = await API.call('sendReport', d);
        Object.assign(r, res.report);
        if (res.feedback) (S.data.feedback = S.data.feedback || []).push(res.feedback);
        closeModal(); render(); toast('Report emailed to ' + d.to); openReport(id);
      });
    });
  }
  function markSentOnly(id) {
    const r = S.data.reports.find((x) => x.reportId === id);
    const to = ($('[name=to]') || {}).value || '';
    run('Saving…', async () => {
      const rec = await API.call('markReportSent', { reportId: id, sentTo: to });
      Object.assign(r, rec);
      closeModal(); render(); toast('Marked as sent'); openReport(id);
    });
  }
  function openForm(type, preset, job) {
    Forms.open(type, {
      me: me(), modal, closeModal, toast, run,
      jobId: job ? job.jobId : '',
      prefill: job ? { site: job.clientName, service: job.service } : null,
      preset: preset && type === 'inspection' ? { inspectionType: preset } : null,
      title: preset && type === 'inspection' ? Forms.DEFS.inspection.title + (preset === 'Pre-start' ? ' · Start of Shift' : ' · End of Shift') : null,
      onShiftNames: () => workingNow().map((w) => w.name),
      isAdmin: has('admin'),
      handoverNames,
      handoverFor: (site) => (S.data.settings || {})['handover:' + site] || '',
      staffNames: () => S.data.staff.filter((s) => s.active).map((s) => s.name),
      fieldStaffNames: () => S.data.staff.filter((s) => s.active && s.roles.some((r) => ['worker', 'teamleader', 'admin', 'restocker'].includes(r))).map((s) => s.name),
      teamLeaderNames: () => S.data.staff.filter((s) => s.active && s.roles.some((r) => r === 'teamleader' || r === 'admin')).map((s) => s.name).sort(),
      sitesAndClients: () => [...new Set(cfg.SITES.concat(S.data.clients.map((c) => c.name)))],
      inventory: () => S.data.inventory,
      reports: () => S.data.reports,
      attendance: () => {
        const t = today(), by = {};
        S.data.timelog.filter((l) => String(l.timestamp).slice(0, 10) === t || ymd(new Date(l.timestamp)) === t)
          .sort((a, b) => a.timestamp.localeCompare(b.timestamp)).forEach((l) => {
            const hm = new Date(l.timestamp).toTimeString().slice(0, 5);
            by[l.email] = by[l.email] || { name: l.name, area: '', rostered: '', in: '', break: '', out: '' };
            if (l.type === 'in' && !by[l.email].in) by[l.email].in = hm;
            if (l.type === 'out') by[l.email].out = hm;
          });
        const rows = Object.values(by);
        return rows.length ? rows : [{}];
      },
      addPhoto: (rec) => S.data.photos.push(rec),
      onSubmitted: (rec) => {
        S.data.reports.push(rec);
        if (rec.jobId) { const jb = S.data.jobs.find((x) => x.jobId === rec.jobId); if (jb) jb.status = 'Submitted'; }
        if (rec.type === 'stock') startSession(); // reload stock levels from the server
        else render();
        toast(`${rec.title} submitted`);
        if (rec.docUrl) modal('Report saved', `<p>The report was saved as a Google Doc and a PDF.</p><p class="row">${rec.pdfUrl ? `<a class="btn" href="${esc(rec.pdfUrl)}" target="_blank" rel="noopener">Open PDF</a>` : ''}<a class="btn ghost" href="${esc(rec.docUrl)}" target="_blank" rel="noopener">Open Google Doc</a></p>`);
      },
    });
  }

  /* --------------------------------------------------- view components */
  function kpi(label, value, sub, cls) { return `<div class="kpi ${cls || ''}"><span class="kpi-label">${esc(label)}</span><span class="kpi-value">${esc(value)}</span><span class="kpi-sub">${esc(sub || '')}</span></div>`; }
  function bars(items) {
    if (!items.length || !items.some((i) => i.v > 0)) return '<p class="empty">Nothing to show yet.</p>';
    const max = Math.max(...items.map((i) => i.v)) || 1;
    return `<div class="bars">${items.map((i) => `<div class="bar-row"><span class="bar-label">${esc(i.label)}</span><span class="bar-track"><span class="bar-fill" style="width:${Math.max(2, (i.v / max) * 100)}%"></span></span><span class="bar-note">${esc(i.note)}</span></div>`).join('')}</div>`;
  }
  function jobList(jobs, showStaff, big) {
    if (!jobs.length) return '<p class="empty">No jobs.</p>';
    return `<ul class="list jobs">${jobs.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).map((j) => `<li><button class="job-row ${big ? 'big' : ''}" data-act="open-job" data-id="${esc(j.jobId)}">
      <span class="time">${j.date !== today() ? esc(niceDate(j.date)) + '<br>' : ''}${esc(j.start || '')}${j.end ? '–' + esc(j.end) : ''}</span>
      <span class="what"><strong>${esc(j.clientName)}</strong><small>${esc(j.service || '')}${j.address ? ' · ' + esc(j.address) : ''}</small>${showStaff ? `<small class="muted">${emails(j).map((e) => esc(staffName(e))).join(', ') || 'unassigned'}</small>` : ''}</span>
      <span class="pill ${statusClass(j.status)}">${esc(j.status)}</span></button></li>`).join('')}</ul>`;
  }
  function photoGrid(photos, withJob) {
    if (!photos.length) return '<p class="empty">No photos yet.</p>';
    return `<div class="photos">${photos.map((p) => `<figure class="photo">
      ${p.preview ? `<img src="${p.preview}" alt="Geotagged photo for ${esc(jobLabel(p.jobId))}">` : `<div class="ph">📷</div>`}
      <figcaption><strong>${esc(niceTime(p.timestamp))}</strong> · ${esc(p.name)}${withJob ? '<br>' + esc(jobLabel(p.jobId)) : ''}<br><span class="muted">${esc(p.address || '')} (${esc(p.lat)}, ${esc(p.lng)} ±${esc(p.accuracy)} m)</span>
      ${p.caption ? `<br>${esc(p.caption)}` : ''}<br><code title="SHA-256">${esc(String(p.sha256).slice(0, 16))}…</code>${p.hashMatches === false ? ' <span class="pill warn">hash mismatch</span>' : ''}
      ${p.driveUrl ? `<br><a href="${esc(p.driveUrl)}" target="_blank" rel="noopener">Open in Drive</a>` : ''}</figcaption></figure>`).join('')}</div>`;
  }
  function signoffList(list, withJob) {
    if (!list.length) return '<p class="empty">No sign-offs yet.</p>';
    return `<ul class="list">${list.map((s) => `<li><span class="avatar sm ok">✓</span><div><strong>${esc(s.signerName)}</strong> <small class="inline">(${esc(s.signerRole)})</small>${withJob ? ` · <a href="#" data-act="open-job" data-id="${esc(s.jobId)}">${esc(jobLabel(s.jobId))}</a>` : ''}
      <small>${esc(niceTime(s.timestamp))} · with ${esc(s.staffName)}${s.rating ? ' · ' + '★'.repeat(Number(s.rating)) : ''}</small>
      <small class="muted">${esc(s.address || '')} (${esc(s.lat)}, ${esc(s.lng)})${s.deviceSummary ? ' · ' + esc(s.deviceSummary) : ''}</small>
      ${s.comments ? `<small>“${esc(s.comments)}”</small>` : ''}
      <small>${s.reportDocUrl ? `<a href="${esc(s.reportDocUrl)}" target="_blank" rel="noopener">Job report (Google Doc)</a> · ` : ''}${s.signatureUrl ? `<a href="${esc(s.signatureUrl)}" target="_blank" rel="noopener">Signature</a> · ` : ''}<code title="SHA-256">${esc(String(s.sha256).slice(0, 16))}…</code></small></div></li>`).join('')}</ul>`;
  }
  function jobLabel(id) { const j = S.data.jobs.find((x) => x.jobId === id); return j ? `${j.clientName} (${niceDate(j.date)})` : id; }
  function distribution(jobs) {
    const m = {};
    jobs.forEach((j) => emails(j).forEach((e) => { m[e] = m[e] || { email: e, name: staffName(e), jobs: 0, hours: 0 }; m[e].jobs++; m[e].hours += hoursOf(j); }));
    return Object.values(m).sort((a, b) => b.hours - a.hours);
  }
  function workingNow() {
    const last = {};
    S.data.timelog.slice().sort((a, b) => a.timestamp.localeCompare(b.timestamp)).forEach((t) => { last[t.email] = t; });
    return Object.values(last).filter((t) => t.type === 'in' && Date.now() - new Date(t.timestamp) < 16 * 3600e3);
  }
  function myClock() { return workingNow().find((t) => t.email === me().email) || null; }

  /* --------------------------------------------------------- forms */
  function jobForm(j) {
    j = j || {};
    const staff = S.data.staff.filter((s) => s.active).sort((a, b) => (b.roles.includes('worker') - a.roles.includes('worker')) || a.name.localeCompare(b.name));
    const sel = emails(j);
    const m = modal(j.jobId ? 'Edit job' : 'New job', `<form data-form="job" class="form">
      <input type="hidden" name="jobId" value="${esc(j.jobId || '')}">
      <label>Client<select name="clientId" data-act-change="client-pick"><option value="">+ New client…</option>${S.data.clients.map((c) => `<option value="${esc(c.clientId)}" ${c.clientId === j.clientId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <div class="new-client ${j.clientId ? 'hide' : ''}"><label>Client name<input name="clientName" value="${esc(j.clientName || '')}" required></label><label>Client phone<input name="clientPhone" type="tel"></label></div>
      <label>Address<input name="address" value="${esc(j.address || '')}" placeholder="Street, suburb"></label>
      <div class="cols3"><label>Date<input type="date" name="date" value="${esc(j.date || today())}" required></label><label>Start<input type="time" name="start" value="${esc(j.start || '09:00')}"></label><label>End<input type="time" name="end" value="${esc(j.end || '12:00')}"></label></div>
      <div class="cols2"><label>Service<select name="service">${cfg.SERVICES.map((s) => `<option ${s === j.service ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label><label>Price (${esc(cfg.CURRENCY)})<input type="number" name="price" min="0" step="1" value="${esc(j.price || '')}"></label></div>
      <fieldset><legend>Assign staff</legend><div class="checks">${staff.map((s) => `<label class="check"><input type="checkbox" name="assignedEmails" value="${esc(s.email)}" ${sel.includes(s.email) ? 'checked' : ''}><span>${esc(s.name)}<small>${esc(s.roles.join(', '))}</small></span></label>`).join('')}</div></fieldset>
      ${j.jobId ? `<label>Status<select name="status">${S.data.statuses.map((s) => `<option ${s === j.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>` : ''}
      <label>Notes<textarea name="notes" rows="2">${esc(j.notes || '')}</textarea></label>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn">Save job</button></div></form>`, { wide: true });
    const pick = m.querySelector('[name=clientId]');
    pick.addEventListener('change', () => {
      const c = S.data.clients.find((x) => x.clientId === pick.value);
      m.querySelector('.new-client').classList.toggle('hide', !!c);
      if (c) { m.querySelector('[name=clientName]').value = c.name; if (!m.querySelector('[name=address]').value) m.querySelector('[name=address]').value = c.address || ''; }
      else m.querySelector('[name=clientName]').value = '';
    });
  }

  function itemForm(it) {
    it = it || {};
    modal(it.itemId ? 'Edit item' : 'New item', `<form data-form="item" class="form"><input type="hidden" name="itemId" value="${esc(it.itemId || '')}">
      <div class="cols2"><label>Item<input name="item" value="${esc(it.item || '')}" required></label>
      <label>Site<select name="site">${[...new Set(cfg.SITES.concat(it.site ? [it.site] : []))].map((s) => `<option ${s === (it.site || S.stockSite) ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label></div>
      <div class="cols2"><label>Category<input name="category" value="${esc(it.category || '')}" list="cats"></label><label>Unit<input name="unit" value="${esc(it.unit || 'unit')}" placeholder="bottle, pack, box"></label></div>
      <datalist id="cats">${[...new Set(S.data.inventory.map((i) => i.category).filter(Boolean))].map((c) => `<option>${esc(c)}</option>`).join('')}</datalist>
      <div class="cols2"><label>In stock now<input type="number" name="qty" value="${esc(it.qty ?? 0)}" ${it.itemId ? 'readonly title="Use Restock or −1 to change stock, so every change is logged"' : ''}></label><label>Reorder when at or below<input type="number" name="minQty" value="${esc(it.minQty ?? 0)}"></label></div>
      <div class="cols2"><label>Kept at<input name="location" value="${esc(it.location || '')}" placeholder="Van 1, store room"></label><label>Supplier<input name="supplier" value="${esc(it.supplier || '')}"></label></div>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn">Save item</button></div></form>`);
  }

  function moveForm(it, sign, jobId) {
    const title = sign > 0 ? `Restock ${it ? it.item : ''}` : 'Log supplies used';
    modal(title, `<form data-form="move" class="form"><input type="hidden" name="sign" value="${sign}"><input type="hidden" name="jobId" value="${esc(jobId || '')}">
      ${it ? `<input type="hidden" name="itemId" value="${esc(it.itemId)}"><p class="muted">Now in stock: ${esc(it.qty)} ${esc(it.unit)}</p>` :
        `<label>Item<select name="itemId">${S.data.inventory.map((i) => `<option value="${esc(i.itemId)}">${esc(i.item)} (${esc(i.qty)} ${esc(i.unit)})</option>`).join('')}</select></label>`}
      <label>${sign > 0 ? 'How many did you add?' : 'How many were used?'}<input type="number" name="amount" min="1" step="1" value="1" required></label>
      <label>Note<input name="reason" placeholder="${sign > 0 ? 'e.g. Bought at Bunnings' : 'optional'}"></label>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn">Save</button></div></form>`);
  }

  function saleForm(s, jobId) {
    s = s || {};
    const j = jobId ? S.data.jobs.find((x) => x.jobId === jobId) : null;
    if (j) s = { date: today(), clientName: j.clientName, jobId: j.jobId, description: j.service, amount: j.price };
    const names = [...new Set(S.data.clients.map((c) => c.name).concat(S.data.jobs.map((x) => x.clientName)))];
    modal(s.saleId ? 'Edit sale' : 'New sale', `<form data-form="sale" class="form"><input type="hidden" name="saleId" value="${esc(s.saleId || '')}">
      <div class="cols2"><label>Date<input type="date" name="date" value="${esc(s.date || today())}" required></label><label>Amount (${esc(cfg.CURRENCY)})<input type="number" name="amount" step="0.01" min="0" value="${esc(s.amount || '')}" required></label></div>
      <label>Client<input name="clientName" list="client-names" value="${esc(s.clientName || '')}" required></label><datalist id="client-names">${names.map((n) => `<option>${esc(n)}</option>`).join('')}</datalist>
      <label>Job (optional)<select name="jobId"><option value="">—</option>${S.data.jobs.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 60).map((x) => `<option value="${esc(x.jobId)}" ${x.jobId === s.jobId ? 'selected' : ''}>${esc(x.clientName)} · ${esc(niceDate(x.date))}</option>`).join('')}</select></label>
      <label>What for<input name="description" value="${esc(s.description || '')}"></label>
      <div class="cols2"><label>Payment method<select name="method">${['Bank transfer', 'Card', 'Cash', 'Invoice', 'Other'].map((x) => `<option ${x === s.method ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>Status<select name="status">${['Unpaid', 'Paid'].map((x) => `<option ${x === s.status ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn">Save sale</button></div></form>`);
  }

  function staffForm(s) {
    s = s || { roles: ['worker'], active: true };
    modal(s.email ? 'Edit staff' : 'Add staff', `<form data-form="staff" class="form">
      <label>Google account email<input type="email" name="email" value="${esc(s.email || '')}" ${s.email ? 'readonly' : ''} required placeholder="name@gmail.com"></label>
      <div class="cols2"><label>Name<input name="name" value="${esc(s.name || '')}" required></label><label>Phone<input name="phone" type="tel" value="${esc(s.phone || '')}"></label></div>
      <fieldset><legend>Roles</legend><div class="checks">${S.data.roles.map((r) => `<label class="check"><input type="checkbox" name="roles" value="${r}" ${s.roles.includes(r) ? 'checked' : ''}> ${esc(roleLabel(r))}</label>`).join('')}</div></fieldset>
      ${s.email && (s.dob || s.address || s.emergencyName) ? `<dl class="dl small">${s.dob ? `<dt>Date of birth</dt><dd>${esc(niceDate(s.dob))}${ageOf(s.dob) != null ? ' · age ' + ageOf(s.dob) : ''}</dd>` : ''}${s.address ? `<dt>Address</dt><dd>${esc(s.address)}</dd>` : ''}${s.emergencyName || s.emergencyPhone ? `<dt>Emergency contact</dt><dd>${esc([s.emergencyName, s.emergencyPhone].filter(Boolean).join(' · '))}</dd>` : ''}</dl>` : ''}
      <label class="check"><input type="checkbox" name="active" ${s.active ? 'checked' : ''}> Active (can sign in)</label>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn">Save</button></div></form>`);
  }

  /* ------------------------------------------------ photo + sign-off */
  function photoFlow(jobId) {
    const job = S.data.jobs.find((x) => x.jobId === jobId);
    const m = modal('Photo', `<div class="form">
      <label>Caption (optional)<input id="ph-caption" placeholder="e.g. Kitchen before, Bathroom after"></label>
      <div class="form-actions"><button class="btn" id="ph-open">Open camera</button></div>
      <div id="ph-preview"></div></div>`, { noFocus: true });
    const take = () => run('Taking photo…', async () => {
        const where = Promise.all([Field.locate(), Field.deviceInfo()]); // find the location while the camera is open
        where.catch(() => {});
        const blob = await Field.camera(job ? job.clientName : 'Photo');
        if (!blob) return;
        const [pos, dev] = await where;
        const caption = m.querySelector('#ph-caption').value.trim();
        const shot = await Field.stampPhoto(blob, { ...pos, time: new Date(), staff: me().name, caption, device: dev.summary, jobLabel: job ? job.clientName : '' });
        m.querySelector('#ph-preview').innerHTML = `<img class="stamp-preview" src="${shot.dataUrl}" alt="Stamped photo preview">
          <p class="small muted">SHA-256 <code>${shot.sha256}</code></p>
          <div class="form-actions"><button class="btn ghost" id="ph-retake">Retake</button><button class="btn ok" id="ph-save">Save photo</button></div>`;
        m.querySelector('#ph-retake').onclick = take;
        m.querySelector('#ph-save').onclick = () => run('Uploading photo…', async () => {
          const rec = await API.call('uploadPhoto', { jobId, image: shot.base64, sha256: shot.sha256, lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, caption, device: dev });
          if (!rec.preview) rec.preview = shot.dataUrl;
          S.data.photos.push(rec);
          closeModal(); toast('Photo saved'); render();
        });
    });
    m.querySelector('#ph-open').addEventListener('click', take);
  }

  function signoffFlow(jobId) {
    const job = S.data.jobs.find((x) => x.jobId === jobId);
    const m = modal('Customer sign-off', `<form data-form="signoff" class="form"><input type="hidden" name="jobId" value="${esc(jobId)}">
      <p class="muted">Hand the device to the customer. ${esc(job.clientName)} · ${esc(job.service || '')} · ${esc(niceDate(job.date))}</p>
      <div class="cols2"><label>Name of person signing<input name="signerName" required autocomplete="off"></label>
      <label>They are the<select name="signerRole"><option>Customer</option><option>Site manager</option><option>Tenant</option><option>Property agent</option><option>Supervisor</option></select></label></div>
      <fieldset><legend>How was the clean?</legend><div class="stars">${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="rating" id="r${n}" value="${n}"><label for="r${n}" title="${n} stars">★</label>`).join('')}</div></fieldset>
      <label>Comments (optional)<textarea name="comments" rows="2"></textarea></label>
      <div class="sig-wrap"><canvas id="sig" aria-label="Signature pad"></canvas><button type="button" class="link-btn" id="sig-clear">Clear signature</button></div>
      <label class="check"><input type="checkbox" name="confirm" required> I confirm the work listed above was completed.</label>
      <p class="small muted">Saved with this sign-off: time, GPS location, and this device's details (model, system, browser, screen, device ID).</p>
      <div class="form-actions"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn ok">Sign and complete job</button></div></form>`, { wide: true });
    const pad = Field.signaturePad(m.querySelector('#sig'));
    m.querySelector('#sig-clear').onclick = () => pad.clear();
    m.querySelector('form').padRef = pad;
  }

  async function submitSignoff(form) {
    const pad = form.padRef;
    if (pad.isEmpty()) return toast('Please sign in the box first.', true);
    const f = formData(form);
    await run('Saving sign-off…', async () => {
      const [pos, dev] = await Promise.all([Field.locate(), Field.deviceInfo()]);
      const signature = pad.toBase64();
      const timestamp = new Date().toISOString();
      const payload = { jobId: f.jobId, signerName: f.signerName.trim(), signerRole: f.signerRole, rating: Number(f.rating) || 0, comments: f.comments || '', timestamp, lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, deviceId: dev.deviceId, signature };
      const sha256 = await Field.sha256(JSON.stringify(payload));
      const rec = await API.call('signoff', Object.assign({}, payload, { device: dev, sha256 }));
      rec.deviceSummary = rec.deviceSummary || dev.summary;
      S.data.signoffs.push(rec);
      const j = S.data.jobs.find((x) => x.jobId === f.jobId); if (j) j.status = 'Completed';
      closeModal();
      toast('Signed off. Job marked completed.');
      render();
      if (rec.reportDocUrl) modal('Sign-off saved', `<p>The job report was created in Google Docs.</p><p><a class="btn" href="${esc(rec.reportDocUrl)}" target="_blank" rel="noopener">Open job report</a></p>`);
    });
  }

  /* ------------------------------------------------------------ events */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act, id = b.dataset.id;
    if (b.tagName === 'A' && a) e.preventDefault();
    const A = {
      close: closeModal,
      'demo-login': () => { API.Demo.signIn(b.dataset.email); S.view = null; startSession(); },
      'demo-reset': () => { API.Demo.reset(); toast('Demo data reset'); showLogin(); },
      signout: signOut,
      refresh: () => startSession(),
      nav: () => { S.view = b.dataset.view; render(); window.scrollTo(0, 0); },
      week: () => { const d = Number(b.dataset.d); S.weekStart = d ? addDays(S.weekStart, d) : monday(new Date()); render(); },
      'open-job': () => { closeModal(); if (S.view !== 'job') S.back = S.view; S.jobId = id; S.view = 'job'; render(); window.scrollTo(0, 0); },
      'new-job': () => jobForm({ date: b.dataset.date }),
      'edit-job': () => jobForm(S.data.jobs.find((j) => j.jobId === id)),
      status: () => run('Updating…', async () => { const j = await API.call('setJobStatus', { jobId: b.dataset.job, status: b.dataset.status }); Object.assign(S.data.jobs.find((x) => x.jobId === j.jobId), j); render(); }),
      clock: () => run('Getting your location…', async () => {
        const [pos, dev] = await Promise.all([Field.locate(), Field.deviceInfo()]);
        const r = await API.call('clock', { type: b.dataset.type, jobId: b.dataset.job, lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, device: dev });
        S.data.timelog.push(r);
        if (b.dataset.type === 'in' && b.dataset.job) { const j = S.data.jobs.find((x) => x.jobId === b.dataset.job); if (j && j.status === 'Scheduled') { const u = await API.call('setJobStatus', { jobId: j.jobId, status: 'In progress' }); Object.assign(j, u); } }
        toast(b.dataset.type === 'in' ? 'Clocked in' : 'Clocked out'); render();
      }),
      photo: () => photoFlow(b.dataset.job),
      signoff: () => signoffFlow(b.dataset.job),
      'edit-item': () => itemForm(S.data.inventory.find((i) => i.itemId === id)),
      restock: () => moveForm(S.data.inventory.find((i) => i.itemId === id), 1),
      flag: () => run('Saving…', async () => { const it = S.data.inventory.find((i) => i.itemId === id); const r = await API.call('flagStock', { itemId: id, on: !it.flagged }); applyMove(r); render(); toast(r.item.flagged ? 'Flagged as running low' : 'Flag cleared'); }),
      'all-moves': () => { S.allMoves = !S.allMoves; render(); },
      'hist-all': () => { S.histAll = true; refreshHistory(); },
      use: () => run('Saving…', async () => { const r = await API.call('moveStock', { itemId: id, change: -1, reason: 'Used' }); applyMove(r); render(); }),
      'use-stock': () => moveForm(null, -1, b.dataset.job),
      'edit-sale': () => saleForm(S.data.sales.find((s) => s.saleId === id), b.dataset.job),
      'mark-paid': () => run('Saving…', async () => { const s = S.data.sales.find((x) => x.saleId === id); const r = await API.call('saveSale', { sale: Object.assign({}, s, { status: 'Paid' }) }); Object.assign(s, r); render(); }),
      'edit-staff': () => staffForm(S.data.staff.find((s) => s.email === b.dataset.email)),
      'open-form': () => openForm(b.dataset.form, b.dataset.preset),
      'submit-work': () => openForm('service', null, S.data.jobs.find((x) => x.jobId === b.dataset.job)),
      'stock-history': () => { S.histAll = false; modal('Stock history', `<div data-hist-body>${stockHistory(stockSites())}</div>`, { wide: true, noFocus: true }); },
      'stock-filter': () => {},
      'open-report': () => openReport(id),
      'stock-site': () => { S.stockSite = b.dataset.site; render(); },
      'review-report': () => reviewForm(id),
      'send-report': () => sendForm(id),
      'mark-sent': () => markSentOnly(id),
      'exit-preview': () => exitPreview(),
      'preview-role': () => enterPreview(b.dataset.key),
      'ask-feedback': () => askFeedbackForm(),
      'edit-handover': () => handoverForm(),
      'toggle-rail': () => {
        const min = localStorage.getItem('mrb_rail_min') !== '1';
        localStorage.setItem('mrb_rail_min', min ? '1' : '0');
        document.querySelector('.shell').classList.toggle('rail-min', min);
      },
      profile: () => profileForm(),
    };
    if (A[a]) {
      try { A[a](); } catch (err) { console.error(err); toast('Could not open that: ' + (err && err.message || err), true); }
    }
  });

  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-act-preview]')) { enterPreview(e.target.value); return; }
    const f = e.target.closest('[data-act-filter]');
    if (!f) return;
    if (f.dataset.actFilter === 'site') S.siteFilter = f.value;
    if (f.dataset.actFilter === 'type') S.typeFilter = f.value;
    render();
  });

  // Every stock change: who added, used, counted or flagged what, where and when.
  const moveKind = (m) => { const n = Number(m.change); return !n ? 'flag' : /^Stock count/.test(m.reason || '') ? 'count' : n > 0 ? 'added' : 'used'; };
  const stockSites = () => [...new Set(cfg.SITES.concat(S.data.inventory.map((i) => i.site).filter(Boolean)))];
  function refreshHistory() { const box = document.querySelector('[data-hist-body]'); if (box) box.innerHTML = stockHistory(stockSites()); }
  function stockHistory(sites) {
    const F = S.hist = S.hist || { site: '', who: '', item: '', kind: '', from: '', to: '' };
    const siteOf = (m) => m.site || (S.data.inventory.find((x) => x.itemId === m.itemId) || {}).site || '';
    const all = (S.data.moves || []).slice().sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    const list = all.filter((m) => (!F.site || siteOf(m) === F.site) && (!F.who || m.name === F.who) && (!F.item || m.item === F.item) && (!F.kind || moveKind(m) === F.kind)
      && (!F.from || ymd(new Date(m.timestamp)) >= F.from) && (!F.to || ymd(new Date(m.timestamp)) <= F.to));
    const opts = (vals, cur, blank) => `<option value="">${blank}</option>${[...new Set(vals.filter(Boolean))].sort().map((v) => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('')}`;
    const kinds = { added: 'Added', used: 'Used', count: 'Counted', flag: 'Flagged' };
    const sum = (k) => list.filter((m) => moveKind(m) === k).reduce((a, m) => a + Math.abs(Number(m.change)), 0);
    const shown = list.slice(0, S.histAll ? list.length : 100);
    return `<section>
      <form class="hist-filters" data-hist>
        <label>Site<select name="site">${opts(sites, F.site, 'All sites')}</select></label>
        <label>Person<select name="who">${opts(all.map((m) => m.name), F.who, 'Everyone')}</select></label>
        <label>Item<select name="item">${opts(all.map((m) => m.item), F.item, 'All items')}</select></label>
        <label>Type<select name="kind"><option value="">All</option>${Object.entries(kinds).map(([k, v]) => `<option value="${k}" ${k === F.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>From<input type="date" name="from" value="${esc(F.from)}"></label>
        <label>To<input type="date" name="to" value="${esc(F.to)}"></label>
      </form>
      <p class="small muted">${list.length} changes · <span class="pos">+${sum('added')}</span> added · <span class="neg">−${sum('used')}</span> used</p>
      ${list.length ? `<div class="table-wrap"><table><thead><tr><th>When</th><th>Who</th><th>Item</th><th>Site</th><th class="num">Change</th><th>What</th></tr></thead><tbody>
        ${shown.map((m) => { const k = moveKind(m), n = Number(m.change); return `<tr><td>${esc(niceTime(m.timestamp))}</td><td>${esc(m.name)}</td><td>${esc(m.item)}</td><td>${esc(siteOf(m))}</td>
          <td class="num ${n > 0 ? 'pos' : n < 0 ? 'neg' : ''}">${n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '—'}</td><td>${k === 'flag' ? esc(m.reason || 'Flagged') : kinds[k] + (m.reason && !/^(Restock|Used|Used on job)$/.test(m.reason) ? ' · ' + esc(m.reason) : '')}${m.jobId ? ' · ' + esc(jobLabel(m.jobId)) : ''}</td></tr>`; }).join('')}
      </tbody></table></div>${list.length > shown.length ? `<button class="link-btn" data-act="hist-all">Show all ${list.length}</button>` : ''}` : '<p class="empty">No changes match.</p>'}</section>`;
  }
  // Stock level bar: the line marks the minimum, where an item counts as low.
  function levelBar(i) {
    const q = Math.max(0, Number(i.qty) || 0), min = Number(i.minQty) || 0;
    const top = Math.max(min * 2, q, 1);
    const st = q <= min ? 'low' : q <= min * 1.5 ? 'mid' : 'ok';
    return `<div class="lvl ${st}" title="${esc(q)} ${esc(i.unit)}, low at ${esc(min)}"><div class="lvl-track"><i style="width:${Math.round(q / top * 100)}%"></i>${min ? `<b style="left:${Math.round(min / top * 100)}%"></b>` : ''}</div><span>${esc(q)} ${esc(i.unit)} · min ${esc(min)}</span></div>`;
  }
  function applyMove(r) {
    const i = S.data.inventory.findIndex((x) => x.itemId === r.item.itemId);
    if (i >= 0) S.data.inventory[i] = Object.assign(S.data.inventory[i], r.item);
    (S.data.moves = S.data.moves || []).push(r.move);
  }
  function upsert(list, key, rec) { const i = list.findIndex((x) => x[key] === rec[key]); if (i >= 0) list[i] = Object.assign(list[i], rec); else list.push(rec); }

  document.addEventListener('submit', (e) => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const f = formData(form);
    const kind = form.dataset.form;
    if (kind === 'signoff') return submitSignoff(form);
    run('Saving…', async () => {
      if (kind === 'job') {
        const c = S.data.clients.find((x) => x.clientId === f.clientId);
        const job = Object.assign({}, f, { clientName: c ? c.name : f.clientName, assignedEmails: [].concat(f.assignedEmails || []) });
        const saved = await API.call('saveJob', { job });
        upsert(S.data.jobs, 'jobId', saved);
        if (!c && !S.data.clients.some((x) => x.clientId === saved.clientId)) S.data.clients.push({ clientId: saved.clientId, name: saved.clientName, address: saved.address });
        toast('Job saved');
      } else if (kind === 'item') {
        const saved = await API.call('saveItem', { item: f });
        upsert(S.data.inventory, 'itemId', saved); toast('Item saved');
      } else if (kind === 'move') {
        const r = await API.call('moveStock', { itemId: f.itemId, change: Number(f.sign) * Number(f.amount), reason: f.reason, jobId: f.jobId });
        applyMove(r); toast('Stock updated');
      } else if (kind === 'sale') {
        const saved = await API.call('saveSale', { sale: f });
        upsert(S.data.sales, 'saleId', saved); toast('Sale saved');
      } else if (kind === 'staff') {
        const saved = await API.call('saveStaff', { staff: { email: f.email, name: f.name, phone: f.phone, roles: [].concat(f.roles || []), active: !!f.active } });
        upsert(S.data.staff, 'email', Object.assign({}, S.data.staff.find((x) => x.email === saved.email), saved)); toast('Staff saved');
      }
      closeModal(); render();
    });
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  document.addEventListener('change', (e) => {
    const f = e.target.closest('[data-hist]');
    if (!f) return;
    S.hist = Object.assign(S.hist || {}, { [e.target.name]: e.target.value });
    S.histAll = false;
    refreshHistory();
  });
  // Show "Draft saved" on the form buttons once a closed form's draft is stored.
  window.addEventListener('mrb-draft', () => { if (!document.querySelector('.modal-wrap')) render(); });

  /* ------------------------------------------------------------- start */
  if (API.DEMO) showLogin();
  else {
    const t = sessionStorage.getItem('mrb_token');
    if (t && tokenValid(t)) { API.setToken(t); startSession(); } else showLogin();
  }
})();
