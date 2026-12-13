/**
 * MRB Cleaning & Services — operations backend (Google Apps Script)
 *
 * Everything is stored in the Google account that deploys this script:
 *   - one Google Sheet  "MRB Cleaning – Operations"  (all data, one tab per area)
 *   - Drive folder      "MRB Cleaning App"          (Photos, Signatures, Reports)
 *   - Google Docs       one job report per customer sign-off
 *   - Google Calendar   "MRB Cleaning Jobs"          (every scheduled job)
 *
 * FIRST-TIME SETUP (see README.md for screenshots-level detail):
 *   1. Paste your OAuth Client ID into GOOGLE_CLIENT_ID below.
 *   2. Choose setup in the toolbar and click Run. Approve the permissions.
 *   3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
 *   4. Copy the Web app URL (ends in /exec) into js/config.js on the website.
 *
 * "Anyone" only means the URL is reachable. Every request must carry a Google
 * sign-in token for an email that is listed as Active on the Staff tab.
 */

const GOOGLE_CLIENT_ID = '1076884967475-0ik9thkqflien716rnek5pmr9hfc8j93.apps.googleusercontent.com';
const TZ = 'Australia/Sydney';
const ROLES = ['superadmin', 'executive', 'admin', 'teamleader', 'worker', 'restocker'];
// Super Admin and Executive may do everything; only a Super Admin manages the team and previews other roles.
const TOP_ROLES = ['superadmin', 'executive'];
// Older role names, read as the new ones.
const OLD_ROLES = { owner: 'superadmin', manager: 'executive', scheduler: 'admin', sales: 'admin', supervisor: 'admin', cleaner: 'worker' };
// Who may submit each in-app form (Super Admin and Executive always may). Matches the Mr. B folder:
// Team Leaders do the daily inspection and stock count, the Site Supervisor does the
// supervisor shift report and the client reports, and management reviews and sends.
const FORM_ROLES = {
  inspection: ['teamleader', 'admin'],
  stock: ['teamleader', 'restocker', 'admin'],
  shift: ['admin'],
  client: ['admin'],
  service: ['admin', 'teamleader', 'worker'],
};
// Client-facing reports go through Prepared by -> Reviewed by -> Date sent.
const CLIENT_FACING = ['client', 'service'];
const REVIEW_ROLES = ['admin']; // Super Admin and Executive always may

const SHEETS = {
  Staff:      ['Email', 'Name', 'Roles', 'Phone', 'Active', 'Added', 'Photo', 'GooglePhoto', 'Address', 'DOB', 'EmergencyName', 'EmergencyPhone'],
  Feedback:   ['Token', 'Site', 'ReportId', 'ClientEmail', 'ClientName', 'RequestedBy', 'RequestedAt', 'Rating', 'Comment', 'Request', 'SubmittedAt', 'RequestedByEmail'],
  Clients:    ['ClientId', 'Name', 'Phone', 'Email', 'Address', 'Notes', 'Created'],
  Jobs:       ['JobId', 'Date', 'Start', 'End', 'ClientId', 'ClientName', 'Address', 'Service', 'AssignedEmails',
               'Status', 'Price', 'Notes', 'CalendarEventId', 'CreatedBy', 'Created', 'Updated'],
  TimeLog:    ['LogId', 'Email', 'Name', 'JobId', 'Type', 'Timestamp', 'Lat', 'Lng', 'Accuracy', 'Address', 'Device'],
  Photos:     ['PhotoId', 'JobId', 'Kind', 'Email', 'Name', 'Timestamp', 'Lat', 'Lng', 'Accuracy', 'Address', 'Caption',
               'Sha256', 'HashMatches', 'DriveUrl', 'FileId', 'Device'],
  Reports:    ['ReportId', 'Type', 'Title', 'Site', 'Date', 'Email', 'Name', 'Summary', 'Issues', 'Urgent', 'Data',
               'PhotoIds', 'DocUrl', 'SignatureUrl', 'Timestamp', 'Lat', 'Lng', 'Accuracy', 'Address', 'Device',
               'Status', 'ReviewedBy', 'ReviewedAt', 'ReviewNote', 'FollowUpClosed', 'CloseOutRef', 'SentBy', 'SentAt', 'SentTo', 'PdfUrl', 'JobId', 'ReviewedByEmail', 'SentByEmail'],
  Signoffs:   ['SignoffId', 'JobId', 'SignerName', 'SignerRole', 'StaffEmail', 'StaffName', 'Timestamp', 'Lat', 'Lng',
               'Accuracy', 'Address', 'Comments', 'Rating', 'Sha256', 'SignatureUrl', 'ReportDocUrl', 'Device'],
  Inventory:  ['ItemId', 'Site', 'Item', 'Category', 'Unit', 'Qty', 'MinQty', 'Location', 'Supplier', 'Updated', 'Flagged', 'FlaggedBy', 'FlaggedAt', 'FlaggedByEmail'],
  StockMoves: ['MoveId', 'ItemId', 'Site', 'Item', 'Change', 'Reason', 'JobId', 'Email', 'Name', 'Timestamp'],
  Settings:   ['Key', 'Value', 'UpdatedBy', 'UpdatedAt'],
  Sales:      ['SaleId', 'Date', 'ClientName', 'JobId', 'Description', 'Amount', 'Method', 'Status', 'Email', 'Name', 'Created'],
};
// Columns kept as plain text so Sheets does not turn them into dates, times or formulas.
const TEXT_COLUMNS = { Staff: ['Phone'], Clients: ['Phone'], Jobs: ['Date', 'Start', 'End'], Sales: ['Date'], Reports: ['Date'] };
const JOB_STATUSES = ['Scheduled', 'In progress', 'Submitted', 'Completed', 'Cancelled'];

/* ------------------------------------------------------------------ setup */

function setup() {
  const props = PropertiesService.getScriptProperties();
  let root = props.getProperty('ROOT_FOLDER_ID') ? DriveApp.getFolderById(props.getProperty('ROOT_FOLDER_ID')) : null;
  if (!root) {
    root = DriveApp.createFolder('MRB Cleaning App');
    props.setProperty('ROOT_FOLDER_ID', root.getId());
  }
  ['PHOTOS', 'SIGNATURES', 'REPORTS'].forEach(function (k) {
    if (!props.getProperty(k + '_FOLDER_ID')) {
      const name = k.charAt(0) + k.slice(1).toLowerCase();
      props.setProperty(k + '_FOLDER_ID', root.createFolder(name).getId());
    }
  });

  let ss;
  if (props.getProperty('SHEET_ID')) {
    ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  } else {
    ss = SpreadsheetApp.create('MRB Cleaning – Operations');
    props.setProperty('SHEET_ID', ss.getId());
    DriveApp.getFileById(ss.getId()).moveTo(root);
  }
  ss.setSpreadsheetTimeZone(TZ);
  Object.keys(SHEETS).forEach(function (name) {
    const headers = SHEETS[name];
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(headers);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#e8f1fb');
    }
    addMissingColumns_(sh, headers);
    (TEXT_COLUMNS[name] || []).forEach(function (col) {
      const c = headers.indexOf(col) + 1;
      sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@');
    });
  });
  const blank = ss.getSheetByName('Sheet1');
  if (blank && ss.getSheets().length > 1) ss.deleteSheet(blank);

  if (!props.getProperty('CALENDAR_ID')) {
    const cal = CalendarApp.createCalendar('MRB Cleaning Jobs', { timeZone: TZ, color: CalendarApp.Color.BLUE });
    props.setProperty('CALENDAR_ID', cal.getId());
  }

  const me = Session.getEffectiveUser().getEmail().toLowerCase();
  if (!rows_('Staff').some(function (s) { return s.email === me; })) {
    append_('Staff', { email: me, name: 'Super Admin', roles: 'superadmin', active: true, added: new Date() });
  }
  Logger.log('Setup done.\nSheet: ' + ss.getUrl() + '\nDrive folder: ' + root.getUrl() + '\nSuper Admin: ' + me);
}

// Adds any new columns (from a newer version of this script) to an existing tab.
function addMissingColumns_(sh, headers) {
  const have = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
  headers.forEach(function (h) {
    if (have.indexOf(h) < 0) {
      const c = sh.getLastColumn() + 1;
      sh.getRange(1, c).setValue(h).setFontWeight('bold').setBackground('#e8f1fb');
      have.push(h);
    }
  });
}
// Upgrades the Sheet once after a new version is deployed, so setup() need not be re-run.
const SCHEMA_VERSION = '11';
function ensureSchema_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('SCHEMA_VERSION') === SCHEMA_VERSION) return;
  withLock_(function () {
    Object.keys(SHEETS).forEach(function (name) {
      const sh = ss_().getSheetByName(name) || ss_().insertSheet(name);
      if (sh.getLastRow() === 0) sh.appendRow(SHEETS[name]);
      addMissingColumns_(sh, SHEETS[name]);
    });
    migrateRoles_();
    props.setProperty('SCHEMA_VERSION', SCHEMA_VERSION);
  });
}

/* ------------------------------------------------------------- web entry */

function doGet() {
  return json_({ ok: true, app: 'MRB Cleaning backend', time: new Date().toISOString() });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (PUBLIC_ACTIONS[body.action]) { // the client's feedback form: no sign-in, only a one-time link
      ensureSchema_();
      return json_({ ok: true, data: PUBLIC_ACTIONS[body.action](body.data || {}) });
    }
    const user = authenticate_(body.token);
    ensureSchema_();
    const fn = ACTIONS[body.action];
    if (!fn) throw new Error('Unknown action: ' + body.action);
    return json_({ ok: true, data: fn(user, body.data || {}) });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

const PUBLIC_ACTIONS = { feedbackInfo: feedbackInfo_, submitFeedback: submitFeedback_ };

const ACTIONS = {
  requestFeedback: requestFeedback_,
  me: function (u) { return u; },
  load: load_,
  saveJob: saveJob_,
  setJobStatus: setJobStatus_,
  saveClient: saveClient_,
  clock: clock_,
  geocode: geocode_,
  uploadPhoto: uploadPhoto_,
  signoff: signoff_,
  saveItem: saveItem_,
  moveStock: moveStock_,
  saveMyProfile: saveMyProfile_,
  flagStock: flagStock_,
  saveSale: saveSale_,
  saveStaff: saveStaff_,
  submitReport: submitReport_,
  reviewReport: reviewReport_,
  markReportSent: markReportSent_,
  sendReport: sendReport_,
  setMyPhoto: setMyPhoto_,
  saveSetting: saveSetting_,
};

/* ------------------------------------------------------------------- auth */

function authenticate_(token) {
  if (!token) throw new Error('Please sign in.');
  const cache = CacheService.getScriptCache();
  const key = 'tok_' + hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)).slice(0, 48);
  let ident = cache.get(key) ? JSON.parse(cache.get(key)) : null;
  if (!ident) {
    const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token),
      { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) throw new Error('Your sign-in has expired. Please sign in again.');
    const info = JSON.parse(res.getContentText());
    if (info.aud !== GOOGLE_CLIENT_ID) throw new Error('Sign-in was for a different app.');
    if (String(info.email_verified) !== 'true') throw new Error('Your Google email is not verified.');
    ident = { email: String(info.email).toLowerCase(), googleName: info.name || '', picture: /^https:\/\//.test(info.picture || '') ? info.picture : '', fresh: true };
    const ttl = Math.max(60, Math.min(3000, Number(info.exp) - Math.floor(Date.now() / 1000) - 60));
    cache.put(key, JSON.stringify(ident), ttl);
  }
  const staff = rows_('Staff').filter(function (s) { return s.email === ident.email; })[0];
  if (!staff || !truthy_(staff.active)) {
    throw new Error(ident.email + ' is not on the MRB staff list. Ask a Super Admin to add you.');
  }
  // Keep their Google account photo on the Staff sheet; it is the default profile photo.
  if (ident.fresh && ident.picture && staff.googlePhoto !== ident.picture) {
    try { update_('Staff', 'email', staff.email, { googlePhoto: ident.picture }); } catch (e) {}
  }
  return { email: staff.email, name: staff.name || ident.googleName || staff.email, roles: parseRoles_(staff.roles) };
}

function parseRoles_(s) {
  const out = [];
  String(s || '').toLowerCase().replace(/super\s+admin/g, 'superadmin').replace(/team\s+leader/g, 'teamleader').split(/[,;\s+]+/).forEach(function (r) {
    r = OLD_ROLES[r] || r;
    if (ROLES.indexOf(r) >= 0 && out.indexOf(r) < 0) out.push(r);
  });
  return out;
}
function isTop_(u) { return TOP_ROLES.some(function (r) { return u.roles.indexOf(r) >= 0; }); }
function has_(u) {
  const want = Array.prototype.slice.call(arguments, 1);
  return isTop_(u) || want.some(function (r) { return u.roles.indexOf(r) >= 0; });
}
// Rewrites old role names (owner, scheduler, sales) in the Staff tab once.
function migrateRoles_() {
  const sh = ss_().getSheetByName('Staff');
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(key_);
  const c = head.indexOf('roles');
  if (c < 0 || sh.getLastRow() < 2) return;
  const rng = sh.getRange(2, c + 1, sh.getLastRow() - 1, 1);
  rng.setValues(rng.getValues().map(function (row) { return [row[0] === '' ? '' : parseRoles_(row[0]).join(', ')]; }));
}
function need_(u) {
  if (!has_.apply(null, arguments)) throw new Error('Your role is not allowed to do that.');
}

/* -------------------------------------------------------------- handlers */

function load_(u) {
  const out = { user: u, statuses: JOB_STATUSES, roles: ROLES };
  out.staff = rows_('Staff').filter(function (s) { return truthy_(s.active) || has_(u); })
    .map(function (s) {
      const see = has_(u, 'admin') || s.email === u.email; // personal details: only Admins and the person themself
      return { email: s.email, name: s.name, roles: parseRoles_(s.roles), phone: see ? String(s.phone || '') : '', active: truthy_(s.active), photo: String(s.photo || ''), googlePhoto: String(s.googlePhoto || ''),
        address: see ? String(s.address || '') : '', dob: see ? ymd_(s.dob) : '', emergencyName: see ? String(s.emergencyName || '') : '', emergencyPhone: see ? String(s.emergencyPhone || '') : '' };
    });

  const allJobs = rows_('Jobs');
  const mine = function (j) { return splitEmails_(j.assignedEmails).indexOf(u.email) >= 0; };
  out.jobs = has_(u, 'admin') ? allJobs : allJobs.filter(mine);
  const jobIds = {};
  out.jobs.forEach(function (j) { jobIds[j.jobId] = true; });

  out.clients = has_(u, 'admin') ? rows_('Clients') : [];
  out.timelog = has_(u, 'admin', 'teamleader') ? rows_('TimeLog') : rows_('TimeLog').filter(function (t) { return t.email === u.email; });
  out.photos = has_(u, 'admin') ? rows_('Photos') : rows_('Photos').filter(function (p) { return jobIds[p.jobId]; });
  out.signoffs = has_(u, 'admin') ? rows_('Signoffs') : rows_('Signoffs').filter(function (s) { return jobIds[s.jobId]; });
  out.inventory = has_(u, 'restocker', 'worker', 'teamleader', 'admin') ? rows_('Inventory') : [];
  out.moves = has_(u, 'restocker', 'teamleader', 'admin') ? rows_('StockMoves') : [];
  out.sales = has_(u, 'admin') ? rows_('Sales') : [];
  out.feedback = has_(u, 'admin', 'teamleader') ? rows_('Feedback').map(function (f) { delete f.token; return f; }) : [];
  out.reports = has_(u, 'admin', 'teamleader') ? rows_('Reports') : rows_('Reports').filter(function (r) { return r.email === u.email; });
  out.reports.forEach(function (r) {
    try { r.data = JSON.parse(r.data || '{}'); } catch (e) { r.data = {}; }
    r.urgent = truthy_(r.urgent);
    delete r.device;
  });
  if (has_(u, 'teamleader', 'admin')) {
    out.photos = out.photos.concat(rows_('Photos').filter(function (p) { return String(p.jobId).indexOf('R-') === 0 && !out.photos.some(function (q) { return q.photoId === p.photoId; }); }));
  }
  out.settings = {};
  rows_('Settings').forEach(function (r) { out.settings[r.key] = String(r.value); });
  ['photos', 'signoffs', 'timelog'].forEach(function (k) {
    out[k].forEach(function (r) {
      try { r.deviceSummary = JSON.parse(r.device || '{}').summary || ''; } catch (e) { r.deviceSummary = ''; }
      delete r.device;
    });
  });
  return out;
}

function saveJob_(u, d) {
  need_(u, 'admin');
  const j = d.job || {};
  if (!j.date || !j.clientName) throw new Error('A job needs a date and a client.');
  if (j.status && JOB_STATUSES.indexOf(j.status) < 0) throw new Error('Unknown status.');
  return withLock_(function () {
    let clientId = j.clientId;
    if (!clientId) {
      clientId = uid_('C');
      append_('Clients', { clientId: clientId, name: j.clientName, phone: j.clientPhone || '', email: j.clientEmail || '',
        address: j.address || '', notes: '', created: new Date() });
    }
    const rec = {
      date: j.date, start: j.start || '', end: j.end || '', clientId: clientId, clientName: j.clientName,
      address: j.address || '', service: j.service || 'Cleaning', assignedEmails: splitEmails_(j.assignedEmails).join(', '),
      status: j.status || 'Scheduled', price: num_(j.price), notes: j.notes || '', updated: new Date(),
    };
    let saved;
    if (j.jobId) {
      const prev = find_('Jobs', 'jobId', j.jobId);
      if (!prev) throw new Error('Job not found.');
      rec.calendarEventId = syncCalendar_(Object.assign({}, prev, rec, { jobId: j.jobId }));
      saved = update_('Jobs', 'jobId', j.jobId, rec);
    } else {
      rec.jobId = uid_('J');
      rec.createdBy = u.email;
      rec.created = new Date();
      rec.calendarEventId = syncCalendar_(rec);
      saved = append_('Jobs', rec);
    }
    return cleanRow_(saved);
  });
}

function setJobStatus_(u, d) {
  if (JOB_STATUSES.indexOf(d.status) < 0) throw new Error('Unknown status.');
  if (d.status === 'Submitted' || d.status === 'Completed') throw new Error('A job is marked Submitted when its work report is sent in, and Completed when that report is reviewed.');
  return withLock_(function () {
    const job = find_('Jobs', 'jobId', d.jobId);
    if (!job) throw new Error('Job not found.');
    if (!has_(u, 'admin', 'teamleader')) throw new Error('Only a Team Leader or Admin can change the status of a job.');
    if (!has_(u, 'admin') && splitEmails_(job.assignedEmails).indexOf(u.email) < 0) throw new Error('This job is not assigned to you.');
    const patch = { status: d.status, updated: new Date() };
    patch.calendarEventId = syncCalendar_(Object.assign({}, job, patch));
    return cleanRow_(update_('Jobs', 'jobId', d.jobId, patch));
  });
}

function saveClient_(u, d) {
  need_(u, 'admin');
  const c = d.client || {};
  if (!c.name) throw new Error('Client name is required.');
  return withLock_(function () {
    const rec = { name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || '', notes: c.notes || '' };
    if (c.clientId) return cleanRow_(update_('Clients', 'clientId', c.clientId, rec));
    rec.clientId = uid_('C');
    rec.created = new Date();
    return append_('Clients', rec);
  });
}

function clock_(u, d) {
  if (['in', 'out'].indexOf(d.type) < 0) throw new Error('Clock type must be in or out.');
  return withLock_(function () {
    return append_('TimeLog', {
      logId: uid_('T'), email: u.email, name: u.name, jobId: d.jobId || '', type: d.type, timestamp: new Date(),
      lat: num_(d.lat), lng: num_(d.lng), accuracy: num_(d.accuracy), address: d.address || '', device: d.device || {},
    });
  });
}

function geocode_(u, d) {
  try {
    const r = Maps.newGeocoder().reverseGeocode(Number(d.lat), Number(d.lng));
    return { address: r.results && r.results.length ? r.results[0].formatted_address : '' };
  } catch (err) {
    return { address: '' };
  }
}

function uploadPhoto_(u, d) {
  // A photo belongs either to a job (J-…) or to an in-app report that is being filled in (R-…).
  let refId, folderName;
  if (/^R-[\w-]+$/.test(String(d.jobId || ''))) {
    refId = d.jobId;
    folderName = refId + ' – ' + (d.site || 'site') + ' ' + (d.formTitle || 'report');
  } else {
    const job = jobForWorker_(u, d.jobId);
    refId = job.jobId;
    folderName = job.jobId + ' – ' + job.clientName;
  }
  const bytes = Utilities.base64Decode(d.image);
  const serverHash = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes));
  const stamp = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss');
  const blob = Utilities.newBlob(bytes, 'image/jpeg', refId + '_' + (d.kind || 'photo') + '_' + stamp + '.jpg');
  const file = subfolder_('PHOTOS_FOLDER_ID', folderName).createFile(blob);
  file.setDescription('MRB geotagged photo. SHA-256 ' + serverHash + '. ' + (d.address || '') + ' (' + d.lat + ', ' + d.lng + ')');
  return withLock_(function () {
    return append_('Photos', {
      photoId: uid_('P'), jobId: refId, kind: d.kind || '', email: u.email, name: u.name, timestamp: new Date(),
      lat: num_(d.lat), lng: num_(d.lng), accuracy: num_(d.accuracy), address: d.address || '', caption: d.caption || '',
      sha256: serverHash, hashMatches: serverHash === String(d.sha256 || '').toLowerCase(),
      driveUrl: file.getUrl(), fileId: file.getId(), device: d.device || {},
    });
  });
}

function signoff_(u, d) {
  const job = jobForWorker_(u, d.jobId);
  if (!d.signerName || !d.signature) throw new Error('Signer name and signature are required.');
  const bytes = Utilities.base64Decode(d.signature);
  const sigFile = DriveApp.getFolderById(prop_('SIGNATURES_FOLDER_ID'))
    .createFile(Utilities.newBlob(bytes, 'image/png', job.jobId + '_signature_' + Utilities.formatDate(new Date(), TZ, 'yyyyMMdd-HHmmss') + '.png'));
  const rec = {
    signoffId: uid_('S'), jobId: job.jobId, signerName: d.signerName, signerRole: d.signerRole || 'Customer',
    staffEmail: u.email, staffName: u.name, timestamp: new Date(), lat: num_(d.lat), lng: num_(d.lng),
    accuracy: num_(d.accuracy), address: d.address || '', comments: d.comments || '', rating: num_(d.rating),
    sha256: String(d.sha256 || ''), signatureUrl: sigFile.getUrl(), device: d.device || {},
  };
  rec.reportDocUrl = makeReport_(job, rec, sigFile);
  return withLock_(function () {
    append_('Signoffs', rec);
    const patch = { status: 'Completed', updated: new Date() };
    patch.calendarEventId = syncCalendar_(Object.assign({}, job, patch));
    update_('Jobs', 'jobId', job.jobId, patch);
    const out = cleanRow_(rec);
    delete out.device;
    return out;
  });
}

function saveItem_(u, d) {
  need_(u, 'restocker');
  const it = d.item || {};
  if (!it.item) throw new Error('Item name is required.');
  return withLock_(function () {
    const rec = { site: it.site || '', item: it.item, category: it.category || '', unit: it.unit || 'unit', qty: num_(it.qty), minQty: num_(it.minQty),
      location: it.location || '', supplier: it.supplier || '', updated: new Date() };
    if (it.itemId) return cleanRow_(update_('Inventory', 'itemId', it.itemId, rec));
    rec.itemId = uid_('I');
    return cleanRow_(append_('Inventory', rec));
  });
}

function moveStock_(u, d) {
  need_(u, 'restocker', 'worker', 'teamleader', 'admin');
  const change = Number(d.change);
  if (!change) throw new Error('Enter how many were added or used.');
  if (change > 0 && !has_(u, 'restocker')) throw new Error('Only restockers can add stock.');
  return withLock_(function () {
    const item = find_('Inventory', 'itemId', d.itemId);
    if (!item) throw new Error('Item not found.');
    const qty = num_(item.qty) + change;
    const patch = { qty: qty, updated: new Date() };
    if (change > 0) { patch.flagged = false; patch.flaggedBy = ''; patch.flaggedAt = ''; } // restocking clears a low flag
    const saved = update_('Inventory', 'itemId', d.itemId, patch);
    const move = append_('StockMoves', { moveId: uid_('M'), itemId: d.itemId, site: item.site || '', item: item.item, change: change,
      reason: d.reason || (change > 0 ? 'Restock' : 'Used on job'), jobId: d.jobId || '', email: u.email, name: u.name, timestamp: new Date() });
    return { item: cleanRow_(saved), move: cleanRow_(move) };
  });
}

// Anyone who works with stock can flag an item as running low (or clear the flag). Logged in StockMoves.
function flagStock_(u, d) {
  need_(u, 'restocker', 'worker', 'teamleader', 'admin');
  return withLock_(function () {
    const item = find_('Inventory', 'itemId', d.itemId);
    if (!item) throw new Error('Item not found.');
    const on = !!d.on;
    const saved = update_('Inventory', 'itemId', d.itemId, on ? { flagged: true, flaggedBy: u.name, flaggedByEmail: u.email, flaggedAt: new Date() } : { flagged: false, flaggedBy: '', flaggedByEmail: '', flaggedAt: '' });
    const move = append_('StockMoves', { moveId: uid_('M'), itemId: d.itemId, site: item.site || '', item: item.item, change: 0,
      reason: on ? 'Flagged low' : 'Flag cleared', jobId: '', email: u.email, name: u.name, timestamp: new Date() });
    return { item: cleanRow_(saved), move: cleanRow_(move) };
  });
}

function saveSale_(u, d) {
  need_(u, 'admin');
  const s = d.sale || {};
  if (!s.date || !s.clientName) throw new Error('A sale needs a date and a client.');
  return withLock_(function () {
    const rec = { date: s.date, clientName: s.clientName, jobId: s.jobId || '', description: s.description || '',
      amount: num_(s.amount), method: s.method || '', status: s.status || 'Unpaid' };
    if (s.saleId) return cleanRow_(update_('Sales', 'saleId', s.saleId, rec));
    rec.saleId = uid_('$');
    rec.email = u.email;
    rec.name = u.name;
    rec.created = new Date();
    return cleanRow_(append_('Sales', rec));
  });
}

// Anyone may update their own contact details and date of birth.
function saveMyProfile_(u, d) {
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(String(d.dob || '')) ? String(d.dob) : '';
  const rec = { phone: String(d.phone || '').slice(0, 40), address: String(d.address || '').slice(0, 200), dob: dob,
    emergencyName: String(d.emergencyName || '').slice(0, 100), emergencyPhone: String(d.emergencyPhone || '').slice(0, 40) };
  return withLock_(function () {
    update_('Staff', 'email', u.email, { phone: "'" + rec.phone, address: rec.address, dob: dob ? "'" + dob : '', emergencyName: rec.emergencyName, emergencyPhone: "'" + rec.emergencyPhone });
    return rec;
  });
}
function ymd_(v) {
  if (!v) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v).replace(/^'/, ''));
  return m ? m[1] : '';
}

// Anyone may set or clear their own profile photo: a small square JPEG (about 10 KB) kept on the Staff sheet.
function setMyPhoto_(u, d) {
  const photo = String(d.photo || '');
  if (photo && (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(photo) || photo.length > 45000)) throw new Error('That photo could not be used. Try another one.');
  return withLock_(function () {
    update_('Staff', 'email', u.email, { photo: photo });
    return { ok: true };
  });
}

/* ------------------------------------------------------- client feedback */
// Where clients fill in the feedback form (the website's feedback.html).
const FEEDBACK_PAGE = 'https://lemonaidexxx.github.io/mrbcleaningservices/feedback.html';

// Emails the client a one-time link to a short form with 1–5 stars. d = { site, email, clientName, reportId }
function requestFeedback_(u, d) {
  need_(u, 'admin', 'teamleader');
  const email = String(d.email || '').trim().toLowerCase();
  if (!d.site || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter the site and a valid client email.');
  const rec = newFeedback_(u, d.site, email, d.clientName, d.reportId);
  const link = feedbackLink_(rec);
  const h = html_;
  MailApp.sendEmail({
    to: email,
    subject: 'How did we do? – MR. B Cleaning & Services',
    name: 'MR. B Cleaning & Services',
    body: 'Hello' + (rec.clientName ? ' ' + rec.clientName : '') + ',\n\nHow was our cleaning at ' + rec.site + '? It takes under a minute:\n' + link + '\n\nThank you,\nMR. B Cleaning & Services',
    htmlBody: '<p>Hello' + (rec.clientName ? ' ' + h(rec.clientName) : '') + ',</p><p>How was our cleaning at <strong>' + h(rec.site) + '</strong>? It takes under a minute.</p>' +
      '<p><a href="' + link + '" style="display:inline-block;background:#1a6fb8;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Rate our service</a></p>' +
      '<p>Thank you,<br>MR. B Cleaning &amp; Services</p>',
  });
  withLock_(function () { append_('Feedback', rec); });
  const out = cleanRow_(rec);
  delete out.token;
  return out;
}

function feedbackInfo_(d) {
  const f = find_('Feedback', 'token', String(d.t || ''));
  if (!f || !d.t) throw new Error('This feedback link is not valid.');
  return { site: f.site, clientName: f.clientName, done: !!f.submittedAt };
}

function submitFeedback_(d) {
  const t = String(d.t || '');
  const r = Math.round(Number(d.rating));
  if (!(r >= 1 && r <= 5)) throw new Error('Pick 1 to 5 stars.');
  return withLock_(function () {
    const f = find_('Feedback', 'token', t);
    if (!f || !t) throw new Error('This feedback link is not valid.');
    if (f.submittedAt) throw new Error('Thanks — feedback was already sent with this link.');
    update_('Feedback', 'token', t, { rating: r, comment: String(d.comment || '').slice(0, 1000), request: String(d.request || '').slice(0, 1000),
      clientName: String(d.name || f.clientName || '').slice(0, 100), submittedAt: new Date() });
    return { ok: true };
  });
}

function newFeedback_(u, site, email, clientName, reportId) {
  return { token: Utilities.getUuid(), site: String(site).slice(0, 120), reportId: reportId || '', clientEmail: email,
    clientName: String(clientName || '').slice(0, 100), requestedBy: u.name, requestedByEmail: u.email, requestedAt: new Date(), rating: '', comment: '', request: '', submittedAt: '' };
}
function feedbackLink_(rec) { return FEEDBACK_PAGE + '?t=' + encodeURIComponent(rec.token); }
function html_(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
const EMAIL_RE_ = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function emailList_(v) {
  const list = String(v || '').split(/[,;\s]+/).map(function (e) { return e.trim().toLowerCase(); }).filter(String);
  list.forEach(function (e) { if (!EMAIL_RE_.test(e)) throw new Error('Check the email address: ' + e); });
  if (list.length > 5) throw new Error('Send to 5 addresses at most.');
  return list;
}

// Emails a reviewed client report to the client with its PDF attached, then marks it as sent.
// d = { reportId, to, cc, message, askFeedback }
function sendReport_(u, d) {
  need_.apply(null, [u].concat(REVIEW_ROLES));
  const r = find_('Reports', 'reportId', d.reportId);
  if (!r) throw new Error('Report not found.');
  if (CLIENT_FACING.indexOf(r.type) < 0) throw new Error('Only client reports are sent to clients.');
  if (!r.reviewedBy) throw new Error('Review the report before sending it.');
  if (!r.docUrl) throw new Error('This report has no PDF yet.');
  const to = emailList_(d.to), cc = emailList_(d.cc);
  if (!to.length) throw new Error('Enter the client\'s email.');

  const pdfUrl = savePdf_(r.docUrl, r.pdfUrl);
  const pdfId = (String(pdfUrl).match(/[-\w]{25,}/) || [])[0];
  if (!pdfId) throw new Error('Could not make the PDF. Try again.');
  const pdf = DriveApp.getFileById(pdfId).getBlob();
  const dateTxt = Utilities.formatDate(r.date instanceof Date ? r.date : new Date(String(r.date) + 'T00:00:00'), TZ, 'd MMM yyyy');
  pdf.setName(r.title + ' - ' + r.site + ' - ' + dateTxt + '.pdf');

  const fb = d.askFeedback ? newFeedback_(u, r.site, to[0], '', r.reportId) : null;
  const msg = String(d.message || '').slice(0, 3000).trim() || ('Hello,\n\nPlease find attached the ' + r.title + ' for ' + r.site + ' on ' + dateTxt + '.');
  const sign = 'Kind regards,\n' + u.name + '\nMR. B Cleaning & Services';
  const btn = fb ? '<p style="margin:18px 0 6px">How did we do? It takes under a minute.</p><p><a href="' + feedbackLink_(fb) +
    '" style="display:inline-block;background:#1a6fb8;color:#fff;padding:10px 18px;border-radius:10px;text-decoration:none;font-weight:600">Rate our service</a></p>' : '';
  MailApp.sendEmail({
    to: to.join(','),
    cc: cc.join(','),
    replyTo: u.email,
    name: 'MR. B Cleaning & Services',
    subject: r.title + ' – ' + r.site + ' – ' + dateTxt,
    body: msg + '\n\n' + (fb ? 'How did we do? ' + feedbackLink_(fb) + '\n\n' : '') + sign,
    htmlBody: '<div style="font-family:Arial,sans-serif;font-size:14px;color:#18181b">' + html_(msg).replace(/\n/g, '<br>') + btn +
      '<p style="margin-top:18px">' + html_(sign).replace(/\n/g, '<br>') + '</p></div>',
    attachments: [pdf],
  });

  const sentTo = to.concat(cc).join(', ');
  appendToDoc_(r.docUrl, 'Report Sent', [['Date sent', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')], ['Sent by', u.name], ['Sent to', sentTo]]);
  return withLock_(function () {
    if (fb) append_('Feedback', fb);
    const out = { report: reportOut_(update_('Reports', 'reportId', d.reportId, { status: 'Sent', sentBy: u.name, sentByEmail: u.email, sentAt: new Date(), sentTo: sentTo.slice(0, 200), pdfUrl: pdfUrl })) };
    if (fb) { out.feedback = cleanRow_(fb); delete out.feedback.token; }
    return out;
  });
}

// Run once from the editor after updating, so Google asks for permission to send email.
function authorizeEmail() {
  Logger.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
}

function saveStaff_(u, d) {
  if (u.roles.indexOf('superadmin') < 0) throw new Error('Only a Super Admin can change the team.');
  const s = d.staff || {};
  const email = String(s.email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid Google email.');
  const roles = (Array.isArray(s.roles) ? s.roles : parseRoles_(s.roles)).filter(function (r) { return ROLES.indexOf(r) >= 0; });
  if (!roles.length) throw new Error('Pick at least one role.');
  if (email === u.email && (roles.indexOf('superadmin') < 0 || s.active === false)) throw new Error('You cannot remove your own Super Admin access.');
  return withLock_(function () {
    const rec = { name: s.name || email, roles: roles.join(', '), phone: s.phone || '', active: s.active !== false };
    if (find_('Staff', 'email', email)) update_('Staff', 'email', email, rec);
    else append_('Staff', Object.assign({ email: email, added: new Date() }, rec));
    return { email: email, name: rec.name, roles: roles, phone: rec.phone, active: rec.active };
  });
}

/**
 * Saves one in-app form (site inspection, stock count, shift report, service report).
 * d = { reportId, type, title, site, date, summary, issues, urgent, data, printable, photoIds,
 *       signature (png base64, optional), makeDoc, counts (stock only), lat, lng, accuracy, address, device }
 */
function submitReport_(u, d) {
  const allowed = FORM_ROLES[d.type];
  if (!allowed) throw new Error('Unknown form.');
  need_.apply(null, [u].concat(allowed));
  if (!/^R-[\w-]+$/.test(String(d.reportId || ''))) throw new Error('Missing report reference.');
  if (!d.site || !d.date) throw new Error('Site and date are required.');
  if (find_('Reports', 'reportId', d.reportId)) throw new Error('This report was already submitted.');

  let sigFile = null;
  if (d.signature) {
    sigFile = DriveApp.getFolderById(prop_('SIGNATURES_FOLDER_ID')).createFile(
      Utilities.newBlob(Utilities.base64Decode(d.signature), 'image/png', d.reportId + '_signature.png'));
  }
  const rec = {
    reportId: d.reportId, type: d.type, title: d.title || d.type, site: d.site, date: d.date, email: u.email, name: u.name,
    summary: String(d.summary || '').slice(0, 500), issues: num_(d.issues), urgent: !!d.urgent, data: d.data || {},
    photoIds: (d.photoIds || []).join(', '), docUrl: '', signatureUrl: sigFile ? sigFile.getUrl() : '', timestamp: new Date(),
    lat: num_(d.lat), lng: num_(d.lng), accuracy: num_(d.accuracy), address: d.address || '', device: d.device || {}, status: 'Submitted',
  };
  // A work report sent in from a job links to it (only by someone on that job, or an Admin).
  if (d.jobId) {
    const job = find_('Jobs', 'jobId', d.jobId);
    if (job && (has_(u, 'admin') || splitEmails_(job.assignedEmails).indexOf(u.email) >= 0)) rec.jobId = job.jobId;
  }
  if (d.makeDoc) {
    rec.docUrl = buildReportDoc_(rec, d.printable || [], sigFile);
    rec.pdfUrl = savePdf_(rec.docUrl, '');
  }

  return withLock_(function () {
    append_('Reports', rec);
    if (d.type === 'stock') applyStockCount_(u, d.site, d.counts || [], d.reportId);
    if (rec.jobId) setJobStatusAuto_(rec.jobId, 'Submitted');
    const out = cleanRow_(rec);
    delete out.device;
    return out;
  });
}

/**
 * Manager review — the "Reviewed by" / "Manager Review if Required" blocks in the templates.
 * d = { reportId, note, followUpClosed: 'Yes' | 'No' | 'Not applicable', closeOutRef }
 */
function reviewReport_(u, d) {
  need_.apply(null, [u].concat(REVIEW_ROLES));
  const r = find_('Reports', 'reportId', d.reportId);
  if (!r) throw new Error('Report not found.');
  if (r.email === u.email && !isTop_(u)) throw new Error('Someone else must review your own report.');
  const fu = ['Yes', 'No', 'Not applicable'].indexOf(d.followUpClosed) >= 0 ? d.followUpClosed : 'Not applicable';
  const patch = { status: r.status === 'Sent' ? 'Sent' : 'Reviewed', reviewedBy: u.name, reviewedByEmail: u.email, reviewedAt: new Date(),
    reviewNote: String(d.note || '').slice(0, 1000), followUpClosed: fu, closeOutRef: String(d.closeOutRef || '').slice(0, 200) };
  if (r.docUrl) appendToDoc_(r.docUrl, 'Manager Review', [['Reviewed by', u.name],
    ['Review date', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')], ['Follow up closed', fu],
    ['Close out reference', patch.closeOutRef || '—'], ['Review note', patch.reviewNote || '—']]);
  if (r.docUrl) patch.pdfUrl = savePdf_(r.docUrl, r.pdfUrl) || r.pdfUrl || '';
  return withLock_(function () {
    const out = reportOut_(update_('Reports', 'reportId', d.reportId, patch));
    if (r.jobId) setJobStatusAuto_(r.jobId, 'Completed'); // reviewed work report → job completed
    return out;
  });
}

// Moves a job to Submitted or Completed (called inside a lock) and updates its calendar event.
function setJobStatusAuto_(jobId, status) {
  const job = find_('Jobs', 'jobId', jobId);
  if (!job || job.status === 'Cancelled' || (status === 'Submitted' && job.status === 'Completed')) return;
  const patch = { status: status, updated: new Date() };
  try { patch.calendarEventId = syncCalendar_(Object.assign({}, job, patch)); } catch (e) {}
  update_('Jobs', 'jobId', jobId, patch);
}

// Records that a client-facing report went to the client ("Date sent"). d = { reportId, sentTo }
function markReportSent_(u, d) {
  need_.apply(null, [u].concat(REVIEW_ROLES));
  const r = find_('Reports', 'reportId', d.reportId);
  if (!r) throw new Error('Report not found.');
  if (CLIENT_FACING.indexOf(r.type) < 0) throw new Error('Only client reports are sent to clients.');
  if (!r.reviewedBy) throw new Error('Review the report before marking it as sent.');
  const patch = { status: 'Sent', sentBy: u.name, sentByEmail: u.email, sentAt: new Date(), sentTo: String(d.sentTo || '').slice(0, 200) };
  if (r.docUrl) appendToDoc_(r.docUrl, 'Report Sent', [['Date sent', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')],
    ['Sent by', u.name], ['Sent to', patch.sentTo || '—']]);
  if (r.docUrl) patch.pdfUrl = savePdf_(r.docUrl, r.pdfUrl) || r.pdfUrl || '';
  return withLock_(function () { return reportOut_(update_('Reports', 'reportId', d.reportId, patch)); });
}

function reportOut_(r) {
  const o = cleanRow_(r);
  try { o.data = JSON.parse(o.data || '{}'); } catch (e) { o.data = {}; }
  o.urgent = truthy_(o.urgent);
  delete o.device;
  return o;
}

// Saves a PDF of the report's Google Doc in the same folder, replacing the previous PDF.
// Returns the PDF's URL, or '' if the Doc could not be read.
function savePdf_(docUrl, oldPdfUrl) {
  try {
    const docFile = DriveApp.getFileById(DocumentApp.openByUrl(docUrl).getId());
    const folder = docFile.getParents().hasNext() ? docFile.getParents().next() : DriveApp.getRootFolder();
    const pdf = folder.createFile(docFile.getAs('application/pdf').setName(docFile.getName() + '.pdf'));
    const oldId = (String(oldPdfUrl || '').match(/[-\w]{25,}/) || [])[0];
    if (oldId && oldId !== pdf.getId()) { try { DriveApp.getFileById(oldId).setTrashed(true); } catch (e) { /* already gone */ } }
    return pdf.getUrl();
  } catch (e) {
    return '';
  }
}

function appendToDoc_(url, heading, rows) {
  try {
    const doc = DocumentApp.openByUrl(url);
    const body = doc.getBody();
    body.appendParagraph(heading).setHeading(DocumentApp.ParagraphHeading.HEADING2);
    body.appendTable(rows.map(function (x) { return [String(x[0]), String(x[1])]; })).setFontSize(9);
    doc.saveAndClose();
  } catch (e) { /* the Doc may have been moved or deleted; the Sheet still records the review */ }
}

function applyStockCount_(u, site, counts, reportId) {
  const inv = rows_('Inventory');
  counts.forEach(function (c) {
    if (c.qty === '' || c.qty === null || c.qty === undefined || !isFinite(Number(c.qty))) return;
    const qty = Number(c.qty);
    const names = [c.item, c.was].filter(Boolean).map(function (n) { return String(n).toLowerCase(); });
    const it = inv.filter(function (i) { return i.site === site && names.indexOf(String(i.item).toLowerCase()) >= 0; })[0];
    let itemId, prev = 0;
    if (it) {
      itemId = it.itemId;
      prev = num_(it.qty);
      update_('Inventory', 'itemId', itemId, { qty: qty, item: c.item, unit: c.unit || it.unit, updated: new Date() }); // also renames an item to its new name
    } else {
      itemId = uid_('I');
      append_('Inventory', { itemId: itemId, site: site, item: c.item, category: c.category || '', unit: c.unit || 'unit',
        qty: qty, minQty: num_(c.minQty), location: site, supplier: '', updated: new Date() });
    }
    if (qty !== prev) {
      append_('StockMoves', { moveId: uid_('M'), itemId: itemId, site: site, item: c.item, change: qty - prev,
        reason: 'Stock count ' + reportId, jobId: '', email: u.email, name: u.name, timestamp: new Date() });
    }
  });
}

// Turns the form's printable outline into a Google Doc laid out like the MR. B templates.
function buildReportDoc_(rec, printable, sigFile) {
  const doc = DocumentApp.create(rec.title + ' – ' + rec.site + ' – ' + rec.date);
  const body = doc.getBody();
  body.setMarginTop(36).setMarginBottom(36);
  body.appendParagraph('MR. B CLEANING & SERVICES PTY LTD').setHeading(DocumentApp.ParagraphHeading.SUBTITLE);
  body.appendParagraph(rec.title).setHeading(DocumentApp.ParagraphHeading.TITLE);
  body.appendParagraph(rec.site + ' · ' + rec.date + ' · prepared by ' + rec.name + ' · ' + rec.reportId).setFontSize(9);
  const photoBlob = function (fileId) {
    try { return DriveApp.getFileById(fileId).getBlob(); } catch (e) { return null; }
  };
  const sizeImg = function (img, w) {
    const ow = img.getWidth();
    img.setWidth(w).setHeight(Math.round(img.getHeight() * w / ow));
  };
  const styleTable = function (t, header) {
    t.setFontSize(9);
    if (header && t.getNumRows()) t.getRow(0).editAsText().setBold(true);
  };
  printable.forEach(function (blk, i) {
    body.appendParagraph((i + 1) + '  ' + blk.heading).setHeading(DocumentApp.ParagraphHeading.HEADING2);
    if (blk.note) body.appendParagraph(String(blk.note)).setItalic(true).setFontSize(9);
    if (blk.rows && blk.rows.length) {
      styleTable(body.appendTable(blk.rows.map(function (r) { return [String(r[0]), String(r[1] == null ? '' : r[1])]; })), false);
    }
    (blk.tables || (blk.table ? [blk.table] : [])).forEach(function (tb) {
      if (!tb.rows || !tb.rows.length) return;
      const data = [tb.head].concat(tb.rows).map(function (r) { return r.map(function (c) { return String(c == null ? '' : c); }); });
      styleTable(body.appendTable(data), true);
    });
    (blk.pairs || []).forEach(function (p, n) {
      const t = body.appendTable([['BEFORE PHOTO ' + (n + 1), 'AFTER PHOTO ' + (n + 1)], ['', ''], [String(p.left || ''), String(p.right || '')]]);
      styleTable(t, true);
      [p.before, p.after].forEach(function (id, col) {
        const b = id && photoBlob(id);
        if (b) sizeImg(t.getCell(1, col).appendImage(b), 220);
      });
    });
    (blk.photos || []).forEach(function (p) {
      const b = photoBlob(p.fileId);
      if (b) sizeImg(body.appendImage(b), 380);
      body.appendParagraph(String(p.caption || '')).setFontSize(8);
    });
  });
  if (sigFile) {
    body.appendParagraph('Signature').setHeading(DocumentApp.ParagraphHeading.HEADING3);
    try { sizeImg(body.appendImage(sigFile.getBlob()), 240); } catch (e) { /* ignore */ }
  }
  body.appendParagraph('Submitted ' + Utilities.formatDate(new Date(), TZ, 'd MMM yyyy HH:mm z') + ' at ' + (rec.address || '') +
    ' (' + rec.lat + ', ' + rec.lng + ' ±' + rec.accuracy + ' m) · device ' + ((rec.device && rec.device.summary) || '')).setFontSize(8).setItalic(true);
  try { body.editAsText().setFontFamily('Manrope'); } catch (e) { /* keep the Docs default font */ }
  doc.saveAndClose();
  const folder = subfolder_('REPORTS_FOLDER_ID', rec.site);
  DriveApp.getFileById(doc.getId()).moveTo(folder);
  return doc.getUrl();
}

/* --------------------------------------------------------- google extras */

function syncCalendar_(job) {
  const calId = prop_('CALENDAR_ID');
  const cal = calId ? CalendarApp.getCalendarById(calId) : null;
  if (!cal) return job.calendarEventId || '';
  let ev = null;
  if (job.calendarEventId) {
    try { ev = cal.getEventById(job.calendarEventId); } catch (e) { ev = null; }
  }
  if (job.status === 'Cancelled') {
    if (ev) ev.deleteEvent();
    return '';
  }
  const start = Utilities.parseDate(job.date + ' ' + (job.start || '09:00'), TZ, 'yyyy-MM-dd HH:mm');
  let end = Utilities.parseDate(job.date + ' ' + (job.end || job.start || '11:00'), TZ, 'yyyy-MM-dd HH:mm');
  if (end <= start) end = new Date(start.getTime() + 2 * 3600 * 1000);
  const staff = rows_('Staff');
  const names = splitEmails_(job.assignedEmails).map(function (e) {
    const s = staff.filter(function (x) { return x.email === e; })[0];
    return s ? s.name : e;
  });
  const title = (job.status === 'Completed' ? '✓ ' : '') + (job.service || 'Cleaning') + ' – ' + job.clientName;
  const desc = 'Job ' + (job.jobId || '') + '\nStatus: ' + (job.status || 'Scheduled') + '\nStaff: ' + (names.join(', ') || 'unassigned') +
    (job.price ? '\nPrice: $' + job.price : '') + (job.notes ? '\n\n' + job.notes : '');
  if (ev) {
    ev.setTitle(title);
    ev.setTime(start, end);
    ev.setLocation(job.address || '');
    ev.setDescription(desc);
  } else {
    ev = cal.createEvent(title, start, end, { location: job.address || '', description: desc });
  }
  return ev.getId();
}

function makeReport_(job, so, sigFile) {
  const doc = DocumentApp.create('Job report ' + job.jobId + ' – ' + job.clientName);
  const body = doc.getBody();
  body.appendParagraph('MR. B CLEANING & SERVICES PTY LTD').setHeading(DocumentApp.ParagraphHeading.SUBTITLE);
  body.appendParagraph('Cleaning Service Report – customer sign-off').setHeading(DocumentApp.ParagraphHeading.TITLE);
  const fmt = function (d) { return Utilities.formatDate(d instanceof Date ? d : new Date(d), TZ, 'EEE d MMM yyyy, HH:mm:ss z'); };
  body.appendTable([
    ['Job', job.jobId], ['Client', job.clientName], ['Address', job.address || ''], ['Service', job.service || ''],
    ['Scheduled', job.date + ' ' + (job.start || '') + (job.end ? '–' + job.end : '')], ['Staff', job.assignedEmails || ''],
  ]);

  body.appendParagraph('Photos').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  const photos = rows_('Photos').filter(function (p) { return p.jobId === job.jobId; });
  if (!photos.length) body.appendParagraph('No photos were taken for this job.');
  photos.forEach(function (p) {
    try {
      const img = body.appendImage(DriveApp.getFileById(p.fileId).getBlob());
      const w = img.getWidth();
      img.setWidth(420).setHeight(Math.round(img.getHeight() * 420 / w));
    } catch (e) { /* skip unreadable image */ }
    body.appendParagraph(fmt(p.timestamp) + ' · ' + p.name + ' · ' + p.address + ' (' + p.lat + ', ' + p.lng + ' ±' + p.accuracy + ' m)' +
      (p.caption ? ' · ' + p.caption : '') + '\nSHA-256 ' + p.sha256).setFontSize(9);
  });

  body.appendParagraph('Sign-off').setHeading(DocumentApp.ParagraphHeading.HEADING2);
  const dev = so.device || {};
  body.appendTable([
    ['Signed by', so.signerName + ' (' + so.signerRole + ')'], ['Staff', so.staffName + ' <' + so.staffEmail + '>'],
    ['Signed at', fmt(so.timestamp)], ['Location', (so.address || '') + ' (' + so.lat + ', ' + so.lng + ' ±' + so.accuracy + ' m)'],
    ['Rating', so.rating ? so.rating + ' / 5' : ''], ['Comments', so.comments || ''],
    ['Device', dev.summary || ''], ['Device ID', dev.deviceId || ''], ['Browser', dev.userAgent || ''],
    ['Screen / language / time zone', [dev.screen, dev.language, dev.timezone].filter(String).join(' · ')],
    ['Integrity (SHA-256)', so.sha256 || ''],
  ]);
  try {
    const sig = body.appendImage(sigFile.getBlob());
    const w = sig.getWidth();
    sig.setWidth(300).setHeight(Math.round(sig.getHeight() * 300 / w));
  } catch (e) { /* ignore */ }
  doc.saveAndClose();
  DriveApp.getFileById(doc.getId()).moveTo(DriveApp.getFolderById(prop_('REPORTS_FOLDER_ID')));
  return doc.getUrl();
}

/* ----------------------------------------------------------------- utils */

let SS_ = null;
function ss_() {
  if (!SS_) SS_ = SpreadsheetApp.openById(prop_('SHEET_ID'));
  return SS_;
}
function prop_(k) {
  const v = PropertiesService.getScriptProperties().getProperty(k);
  if (!v && k === 'SHEET_ID') throw new Error('The backend is not set up yet. Run setup() in Apps Script.');
  return v;
}
function key_(h) { return h.charAt(0).toLowerCase() + h.slice(1); }
function cell_(h, v) {
  if (v instanceof Date) {
    if (h === 'date') return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
    if (h === 'start' || h === 'end') return Utilities.formatDate(v, TZ, 'HH:mm');
    return v.toISOString();
  }
  return v;
}
function val_(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'object' && !(v instanceof Date)) return JSON.stringify(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v; // stop formula injection
  return v;
}
function rows_(name) {
  const vals = ss_().getSheetByName(name).getDataRange().getValues();
  const head = vals.shift().map(key_);
  return vals.filter(function (r) { return r.some(function (c) { return c !== ''; }); }).map(function (r) {
    const o = {};
    head.forEach(function (h, j) { o[h] = cell_(h, r[j]); });
    if (o.email) o.email = String(o.email).toLowerCase();
    return o;
  });
}
function find_(name, idKey, id) {
  return rows_(name).filter(function (r) { return String(r[idKey]) === String(id); })[0] || null;
}
function append_(name, obj) {
  const sh = ss_().getSheetByName(name);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  sh.appendRow(head.map(function (h) { return val_(obj[key_(h)]); }));
  return obj;
}
function update_(name, idKey, id, patch) {
  const sh = ss_().getSheetByName(name);
  const data = sh.getDataRange().getValues();
  const head = data[0].map(key_);
  const col = head.indexOf(idKey);
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][col]).toLowerCase() === String(id).toLowerCase()) {
      const row = head.map(function (h, j) { return val_(h in patch ? patch[h] : data[i][j]); });
      sh.getRange(i + 1, 1, 1, head.length).setValues([row]);
      const o = {};
      head.forEach(function (h, j) { o[h] = cell_(h, h in patch ? patch[h] : data[i][j]); });
      return o;
    }
  }
  return null;
}
function cleanRow_(o) {
  const out = {};
  Object.keys(o || {}).forEach(function (k) { out[k] = cell_(k, o[k]); });
  return out;
}
function jobForWorker_(u, jobId) {
  const job = find_('Jobs', 'jobId', jobId);
  if (!job) throw new Error('Job not found.');
  if (!has_(u, 'admin') && splitEmails_(job.assignedEmails).indexOf(u.email) < 0) throw new Error('This job is not assigned to you.');
  return job;
}
function subfolder_(propKey, name) {
  const parent = DriveApp.getFolderById(prop_(propKey));
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function splitEmails_(s) {
  return (Array.isArray(s) ? s : String(s || '').split(/[,;\s]+/)).map(function (e) { return String(e).trim().toLowerCase(); }).filter(String);
}
function uid_(p) {
  return p + '-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 5).toUpperCase();
}
function num_(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function truthy_(v) { return v === true || String(v).toLowerCase() === 'true' || v === 1 || String(v).toLowerCase() === 'yes'; }
function hex_(bytes) {
  return bytes.map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Shared app settings, such as who receives the shift handover at each site ("handover:<site>").
// Only Admins, Executives and Super Admins can change them.
function saveSetting_(u, d) {
  if (!has_(u, 'admin')) throw new Error('Only an Admin can change this.');
  const key = String(d.key || '').trim();
  if (!/^handover:/.test(key)) throw new Error('Unknown setting.');
  const rec = { key: key, value: String(d.value || '').trim(), updatedBy: u.name || u.email, updatedAt: new Date() };
  return withLock_(function () {
    if (find_('Settings', 'key', key)) update_('Settings', 'key', key, rec);
    else append_('Settings', rec);
    return { key: rec.key, value: rec.value };
  });
}
