// Talks to the Google Apps Script backend, or to an in-browser demo store when no API_URL is set.
(function () {
  const cfg = window.MRB_CONFIG;
  const DEMO = !cfg.API_URL;
  let token = null;
  let readOnly = false; // Super Admin's "preview as role" mode: nothing may be saved
  const READ_ACTIONS = ['me', 'load', 'geocode'];

  async function call(action, data) {
    if (readOnly && READ_ACTIONS.indexOf(action) < 0) throw new Error('Preview only — nothing is saved while you preview another role. Click "Exit preview" to make changes.');
    if (DEMO) return Demo.handle(action, data || {});
    const res = await fetch(cfg.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // avoids a CORS preflight Apps Script can't answer
      body: JSON.stringify({ token: token, action: action, data: data || {} }),
    });
    if (!res.ok) throw new Error('Server error ' + res.status);
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || 'Request failed');
    return modernRoles(j.data);
  }

  // Older backends still say owner / scheduler / sales.
  const OLD = { owner: 'superadmin', manager: 'executive', scheduler: 'admin', sales: 'admin' };
  const fixRoles = (list) => [...new Set((list || []).map((r) => OLD[r] || r))];
  function modernRoles(d) {
    if (!d || typeof d !== 'object') return d;
    if (Array.isArray(d.roles) && d.email) d.roles = fixRoles(d.roles);
    if (d.user && Array.isArray(d.user.roles)) d.user.roles = fixRoles(d.user.roles);
    if (Array.isArray(d.staff)) d.staff.forEach((x) => { x.roles = fixRoles(x.roles); });
    if (Array.isArray(d.roles) && !d.email) d.roles = fixRoles(d.roles);
    return d;
  }

  /* ----------------------------------------------------------- access rules */
  // What each role may see. Mirrors load_() in apps-script/Code.gs; used by the demo store
  // and by the Super Admin's "preview as role" view.
  const ROLES = ['superadmin', 'executive', 'admin', 'teamleader', 'worker', 'restocker'];
  const TOP = ['superadmin', 'executive'];
  const isTop = (u) => TOP.some((r) => u.roles.includes(r));
  function scope(all, user) {
    const has = (...r) => isTop(user) || r.some((x) => user.roles.includes(x));
    const mine = (j) => String(j.assignedEmails || '').split(/[,;\s]+/).includes(user.email);
    const jobs = has('admin') ? all.jobs : all.jobs.filter(mine);
    const ids = new Set(jobs.map((j) => j.jobId));
    let photos = has('admin') ? all.photos : all.photos.filter((p) => ids.has(p.jobId));
    if (has('teamleader', 'admin')) photos = photos.concat(all.photos.filter((p) => /^R-/.test(p.jobId) && !photos.includes(p)));
    return {
      user, statuses: all.statuses || ['Scheduled', 'In progress', 'Submitted', 'Completed', 'Cancelled'], roles: ROLES,
      staff: all.staff.filter((s) => s.active || has()).map((s) => (has('admin') || s.email === user.email ? Object.assign({}, s) : Object.assign({}, s, { phone: '', address: '', dob: '', emergencyName: '', emergencyPhone: '' }))),
      jobs, photos, settings: all.settings || {},
      clients: has('admin') ? all.clients : [],
      timelog: has('admin', 'teamleader') ? all.timelog : all.timelog.filter((t) => t.email === user.email),
      signoffs: has('admin') ? all.signoffs : all.signoffs.filter((s) => ids.has(s.jobId)),
      inventory: has('restocker', 'worker', 'teamleader', 'admin') ? all.inventory : [],
      moves: has('restocker', 'teamleader', 'admin') ? all.moves : [],
      sales: has('admin') ? all.sales : [],
      reports: has('admin', 'teamleader') ? all.reports : all.reports.filter((r) => r.email === user.email),
      feedback: has('admin', 'teamleader') ? (all.feedback || []).map((f) => Object.assign({}, f, { token: undefined })) : [],
    };
  }

  /* ------------------------------------------------------------ demo store */
  const Demo = (function () {
    const KEY = 'mrb_demo_v7';
    const FORM_ROLES = { inspection: ['teamleader', 'admin'], stock: ['teamleader', 'restocker', 'admin'], shift: ['admin'], client: ['admin'], service: ['admin', 'teamleader', 'worker'] };
    const CLIENT_FACING = ['client', 'service'];
    const STATUSES = ['Scheduled', 'In progress', 'Submitted', 'Completed', 'Cancelled'];
    let db = null;
    let user = null;

    const iso = (d) => d.toISOString();
    const day = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return d.toLocaleDateString('en-CA'); // yyyy-mm-dd
    };
    const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();

    function seed() {
      const staff = [
        { email: 'owner@demo.mrb', name: 'Mia Santos', roles: ['superadmin'], phone: '', active: true },
        { email: 'ben@demo.mrb', name: 'Ben Cruz', roles: ['executive'], phone: '', active: true },
        { email: 'sam@demo.mrb', name: 'Sam Nguyen', roles: ['admin'], phone: '', active: true },
        { email: 'kim@demo.mrb', name: 'Kim Reyes', roles: ['admin'], phone: '', active: true },
        { email: 'ana@demo.mrb', name: 'Ana Lopez', roles: ['worker'], phone: '', active: true },
        { email: 'raj@demo.mrb', name: 'Raj Patel', roles: ['teamleader', 'worker'], phone: '', active: true },
        { email: 'lee@demo.mrb', name: 'Lee Chen', roles: ['restocker', 'worker'], phone: '', active: true },
      ];
      const clients = [
        { clientId: 'C-1', name: 'Harbour View Offices', phone: '', email: '', address: '12 George St, Parramatta NSW', notes: '' },
        { clientId: 'C-2', name: 'Jones Residence', phone: '', email: '', address: '4 Park Rd, Auburn NSW', notes: 'Dog on site' },
        { clientId: 'C-3', name: 'Lidcombe Dental', phone: '', email: '', address: '88 John St, Lidcombe NSW', notes: '' },
        { clientId: 'C-4', name: 'Ward Apartment 5B', phone: '', email: '', address: '20 Olympic Blvd, Homebush NSW', notes: 'End of lease' },
      ];
      const j = (o, date, start, end, cl, service, who, status, price) => ({
        jobId: 'J-' + o, date, start, end, clientId: cl.clientId, clientName: cl.name, address: cl.address, service,
        assignedEmails: who.join(', '), status, price, notes: '', calendarEventId: '', createdBy: 'sam@demo.mrb',
      });
      const jobs = [
        j('101', day(-6), '08:00', '11:00', clients[0], 'Office clean', ['ana@demo.mrb'], 'Completed', 280),
        j('102', day(-5), '09:00', '13:00', clients[3], 'End of lease', ['raj@demo.mrb', 'lee@demo.mrb'], 'Completed', 520),
        j('103', day(-3), '10:00', '12:00', clients[1], 'Regular clean', ['ana@demo.mrb'], 'Completed', 160),
        j('104', day(-1), '07:30', '10:00', clients[2], 'Office clean', ['raj@demo.mrb'], 'Completed', 240),
        j('105', day(0), '08:00', '11:00', clients[0], 'Office clean', ['ana@demo.mrb'], 'In progress', 280),
        j('106', day(0), '13:00', '16:00', clients[1], 'Deep clean', ['ana@demo.mrb', 'raj@demo.mrb'], 'Scheduled', 390),
        j('107', day(1), '09:00', '12:00', clients[3], 'Carpet clean', ['lee@demo.mrb'], 'Scheduled', 210),
        j('108', day(2), '08:00', '10:00', clients[2], 'Office clean', ['raj@demo.mrb'], 'Scheduled', 240),
        j('109', day(4), '10:00', '14:00', clients[1], 'Window clean', ['ana@demo.mrb'], 'Scheduled', 180),
      ];
      const now = Date.now();
      const timelog = [
        { logId: 'T-1', email: 'ana@demo.mrb', name: 'Ana Lopez', jobId: 'J-105', type: 'in', timestamp: iso(new Date(now - 2.5 * 3600e3)), lat: -33.8648, lng: 151.0456, accuracy: 9, address: '12 George St, Parramatta NSW' },
        { logId: 'T-2', email: 'raj@demo.mrb', name: 'Raj Patel', jobId: 'J-104', type: 'in', timestamp: iso(new Date(now - 26 * 3600e3)), lat: -33.866, lng: 151.05, accuracy: 12, address: '' },
        { logId: 'T-3', email: 'raj@demo.mrb', name: 'Raj Patel', jobId: 'J-104', type: 'out', timestamp: iso(new Date(now - 23.5 * 3600e3)), lat: -33.866, lng: 151.05, accuracy: 12, address: '' },
      ];
      const qtys = [3, 12, 5, 4, 2, 4, 1, 6, 4, 3, 4, 2, 3, 1, 5, 2, 0, 3];
      const inventory = (window.Forms ? window.Forms.STOCK_ITEMS : []).map((s, i) => ({
        itemId: 'I-P' + i, site: 'Preston', item: s.item, category: s.category, unit: s.unit, qty: qtys[i] ?? 2, minQty: 2, location: 'Preston', supplier: '',
      })).concat([
        { itemId: 'I-L1', site: 'Lidcombe', item: 'Dettol antibacterial wipes – Tropical Burst', category: 'Cleaning', unit: 'pack', qty: 8, minQty: 3, location: 'Lidcombe', supplier: '' },
        { itemId: 'I-L2', site: 'Lidcombe', item: 'Nescafé Blend 43 coffee 1kg', category: 'Kitchen', unit: 'tin', qty: 1, minQty: 2, location: 'Lidcombe', supplier: '' },
        { itemId: 'I-L3', site: 'Lidcombe', item: 'Toilet brush and holder', category: 'Equipment', unit: 'each', qty: 4, minQty: 2, location: 'Lidcombe', supplier: '' },
      ]);
      const reports = [
        { reportId: 'R-DEMO1', type: 'inspection', title: 'Closing Inspection', site: 'Preston', date: day(-1), email: 'raj@demo.mrb', name: 'Raj Patel',
          summary: '19/20 completed · Ready with minor issues noted · Coffee machine cycle not run; machine fault, reported to client', issues: 1, urgent: false, data: {}, docUrl: '', timestamp: iso(new Date(now - 20 * 3600e3)) },
        { reportId: 'R-DEMO2', type: 'stock', title: 'Stock Count & Replenishment', site: 'Preston', date: day(-2), email: 'raj@demo.mrb', name: 'Raj Patel',
          summary: 'Priority: Within 48 hours · Needed: Sugar, Lavender air freshener', issues: 1, urgent: false, data: {}, docUrl: '', timestamp: iso(new Date(now - 44 * 3600e3)) },
        { reportId: 'R-DEMO3', type: 'inspection', title: 'Opening Check', site: 'Preston', date: day(0), email: 'raj@demo.mrb', name: 'Raj Patel',
          summary: 'Opening check · Raj Patel, Ana Lopez · PPE: Completed', issues: 0, urgent: false, data: {}, docUrl: '', timestamp: iso(new Date(now - 3 * 3600e3)) },
        { reportId: 'R-DEMO4', type: 'shift', title: 'Cleaning Supervisor Shift Report and Handover', site: 'Preston', date: day(-1), email: 'kim@demo.mrb', name: 'Kim Reyes', status: 'Submitted',
          summary: 'Satisfactory · All scheduled work completed · Client follow up required. Coffee machine fault reported to client; technician booked.', issues: 1, urgent: false, data: {}, docUrl: '', timestamp: iso(new Date(now - 19 * 3600e3)) },
        { reportId: 'R-DEMO5', type: 'client', title: 'Daily Shift Report & Handover', site: 'Preston', date: day(-2), email: 'kim@demo.mrb', name: 'Kim Reyes', status: 'Sent',
          reviewedBy: 'Mia Santos', reviewedAt: iso(new Date(now - 40 * 3600e3)), followUpClosed: 'Not applicable', sentBy: 'Mia Santos', sentAt: iso(new Date(now - 39 * 3600e3)), sentTo: 'facilities@client.example',
          summary: 'Satisfactory · All scheduled tasks completed · No issues. All areas serviced as scheduled.', issues: 0, urgent: false, data: {}, docUrl: '', timestamp: iso(new Date(now - 42 * 3600e3)) },
      ];
      const sales = [
        { saleId: '$-1', date: day(-6), clientName: 'Harbour View Offices', jobId: 'J-101', description: 'Office clean', amount: 280, method: 'Bank transfer', status: 'Paid', name: 'Sam Nguyen' },
        { saleId: '$-2', date: day(-5), clientName: 'Ward Apartment 5B', jobId: 'J-102', description: 'End of lease', amount: 520, method: 'Card', status: 'Paid', name: 'Sam Nguyen' },
        { saleId: '$-3', date: day(-3), clientName: 'Jones Residence', jobId: 'J-103', description: 'Regular clean', amount: 160, method: 'Cash', status: 'Paid', name: 'Sam Nguyen' },
        { saleId: '$-4', date: day(-1), clientName: 'Lidcombe Dental', jobId: 'J-104', description: 'Office clean', amount: 240, method: 'Invoice', status: 'Unpaid', name: 'Sam Nguyen' },
        { saleId: '$-5', date: day(-13), clientName: 'Jones Residence', jobId: '', description: 'Deep clean', amount: 390, method: 'Card', status: 'Paid', name: 'Sam Nguyen' },
        { saleId: '$-6', date: day(-20), clientName: 'Harbour View Offices', jobId: '', description: 'Monthly contract', amount: 1120, method: 'Bank transfer', status: 'Paid', name: 'Sam Nguyen' },
      ];
      return { staff, clients, jobs, timelog, photos: [], signoffs: [], inventory, moves: [], sales, reports };
    }

    function save() { localStorage.setItem(KEY, JSON.stringify(db)); }
    function init() {
      if (db) return;
      try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
      if (!db) { db = seed(); save(); }
    }
    const has = (...r) => isTop(user) || r.some((x) => user.roles.includes(x));
    const need = (...r) => { if (!has(...r)) throw new Error('Your role is not allowed to do that.'); };
    const mine = (j) => j.assignedEmails.split(/[,\s]+/).includes(user.email);

    function load() { return scope(Object.assign({ statuses: STATUSES }, db), user); }
    function jobFor(id) {
      const job = db.jobs.find((j) => j.jobId === id);
      if (!job) throw new Error('Job not found.');
      if (!has('admin') && !mine(job)) throw new Error('This job is not assigned to you.');
      return job;
    }

    const H = {
      me: () => user,
      load,
      saveJob({ job }) {
        need('admin');
        if (!job.date || !job.clientName) throw new Error('A job needs a date and a client.');
        let clientId = job.clientId;
        if (!clientId) {
          clientId = uid('C');
          db.clients.push({ clientId, name: job.clientName, phone: job.clientPhone || '', email: '', address: job.address || '', notes: '' });
        }
        const rec = Object.assign({}, job, { clientId, assignedEmails: [].concat(job.assignedEmails || []).join(', '), price: Number(job.price) || 0, status: job.status || 'Scheduled' });
        delete rec.clientPhone;
        const i = db.jobs.findIndex((j) => j.jobId === job.jobId);
        if (i >= 0) db.jobs[i] = Object.assign(db.jobs[i], rec);
        else db.jobs.push(Object.assign(rec, { jobId: uid('J'), createdBy: user.email }));
        save();
        return i >= 0 ? db.jobs[i] : db.jobs[db.jobs.length - 1];
      },
      setJobStatus({ jobId, status }) {
        if (status === 'Submitted' || status === 'Completed') throw new Error('A job is marked Submitted when its work report is sent in, and Completed when that report is reviewed.');
        need('admin', 'teamleader');
        const j = jobFor(jobId); j.status = status; save(); return j;
      },
      saveMyProfile(d) {
        const s = db.staff.find((x) => x.email === user.email);
        const rec = { phone: String(d.phone || '').slice(0, 40), address: String(d.address || '').slice(0, 200), dob: /^\d{4}-\d{2}-\d{2}$/.test(d.dob || '') ? d.dob : '',
          emergencyName: String(d.emergencyName || '').slice(0, 100), emergencyPhone: String(d.emergencyPhone || '').slice(0, 40) };
        Object.assign(s, rec); save(); return rec;
      },
      saveClient({ client }) { need('admin'); const c = Object.assign({ clientId: uid('C') }, client); db.clients.push(c); save(); return c; },
      clock(d) {
        const r = { logId: uid('T'), email: user.email, name: user.name, jobId: d.jobId || '', type: d.type, timestamp: iso(new Date()), lat: d.lat, lng: d.lng, accuracy: d.accuracy, address: d.address || '' };
        db.timelog.push(r); save(); return r;
      },
      geocode: () => ({ address: '' }),
      submitReport(d) {
        const allowed = FORM_ROLES[d.type];
        if (!allowed) throw new Error('Unknown form.');
        need(...allowed);
        if (db.reports.some((r) => r.reportId === d.reportId)) throw new Error('This report was already submitted.');
        const r = { reportId: d.reportId, type: d.type, title: d.title, site: d.site, date: d.date, email: user.email, name: user.name, summary: d.summary,
          issues: d.issues, urgent: d.urgent, data: d.data, docUrl: '', signatureUrl: '', timestamp: iso(new Date()), lat: d.lat, lng: d.lng, address: d.address, status: 'Submitted' };
        db.reports.push(r);
        if (d.jobId) { const jb = db.jobs.find((x) => x.jobId === d.jobId); if (jb) { r.jobId = jb.jobId; jb.status = 'Submitted'; } }
        if (d.type === 'stock') {
          (d.counts || []).forEach((c) => {
            if (c.qty === '' || c.qty == null) return;
            const names = [c.item, c.was].filter(Boolean).map((n) => n.toLowerCase());
            let it = db.inventory.find((i) => i.site === d.site && names.includes(i.item.toLowerCase()));
            const prev = it ? Number(it.qty) : 0;
            if (it) { it.qty = c.qty; it.item = c.item; it.unit = c.unit || it.unit; }
            else { it = { itemId: uid('I'), site: d.site, item: c.item, category: c.category, unit: c.unit, qty: c.qty, minQty: 2, location: d.site, supplier: '' }; db.inventory.push(it); }
            if (c.qty !== prev) db.moves.push({ moveId: uid('M'), itemId: it.itemId, site: d.site, item: c.item, change: c.qty - prev, reason: 'Stock count ' + d.reportId, jobId: '', email: user.email, name: user.name, timestamp: iso(new Date()) });
          });
        }
        save();
        return r;
      },
      uploadPhoto(d) {
        const job = /^R-/.test(d.jobId) ? { jobId: d.jobId } : jobFor(d.jobId);
        const r = { photoId: uid('P'), jobId: job.jobId, kind: d.kind || '', email: user.email, name: user.name, timestamp: iso(new Date()), lat: d.lat, lng: d.lng, accuracy: d.accuracy, address: d.address, caption: d.caption || '', sha256: d.sha256, hashMatches: true, driveUrl: '', fileId: '', preview: 'data:image/jpeg;base64,' + d.image };
        db.photos.push(r);
        try { save(); } catch (e) { r.preview = ''; save(); } // localStorage is small; drop the preview if full
        return r;
      },
      signoff(d) {
        const job = jobFor(d.jobId);
        const r = { signoffId: uid('S'), jobId: job.jobId, signerName: d.signerName, signerRole: d.signerRole, staffEmail: user.email, staffName: user.name, timestamp: iso(new Date()), lat: d.lat, lng: d.lng, accuracy: d.accuracy, address: d.address, comments: d.comments, rating: d.rating, sha256: d.sha256, signatureUrl: '', reportDocUrl: '', deviceSummary: (d.device || {}).summary || '' };
        db.signoffs.push(r); job.status = 'Completed'; save(); return r;
      },
      saveItem({ item }) {
        need('restocker');
        const i = db.inventory.findIndex((x) => x.itemId === item.itemId);
        const rec = Object.assign({}, item, { qty: Number(item.qty) || 0, minQty: Number(item.minQty) || 0 });
        if (i >= 0) db.inventory[i] = rec; else db.inventory.push(Object.assign(rec, { itemId: uid('I') }));
        save(); return rec;
      },
      reviewReport(d) {
        need('admin');
        const r = db.reports.find((x) => x.reportId === d.reportId);
        if (!r) throw new Error('Report not found.');
        if (r.email === user.email && !isTop(user)) throw new Error('Someone else must review your own report.');
        Object.assign(r, { status: r.status === 'Sent' ? 'Sent' : 'Reviewed', reviewedBy: user.name, reviewedByEmail: user.email, reviewedAt: iso(new Date()), reviewNote: d.note || '',
          followUpClosed: ['Yes', 'No', 'Not applicable'].includes(d.followUpClosed) ? d.followUpClosed : 'Not applicable', closeOutRef: d.closeOutRef || '' });
        if (r.jobId) { const jb = db.jobs.find((x) => x.jobId === r.jobId); if (jb) jb.status = 'Completed'; }
        save(); return r;
      },
      markReportSent(d) {
        need('admin');
        const r = db.reports.find((x) => x.reportId === d.reportId);
        if (!r) throw new Error('Report not found.');
        if (!CLIENT_FACING.includes(r.type)) throw new Error('Only client reports are sent to clients.');
        if (!r.reviewedBy) throw new Error('Review the report before marking it as sent.');
        Object.assign(r, { status: 'Sent', sentBy: user.name, sentByEmail: user.email, sentAt: iso(new Date()), sentTo: d.sentTo || '' });
        save(); return r;
      },
      sendReport(d) {
        need('admin');
        const r = db.reports.find((x) => x.reportId === d.reportId);
        if (!r) throw new Error('Report not found.');
        if (!CLIENT_FACING.includes(r.type)) throw new Error('Only client reports are sent to clients.');
        if (!r.reviewedBy) throw new Error('Review the report before sending it.');
        const list = (v) => String(v || '').split(/[,;\s]+/).filter(Boolean);
        const to = list(d.to), cc = list(d.cc);
        if (!to.length) throw new Error("Enter the client's email.");
        to.concat(cc).forEach((e) => { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('Check the email address: ' + e); });
        const sentTo = to.concat(cc).join(', ');
        Object.assign(r, { status: 'Sent', sentBy: user.name, sentByEmail: user.email, sentAt: iso(new Date()), sentTo });
        let feedback = null;
        if (d.askFeedback) {
          feedback = { token: Math.random().toString(36).slice(2) + Date.now().toString(36), site: r.site, reportId: r.reportId, clientName: '', clientEmail: to[0], requestedBy: user.name, requestedByEmail: user.email, requestedAt: iso(new Date()), rating: '', comment: '', request: '', submittedAt: '' };
          (db.feedback = db.feedback || []).push(feedback);
        }
        save();
        return { report: r, feedback: feedback && Object.assign({}, feedback, { token: undefined }) };
      },
      flagStock(d) {
        need('restocker', 'worker', 'teamleader', 'admin');
        const it = db.inventory.find((x) => x.itemId === d.itemId);
        Object.assign(it, d.on ? { flagged: true, flaggedBy: user.name, flaggedByEmail: user.email, flaggedAt: iso(new Date()) } : { flagged: false, flaggedBy: '', flaggedAt: '' });
        const m = { moveId: uid('M'), itemId: it.itemId, site: it.site, item: it.item, change: 0, reason: d.on ? 'Flagged low' : 'Flag cleared', jobId: '', email: user.email, name: user.name, timestamp: iso(new Date()) };
        db.moves.push(m); save(); return { item: it, move: m };
      },
      moveStock(d) {
        need('restocker', 'worker', 'teamleader', 'admin');
        const change = Number(d.change);
        if (!change) throw new Error('Enter how many were added or used.');
        if (change > 0 && !has('restocker')) throw new Error('Only restockers can add stock.');
        const it = db.inventory.find((x) => x.itemId === d.itemId);
        it.qty = Number(it.qty) + change;
        if (change > 0) Object.assign(it, { flagged: false, flaggedBy: '', flaggedAt: '' }); // restocking clears a low flag
        const m = { moveId: uid('M'), itemId: it.itemId, site: it.site, item: it.item, change, reason: d.reason || (change > 0 ? 'Restock' : 'Used on job'), jobId: d.jobId || '', email: user.email, name: user.name, timestamp: iso(new Date()) };
        db.moves.push(m); save(); return { item: it, move: m };
      },
      saveSale({ sale }) {
        need('admin');
        const i = db.sales.findIndex((x) => x.saleId === sale.saleId);
        const rec = Object.assign({}, sale, { amount: Number(sale.amount) || 0, name: user.name });
        if (i >= 0) db.sales[i] = rec; else db.sales.push(Object.assign(rec, { saleId: uid('$') }));
        save(); return rec;
      },
      saveSetting({ key, value }) {
        need('admin');
        if (!/^handover:/.test(key || '')) throw new Error('Unknown setting.');
        (db.settings = db.settings || {})[key] = String(value || '').trim();
        save(); return { key, value: db.settings[key] };
      },
      setMyPhoto({ photo }) {
        if (photo && (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) || photo.length > 45000)) throw new Error('That photo could not be used. Try another one.');
        const s = db.staff.find((x) => x.email === user.email);
        if (s) s.photo = photo || '';
        save(); return { ok: true };
      },
      requestFeedback({ site, clientName, email }) {
        need('admin', 'teamleader');
        if (!site || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new Error('Enter the site and a valid client email.');
        const token = Math.random().toString(36).slice(2) + Date.now().toString(36);
        const rec = { token, site, clientName: clientName || '', clientEmail: email, requestedBy: user.name, requestedByEmail: user.email, requestedAt: new Date().toISOString(), rating: '', comment: '', request: '', submittedAt: '' };
        (db.feedback = db.feedback || []).push(rec); save();
        return Object.assign({}, rec, { token: undefined, link: 'feedback.html?t=' + token });
      },
      feedbackInfo({ t }) {
        const f = (db.feedback || []).find((x) => x.token === t);
        if (!f) throw new Error('This feedback link is not valid.');
        return { site: f.site, clientName: f.clientName, done: !!f.submittedAt };
      },
      submitFeedback({ t, rating, comment, request, name }) {
        const f = (db.feedback || []).find((x) => x.token === t);
        if (!f) throw new Error('This feedback link is not valid.');
        if (f.submittedAt) throw new Error('Thanks — feedback was already sent with this link.');
        const r = Math.round(Number(rating));
        if (!(r >= 1 && r <= 5)) throw new Error('Pick 1 to 5 stars.');
        Object.assign(f, { rating: r, comment: String(comment || '').slice(0, 1000), request: String(request || '').slice(0, 1000), clientName: String(name || f.clientName || '').slice(0, 100), submittedAt: new Date().toISOString() });
        save(); return { ok: true };
      },
      saveStaff({ staff }) {
        if (!user.roles.includes('superadmin')) throw new Error('Only a Super Admin can change the team.');
        const i = db.staff.findIndex((x) => x.email === staff.email);
        if (i >= 0) db.staff[i] = Object.assign(db.staff[i], staff); else db.staff.push(Object.assign({ active: true }, staff));
        save(); return staff;
      },
    };

    return {
      ROLES,
      people() { init(); return db.staff; },
      signIn(email) { init(); const s = db.staff.find((x) => x.email === email); user = { email: s.email, name: s.name, roles: s.roles }; return user; },
      reset() { localStorage.removeItem(KEY); db = null; init(); },
      async handle(action, data) {
        init();
        if (!user && ['feedbackInfo', 'submitFeedback'].indexOf(action) < 0) throw new Error('Please sign in.');
        if (!H[action]) throw new Error('Unknown action ' + action);
        await new Promise((r) => setTimeout(r, 150));
        return JSON.parse(JSON.stringify(H[action](data)));
      },
    };
  })();

  window.API = { DEMO, call, Demo, scope, ROLES, setToken: (t) => { token = t; }, setReadOnly: (v) => { readOnly = !!v; } };
})();
