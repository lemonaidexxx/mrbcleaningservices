// In-app versions of the MR. B forms and report templates:
//   Daily Site Inspection (Google Form), Stock Count & Replenishment (Google Form),
//   Cleaning Supervisor Shift Report and Handover (Word), Daily Shift Report & Handover (Word), Cleaning Service Report (Word).
// Each form is described as data below; one engine renders, validates and submits them.
(function () {
  const cfg = window.MRB_CONFIG;
  const DONE2 = ['Completed', 'Not completed / Issue found'];
  const DONE3 = ['Completed', 'Not completed / Issue found', 'Not applicable'];

  const STOCK_ITEMS = [
    { item: 'Cafetto MFC Blue milk frother cleaner', img: 'assets/stock/cafetto.jpg', category: 'Kitchen', unit: 'bottle' },
    { item: 'Dettol antibacterial wipes – Tropical Burst', was: 'Dettol wipes', img: 'assets/stock/dettol-wipes.jpg', category: 'Cleaning', unit: 'pack' },
    { item: 'Dettol antibacterial disinfectant – Lavender', was: 'Dettol antibacterial disinfectant', img: 'assets/stock/dettol-disinfectant.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Palmolive antibacterial dishwashing liquid – Lemon', was: 'Palmolive antibacterial lemon', img: 'assets/stock/palmolive-lemon.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Dettol antiseptic solution', img: 'assets/stock/dettol-antiseptic.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Palmolive antibacterial hand wash – White Tea', was: 'Palmolive antibacterial white tea', img: 'assets/stock/palmolive-white-tea.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Air Wick Lavender air freshener', was: 'Lavender air freshener', img: 'assets/stock/lavender-air-freshener.jpg', category: 'Cleaning', unit: 'can' },
    { item: 'Dettol Refresh instant hand sanitiser', img: 'assets/stock/dettol-sanitiser.jpg', category: 'Hygiene', unit: 'bottle' },
    { item: 'Sabco mop head (Blue)', was: 'Mop Heads (Blue)', img: 'assets/stock/mop-blue.jpg', category: 'Equipment', unit: 'each', optional: 'Christian only. Team Leaders may leave this blank.' },
    { item: 'Sabco mop head (Red)', was: 'Mop Heads (Red)', img: 'assets/stock/mop-red.jpg', category: 'Equipment', unit: 'each', optional: 'Christian only. Team Leaders may leave this blank.' },
    { item: 'Sabco mop head (Yellow)', was: 'Mop Heads (Yellow)', img: 'assets/stock/mop-yellow.jpg', category: 'Equipment', unit: 'each', optional: 'Christian only. Team Leaders may leave this blank.' },
    { item: 'Toilet brush and holder', was: 'Toilet brush', img: 'assets/stock/toilet-brush.jpg', category: 'Equipment', unit: 'each' },
    { item: 'Toilet bin (push lid)', was: 'Toilet bin bucket', img: 'assets/stock/toilet-bin.jpg', category: 'Equipment', unit: 'each' },
    { item: 'Naked Syrups chocolate powder 1kg', was: 'Naked syrups chocolate powder', img: 'assets/stock/naked-chocolate.jpg', category: 'Kitchen', unit: 'bag' },
    { item: 'Twinings Pure Green Tea', was: 'Pure green tea', img: 'assets/stock/green-tea.jpg', category: 'Kitchen', unit: 'box' },
    { item: 'Nescafé Blend 43 coffee 1kg', was: 'Coffee beans', img: 'assets/stock/coffee.jpg', category: 'Kitchen', unit: 'tin' },
    { item: 'Bundaberg raw sugar 1kg', was: 'Sugar', img: 'assets/stock/sugar.jpg', category: 'Kitchen', unit: 'pack' },
    { item: 'Spoons', img: 'assets/stock/spoons.jpg', category: 'Kitchen', unit: 'pack' },
  ];

  const CLOSING_ITEMS = [
    'Staffing — All assigned work completed / handover arranged',
    'Safety — PPE and warning signs used appropriately; no unresolved hazard',
    'Chemicals — Chemicals labelled, secured and stored',
    'Equipment — Equipment cleaned, safe, stored and working',
    'Floors — Floors and edges cleaned',
    'Toilets — Toilet fixtures, mirrors and floors cleaned',
    'Toilets — Toilets, sinks and toilet brushes checked for damage',
    'Bins — Bins emptied, relined and waste separated',
    'Kitchen / Lunchroom — Benches, sinks, fridge and floors cleaned',
    'Glass / Touchpoints — Glass, doors, handles and high-touch points cleaned',
    'Site Condition — Hazards, damage and client requests reported',
    'Kitchen / Amenities — Table tissues, wipes, sanitizer refilled',
    'Kitchen / Amenities — Sugar, coffee beans, tea, chocolate powder, biscuits, coffee pods refilled',
    'Kitchen / Amenities — Cups and cutlery checked / refilled',
    'Kitchen / Amenities — Wipes checked / refilled',
    'Kitchen / Amenities — Hand sanitiser checked / refilled',
    'Kitchen / Amenities — Fridge, microwaves and toasters cleaned',
    'Kitchen / Amenities — Coffee machine daily cleaning cycle completed',
    'Offices — Daily detailed office cleaning completed',
    'Special Jobs — Special tasks completed and equipment packed away',
  ];
  const NA_ITEMS = ['Offices — Daily detailed office cleaning completed', 'Special Jobs — Special tasks completed and equipment packed away'];

  const AREAS = ['Entry and reception', 'Office and work areas', 'Kitchen and break area', 'Toilets and amenities', 'Common areas', 'Waste and recycling', 'Meeting rooms', 'Stairwell', 'Lift', 'Car park', 'Storeroom'];
  const ROLE_AREAS = ['General cleaning', 'Team Leader', 'Toilets and amenities', 'Kitchen and break area', 'Office and work areas', 'Entry and reception', 'Floors and vacuuming', 'Waste and recycling', 'Glass and windows', 'Restocking', 'Common areas'];
  const SAFETY_NOTES = ['No action needed', 'Reported to supervisor', 'Restocked / replaced', 'Wet floor signs placed', 'Area cordoned off', 'Client notified', 'Repair requested', 'Follow up next shift'];
  const BEFORE_PHRASES = ['Dirty floor', 'Stained surface', 'Overflowing bin', 'Spill', 'Damage found', 'Marks on walls', 'Bad odour', 'Supplies empty'];
  const AFTER_PHRASES = ['Cleaned and dried', 'Stain removed', 'Bin emptied and relined', 'Spill cleaned – area safe', 'Reported for repair', 'Restocked', 'Odour treated', 'Area ready for use'];
  const PHOTO_DESC = ['Completed work', 'Damage found', 'Hazard', 'Spill cleaned', 'Supplies restocked', 'Equipment fault', 'Client request done', 'Area secured at end of shift'];
  const PHOTO_REL = ['Incident or hazard', 'Client request', 'Cleaning task', 'Handover item', 'Maintenance request', 'None'];

  // An inventory row matches a stock item by its current or its old name.
  // Ready-made phrases for the Cleaning Service Report's Concerns table.
  const CONCERN_ISSUES = ['Stain could not be fully removed', 'Damage found before cleaning', 'Area locked, no access', 'Bins overflowing on arrival', 'Heavy spill or mess left by occupants', 'Fixture broken or leaking', 'Supplies low or out of stock', 'Task not finished in the time allowed'];
  const CONCERN_ACTIONS = ['Spot treated, stain remains', 'Photographed and reported', 'Area cordoned off', 'Cleaned as far as possible', 'Reported to site contact', 'Supplies replaced', 'Left for next visit', 'No action possible'];
  const CONCERN_NEXT = ['Client to arrange repair', 'Return on next visit', 'Book a deep clean', 'Order replacement supplies', 'Supervisor to inspect', 'Send quote to client', 'No further action'];

  const sameItem = (name, it) => [it.item, it.was].filter(Boolean).some((n) => n.toLowerCase() === String(name || '').toLowerCase());

  const isNone = (s) => !String(s || '').trim() || /^none\.?$/i.test(String(s).trim());
  const rowsFilled = (rows) => (rows || []).filter((r) => Object.values(r).some((v) => String(v || '').trim()));

  /* ------------------------------------------------------------ definitions */
  const DEFS = {
    inspection: {
      title: 'Daily Site Inspection',
      icon: '✔',
      roles: ['teamleader', 'admin'],
      intro: 'Complete the OPENING check at shift start and the CLOSING inspection before leaving. Record actual conditions; do not mark incomplete work as completed. Report urgent safety issues to management immediately.',
      cautions: ['Record the actual site condition.', 'Do not mark incomplete work as completed.', 'Report urgent safety issues to management straight away.'],
      sections: [
        { title: 'Inspection details', fields: [
          { id: 'teamLeader', type: 'radio', label: 'Team Leader full name', optionsFrom: 'teamLeaders', default: 'me', required: true },
          { id: 'site', type: 'radio', label: 'Site / client', optionsFrom: 'sites', required: true },
          { id: 'date', type: 'date', label: 'Shift date', default: 'today', required: true },
          { id: 'inspectionType', type: 'radio', label: 'Inspection type', options: ['Pre-start', 'Closing Inspection'], required: true },
        ] },
        { title: 'OPENING CHECK | Start of shift', showIf: { field: 'inspectionType', is: 'Pre-start' }, fields: [
          { id: 'staffOnShift', type: 'checks', label: 'Staff on shift', optionsFrom: 'staff', required: true, default: 'onShift' },
          { id: 'ppe', type: 'radio', label: 'PPE and wet-floor / warning signs available', options: DONE2, required: true },
        ] },
        { title: 'CLOSING INSPECTION | End of shift', showIf: { field: 'inspectionType', is: 'Closing Inspection' }, fields: [
          { id: 'closing', type: 'checklist', label: 'Closing checklist', items: CLOSING_ITEMS, options: DONE2, naItems: NA_ITEMS, required: true },
          { id: 'notCompleted', type: 'textarea', label: 'Any not-completed items: area, reason, corrective action and person responsible', hint: 'Write None if all applicable items completed.', required: true, phrases: ['None', 'Area in use – could not access', 'No supplies – restock requested', 'Equipment fault – reported', 'Reported to supervisor', 'Will finish next shift'] },
          { id: 'specialJobs', type: 'textarea', label: 'Additional / special cleaning jobs completed', phrases: ['None', 'Spot-cleaned walls', 'Glass and windows cleaned', 'Spill cleaned up', 'Fridge cleaned out', 'Extra bins emptied'] },
          { id: 'clientRequests', type: 'textarea', label: 'Client requests or complaints and follow-up required', phrases: ['None', 'Client asked for an extra clean', 'Complaint – re-cleaned straight away', 'Supervisor to follow up with client'] },
          { id: 'urgent', type: 'radio', label: 'Any urgent safety, damage or operational issue?', options: ['No', 'Yes — management informed', 'Yes — not yet escalated'], required: true },
          { id: 'issuePhotos', type: 'photos', kind: 'issue', label: 'Issue / damage photos', hint: 'Damaged equipment, safety hazards or incomplete cleaning tasks. Leave empty if no issues were found.' },
          { id: 'closingPhotos', type: 'photos', kind: 'closing', label: 'Closing inspection photos', hint: 'Clear photos of the completed work: toilets, kitchen, floors, bins and other relevant areas, taken this shift.', required: true },
          { id: 'finalCondition', type: 'radio', label: 'Final site condition', options: ['Ready / satisfactory', 'Ready with minor issues noted', 'Not ready — urgent action required'], required: true },
          { id: 'declaration', type: 'declaration', text: 'I confirm this inspection reflects the actual site condition and all issues have been reported accurately.', required: true },
        ] },
      ],
      makeDoc: (v) => v.inspectionType === 'Closing Inspection',
      title2: (v) => (v.inspectionType === 'Pre-start' ? 'Opening Check' : 'Closing Inspection'),
      summary(v) {
        if (v.inspectionType === 'Pre-start') return `Opening check · ${[].concat(v.staffOnShift || []).join(', ')} · PPE: ${v.ppe}`;
        const c = v.closing || [];
        const ok = c.filter((x) => x.value === 'Completed').length, na = c.filter((x) => x.value === 'Not applicable').length;
        return `${ok}/${c.length - na} completed · ${v.finalCondition}${isNone(v.notCompleted) ? '' : ' · ' + v.notCompleted}`;
      },
      issues: (v) => (v.inspectionType === 'Pre-start' ? (v.ppe === DONE2[1] ? 1 : 0) : (v.closing || []).filter((x) => x.value === DONE2[1]).length),
      urgent: (v) => /^Yes/.test(v.urgent || '') || /^Not ready/.test(v.finalCondition || ''),
    },

    stock: {
      title: 'Stock Count & Replenishment',
      icon: '▤',
      roles: ['teamleader', 'restocker', 'admin'],
      intro: 'Count stock on hand; record any damaged items and replenishment requests. Submit weekly or whenever supplies need ordering.',
      cautions: ['Count what is actually on hand.', 'Record damaged items and what needs replacing.'],
      sections: [
        { title: 'Count details', fields: [
          { id: 'teamLeader', type: 'radio', label: 'Team Leader full name', optionsFrom: 'teamLeaders', default: 'me', required: true },
          { id: 'site', type: 'radio', label: 'Site / client', optionsFrom: 'sites', required: true },
          { id: 'date', type: 'date', label: 'Stock count date', default: 'today', required: true },
        ] },
        { title: 'Current quantity on hand', note: 'Enter a whole number; use 0 if out of stock.', fields: [
          { id: 'counts', type: 'counts', items: STOCK_ITEMS },
          { id: 'otherStock', type: 'textarea', label: 'Other stock items and quantities', phrases: ['None', 'Paper towels', 'Hand soap', 'Toilet paper', 'Bin liners'] },
        ] },
        { title: 'Replenishment', fields: [
          { id: 'lowItems', type: 'textarea', label: 'Low / out-of-stock items, quantity needed and urgency', hint: 'Write None if no replenishment needed.', required: true, default: 'lowFromCounts', phrases: ['None', 'Order this week', 'Urgent – out of stock'] },
          { id: 'damaged', type: 'textarea', label: 'Broken / damaged items and replacement quantity', hint: 'Include toilet brushes, bins, or other equipment. Write None if no damage.', required: true, phrases: ['None', 'Toilet brush broken', 'Bin lid broken', 'Mop head worn out', 'Vacuum not working'] },
          { id: 'priority', type: 'radio', label: 'Restock priority', options: ['No order required', 'Routine', 'Within 48 hours', 'Urgent — notify management now'], required: true },
          { id: 'stockPhotos', type: 'photos', kind: 'stock', label: 'Stock / damage photos', hint: 'Current stock levels, low or out-of-stock supplies, damaged equipment or items needing replacement.' },
          { id: 'notes', type: 'textarea', label: 'Other notes / supplier or purchasing request', phrases: ['None', 'Order from usual supplier', 'Need a quote for replacement'] },
        ] },
      ],
      makeDoc: () => false,
      summary: (v) => `Priority: ${v.priority}${isNone(v.lowItems) ? '' : ' · Needed: ' + v.lowItems}${isNone(v.damaged) ? '' : ' · Damaged: ' + v.damaged}`,
      issues: (v) => (v.counts || []).filter((c) => c.qty === 0).length + (isNone(v.damaged) ? 0 : 1),
      urgent: (v) => /^Urgent/.test(v.priority || ''),
    },

    shift: {
      title: 'Cleaning Supervisor Shift Report and Handover',
      icon: '☰',
      roles: ['admin'],
      intro: 'Complete at the end of every shift. Tick completed items, record exceptions, attach clear evidence, and identify anything the next supervisor must follow up.',
      cautions: ['Record any exceptions with photo evidence.', 'Hand over anything the next supervisor must follow up.', 'Escalate urgent matters before you leave.'],
      sections: [
        { title: 'Report Details', fields: [
          { id: 'site', type: 'radio', label: 'Site or client', optionsFrom: 'sites', required: true },
          { id: 'date', type: 'date', label: 'Date', default: 'today', required: true },
          { id: 'shift', type: 'radio', label: 'Shift', options: ['Day', 'Afternoon', 'Night'], required: true },
          { id: 'start', type: 'time', label: 'Start time' },
          { id: 'finish', type: 'time', label: 'Finish time', default: 'now' },
          { id: 'supervisor', type: 'text', label: 'Supervisor', default: 'me', readonly: true },
          { id: 'reportRef', type: 'text', label: 'Report number', default: 'reportId', readonly: true },
          { id: 'weather', type: 'text', label: 'Weather if relevant' },
        ] },
        { title: 'Shift Status Summary', note: 'Complete first so management can scan the report quickly.', fields: [
          { id: 'work', type: 'radio', label: 'Work', options: ['All scheduled work completed', 'Partly completed', 'Unable to complete'], required: true },
          { id: 'siteStatus', type: 'radio', label: 'Site', options: ['No incident or hazard', 'Incident or hazard reported', 'Client follow up required'], required: true },
          { id: 'overall', type: 'radio', label: 'Overall result', options: ['Excellent', 'Satisfactory', 'Needs attention'], required: true },
          { id: 'keySummary', type: 'textarea', label: 'Key summary', hint: 'The most important result, issue, or handover note (1–2 sentences).', required: true, phrases: ['All work completed, no issues.', 'Work completed; minor issues noted.', 'Some work not completed – see exceptions.', 'Handover items for next shift.'] },
        ] },
        { title: 'Worker Attendance and Time Record', note: 'Filled in from today\'s roster. Add clock in and out times, then check.', fields: [
          { id: 'attendance', type: 'table', label: 'Attendance', prefill: 'attendance', addLabel: 'Add worker', columns: [
            { id: 'name', label: 'Worker name', type: 'staffSelect' }, { id: 'area', label: 'Role or area', type: 'pickAdd', options: ROLE_AREAS }, { id: 'rostered', label: 'Rostered', type: 'time' },
            { id: 'in', label: 'Clock in', type: 'time' }, { id: 'break', label: 'Break (min)', type: 'number' }, { id: 'out', label: 'Clock out', type: 'time' },
            { id: 'hours', label: 'Hours', computed: 'hours' }, { id: 'initial', label: 'Supervisor sign-off', type: 'initial' }] },
          { id: 'attendanceExceptions', type: 'table', label: 'Attendance exceptions', rows: 0, addLabel: 'Add exception', columns: [
            { id: 'name', label: 'Name', type: 'staffSelect' }, { id: 'exception', label: 'Exception', type: 'select', options: ['Late', 'Absent', 'Left early'] },
            { id: 'action', label: 'Action taken', wide: true }, { id: 'replacement', label: 'Replacement or approval', wide: true }] },
        ] },
        { title: 'Pre Shift Site and Safety Check', fields: [
          { id: 'safety', type: 'checklist', label: 'Safety check', options: ['OK', 'Issue', 'Not applicable'], notes: true, required: true, items: [
            'Access keys tags and alarm', 'PPE worn and available', 'Chemicals labelled and stored', 'Safety data sheets accessible',
            'Equipment visually safe', 'Wet floor signs and barriers', 'Existing damage photographed', 'Emergency exits unobstructed'] },
        ] },
        { title: 'Cleaning Task Completion Log', note: 'Add or remove rows to match the site scope.', fields: [
          { id: 'tasks', type: 'table', label: 'Tasks', addLabel: 'Add task', prefillRows: [
            { area: 'Entry and reception', task: 'Floors surfaces glass touchpoints' },
            { area: 'Office and work areas', task: 'Bins desks approved surfaces floors' },
            { area: 'Kitchen and break area', task: 'Benches sinks appliances floors bins' },
            { area: 'Toilets and amenities', task: 'Fixtures mirrors consumables floors' },
            { area: 'Common areas', task: 'Dust mop vacuum spot clean' },
            { area: 'Waste and recycling', task: 'Separate remove liners clean bins' },
            { area: 'Scheduled or external task', task: '' }],
          columns: [{ id: 'area', label: 'Area or location', list: AREAS }, { id: 'task', label: 'Task', wide: true },
            { id: 'status', label: 'Status', type: 'select', options: ['Done', 'Partial', 'Not done'] }, { id: 'cleaner', label: 'Worker', type: 'staff' },
            { id: 'time', label: 'Time checked', type: 'time' }, { id: 'notes', label: 'Quality or notes', wide: true }] },
        ] },
        { title: 'Supervisor Quality Inspection', fields: [
          { id: 'quality', type: 'checks', label: 'Passed', options: ['Floors and edges passed', 'Touchpoints passed', 'Bins and liners passed', 'Amenities passed', 'Glass and stainless passed', 'Presentation and odour passed'] },
        ] },
        { title: 'Chemicals, Consumables and Equipment', note: 'Include only low, out-of-stock or faulty items; full stock counts stay in the Stock Count form.', fields: [
          { id: 'chemicals', type: 'table', label: 'Items', rows: 0, addLabel: 'Add item', columns: [
            { id: 'item', label: 'Item', type: 'stockItem' }, { id: 'opening', label: 'Opening qty', type: 'number' }, { id: 'used', label: 'Used', type: 'number' },
            { id: 'balance', label: 'Balance', type: 'number' }, { id: 'condition', label: 'Condition', type: 'select', options: ['OK', 'Low', 'Fault'] },
            { id: 'action', label: 'Action required', wide: true }] },
        ] },
        { title: 'Incident, Hazard, Damage or Near Miss', note: 'One row for each event; escalate under company procedure. Leave empty if none.', fields: [
          { id: 'incidents', type: 'table', label: 'Events', rows: 0, addLabel: 'Add event', columns: [
            { id: 'type', label: 'Event type', type: 'select', options: ['Injury', 'Hazard', 'Near miss', 'Damage', 'Security'] }, { id: 'time', label: 'Time', type: 'time' },
            { id: 'location', label: 'Exact location', list: AREAS }, { id: 'people', label: 'People involved' },
            { id: 'what', label: 'What happened', type: 'textarea', wide: true }, { id: 'action', label: 'Immediate action taken', type: 'textarea', wide: true },
            { id: 'notified', label: 'Who was notified and when', wide: true }, { id: 'reference', label: 'Further action / ref no.', wide: true }] },
          { id: 'incidentChecks', type: 'checks', label: 'If there was an event', options: ['Incident form completed', 'Photos attached', 'Area isolated', 'Client notified', 'Management notified'] },
        ] },
        { title: 'Client Request, Complaint or Feedback', fields: [
          { id: 'requests', type: 'table', label: 'Requests', rows: 0, addLabel: 'Add request', columns: [
            { id: 'time', label: 'Time', type: 'time' }, { id: 'contact', label: 'Contact person' }, { id: 'request', label: 'Request, feedback or complaint', type: 'textarea', wide: true },
            { id: 'response', label: 'Response or commitment', wide: true }, { id: 'owner', label: 'Owner and due date', wide: true }] },
        ] },
        { title: 'Access, Security and End of Shift Check', fields: [
          { id: 'security', type: 'checks', label: 'Completed', options: ['Keys and tags returned', 'Doors and windows secured', 'Alarm set', 'Lights and equipment off', 'Waste removed'] },
          { id: 'securityException', type: 'text', label: 'Security exception', default: 'None' },
          { id: 'securityNotifiedName', type: 'text', label: 'Person notified', list: 'staff' },
          { id: 'securityNotifiedTime', type: 'time', label: 'Time notified' },
        ] },
        { title: 'Before and After Photo Record', note: 'Clear photos from the same angle, with a short caption.', fields: [
          { id: 'beforeAfter', type: 'pairs', left: 'Issue before', right: 'Action and result' },
          { id: 'extraPhotos', type: 'photolog', kind: 'extra', label: 'Additional photos', hint: 'Each photo records its time and location. Add a description.' },
        ] },
        { title: 'Handover and Outstanding Actions', note: 'List only unresolved matters; specify who will handle each item.', fields: [
          { id: 'handover', type: 'table', label: 'Actions', rows: 0, addLabel: 'Add handover item', columns: [
            { id: 'priority', label: 'Priority', type: 'select', options: ['High', 'Med', 'Low'] }, { id: 'item', label: 'Outstanding item or risk', wide: true },
            { id: 'next', label: 'Next action', wide: true }, { id: 'assigned', label: 'Assigned to', type: 'staff' }, { id: 'due', label: 'Due', type: 'date' },
            { id: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'] }] },
        ] },
        { title: 'Notes for the Next Shift', fields: [
          { id: 'nextShift', type: 'textarea', label: 'Access changes, priority areas, client expectations, staffing notes, deliveries', default: 'None', phrases: ['None', 'Priority: kitchen and bathrooms', 'Delivery expected', 'Access change – check with client', 'Short-staffed – adjust tasks'] },
        ] },
        { title: 'Supervisor Declaration and Sign Off', note: 'Quick completion rule: if it was not completed, explain why, record the immediate control, assign an owner, and set a due time. Manager Review is added when management reviews this report in the app.', fields: [
          { id: 'declaration', type: 'declaration', text: 'I confirm this report is accurate to the best of my knowledge, urgent matters were escalated, and the next shift or manager received the handover where required.', required: true },
          { id: 'completedBy', type: 'text', label: 'Completed by', default: 'me', readonly: true },
          { id: 'position', type: 'text', label: 'Position', default: 'Admin' },
          { id: 'handoverTo', type: 'handover', label: 'Handover received by' },
          { id: 'handoverAt', type: 'datetime-local', label: 'Received at' },
          { id: 'selfie', type: 'selfie', label: 'Sign-off selfie', required: true, hint: 'Take a selfie to confirm it is you signing off.' },
          { id: 'signature', type: 'signature', label: 'Signature', required: true },
        ] },
      ],
      drafts: true,
      makeDoc: () => true,
      summary: (v) => `${v.overall} · ${v.work} · ${v.siteStatus}. ${v.keySummary}`,
      issues: (v) => rowsFilled(v.incidents).length + rowsFilled(v.attendanceExceptions).length + (v.safety || []).filter((x) => x.value === 'Issue').length +
        rowsFilled(v.tasks).filter((t) => t.status && t.status !== 'Done').length + rowsFilled(v.handover).filter((h) => h.status !== 'Done').length,
      urgent: (v) => v.siteStatus === 'Incident or hazard reported' || rowsFilled(v.incidents).some((i) => i.type === 'Injury'),
    },

    service: {
      title: 'Cleaning Service Report',
      icon: '★',
      roles: ['admin', 'teamleader', 'worker'],
      intro: 'Client-facing service evidence: brief comments and clear before-and-after photos.',
      cautions: ['Keep comments short and client-ready.', 'Before and after photos must show the same area.'],
      sections: [
        { title: 'Service Details', fields: [
          { id: 'site', type: 'text', label: 'Client / site', list: 'sitesAndClients', required: true },
          { id: 'date', type: 'date', label: 'Date', default: 'today', required: true },
          { id: 'service', type: 'select', label: 'Service / job', options: cfg.SERVICES },
          { id: 'area', type: 'text', label: 'Area', hint: 'Location / area' },
          { id: 'completedBy', type: 'text', label: 'Completed by', default: 'me' },
          { id: 'status', type: 'radio', label: 'Status', options: ['Completed', 'Follow-up'], required: true },
        ] },
        { title: 'Service Summary', fields: [
          { id: 'workCompleted', type: 'textarea', label: 'Work completed', hint: 'Cleaning tasks / areas serviced', required: true, phrases: ['General clean of all areas', 'Bathrooms and toilets', 'Kitchen and break area', 'Floors vacuumed and mopped', 'Bins emptied', 'Glass and windows'] },
          { id: 'result', type: 'textarea', label: 'Result / short comment', hint: '1–2 sentences on the result', required: true, phrases: ['All areas cleaned to standard.', 'Completed as agreed with the client.', 'Minor issue noted and reported.'] },
        ] },
        { title: 'Before & After Evidence', note: 'Photos from the same area and angle where possible.', fields: [
          { id: 'beforeAfter', type: 'pairs', left: 'Area / condition before', right: 'Work performed / result', required: true },
        ] },
        { title: 'Service Status / Client Comment', fields: [
          { id: 'outcome', type: 'radio', label: 'Outcome', options: ['Service completed as agreed', 'Additional work required', 'Issue reported'], required: true },
          { id: 'comment', type: 'textarea', label: 'Comment / follow-up', default: 'No concerns reported.', phrases: ['No concerns reported.', 'Client happy with the result.', 'Follow-up booked.'] },
        ] },
        { title: 'Concerns / Damage / Outstanding Work', fields: [
          { id: 'concerns', type: 'table', label: 'Concerns', rows: 0, addLabel: 'Add concern', columns: [
            { id: 'issue', label: 'Issue or concern', type: 'textarea', wide: true, list: CONCERN_ISSUES, pickMode: 'append' },
            { id: 'action', label: 'Action taken', type: 'textarea', wide: true, list: CONCERN_ACTIONS, pickMode: 'append' },
            { id: 'owner', label: 'Owner (who follows it up)', type: 'pickAdd', staff: true, options: ['Client', 'Site contact', 'Building manager', 'Supervisor', 'MRB office'] },
            { id: 'next', label: 'Next step', wide: true, list: CONCERN_NEXT, pickMode: 'append' }] },
        ] },
        { title: 'Service Confirmation', note: 'Reviewed by and Date sent are added when a supervisor or manager reviews the report and sends it to the client.', fields: [
          { id: 'preparedBy', type: 'text', label: 'Prepared by', default: 'me', readonly: true },
        ] },
      ],
      makeDoc: () => true,
      clientFacing: true,
      summary: (v) => `${v.service}${v.area ? ' · ' + v.area : ''} · ${v.outcome}. ${v.result}`,
      issues: (v) => rowsFilled(v.concerns).length + (v.outcome === 'Service completed as agreed' ? 0 : 1),
      urgent: (v) => v.outcome === 'Issue reported',
    },

    // Mr_B_Shift_Report.docx — the client-facing daily report, prepared from the
    // Team Leader's inspection and the supervisor's shift report.
    client: {
      title: 'Daily Shift Report & Handover',
      icon: '✉',
      roles: ['admin'],
      intro: 'Client-facing summary, prepared from the daily inspection and scheduled-task checklists. Do not copy the full checklist: if a task was missed or an issue found, record the reason, action taken, responsible person and follow-up date.',
      cautions: ['Check every filled-in answer is correct.', 'For anything missed: give the reason, action, person responsible and follow-up date.', 'This report goes to the client after review.'],
      autofill: true,
      sections: [
        { title: 'Report Details', fields: [
          { id: 'site', type: 'text', label: 'Client / Site', list: 'sitesAndClients', required: true },
          { id: 'date', type: 'date', label: 'Report date', default: 'today', required: true },
          { id: 'period', type: 'text', label: 'Shift / period', hint: 'Start – Finish' },
          { id: 'supervisor', type: 'text', label: 'Supervisor', default: 'me' },
          { id: 'reportRef', type: 'text', label: 'Report ID', hint: 'Optional' },
          { id: 'preparedBy', type: 'text', label: 'Prepared by', default: 'me', readonly: true },
          { id: 'clientEmail', type: 'text', label: 'Client email', hint: 'For sending the report', email: true },
        ] },
        { title: 'Shift Status Summary', note: 'Select one overall result and record the main message.', fields: [
          { id: 'work', type: 'radio', label: 'Work', options: ['All scheduled tasks completed', 'Partially completed', 'Not completed'], required: true },
          { id: 'siteStatus', type: 'radio', label: 'Site', options: ['No issues', 'Issue / damage reported', 'Client action required'], required: true },
          { id: 'overall', type: 'radio', label: 'Overall result', options: ['Satisfactory', 'Needs attention'], required: true },
          { id: 'keySummary', type: 'textarea', label: 'Key summary / client-facing note', hint: '1–2 sentences: outcome, major concern or handover.', required: true, phrases: ['All scheduled work completed; site in good condition.', 'Work completed with minor issues noted.', 'Some tasks missed – see exceptions.', 'Client action required – see below.'] },
        ] },
        { title: 'Scheduled Work Status', note: 'Summarise checklist outcomes; only explain incomplete or missed tasks.', fields: [
          { id: 'scheduled', type: 'table', label: 'Scheduled work', fixedRows: true, prefillRows: [{ frequency: 'Daily' }, { frequency: 'Weekly' }, { frequency: 'Monthly' }], columns: [
            { id: 'frequency', label: 'Task frequency', readonly: true }, { id: 'status', label: 'Status', type: 'select', options: ['Done', 'Partial', 'Missed', 'Not due'], optionsBy: { col: 'frequency', map: { Daily: ['Done', 'Partial', 'Missed'], Weekly: ['Done', 'Missed', 'Not due'], Monthly: ['Done', 'Missed', 'Not due'] } } },
            { id: 'details', label: 'Details / missed work' }] },
        ] },
        { title: 'Quality & Site Condition', fields: [
          { id: 'condition', type: 'radio', label: 'Condition', options: ['Acceptable / satisfactory', 'Re-clean required', 'Pending verification'], required: true },
          { id: 'quality', type: 'table', label: 'Observations', rows: 0, addLabel: 'Add observation', columns: [
            { id: 'area', label: 'Area / observation' }, { id: 'outcome', label: 'Outcome / action' }] },
        ] },
        { title: 'Exceptions / Incomplete Tasks', note: 'Complete only if an exception was identified in the checklist.', fields: [
          { id: 'exceptions', type: 'table', label: 'Exceptions', rows: 0, addLabel: 'Add exception', columns: [
            { id: 'area', label: 'Area / task' }, { id: 'issue', label: 'Issue or reason' }, { id: 'action', label: 'Immediate action' }, { id: 'followUp', label: 'Follow-up (owner + due date)' }] },
        ] },
        { title: 'Damage, Safety & Equipment Concerns', fields: [
          { id: 'damage', type: 'table', label: 'Concerns', rows: 0, addLabel: 'Add concern', columns: [
            { id: 'location', label: 'Location / item' }, { id: 'concern', label: 'Concern / condition' }, { id: 'action', label: 'Action / escalation' }, { id: 'evidence', label: 'Evidence' }] },
          { id: 'damageChecks', type: 'checks', label: 'Confirm', options: ['No damage or hazards reported', 'Issue photos attached'] },
        ] },
        { title: 'Supplies / Consumables', note: 'Include only low, out-of-stock or faulty items; full stock counts remain in the stock form.', fields: [
          { id: 'supplies', type: 'table', label: 'Supplies', rows: 0, addLabel: 'Add item', columns: [
            { id: 'item', label: 'Item', type: 'stockItem' }, { id: 'concern', label: 'Concern', type: 'select', options: ['Low', 'Out', 'Faulty'] }, { id: 'action', label: 'Requested action' }] },
        ] },
        { title: 'Client Requests / Feedback', fields: [
          { id: 'requests', type: 'table', label: 'Requests', rows: 0, addLabel: 'Add request', columns: [
            { id: 'request', label: 'Request / concern' }, { id: 'response', label: 'Response / commitment' }, { id: 'owner', label: 'Owner / due' }] },
        ] },
        { title: 'Outstanding Actions & Handover', note: 'List only unresolved matters; specify who will handle each item.', fields: [
          { id: 'outstanding', type: 'table', label: 'Actions', rows: 0, addLabel: 'Add action', columns: [
            { id: 'priority', label: 'Priority', type: 'select', options: ['High', 'Med', 'Low'] }, { id: 'item', label: 'Outstanding item' },
            { id: 'next', label: 'Next action' }, { id: 'owner', label: 'Owner / due' }, { id: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'] }] },
        ] },
        { title: 'Notes for Next Shift / Client', fields: [
          { id: 'notes', type: 'textarea', label: 'Additional instructions or updates', hint: 'Access changes, priority areas, scheduled work or client expectations. Write None if not applicable.', default: 'None', required: true, phrases: ['None', 'Priority areas next shift', 'Access change', 'Scheduled work coming up'] },
        ] },
        { title: 'Issue Photo Reference (Optional)', note: 'Attach only relevant photos of damage, incomplete work or concerns.', fields: [
          { id: 'issuePhotos', type: 'photos', kind: 'issue', label: 'Issue photos' },
          { id: 'photoRefs', type: 'table', label: 'Photo reference', rows: 0, addLabel: 'Add photo reference', columns: [
            { id: 'ref', label: 'Photo reference' }, { id: 'location', label: 'Location / description' }, { id: 'related', label: 'Related issue' }] },
        ] },
      ],
      makeDoc: () => true,
      clientFacing: true,
      summary: (v) => `${v.overall} · ${v.work} · ${v.siteStatus}. ${v.keySummary}`,
      issues: (v) => rowsFilled(v.exceptions).length + rowsFilled(v.damage).length + rowsFilled(v.outstanding).filter((x) => x.status !== 'Done').length,
      urgent: (v) => v.siteStatus === 'Client action required' && v.overall === 'Needs attention',
    },
  };

  // "Fill in from today's checks": builds the client report from the Team Leader's closing
  // inspection, the Site Supervisor's shift report and the stock levels for the same site and day.
  function autofillClient(ctx, site, date) {
    const reps = ctx.reports().filter((r) => r.site === site && r.date === date).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    const insp = (reps.find((r) => r.type === 'inspection' && r.title === 'Closing Inspection') || {}).data;
    const sh = (reps.find((r) => r.type === 'shift') || {}).data;
    const out = {}, used = [];
    if (insp) used.push('closing inspection');
    if (sh) used.push('supervisor shift report');
    const notDone = insp ? (insp.closing || []).filter((x) => /^Not completed/.test(x.value)) : [];
    const shTasks = sh ? rowsFilled(sh.tasks).filter((t) => t.status && t.status !== 'Done') : [];
    if (sh) {
      out.period = [sh.start, sh.finish].filter(Boolean).join(' – ');
      out.work = { 'All scheduled work completed': 'All scheduled tasks completed', 'Partly completed': 'Partially completed', 'Unable to complete': 'Not completed' }[sh.work];
      out.siteStatus = { 'No incident or hazard': 'No issues', 'Incident or hazard reported': 'Issue / damage reported', 'Client follow up required': 'Client action required' }[sh.siteStatus];
      out.overall = sh.overall === 'Needs attention' ? 'Needs attention' : 'Satisfactory';
      out.keySummary = sh.keySummary || '';
      out.notes = sh.nextShift || 'None';
    } else if (insp) {
      out.work = notDone.length ? 'Partially completed' : 'All scheduled tasks completed';
      out.siteStatus = /^Yes/.test(insp.urgent || '') ? 'Issue / damage reported' : 'No issues';
      out.overall = /^Ready \/ satisfactory/.test(insp.finalCondition || '') ? 'Satisfactory' : 'Needs attention';
    }
    if (insp || sh) {
      const missed = notDone.map((x) => x.item.split(' — ')[0] + (x.note ? ': ' + x.note : '')).concat(shTasks.map((t) => `${t.area} (${t.status})${t.notes ? ': ' + t.notes : ''}`));
      out.scheduled = [{ frequency: 'Daily', status: missed.length ? 'Partial' : 'Done', details: missed.join('; ') }, { frequency: 'Weekly' }, { frequency: 'Monthly' }];
    }
    const passedAll = sh && (sh.quality || []).length === 6;
    if (insp && /^Not ready/.test(insp.finalCondition || '')) out.condition = 'Re-clean required';
    else if (passedAll || (insp && /^Ready/.test(insp.finalCondition || ''))) out.condition = 'Acceptable / satisfactory';
    else if (sh) out.condition = 'Pending verification';
    out.exceptions = notDone.map((x) => ({ area: x.item.split(' — ')[0], issue: x.note || x.item.split(' — ')[1] || '', action: '', followUp: '' }))
      .concat(shTasks.map((t) => ({ area: `${t.area} – ${t.task}`, issue: t.notes || t.status, action: '', followUp: t.cleaner || '' })));
    if (insp && !isNone(insp.notCompleted) && !out.exceptions.length) out.exceptions.push({ area: 'Closing inspection', issue: insp.notCompleted, action: '', followUp: '' });
    out.damage = sh ? rowsFilled(sh.incidents).filter((i) => i.type !== 'Injury').map((i) => ({ location: i.location, concern: `${i.type}: ${i.what}`, action: [i.action, i.notified].filter(Boolean).join(' · '), evidence: (sh.incidentChecks || []).includes('Photos attached') ? 'Photos attached' : 'N/A' })) : [];
    const lowStock = ctx.inventory().filter((i) => i.site === site && Number(i.qty) <= Number(i.minQty));
    out.supplies = (sh ? rowsFilled(sh.chemicals).filter((c) => c.condition && c.condition !== 'OK').map((c) => ({ item: c.item, concern: c.condition, action: c.action })) : [])
      .concat(lowStock.map((i) => ({ item: i.item, concern: Number(i.qty) === 0 ? 'Out' : 'Low', action: 'Restock' })))
      .filter((x, i, a) => a.findIndex((y) => y.item === x.item) === i);
    out.requests = (sh ? rowsFilled(sh.requests).map((r) => ({ request: r.request, response: r.response, owner: r.owner })) : [])
      .concat(insp && !isNone(insp.clientRequests) ? [{ request: insp.clientRequests, response: '', owner: '' }] : []);
    out.outstanding = sh ? rowsFilled(sh.handover).filter((h) => h.status !== 'Done').map((h) => ({ priority: h.priority, item: h.item, next: h.next, owner: [h.assigned, h.due].filter(Boolean).join(' · '), status: 'Open' })) : [];
    return { values: out, used };
  }

  /* ---------------------------------------------------------------- engine */
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nowHM = () => new Date().toTimeString().slice(0, 5);
  let posCache = null;
  async function position() {
    if (posCache && Date.now() - posCache.t < 90000) return posCache.p;
    const p = await Field.locate();
    posCache = { p, t: Date.now() };
    return p;
  }

  function open(type, ctx) {
    const def = DEFS[type];
    const st = { def, type, ctx, reportId: 'R-' + new Date().toLocaleDateString('en-CA').replace(/-/g, '').slice(2) + '-' + Math.random().toString(36).slice(2, 7).toUpperCase(), photos: {}, pairs: {}, pads: {} };
    const dl = (id, list) => `<datalist id="${id}">${list.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>`;
    const body = `<form class="form report-form" novalidate>
      ${def.drafts ? '<div class="draft-bar" data-draft-bar><span data-draft-msg>Your progress is saved on this device as you go. You can close this and continue later.</span><button type="button" class="link-btn hide" data-draft-reset>Start over</button></div>' : ''}
      <div hidden>${dl('dl_areas', AREAS)}${dl('dl_photo_desc', PHOTO_DESC)}${dl('dl_photo_rel', PHOTO_REL)}${dl('dl_safety_notes', SAFETY_NOTES)}${dl('dl_staff', ctx.staffNames())}</div>
      ${def.autofill ? '<div class="autofill-bar"><button type="button" class="btn" data-autofill="1">Fill in from today\'s site checks</button></div>' : ''}
      ${def.sections.map((s, i) => `<section class="fsec" data-sec="${i}" ${s.showIf ? `data-show-field="${s.showIf.field}" data-show-is="${esc(s.showIf.is)}"` : ''}>
        <h3><span class="num">${i + 1}</span>${esc(s.title)}</h3>
        ${s.fields.map((f) => fieldHtml(f, st)).join('')}</section>`).join('')}
      <section class="fsec gallery-sec hide"><h3>All photos in this report <small class="muted" data-gal-count></small></h3><div class="gallery" data-gallery></div></section>
      <div class="form-actions sticky"><button type="button" class="btn ghost" data-act="close">${def.drafts ? 'Close' : 'Cancel'}</button><button class="btn ok">Submit ${esc(def.title)}</button></div></form>`;
    const m = ctx.modal(ctx.title || def.title, body, { wide: true, noFocus: true, full: true });
    const form = m.querySelector('form');
    st.form = form;
    // pairs start with one empty pair
    def.sections.forEach((s) => s.fields.forEach((f) => {
      if (f.type === 'pairs') { st.pairs[f.id] = []; addPair(st, f); }
      if (['photos', 'photolog', 'selfie'].includes(f.type)) st.photos[f.id] = [];
      if (f.type === 'signature') st.pads[f.id] = Field.signaturePad(form.querySelector(`[data-sig="${f.id}"]`));
    }));
    form.addEventListener('change', (e) => { updateVisibility(st); onChange(st, e.target); });
    form.addEventListener('input', (e) => {
      if (e.target.closest('[data-row]')) computeRow(e.target.closest('[data-row]'));
      if (e.target.dataset.pm) { const [fid, i] = e.target.dataset.pi.split('|'); const p = st.photos[fid][Number(i)]; if (p) p.meta[e.target.dataset.pm] = e.target.value; }
    });
    form.addEventListener('click', (e) => onClick(st, e));
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(st); });
    if (def.drafts) setupDraft(st);
    Object.entries(ctx.prefill || {}).forEach(([id, val]) => { const f = findField(def, id); if (f && val) setValue(st, f, val); });
    Object.entries(ctx.preset || {}).forEach(([id, val]) => { setValue(st, findField(def, id), val); const q = form.querySelector(`[data-field="${id}"]`); if (q) q.classList.add('hide'); });
    updateVisibility(st);
    form.querySelectorAll('[data-row]').forEach(computeRow);
  }

  function defaultValue(f, st) {
    const c = st.ctx;
    if (f.default === 'me') return c.me.name;
    if (f.default === 'today') return new Date().toLocaleDateString('en-CA');
    if (f.default === 'now') return nowHM();
    if (f.default === 'reportId') return st.reportId;
    if (f.default === 'onShift') return c.onShiftNames().join(', ');
    if (f.default === 'lowFromCounts') return '';
    return f.default || '';
  }

  function options(f, st) {
    if (f.optionsFrom === 'sites') return cfg.SITES;
    if (f.optionsFrom === 'staff') return [...new Set((st.ctx.fieldStaffNames || st.ctx.staffNames)())].sort();
    if (f.optionsFrom === 'teamLeaders') return [...new Set([st.ctx.me.name].concat(st.ctx.teamLeaderNames ? st.ctx.teamLeaderNames() : []))];
    return f.options || [];
  }

  const ISSUE_PHRASES = ['Area in use – could not access', 'No supplies – restock requested', 'Equipment fault – reported', 'Damage found – reported to supervisor', 'Will finish next shift', 'Reported to management'];
  const isIssue = (v) => /Not completed|Issue/.test(v || '');
  // A text box with a ▾ button that shows ready-made phrases to tap. mode: 'append' adds, 'replace' swaps.
  const pickBox = (inputHtml, list, mode, extra) => `<div class="pick" data-mode="${mode || 'replace'}"><span class="tnow">${inputHtml}${extra || ''}<button type="button" class="btn xs ghost" data-pick aria-label="Show suggestions">▾</button></span>
    <div class="qp-row pick-list hide">${list.map((p) => `<button type="button" class="qp" data-pickv>${esc(p)}</button>`).join('')}</div></div>`;

  function issueBox(key, photoOnly) {
    const id = key.replace(/^f_/, '') + '_note';
    if (photoOnly) return `<div class="issue-box hide" data-issue="${key}"><div class="thumbs" data-thumbs="${key}"></div><button type="button" class="btn sm ghost" data-snap="${key}" data-kind="issue">Take photo</button></div>`;
    return `<div class="issue-box hide" data-issue="${key}">
      <textarea name="${key}_note" rows="2" placeholder="Area, reason, action taken, person responsible"></textarea>
      <div class="qp-row">${ISSUE_PHRASES.map((p) => `<button type="button" class="qp" data-qp="${id}">${esc(p)}</button>`).join('')}</div>
      <div class="thumbs" data-thumbs="${key}"></div><button type="button" class="btn sm ghost" data-snap="${key}" data-kind="issue">Take photo</button></div>`;
  }

  function fieldHtml(f, st) {
    const req = f.required ? ' <span class="req" aria-hidden="true">*</span>' : '';
    const ph = f.hint ? ` placeholder="${esc(f.hint)}"` : '';
    const name = 'f_' + f.id;
    switch (f.type) {
      case 'text': case 'date': case 'time': case 'number': case 'datetime-local': {
        const list = f.list ? ` list="dl_${f.id}"` : '';
        const dl = f.list ? `<datalist id="dl_${f.id}">${(f.list === 'staff' ? st.ctx.staffNames() : st.ctx.sitesAndClients()).map((s) => `<option>${esc(s)}</option>`).join('')}</datalist>` : '';
        const input = `<input type="${f.type}" name="${name}" value="${esc(defaultValue(f, st))}" ${f.readonly ? 'readonly' : ''}${list}${ph}>`;
        return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span>${f.type === 'time' && !f.readonly ? `<span class="tnow">${input}<button type="button" class="btn xs ghost" data-now>Now</button></span>` : input}</label>${dl}`;
      }
      case 'handover': {
        const names = st.ctx.handoverNames ? st.ctx.handoverNames() : st.ctx.staffNames();
        const admin = !!st.ctx.isAdmin;
        return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span><select name="${name}" data-handover ${admin ? '' : 'disabled'}><option value="">Not assigned yet</option>${names.map((n) => `<option>${esc(n)}</option>`).join('')}</select>
          <small class="muted">${admin ? 'Filled in from the site\'s handover assignment. As an Admin you can change it.' : 'Assigned by an Admin for this site.'}</small></label>`;
      }
      case 'selfie':
        return `<div class="fphotos" data-field="${f.id}"><div class="flabel">${esc(f.label)}${req}</div>${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}
          <div class="thumbs" data-thumbs="${f.id}"></div><button type="button" class="btn sm" data-selfie="${f.id}">Take selfie</button></div>`;
      case 'photolog':
        return `<div class="fphotos" data-field="${f.id}"><div class="flabel">${esc(f.label)}${req}</div>${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ''}
          <div class="plog-list" data-plog="${f.id}"></div><button type="button" class="btn sm" data-snap="${f.id}" data-kind="${esc(f.kind)}">Take photo</button></div>`;
      case 'textarea':
        return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span><textarea name="${name}" rows="2"${ph}>${esc(defaultValue(f, st))}</textarea></label>${(f.phrases || []).length ? `<div class="qp-row" aria-label="Quick phrases">${f.phrases.map((p) => `<button type="button" class="qp" data-qp="${f.id}">${esc(p)}</button>`).join('')}</div>` : ''}`;
      case 'select':
        return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span><select name="${name}">${options(f, st).map((o) => `<option>${esc(o)}</option>`).join('')}</select></label>`;
      case 'radio':
        return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span><select name="${name}"><option value="">Select…</option>${options(f, st).map((o) => `<option ${f.default && o === defaultValue(f, st) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>${options(f, st).some(isIssue) ? issueBox(name) : ''}`;
      case 'checks':
        if (f.optionsFrom === 'staff' && !options(f, st).length) return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span><input name="${name}_typed" placeholder="Type names, separated by commas"><small class="muted">No cleaners or team leaders on the Team page yet. Add them there to pick from a list.</small></label>`;
        return `<fieldset data-field="${f.id}" class="opts"><legend>${esc(f.label)}${req}</legend><div class="opt-row">${options(f, st).map((o) =>
          `<label class="opt"><input type="checkbox" name="${name}" value="${esc(o)}" ${f.default === 'onShift' && st.ctx.onShiftNames().includes(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div></fieldset>`;
      case 'checklist':
        return `<div class="checklist" data-field="${f.id}">${f.items.map((it, i) => {
          const opts = (f.naItems && f.naItems.includes(it)) ? DONE3 : f.options;
          return `<div class="cl-row${f.notes ? ' cl-notes' : ''}" data-i="${i}"><div class="cl-item">${esc(it)}${f.required ? ' <span class="req">*</span>' : ''}</div><select class="cl-pick" name="${name}_${i}" aria-label="${esc(it)}"><option value="">Select…</option>${opts.map((o) => `<option>${esc(o)}</option>`).join('')}</select>
            ${f.notes ? pickBox(`<input class="cl-note" name="${name}_${i}_note" placeholder="Notes or action" aria-label="Notes or action for ${esc(it)}">`, SAFETY_NOTES, 'append') : ''}
            ${issueBox(`${name}_${i}`, !!f.notes)}</div>`;
        }).join('')}
          <button type="button" class="link-btn" data-fill="${f.id}" data-val="${esc(f.options[0])}">Mark all as “${esc(f.options[0])}”</button></div>`;
      case 'counts':
        return `<div class="counts" data-field="${f.id}">${f.items.map((it, i) => `<label class="count-row${it.img ? ' has-img' : ''}">${it.img ? `<button type="button" class="stock-img" data-zoom="${esc(it.img)}" data-cap="${esc(it.item)}" aria-label="Show photo of ${esc(it.item)}"><img src="${esc(it.img)}" alt="" loading="lazy"></button>` : ''}<span>${esc(it.item)}${it.optional ? '' : ' <span class="req">*</span>'}${it.optional ? `<small>${esc(it.optional)}</small>` : ''}<small class="last" data-last="${i}"></small></span>
          <input type="number" min="0" step="1" inputmode="numeric" name="${name}_${i}" aria-label="${esc(it.item)} quantity"></label>`).join('')}</div>`;
      case 'table': {
        const rows = f.prefill === 'attendance' ? st.ctx.attendance() : (f.prefillRows || Array.from({ length: f.rows == null ? 1 : f.rows }, () => ({})));
        return `<div class="ftable" data-field="${f.id}"><div class="flabel">${esc(f.label)}</div><div class="trows">${rows.map((r) => rowHtml(f, r, st)).join('')}</div>
          ${f.fixedRows ? '' : `<button type="button" class="btn sm ghost" data-addrow="${f.id}">+ ${esc(f.addLabel || 'Add row')}</button>`}</div>`;
      }
      case 'photos':
        return `<div class="fphotos" data-field="${f.id}"><div class="flabel">${esc(f.label)}${req}</div>
          <div class="thumbs" data-thumbs="${f.id}"></div><button type="button" class="btn sm" data-snap="${f.id}" data-kind="${esc(f.kind)}">Take photo</button></div>`;
      case 'pairs':
        return `<div class="fpairs" data-field="${f.id}"><div data-pairs="${f.id}"></div>
          <button type="button" class="btn sm ghost" data-addpair="${f.id}">+ Add before/after pair</button></div>`;
      case 'signature':
        return `<div class="sig-wrap" data-field="${f.id}"><div class="flabel">${esc(f.label)}${req}</div><canvas data-sig="${f.id}" class="sigpad" aria-label="Signature pad"></canvas>
          <button type="button" class="link-btn" data-clearsig="${f.id}">Clear signature</button></div>`;
      case 'declaration':
        return `<label class="check decl hide" data-field="${f.id}"><input type="checkbox" name="${name}"> <span>${esc(f.text)}${req}</span></label>`;
      default: return '';
    }
  }

  const initials = (n) => String(n || '').split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join('');
  const customOpts = (key) => { try { return JSON.parse(localStorage.getItem('mrb_opts_' + key) || '[]'); } catch (e) { return []; } };
  const selectHtml = (attrs, list, v, blank) => {
    const all = v && !list.includes(v) ? list.concat(v) : list;
    return `<select ${attrs}><option value="">${blank || ''}</option>${all.map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  };
  function cellHtml(f, c, r, st) {
    const v = r[c.id] == null ? '' : String(r[c.id]);
    const col = `data-col="${c.id}"`;
    if (c.computed) return `<output ${col}>${esc(v)}</output>`;
    if (c.type === 'select') return selectHtml(col, (c.optionsBy && c.optionsBy.map[r[c.optionsBy.col]]) || c.options, v, 'Select…');
    if (c.type === 'staffSelect') return selectHtml(col, [...new Set((st.ctx.fieldStaffNames || st.ctx.staffNames)())].sort(), v, 'Select…');
    if (c.type === 'pickAdd') {
      const key = f.id + '.' + c.id;
      const staff = c.staff ? [...new Set((st.ctx.fieldStaffNames || st.ctx.staffNames)())].sort() : [];
      const list = [...new Set(staff.concat(c.options, customOpts(key)))];
      return selectHtml(`${col} data-opts="${esc(key)}"`, list, v, 'Select…').replace('</select>', '<option value="__add">+ Add new…</option></select>');
    }
    if (c.type === 'staff') return `<input ${col} list="dl_staff" value="${esc(v)}">`;
    if (c.type === 'stockItem') return `<input ${col} list="dl_stock" value="${esc(v)}"><datalist id="dl_stock">${STOCK_ITEMS.map((n) => `<option>${esc(n.item)}</option>`).join('')}</datalist>`;
    if (c.type === 'time') return `<span class="tnow"><input ${col} type="time" value="${esc(v)}"><button type="button" class="btn xs ghost" data-now>Now</button></span>`;
    if (c.type === 'initial') return `<span class="tnow"><input ${col} readonly class="ro" value="${esc(v)}" placeholder="Not signed off"><button type="button" class="btn xs ${v ? 'ghost' : ''}" data-initial>${v ? 'Undo' : 'Sign off'}</button></span>`;
    if (c.type === 'textarea') return c.list ? pickBox(`<textarea ${col} rows="2" placeholder="Tap ▾ or type">${esc(v)}</textarea>`, c.list, c.pickMode) : `<textarea ${col} rows="2">${esc(v)}</textarea>`;
    if (c.list) return pickBox(`<input ${col} value="${esc(v)}" placeholder="Tap ▾ or type">`, c.list, c.pickMode || 'replace');
    return `<input ${col} type="${c.type || 'text'}" value="${esc(v)}" ${c.type === 'number' ? 'min="0" inputmode="numeric"' : ''} ${c.readonly ? 'readonly class="ro"' : ''}>`;
  }
  function rowHtml(f, r, st) {
    return `<div class="trow" data-row><div class="tcells">${f.columns.map((c) => `<label class="tcell${c.wide ? ' wide' : ''}"><span>${esc(c.label)}</span>${cellHtml(f, c, r, st)}</label>`).join('')}</div>
      ${f.fixedRows ? '' : '<button type="button" class="icon-btn trow-del" data-delrow aria-label="Remove row">✕</button>'}</div>`;
  }

  function computeRow(tr) {
    const out = tr.querySelector('output[data-col=hours]');
    if (!out) return;
    const g = (k) => (tr.querySelector(`[data-col=${k}]`) || {}).value || '';
    const a = g('in'), b = g('out');
    if (!a || !b) { out.textContent = ''; return; }
    const m = (t) => { const [h, mi] = t.split(':').map(Number); return h * 60 + mi; };
    let mins = m(b) - m(a); if (mins < 0) mins += 1440;
    out.textContent = Math.max(0, (mins - (Number(g('break')) || 0)) / 60).toFixed(2);
  }

  function updateVisibility(st) {
    st.form.querySelectorAll('section[data-show-field]').forEach((sec) => {
      const v = pick(st.form, `f_${sec.dataset.showField}`);
      sec.classList.toggle('hide', v !== sec.dataset.showIs);
    });
  }

  function onChange(st, el) {
    // show the note + photo box when an item is not completed or has an issue
    const box = el.name && st.form.querySelector(`[data-issue="${el.name}"]`);
    if (box) box.classList.toggle('hide', !isIssue(el.value));
    if (el.dataset && el.dataset.opts && el.value === '__add') {
      const name = (window.prompt('New role or area') || '').trim();
      if (!name) { el.value = ''; return; }
      const key = el.dataset.opts, list = customOpts(key);
      if (!list.includes(name)) { list.push(name); localStorage.setItem('mrb_opts_' + key, JSON.stringify(list)); }
      st.form.querySelectorAll(`select[data-opts="${key}"]`).forEach((s) => { if (![...s.options].some((o) => o.value === name)) s.querySelector('option[value="__add"]').insertAdjacentHTML('beforebegin', `<option>${esc(name)}</option>`); });
      el.value = name;
    }
    if (el.name === 'f_site' && st.ctx.handoverFor) {
      const h = st.form.querySelector('[data-handover]');
      if (h) { const who = st.ctx.handoverFor(el.value); if (who && ![...h.options].some((o) => o.value === who)) h.insertAdjacentHTML('beforeend', `<option>${esc(who)}</option>`); h.value = who || ''; }
    }
    // stock count: show last known qty when the site is picked; suggest the low-items text
    if (st.type === 'stock') {
      if (el.name === 'f_site') {
        const inv = st.ctx.inventory().filter((i) => i.site === el.value);
        DEFS.stock.sections[1].fields[0].items.forEach((it, i) => {
          const hit = inv.find((x) => sameItem(x.item, it));
          const s = st.form.querySelector(`[data-last="${i}"]`);
          if (s) s.textContent = hit ? `Last count: ${hit.qty}${Number(hit.qty) <= Number(hit.minQty) ? ' (low)' : ''}` : '';
        });
      }
      if (/^f_counts_/.test(el.name)) {
        const low = st.ctx.inventory();
        const site = pick(st.form, 'f_site');
        const zeros = DEFS.stock.sections[1].fields[0].items.filter((it, i) => {
          const v = st.form.querySelector(`[name=f_counts_${i}]`).value;
          if (v === '') return false;
          const hit = low.find((x) => x.site === site && sameItem(x.item, it));
          return Number(v) === 0 || (hit && Number(v) <= Number(hit.minQty));
        }).map((it) => it.item);
        const ta = st.form.querySelector('[name=f_lowItems]');
        if (!ta.dataset.touched) ta.value = zeros.length ? zeros.join(', ') + ' — quantity needed: ' : 'None';
      }
      if (el.name === 'f_lowItems') el.dataset.touched = '1';
    }
  }

  function zoomImg(src, cap) {
    const w = document.createElement('div');
    w.className = 'zoom-wrap';
    w.innerHTML = `<figure><img src="${esc(src)}" alt="${esc(cap)}"><figcaption>${esc(cap)} <small>Reference photo</small></figcaption></figure>`;
    const close = () => { w.remove(); document.removeEventListener('keydown', esc_); };
    const esc_ = (e) => { if (e.key === 'Escape') close(); };
    w.addEventListener('click', close);
    document.addEventListener('keydown', esc_);
    document.body.appendChild(w);
  }

  function onClick(st, e) {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.zoom) { e.preventDefault(); zoomImg(t.dataset.zoom, t.dataset.cap); return; }
    if (t.hasAttribute('data-pick')) { e.preventDefault(); t.closest('.pick').querySelector('.pick-list').classList.toggle('hide'); return; }
    if (t.hasAttribute('data-pickv')) {
      e.preventDefault();
      const box = t.closest('.pick'), inp = box.querySelector('input, textarea');
      const add = t.textContent.trim(), cur = inp.value.trim();
      inp.value = box.dataset.mode === 'append' && cur && !/^none/i.test(cur) && !/^No action needed$/.test(add) ? (cur.split(/;\s*/).includes(add) ? cur : cur + '; ' + add) : add;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      box.querySelector('.pick-list').classList.add('hide');
      return;
    }
    if (t.dataset.gal) { e.preventDefault(); zoomImg(t.dataset.gal, t.dataset.cap); return; }
    if (t.hasAttribute('data-now')) {
      const inp = t.previousElementSibling; inp.value = nowHM(); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    if (t.hasAttribute('data-initial')) {
      const inp = t.previousElementSibling;
      inp.value = inp.value ? '' : `${initials(st.ctx.me.name)} · ${nowHM()}`;
      t.textContent = inp.value ? 'Undo' : 'Sign off'; t.classList.toggle('ghost', !!inp.value);
      return;
    }
    if (t.dataset.selfie) {
      const fid = t.dataset.selfie;
      snap(st, 'selfie', 'Sign-off selfie', (rec) => { st.photos[fid] = [rec]; renderThumbs(st, fid); t.textContent = 'Retake selfie'; }, 'user');
      return;
    }
    if (t.dataset.here) {
      const inp = t.closest('.tnow').querySelector('input');
      st.ctx.run('Finding your location…', async () => { const p = await position(); inp.value = p.address || `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`; });
      return;
    }
    if (t.dataset.qpt) {
      const ta = t.closest('.pair-side').querySelector(t.dataset.qpt);
      const add = t.textContent.trim(), cur = ta.value.trim();
      ta.value = !cur ? add : (cur.split(/;\s*/).includes(add) ? cur : cur + '; ' + add);
      ta.focus();
      return;
    }
    if (t.dataset.qp) {
      const ta = st.form.querySelector(`[name="f_${t.dataset.qp}"]`);
      const add = t.textContent.trim(), cur = ta.value.trim();
      if (add === 'None' || !cur || /^none\.?$/i.test(cur)) ta.value = add;
      else if (!cur.split(/;\s*/).includes(add)) ta.value = cur + '; ' + add;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
      return;
    }
    if (t.dataset.addrow) {
      const f = findField(st.def, t.dataset.addrow);
      t.closest('.ftable').querySelector('.trows').insertAdjacentHTML('beforeend', rowHtml(f, {}, st));
    } else if (t.hasAttribute('data-delrow')) {
      t.closest('[data-row]').remove();
    } else if (t.dataset.fill) {
      const f = findField(st.def, t.dataset.fill);
      f.items.forEach((_, i) => { const r = st.form.querySelector(`[name="f_${f.id}_${i}"]`); if (r && [...r.options].some((o) => o.value === t.dataset.val)) r.value = t.dataset.val; });
      st.form.querySelectorAll(`[data-field="${f.id}"] .issue-box`).forEach((n) => n.classList.add('hide'));
    } else if (t.dataset.snap) {
      snap(st, t.dataset.kind, '', (rec) => {
        rec.meta = { time: new Date(rec.timestamp || Date.now()).toTimeString().slice(0, 5), location: rec.address || '', description: '', related: '' };
        (st.photos[t.dataset.snap] = st.photos[t.dataset.snap] || []).push(rec); renderThumbs(st, t.dataset.snap);
      });
    } else if (t.dataset.addpair) {
      addPair(st, findField(st.def, t.dataset.addpair));
    } else if (t.dataset.pairsnap) {
      const [fid, idx, side] = t.dataset.pairsnap.split('|');
      snap(st, side, '', (rec) => { const p = st.pairs[fid][idx]; p[side] = rec; if (!p.autoLoc) p.autoLoc = rec.address || ''; renderPairs(st, findField(st.def, fid)); });
    } else if (t.dataset.delpair) {
      const [fid, idx] = t.dataset.delpair.split('|'), f = findField(st.def, fid);
      keepPairText(st, f); st.pairs[fid].splice(Number(idx), 1); renderPairs(st, f, true);
    } else if (t.dataset.delphoto) {
      const [fid, i] = t.dataset.delphoto.split('|');
      st.photos[fid].splice(Number(i), 1); renderThumbs(st, fid);
    } else if (t.dataset.clearsig) {
      st.pads[t.dataset.clearsig].clear();
    } else if (t.dataset.autofill) {
      const site = siteOf(st), date = (st.form.querySelector('[name=f_date]') || {}).value;
      if (!site) { st.ctx.toast('Enter the client / site first.', true); return; }
      const { values, used } = autofillClient(st.ctx, site, date);
      if (!used.length) { st.ctx.toast(`No closing inspection or shift report for ${site} on that date yet.`, true); return; }
      Object.entries(values).forEach(([id, val]) => setValue(st, findField(st.def, id), val));
      st.ctx.toast(`Filled in from the ${used.join(' and ')}. Check it before submitting.`);
    }
  }

  function setValue(st, f, val) {
    if (!f || val === undefined || val === null) return;
    const F = st.form, n = 'f_' + f.id;
    if (f.type === 'radio') { const r = F.querySelector(`[name="${n}"]`); if (r && [...r.options].some((o) => o.value === val)) r.value = val; }
    else if (f.type === 'table') {
      if (!Array.isArray(val) || (!val.length && !f.fixedRows)) return;
      const tb = F.querySelector(`[data-field="${f.id}"] .trows`);
      tb.innerHTML = val.map((r) => rowHtml(f, r, st)).join('');
    } else if (['text', 'textarea', 'date', 'time', 'number', 'select', 'datetime-local'].includes(f.type)) {
      const el = F.querySelector(`[name="${n}"]`); if (el && !el.readOnly && val !== '') el.value = val;
    }
  }

  function findField(def, id) { for (const s of def.sections) for (const f of s.fields) if (f.id === id) return f; return null; }

  function addPair(st, f) { keepPairText(st, f); st.pairs[f.id].push({ before: null, after: null }); renderPairs(st, f, true); }
  // Copies what was typed into each pair back into st.pairs, so a re-render keeps it.
  function keepPairText(st, f) {
    [...st.form.querySelectorAll(`[data-pairs="${f.id}"] .pair`)].forEach((el, i) => {
      const p = st.pairs[f.id][i]; if (!p) return;
      p.loc = el.querySelector('[data-loc]').value; p.l = el.querySelector('[data-l]').value; p.r = el.querySelector('[data-r]').value;
    });
  }
  function renderPairs(st, f, kept) {
    if (!kept) keepPairText(st, f);
    setTimeout(() => renderGallery(st));
    const box = st.form.querySelector(`[data-pairs="${f.id}"]`);
    const chips = (list, sel) => `<div class="qp-row">${list.map((p) => `<button type="button" class="qp" data-qpt="${sel}">${esc(p)}</button>`).join('')}</div>`;
    const many = st.pairs[f.id].length > 1;
    box.innerHTML = st.pairs[f.id].map((p, i) => `<div class="pair">
      <div class="pair-head"><strong>Before and after ${i + 1}</strong>${many ? `<button type="button" class="link-btn" data-delpair="${f.id}|${i}">Remove</button>` : ''}</div>
      <label>Location${pickBox(`<input data-loc value="${esc(p.loc || p.autoLoc || '')}" placeholder="Area or address">`, AREAS, 'replace', '<button type="button" class="btn xs ghost" data-here="1">📍 Here</button>')}</label>
      <div class="pair-sides">
        ${[['before', f.left, 'data-l', p.l, BEFORE_PHRASES], ['after', f.right, 'data-r', p.r, AFTER_PHRASES]].map(([side, label, attr, val, list]) => `<div class="pair-side">
          <div class="flabel">${side === 'before' ? 'BEFORE' : 'AFTER'}</div>
          ${p[side] ? `<img src="${p[side].preview}" alt="${side} photo ${i + 1}">` : ''}
          <button type="button" class="btn sm ${p[side] ? 'ghost' : ''}" data-pairsnap="${f.id}|${i}|${side}">${p[side] ? 'Retake' : 'Take photo'}</button>
          <label>${esc(label)}<textarea ${attr} rows="2">${esc(val || '')}</textarea></label>
          ${chips(list, '[' + attr + ']')}</div>`).join('')}
      </div></div>`).join('');
  }
  function allPhotos(st) {
    const out = [];
    const label = (k) => { const f = findField(st.def, k) || findField(st.def, k.replace(/^f_/, '').replace(/_\d+$/, '')); return f ? (f.label || f.id) : 'Issue'; };
    Object.entries(st.photos).forEach(([k, list]) => (list || []).forEach((p, i) => out.push({ p, cap: /^f_/.test(k) ? 'Issue photo' : `${label(k)}${list.length > 1 ? ' ' + (i + 1) : ''}` })));
    Object.entries(st.pairs).forEach(([k, list]) => list.forEach((pr, i) => ['before', 'after'].forEach((s) => { if (pr[s]) out.push({ p: pr[s], cap: `${s === 'before' ? 'Before' : 'After'} ${i + 1}` }); })));
    return out.filter((x) => x.p && x.p.preview);
  }
  function renderGallery(st) {
    const all = allPhotos(st), box = st.form.querySelector('[data-gallery]');
    if (!box) return;
    box.closest('.gallery-sec').classList.toggle('hide', !all.length);
    st.form.querySelector('[data-gal-count]').textContent = all.length ? `(${all.length})` : '';
    box.innerHTML = all.map((x) => `<button type="button" class="gal-item" data-gal="${x.p.preview}" data-cap="${esc(x.cap)}"><img src="${x.p.preview}" alt="${esc(x.cap)}"><span>${esc(x.cap)}</span></button>`).join('');
  }
  function renderThumbs(st, fid) {
    setTimeout(() => renderGallery(st));
    const pf = findField(st.def, fid);
    if (pf && pf.type === 'photolog') return renderPlog(st, pf);
    st.form.querySelector(`[data-thumbs="${fid}"]`).innerHTML = st.photos[fid].map((p, i) => `<figure class="thumb"><img src="${p.preview}" alt="Photo ${i + 1}">
      <button type="button" class="icon-btn" data-delphoto="${fid}|${i}" aria-label="Remove photo">✕</button></figure>`).join('');
  }

  // Additional photos: each photo gets its own time, location, description and related item.
  function renderPlog(st, f) {
    st.form.querySelector(`[data-plog="${f.id}"]`).innerHTML = st.photos[f.id].map((p, i) => {
      const m = p.meta || (p.meta = { time: '', location: '', description: '', related: '' });
      const at = `data-pi="${f.id}|${i}"`;
      return `<div class="plog"><figure class="thumb"><img src="${p.preview}" alt="Additional photo ${i + 1}">
          <button type="button" class="icon-btn" data-delphoto="${f.id}|${i}" aria-label="Remove photo">✕</button><figcaption>Photo ${i + 1}</figcaption></figure>
        <div class="plog-fields">
          <label class="tcell"><span>Time</span><span class="tnow"><input type="time" data-pm="time" ${at} value="${esc(m.time)}"><button type="button" class="btn xs ghost" data-now>Now</button></span></label>
          <label class="tcell"><span>Location</span>${pickBox(`<input data-pm="location" ${at} value="${esc(m.location)}">`, AREAS, 'replace')}</label>
          <label class="tcell wide"><span>Description</span>${pickBox(`<input data-pm="description" ${at} value="${esc(m.description)}" placeholder="Tap ▾ or type">`, PHOTO_DESC, 'append')}</label>
          <label class="tcell wide"><span>Related incident or task</span>${pickBox(`<input data-pm="related" ${at} value="${esc(m.related)}">`, PHOTO_REL, 'replace')}</label>
        </div></div>`;
    }).join('');
  }

  // Value of a dropdown, or of the ticked radio button with that name.
  function pick(F, name) {
    const el = F.querySelector(`[name="${name}"]`);
    if (!el) return '';
    if (el.tagName === 'SELECT' || el.type !== 'radio') return el.value || '';
    return (F.querySelector(`[name="${name}"]:checked`) || {}).value || '';
  }

  function siteOf(st) {
    return pick(st.form, 'f_site');
  }

  // Opens the camera, stamps the photo with GPS/address/time/staff/device and uploads it straight away.
  function snap(st, kind, caption, done, facing) {
    st.ctx.run('Taking photo…', async () => {
      const site = siteOf(st);
      const where = Promise.all([position(), Field.deviceInfo()]); // find the location while the camera is open
      where.catch(() => {});
      const blob = await Field.camera(kind === 'selfie' ? 'Sign-off selfie' : [st.def.title, kind].filter(Boolean).join(' · '), facing);
      if (!blob) return;
      const [pos, dev] = await where;
      const shot = await Field.stampPhoto(blob, { ...pos, time: new Date(), staff: st.ctx.me.name, caption: [kind, caption].filter(Boolean).join(' · '), device: dev.summary, jobLabel: [site, st.def.title].filter(Boolean).join(' · ') });
      const rec = await API.call('uploadPhoto', { jobId: st.reportId, kind, site, formTitle: st.def.title, image: shot.base64, sha256: shot.sha256, lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, caption, device: dev });
      rec.preview = shot.dataUrl;
      st.ctx.addPhoto(rec);
      done(rec);
      if (st.saveDraft) st.saveDraft();
    });
  }


  // The form's instructions and declaration are shown once, as a prompt, right before submitting.
  function confirmBeforeSubmit(st) {
    return new Promise((resolve) => {
      const def = st.def;
      const tips = (def.cautions || String(def.intro || '').split(/(?<=\.)\s+/)).map((t) => t.trim()).filter(Boolean);
      const decls = [];
      def.sections.forEach((s, i) => { const sec = st.form.querySelector('[data-sec="' + i + '"]'); if (sec && sec.classList.contains('hide')) return; s.fields.forEach((f) => { if (f.type === 'declaration') decls.push(f); }); });
      const w = document.createElement('div');
      w.className = 'modal-wrap confirm-wrap';
      w.innerHTML = `<div class="modal" role="alertdialog" aria-modal="true" aria-labelledby="cf-title">
        <div class="modal-head"><h2 id="cf-title">Before you submit</h2></div>
        <div class="modal-body">
          <ul class="cf-list">${tips.map((t) => `<li>${esc(t)}</li>`).join('')}<li>Your name, the time, your GPS location and this device are saved with the report.</li></ul>
          ${decls.map((f) => `<label class="cf-decl"><input type="checkbox" class="cf-ok"><span>${esc(f.text)}</span></label>`).join('')}
          <div class="form-actions"><button type="button" class="btn ghost cf-back">Go back</button><button type="button" class="btn ok cf-go">Submit</button></div>
        </div></div>`;
      document.body.appendChild(w);
      const go = w.querySelector('.cf-go'), oks = [...w.querySelectorAll('.cf-ok')];
      const sync = () => { go.disabled = oks.some((c) => !c.checked); };
      oks.forEach((c) => c.addEventListener('change', sync));
      sync();
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(false); } };
      document.addEventListener('keydown', onKey, true);
      function done(ok) { document.removeEventListener('keydown', onKey, true); w.remove(); resolve(ok); }
      w.querySelector('.cf-back').onclick = () => done(false);
      go.onclick = () => done(true);
      w.addEventListener('click', (e) => { if (e.target === w) done(false); });
      (oks[0] || go).focus();
    });
  }

  /* --------------------------------------------------------- collect + submit */
  function collect(st) {
    const v = {}, errors = [];
    const F = st.form;
    st.def.sections.forEach((s, si) => {
      const sec = F.querySelector(`section[data-sec="${si}"]`);
      if (sec.classList.contains('hide')) return;
      s.fields.forEach((f) => {
        const n = 'f_' + f.id;
        let val;
        switch (f.type) {
          case 'radio': val = pick(F, n); if (isIssue(val) && F.querySelector(`[data-issue="${n}"]`)) { v[f.id + 'Note'] = (F.querySelector(`[name="${n}_note"]`).value || '').trim(); v[f.id + 'Photos'] = (st.photos[n] || []).map(strip); } break;
          case 'checks': val = F.querySelector(`[name="${n}_typed"]`) ? F.querySelector(`[name="${n}_typed"]`).value.split(/\s*,\s*/).filter(Boolean) : [...F.querySelectorAll(`[name="${n}"]:checked`)].map((x) => x.value); if (f.required && !val.length) errors.push({ f, msg: `${f.label} is required.` }); break;
          case 'declaration': val = F.querySelector(`[name="${n}"]`).checked; break;
          case 'checklist':
            val = f.items.map((it, i) => ({ item: it, value: pick(F, `${n}_${i}`), note: f.notes ? ((F.querySelector(`[name="${n}_${i}_note"]`) || {}).value || '').trim() : isIssue(pick(F, `${n}_${i}`)) ? ((F.querySelector(`[name="${n}_${i}_note"]`) || {}).value || '').trim() : '', photos: isIssue(pick(F, `${n}_${i}`)) ? (st.photos[`${n}_${i}`] || []).map(strip) : [] }));
            if (f.required && val.some((x) => !x.value)) errors.push({ f, msg: `${s.title}: answer every item (${val.filter((x) => !x.value).length} left).` });
            break;
          case 'counts':
            val = f.items.map((it, i) => { const raw = F.querySelector(`[name="${n}_${i}"]`).value; return { item: it.item, was: it.was || '', category: it.category, unit: it.unit, qty: raw === '' ? '' : Math.max(0, Math.round(Number(raw))) }; });
            if (val.some((c, i) => c.qty === '' && !f.items[i].optional)) errors.push({ f, msg: `Enter a quantity for every item (use 0 if out of stock).` });
            break;
          case 'table':
            val = [...F.querySelectorAll(`[data-field="${f.id}"] [data-row]`)].map((tr) => { const o = {}; f.columns.forEach((c) => { const el = tr.querySelector(`[data-col="${c.id}"]`); o[c.id] = el ? (el.value !== undefined ? el.value : el.textContent) : ''; }); return o; });
            val = rowsFilled(val);
            break;
          case 'photos': val = st.photos[f.id].map(strip); if (f.required && !val.length) errors.push({ f, msg: `${f.label}: add at least one photo.` }); break;
          case 'photolog': val = st.photos[f.id].map((p) => Object.assign(strip(p), p.meta || {})); if (f.required && !val.length) errors.push({ f, msg: `${f.label}: add at least one photo.` }); break;
          case 'selfie': val = st.photos[f.id].map(strip)[0] || null; if (f.required && !val) errors.push({ f, msg: 'Take a sign-off selfie before you sign.' }); break;
          case 'pairs': {
            const texts = [...F.querySelectorAll(`[data-pairs="${f.id}"] .pair`)];
            val = st.pairs[f.id].map((p, i) => ({ before: p.before && strip(p.before), after: p.after && strip(p.after), location: texts[i].querySelector('[data-loc]').value.trim(), left: texts[i].querySelector('[data-l]').value.trim(), right: texts[i].querySelector('[data-r]').value.trim() }))
              .filter((p) => p.before || p.after || p.left || p.right);
            if (f.required && !val.some((p) => p.before && p.after)) errors.push({ f, msg: 'Add at least one before and one after photo.' });
            break;
          }
          case 'signature': val = !st.pads[f.id].isEmpty(); if (f.required && !val) errors.push({ f, msg: 'Please sign in the signature box.' }); break;
          default: { const el = F.querySelector(`[name="${n}"]`); val = el ? el.value.trim() : ''; }
        }
        if (f.required && ['text', 'textarea', 'date', 'time', 'number', 'radio', 'select'].includes(f.type) && !val) errors.push({ f, msg: `${f.label || s.title} is required.` });
        if (f.email && val && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val)) errors.push({ f, msg: 'Check the client\'s email address.' });
        if (f.type === 'declaration' && f.required && !val) errors.push({ f, msg: 'Tick the declaration to confirm.' });
        v[f.id] = val;
      });
    });
    return { v, errors };
  }
  const strip = (p) => ({ photoId: p.photoId, fileId: p.fileId, kind: p.kind, caption: p.caption, timestamp: p.timestamp, lat: p.lat, lng: p.lng, address: p.address, sha256: p.sha256 });

  function printable(st, v) {
    const out = [];
    st.def.sections.forEach((s, si) => {
      if (st.form.querySelector(`section[data-sec="${si}"]`).classList.contains('hide')) return;
      const blk = { heading: s.title, note: s.note || '', rows: [], tables: [], photos: [], pairs: [] };
      s.fields.forEach((f) => {
        const val = v[f.id];
        if (val === undefined) return;
        switch (f.type) {
          case 'checks': blk.rows.push([f.label, (val || []).join(', ') || '—']); break;
          case 'declaration': blk.rows.push(['Declaration', (val ? '☑ ' : '☐ ') + f.text]); break;
          case 'signature': break;
          case 'checklist': blk.tables.push({ head: ['Item', 'Result', 'Note'], rows: val.map((x) => [x.item, x.value, x.note]) }); val.forEach((x) => (x.photos || []).forEach((p) => blk.photos.push({ fileId: p.fileId, caption: `Issue · ${x.item}` }))); break;
          case 'counts': blk.tables.push({ head: ['Item', 'Quantity on hand'], rows: val.map((x) => [x.item, x.qty === '' ? '—' : x.qty + ' ' + x.unit]) }); break;
          case 'table': blk.tables.push({ head: f.columns.map((c) => c.label), rows: val.length ? val.map((r) => f.columns.map((c) => r[c.id])) : [f.columns.map((c, i) => (i ? '' : 'None'))] }); break;
          case 'photos': val.forEach((p) => blk.photos.push({ fileId: p.fileId, caption: `${f.label} · ${p.address || ''} · ${new Date(p.timestamp || Date.now()).toLocaleString(cfg.LOCALE)}` })); break;
          case 'pairs': val.forEach((p) => blk.pairs.push({ before: p.before && p.before.fileId, after: p.after && p.after.fileId, left: `${p.location ? 'Location: ' + p.location + ' · ' : ''}${f.left}: ${p.left}`, right: `${f.right}: ${p.right}` })); break;
          case 'photolog':
            if (val.length) blk.tables.push({ head: ['Photo', 'Time', 'Location', 'Description', 'Related incident or task'], rows: val.map((p, i) => [String(i + 1), p.time || '', p.location || '', p.description || '', p.related || '']) });
            val.forEach((p, i) => blk.photos.push({ fileId: p.fileId, caption: `Photo ${i + 1} · ${[p.description, p.location, p.time].filter(Boolean).join(' · ')}` }));
            break;
          case 'selfie': if (val) blk.photos.push({ fileId: val.fileId, caption: `Sign-off selfie · ${st.ctx.me.name} · ${new Date(val.timestamp || Date.now()).toLocaleString(cfg.LOCALE)}` }); break;
          case 'handover': blk.rows.push([f.label, val || 'Not assigned']); break;
          case 'radio': blk.rows.push([f.label, val || '—']); if (v[f.id + 'Note']) blk.rows.push(['Issue note', v[f.id + 'Note']]); (v[f.id + 'Photos'] || []).forEach((p) => blk.photos.push({ fileId: p.fileId, caption: `Issue · ${f.label}` })); break;
          default: blk.rows.push([f.label, (f.type === 'datetime-local' ? String(val || '').replace('T', ' ') : val) || '—']);
        }
      });
      out.push(blk);
    });
    return out;
  }

  async function submit(st) {
    const errors = collect(st).errors.filter((e) => e.f.type !== 'declaration');
    if (errors.length) {
      const el = st.form.querySelector(`[data-field="${errors[0].f.id}"]`);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('invalid'); setTimeout(() => el.classList.remove('invalid'), 2500); }
      st.ctx.toast(errors[0].msg, true);
      return;
    }
    if (!(await confirmBeforeSubmit(st))) return;
    st.form.querySelectorAll('section:not(.hide) .decl input').forEach((c) => { c.checked = true; });
    const { v } = collect(st);
    const def = st.def;
    await st.ctx.run('Submitting report…', async () => {
      const [pos, dev] = await Promise.all([position().catch(() => ({ lat: 0, lng: 0, accuracy: 0, address: '' })), Field.deviceInfo()]);
      const photoIds = [];
      Object.values(st.photos).forEach((a) => a.forEach((p) => photoIds.push(p.photoId)));
      Object.values(st.pairs).forEach((a) => a.forEach((p) => { if (p.before) photoIds.push(p.before.photoId); if (p.after) photoIds.push(p.after.photoId); }));
      const sigField = Object.keys(st.pads)[0];
      const payload = {
        reportId: st.reportId, type: st.type, title: def.title2 ? def.title2(v) : def.title, site: v.site, date: v.date,
        summary: def.summary(v), issues: def.issues(v), urgent: !!def.urgent(v), data: v, printable: printable(st, v), photoIds,
        signature: sigField ? st.pads[sigField].toBase64() : '', makeDoc: def.makeDoc(v),
        counts: st.type === 'stock' ? v.counts : undefined,
        jobId: st.ctx.jobId || '',
        lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, device: dev,
      };
      const rec = await API.call('submitReport', payload);
      st.done = true;
      if (def.drafts) clearDraft(st.type, st.ctx.me);
      st.ctx.closeModal();
      st.ctx.onSubmitted(rec, payload);
    });
  }

  /* ---------------------------------------------------------------- drafts */
  // Long forms are saved on this device (IndexedDB, photos included) as they are filled in.
  const DraftDB = (() => {
    let dbp = null;
    const db = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open('mrb_drafts', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('d');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('d', mode); const q = fn(t.objectStore('d')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
    return { get: (k) => tx('readonly', (s) => s.get(k)), put: (k, v) => tx('readwrite', (s) => s.put(v, k)), del: (k) => tx('readwrite', (s) => s.delete(k)) };
  })();
  const draftKey = (type, me) => `${type}|${me.email}`;
  const draftIndex = () => { try { return JSON.parse(localStorage.getItem('mrb_draft_index') || '{}'); } catch (e) { return {}; } };
  function setDraftIndex(k, when) { const i = draftIndex(); if (when) i[k] = when; else delete i[k]; localStorage.setItem('mrb_draft_index', JSON.stringify(i)); }
  // When the signed-in person last saved a draft of this form, or null.
  const draftSavedAt = (type, me) => draftIndex()[draftKey(type, me)] || null;
  function clearDraft(type, me) { const k = draftKey(type, me); setDraftIndex(k, null); DraftDB.del(k).catch(() => {}); }

  function snapshot(st) {
    const F = st.form, vals = {}, tables = {};
    F.querySelectorAll('[name^="f_"]').forEach((el) => {
      if (el.closest('[data-row]')) return;
      if (el.type === 'checkbox') { vals[el.name] = vals[el.name] || []; if (el.checked) vals[el.name].push(el.value); } else vals[el.name] = el.value;
    });
    st.def.sections.forEach((s) => s.fields.forEach((f) => {
      if (f.type === 'table') tables[f.id] = [...F.querySelectorAll(`[data-field="${f.id}"] [data-row]`)].map((tr) => { const o = {}; f.columns.forEach((c) => { const el = tr.querySelector(`[data-col="${c.id}"]`); o[c.id] = el ? (el.value !== undefined ? el.value : el.textContent) : ''; }); return o; });
      if (f.type === 'pairs') keepPairText(st, f);
    }));
    return { reportId: st.reportId, savedAt: new Date().toISOString(), vals, tables, photos: st.photos, pairs: st.pairs };
  }
  function restoreDraft(st, d) {
    const F = st.form;
    st.reportId = d.reportId || st.reportId;
    Object.assign(st.photos, d.photos || {});
    Object.assign(st.pairs, d.pairs || {});
    Object.entries(d.vals || {}).forEach(([n, v]) => {
      const els = F.querySelectorAll(`[name="${n}"]`);
      els.forEach((el) => {
        if (Array.isArray(v)) { el.checked = v.includes(el.value); return; }
        if (el.tagName === 'SELECT' && v && ![...el.options].some((o) => o.value === v)) el.insertAdjacentHTML('beforeend', `<option>${esc(v)}</option>`);
        el.value = v;
      });
    });
    F.querySelectorAll('select[name]').forEach((el) => { const box = F.querySelector(`[data-issue="${el.name}"]`); if (box) box.classList.toggle('hide', !isIssue(el.value)); });
    st.def.sections.forEach((s) => s.fields.forEach((f) => {
      if (f.type === 'table' && d.tables && d.tables[f.id]) F.querySelector(`[data-field="${f.id}"] .trows`).innerHTML = d.tables[f.id].map((r) => rowHtml(f, r, st)).join('');
      if (f.type === 'pairs') renderPairs(st, f, true);
      if (f.type === 'selfie' && (st.photos[f.id] || []).length) { const b = F.querySelector(`[data-selfie="${f.id}"]`); if (b) b.textContent = 'Retake selfie'; }
    }));
    Object.keys(st.photos).forEach((k) => { if ((st.photos[k] || []).length && (F.querySelector(`[data-thumbs="${k}"]`) || F.querySelector(`[data-plog="${k}"]`))) renderThumbs(st, k); });
    F.querySelectorAll('[data-row]').forEach(computeRow);
    updateVisibility(st);
  }
  function setupDraft(st) {
    const key = draftKey(st.type, st.ctx.me), F = st.form;
    const msg = F.querySelector('[data-draft-msg]'), reset = F.querySelector('[data-draft-reset]');
    const when = (iso) => new Date(iso).toLocaleString(cfg.LOCALE, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    let timer = null, ready = false;
    st.saveDraft = () => {
      if (!ready) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (st.done) return; // still saves the last change if the form was just closed
        const snap = snapshot(st);
        DraftDB.put(key, snap).then(() => {
          setDraftIndex(key, snap.savedAt);
          window.dispatchEvent(new Event('mrb-draft'));
          msg.textContent = `Draft saved ${when(snap.savedAt)}. You can close this and continue later.`;
          reset.classList.remove('hide');
        }).catch(() => { msg.textContent = 'Could not save a draft on this device. Finish the report before closing it.'; });
      }, 600);
    };
    ['input', 'change', 'click'].forEach((ev) => F.addEventListener(ev, () => st.saveDraft()));
    reset.addEventListener('click', () => {
      if (!window.confirm('Start over? This clears the saved draft of this report.')) return;
      st.done = true;
      clearDraft(st.type, st.ctx.me);
      st.ctx.closeModal();
      open(st.type, Object.assign({}, st.ctx, { noDraft: true }));
    });
    if (st.ctx.noDraft) { ready = true; return; }
    DraftDB.get(key).then((d) => {
      if (d && F.isConnected) {
        restoreDraft(st, d);
        msg.textContent = `Continuing your draft from ${when(d.savedAt)}. Your progress keeps saving as you go. Sign again before submitting.`;
        reset.classList.remove('hide');
      }
      ready = true;
    }).catch(() => { ready = true; });
  }

  window.Forms = { DEFS, STOCK_ITEMS, open, draftSavedAt };
})();
