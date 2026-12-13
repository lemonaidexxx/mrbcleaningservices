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
    { item: 'Dettol wipes', img: 'assets/stock/dettol-wipes.jpg', category: 'Cleaning', unit: 'pack' },
    { item: 'Dettol antibacterial disinfectant', img: 'assets/stock/dettol-disinfectant.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Palmolive antibacterial lemon', img: 'assets/stock/palmolive-lemon.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Dettol antiseptic solution', img: 'assets/stock/dettol-antiseptic.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Palmolive antibacterial white tea', img: 'assets/stock/palmolive-white-tea.jpg', category: 'Cleaning', unit: 'bottle' },
    { item: 'Lavender air freshener', img: 'assets/stock/lavender-air-freshener.jpg', category: 'Cleaning', unit: 'can' },
    { item: 'Dettol Refresh instant hand sanitiser', img: 'assets/stock/dettol-sanitiser.jpg', category: 'Hygiene', unit: 'bottle' },
    { item: 'Mop Heads (Blue)', img: 'assets/stock/mop-blue.jpg', category: 'Equipment', unit: 'each', optional: 'Christian only. Team Leaders may leave this blank.' },
    { item: 'Mop Heads (Red)', img: 'assets/stock/mop-red.jpg', category: 'Equipment', unit: 'each', optional: 'Christian only. Team Leaders may leave this blank.' },
    { item: 'Mop Heads (Yellow)', img: 'assets/stock/mop-yellow.jpg', category: 'Equipment', unit: 'each', optional: 'Christian only. Team Leaders may leave this blank.' },
    { item: 'Toilet brush', img: 'assets/stock/toilet-brush.jpg', category: 'Equipment', unit: 'each' },
    { item: 'Toilet bin bucket', img: 'assets/stock/toilet-bin.jpg', category: 'Equipment', unit: 'each' },
    { item: 'Naked syrups chocolate powder', img: 'assets/stock/naked-chocolate.jpg', category: 'Kitchen', unit: 'tub' },
    { item: 'Pure green tea', img: 'assets/stock/green-tea.jpg', category: 'Kitchen', unit: 'box' },
    { item: 'Coffee beans', img: 'assets/stock/coffee-beans.jpg', category: 'Kitchen', unit: 'bag' },
    { item: 'Sugar', img: 'assets/stock/sugar.jpg', category: 'Kitchen', unit: 'pack' },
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

  const isNone = (s) => !String(s || '').trim() || /^none\.?$/i.test(String(s).trim());
  const rowsFilled = (rows) => (rows || []).filter((r) => Object.values(r).some((v) => String(v || '').trim()));

  /* ------------------------------------------------------------ definitions */
  const DEFS = {
    inspection: {
      title: 'Daily Site Inspection',
      icon: '✔',
      roles: ['teamleader', 'supervisor'],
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
      roles: ['teamleader', 'restocker', 'supervisor'],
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
      roles: ['supervisor'],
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
          { id: 'reportRef', type: 'text', label: 'Report number', hint: 'Optional' },
          { id: 'weather', type: 'text', label: 'Weather if relevant' },
        ] },
        { title: 'Shift Status Summary', note: 'Complete first so management can scan the report quickly.', fields: [
          { id: 'work', type: 'radio', label: 'Work', options: ['All scheduled work completed', 'Partly completed', 'Unable to complete'], required: true },
          { id: 'siteStatus', type: 'radio', label: 'Site', options: ['No incident or hazard', 'Incident or hazard reported', 'Client follow up required'], required: true },
          { id: 'overall', type: 'radio', label: 'Overall result', options: ['Excellent', 'Satisfactory', 'Needs attention'], required: true },
          { id: 'keySummary', type: 'textarea', label: 'Key summary', hint: 'The most important result, issue, or handover note (1–2 sentences).', required: true, phrases: ['All work completed, no issues.', 'Work completed; minor issues noted.', 'Some work not completed – see exceptions.', 'Handover items for next shift.'] },
        ] },
        { title: 'Cleaner Attendance and Time Record', note: 'Filled in from today\'s clock-ins at this site. Check and adjust.', fields: [
          { id: 'attendance', type: 'table', label: 'Attendance', prefill: 'attendance', addLabel: 'Add cleaner', columns: [
            { id: 'name', label: 'Cleaner name' }, { id: 'area', label: 'Role or area' }, { id: 'rostered', label: 'Rostered', type: 'time' },
            { id: 'in', label: 'Clock in', type: 'time' }, { id: 'break', label: 'Break (min)', type: 'number' }, { id: 'out', label: 'Clock out', type: 'time' },
            { id: 'hours', label: 'Hours', computed: 'hours' }, { id: 'initial', label: 'Initial' }] },
          { id: 'attendanceExceptions', type: 'table', label: 'Attendance exceptions', rows: 0, addLabel: 'Add exception', columns: [
            { id: 'name', label: 'Name' }, { id: 'exception', label: 'Exception', type: 'select', options: ['Late', 'Absent', 'Left early'] },
            { id: 'action', label: 'Action taken' }, { id: 'replacement', label: 'Replacement or approval' }] },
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
          columns: [{ id: 'area', label: 'Area or location' }, { id: 'task', label: 'Task' },
            { id: 'status', label: 'Status', type: 'select', options: ['Done', 'Partial', 'Not done'] }, { id: 'cleaner', label: 'Cleaner', type: 'staff' },
            { id: 'time', label: 'Time checked', type: 'time' }, { id: 'notes', label: 'Quality or notes' }] },
        ] },
        { title: 'Supervisor Quality Inspection', fields: [
          { id: 'quality', type: 'checks', label: 'Passed', options: ['Floors and edges passed', 'Touchpoints passed', 'Bins and liners passed', 'Amenities passed', 'Glass and stainless passed', 'Presentation and odour passed'] },
        ] },
        { title: 'Chemicals, Consumables and Equipment', note: 'Include only low, out-of-stock or faulty items; full stock counts stay in the Stock Count form.', fields: [
          { id: 'chemicals', type: 'table', label: 'Items', rows: 0, addLabel: 'Add item', columns: [
            { id: 'item', label: 'Item', type: 'stockItem' }, { id: 'opening', label: 'Opening qty', type: 'number' }, { id: 'used', label: 'Used', type: 'number' },
            { id: 'balance', label: 'Balance', type: 'number' }, { id: 'condition', label: 'Condition', type: 'select', options: ['OK', 'Low', 'Fault'] },
            { id: 'action', label: 'Action required' }] },
        ] },
        { title: 'Incident, Hazard, Damage or Near Miss', note: 'One row for each event; escalate under company procedure. Leave empty if none.', fields: [
          { id: 'incidents', type: 'table', label: 'Events', rows: 0, addLabel: 'Add event', columns: [
            { id: 'type', label: 'Event type', type: 'select', options: ['Injury', 'Hazard', 'Near miss', 'Damage', 'Security'] }, { id: 'time', label: 'Time', type: 'time' },
            { id: 'location', label: 'Exact location' }, { id: 'people', label: 'People involved' }, { id: 'what', label: 'What happened' },
            { id: 'action', label: 'Immediate action taken' }, { id: 'notified', label: 'Who was notified and when' }, { id: 'reference', label: 'Further action / ref no.' }] },
          { id: 'incidentChecks', type: 'checks', label: 'If there was an event', options: ['Incident form completed', 'Photos attached', 'Area isolated', 'Client notified', 'Management notified'] },
        ] },
        { title: 'Client Request, Complaint or Feedback', fields: [
          { id: 'requests', type: 'table', label: 'Requests', rows: 0, addLabel: 'Add request', columns: [
            { id: 'time', label: 'Time', type: 'time' }, { id: 'contact', label: 'Contact person' }, { id: 'request', label: 'Request, feedback or complaint' },
            { id: 'response', label: 'Response or commitment' }, { id: 'owner', label: 'Owner and due date' }] },
        ] },
        { title: 'Access, Security and End of Shift Check', fields: [
          { id: 'security', type: 'checks', label: 'Completed', options: ['Keys and tags returned', 'Doors and windows secured', 'Alarm set', 'Lights and equipment off', 'Waste removed'] },
          { id: 'securityException', type: 'text', label: 'Security exception', default: 'None' },
          { id: 'securityNotified', type: 'text', label: 'Person notified (name and time)' },
        ] },
        { title: 'Before and After Photo Record', note: 'Clear photos from the same angle, with a short caption.', fields: [
          { id: 'beforeAfter', type: 'pairs', left: 'Location and issue', right: 'Action and result' },
          { id: 'extraPhotos', type: 'photos', kind: 'extra', label: 'Additional photos' },
          { id: 'photoRefs', type: 'table', label: 'Additional photo references', rows: 0, addLabel: 'Add photo reference', columns: [
            { id: 'number', label: 'Photo number' }, { id: 'time', label: 'Time', type: 'time' }, { id: 'location', label: 'Location' },
            { id: 'description', label: 'Description' }, { id: 'related', label: 'Related incident or task' }] },
        ] },
        { title: 'Handover and Outstanding Actions', note: 'List only unresolved matters; specify who will handle each item.', fields: [
          { id: 'handover', type: 'table', label: 'Actions', rows: 0, addLabel: 'Add handover item', columns: [
            { id: 'priority', label: 'Priority', type: 'select', options: ['High', 'Med', 'Low'] }, { id: 'item', label: 'Outstanding item or risk' },
            { id: 'next', label: 'Next action' }, { id: 'assigned', label: 'Assigned to', type: 'staff' }, { id: 'due', label: 'Due', type: 'date' },
            { id: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'] }] },
        ] },
        { title: 'Notes for the Next Shift', fields: [
          { id: 'nextShift', type: 'textarea', label: 'Access changes, priority areas, client expectations, staffing notes, deliveries', default: 'None', phrases: ['None', 'Priority: kitchen and bathrooms', 'Delivery expected', 'Access change – check with client', 'Short-staffed – adjust tasks'] },
        ] },
        { title: 'Supervisor Declaration and Sign Off', note: 'Quick completion rule: if it was not completed, explain why, record the immediate control, assign an owner, and set a due time. Manager Review is added when management reviews this report in the app.', fields: [
          { id: 'declaration', type: 'declaration', text: 'I confirm this report is accurate to the best of my knowledge, urgent matters were escalated, and the next shift or manager received the handover where required.', required: true },
          { id: 'completedBy', type: 'text', label: 'Completed by', default: 'me', readonly: true },
          { id: 'position', type: 'text', label: 'Position', default: 'Site Supervisor' },
          { id: 'handoverTo', type: 'text', label: 'Handover received by (full name)' },
          { id: 'handoverAt', type: 'datetime-local', label: 'Received at' },
          { id: 'signature', type: 'signature', label: 'Signature', required: true },
        ] },
      ],
      makeDoc: () => true,
      summary: (v) => `${v.overall} · ${v.work} · ${v.siteStatus}. ${v.keySummary}`,
      issues: (v) => rowsFilled(v.incidents).length + rowsFilled(v.attendanceExceptions).length + (v.safety || []).filter((x) => x.value === 'Issue').length +
        rowsFilled(v.tasks).filter((t) => t.status && t.status !== 'Done').length + rowsFilled(v.handover).filter((h) => h.status !== 'Done').length,
      urgent: (v) => v.siteStatus === 'Incident or hazard reported' || rowsFilled(v.incidents).some((i) => i.type === 'Injury'),
    },

    service: {
      title: 'Cleaning Service Report',
      icon: '★',
      roles: ['supervisor', 'teamleader', 'cleaner'],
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
            { id: 'issue', label: 'Issue or concern' }, { id: 'action', label: 'Action taken' }, { id: 'owner', label: 'Owner / next step' }] },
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
      roles: ['supervisor'],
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
    const body = `<form class="form report-form" novalidate>
      ${def.autofill ? '<div class="autofill-bar"><button type="button" class="btn" data-autofill="1">Fill in from today\'s site checks</button></div>' : ''}
      ${def.sections.map((s, i) => `<section class="fsec" data-sec="${i}" ${s.showIf ? `data-show-field="${s.showIf.field}" data-show-is="${esc(s.showIf.is)}"` : ''}>
        <h3><span class="num">${i + 1}</span>${esc(s.title)}</h3>
        ${s.fields.map((f) => fieldHtml(f, st)).join('')}</section>`).join('')}
      <div class="form-actions sticky"><button type="button" class="btn ghost" data-act="close">Cancel</button><button class="btn ok">Submit ${esc(def.title)}</button></div></form>`;
    const m = ctx.modal(ctx.title || def.title, body, { wide: true, noFocus: true, full: true });
    const form = m.querySelector('form');
    st.form = form;
    // pairs start with one empty pair
    def.sections.forEach((s) => s.fields.forEach((f) => {
      if (f.type === 'pairs') { st.pairs[f.id] = []; addPair(st, f); }
      if (f.type === 'photos') st.photos[f.id] = [];
      if (f.type === 'signature') st.pads[f.id] = Field.signaturePad(form.querySelector(`[data-sig="${f.id}"]`));
    }));
    form.addEventListener('change', (e) => { updateVisibility(st); onChange(st, e.target); });
    form.addEventListener('input', (e) => { if (e.target.closest('tr[data-row]')) computeRow(e.target.closest('tr[data-row]')); });
    form.addEventListener('click', (e) => onClick(st, e));
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(st); });
    Object.entries(ctx.preset || {}).forEach(([id, val]) => { setValue(st, findField(def, id), val); const q = form.querySelector(`[data-field="${id}"]`); if (q) q.classList.add('hide'); });
    updateVisibility(st);
    form.querySelectorAll('tr[data-row]').forEach(computeRow);
  }

  function defaultValue(f, st) {
    const c = st.ctx;
    if (f.default === 'me') return c.me.name;
    if (f.default === 'today') return new Date().toLocaleDateString('en-CA');
    if (f.default === 'now') return nowHM();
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
  function issueBox(key) {
    const id = key.replace(/^f_/, '') + '_note';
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
        const dl = f.list ? `<datalist id="dl_${f.id}">${st.ctx.sitesAndClients().map((s) => `<option>${esc(s)}</option>`).join('')}</datalist>` : '';
        return `<label data-field="${f.id}"><span class="lbl">${esc(f.label)}${req}</span><input type="${f.type}" name="${name}" value="${esc(defaultValue(f, st))}" ${f.readonly ? 'readonly' : ''}${list}${ph}></label>${dl}`;
      }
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
          return `<div class="cl-row" data-i="${i}"><div class="cl-item">${esc(it)}${f.required ? ' <span class="req">*</span>' : ''}</div><select class="cl-pick" name="${name}_${i}" aria-label="${esc(it)}"><option value="">Select…</option>${opts.map((o) => `<option>${esc(o)}</option>`).join('')}</select>
            ${issueBox(`${name}_${i}`)}</div>`;
        }).join('')}
          <button type="button" class="link-btn" data-fill="${f.id}" data-val="${esc(f.options[0])}">Mark all as “${esc(f.options[0])}”</button></div>`;
      case 'counts':
        return `<div class="counts" data-field="${f.id}">${f.items.map((it, i) => `<label class="count-row${it.img ? ' has-img' : ''}">${it.img ? `<button type="button" class="stock-img" data-zoom="${esc(it.img)}" data-cap="${esc(it.item)}" aria-label="Show photo of ${esc(it.item)}"><img src="${esc(it.img)}" alt="" loading="lazy"></button>` : ''}<span>${esc(it.item)}${it.optional ? '' : ' <span class="req">*</span>'}${it.optional ? `<small>${esc(it.optional)}</small>` : ''}<small class="last" data-last="${i}"></small></span>
          <input type="number" min="0" step="1" inputmode="numeric" name="${name}_${i}" aria-label="${esc(it.item)} quantity"></label>`).join('')}</div>`;
      case 'table': {
        const rows = f.prefill === 'attendance' ? st.ctx.attendance() : (f.prefillRows || Array.from({ length: f.rows == null ? 1 : f.rows }, () => ({})));
        return `<div class="ftable" data-field="${f.id}"><div class="table-wrap"><table><thead><tr>${f.columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}<th></th></tr></thead>
          <tbody>${rows.map((r) => rowHtml(f, r, st)).join('')}</tbody></table></div>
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

  function rowHtml(f, r, st) {
    return `<tr data-row>${f.columns.map((c) => {
      const v = r[c.id] == null ? '' : r[c.id];
      if (c.computed) return `<td><output data-col="${c.id}">${esc(v)}</output></td>`;
      if (c.type === 'select') return `<td><select data-col="${c.id}"><option value=""></option>${((c.optionsBy && c.optionsBy.map[r[c.optionsBy.col]]) || c.options).map((o) => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></td>`;
      if (c.type === 'staff') return `<td><input data-col="${c.id}" list="dl_staff" value="${esc(v)}"><datalist id="dl_staff">${st.ctx.staffNames().map((n) => `<option>${esc(n)}</option>`).join('')}</datalist></td>`;
      if (c.type === 'stockItem') return `<td><input data-col="${c.id}" list="dl_stock" value="${esc(v)}"><datalist id="dl_stock">${STOCK_ITEMS.map((n) => `<option>${esc(n.item)}</option>`).join('')}</datalist></td>`;
      return `<td><input data-col="${c.id}" type="${c.type || 'text'}" value="${esc(v)}" ${c.type === 'number' ? 'min="0"' : ''} ${c.readonly ? 'readonly class="ro"' : ''}></td>`;
    }).join('')}<td>${f.fixedRows ? '' : '<button type="button" class="icon-btn" data-delrow aria-label="Remove row">✕</button>'}</td></tr>`;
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
    // stock count: show last known qty when the site is picked; suggest the low-items text
    if (st.type === 'stock') {
      if (el.name === 'f_site') {
        const inv = st.ctx.inventory().filter((i) => i.site === el.value);
        DEFS.stock.sections[1].fields[0].items.forEach((it, i) => {
          const hit = inv.find((x) => x.item.toLowerCase() === it.item.toLowerCase());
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
          const hit = low.find((x) => x.site === site && x.item.toLowerCase() === it.item.toLowerCase());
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
      t.closest('.ftable').querySelector('tbody').insertAdjacentHTML('beforeend', rowHtml(f, {}, st));
    } else if (t.hasAttribute('data-delrow')) {
      t.closest('tr').remove();
    } else if (t.dataset.fill) {
      const f = findField(st.def, t.dataset.fill);
      f.items.forEach((_, i) => { const r = st.form.querySelector(`[name="f_${f.id}_${i}"]`); if (r && [...r.options].some((o) => o.value === t.dataset.val)) r.value = t.dataset.val; });
      st.form.querySelectorAll(`[data-field="${f.id}"] .issue-box`).forEach((n) => n.classList.add('hide'));
    } else if (t.dataset.snap) {
      snap(st, t.dataset.kind, '', (rec) => { (st.photos[t.dataset.snap] = st.photos[t.dataset.snap] || []).push(rec); renderThumbs(st, t.dataset.snap); });
    } else if (t.dataset.addpair) {
      addPair(st, findField(st.def, t.dataset.addpair));
    } else if (t.dataset.pairsnap) {
      const [fid, idx, side] = t.dataset.pairsnap.split('|');
      snap(st, side, '', (rec) => { st.pairs[fid][idx][side] = rec; renderPairs(st, findField(st.def, fid)); });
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
      const tb = F.querySelector(`[data-field="${f.id}"] tbody`);
      tb.innerHTML = val.map((r) => rowHtml(f, r, st)).join('');
    } else if (['text', 'textarea', 'date', 'time', 'number', 'select', 'datetime-local'].includes(f.type)) {
      const el = F.querySelector(`[name="${n}"]`); if (el && !el.readOnly && val !== '') el.value = val;
    }
  }

  function findField(def, id) { for (const s of def.sections) for (const f of s.fields) if (f.id === id) return f; return null; }

  function addPair(st, f) { st.pairs[f.id].push({ before: null, after: null }); renderPairs(st, f); }
  function renderPairs(st, f) {
    const box = st.form.querySelector(`[data-pairs="${f.id}"]`);
    // keep typed text
    const keep = [...box.querySelectorAll('.pair')].map((p) => ({ l: p.querySelector('[data-l]').value, r: p.querySelector('[data-r]').value }));
    box.innerHTML = st.pairs[f.id].map((p, i) => `<div class="pair"><div class="pair-photos">
      ${['before', 'after'].map((side) => `<div class="pair-slot"><div class="flabel">${side.toUpperCase()} PHOTO ${i + 1}</div>
        ${p[side] ? `<img src="${p[side].preview}" alt="${side} photo ${i + 1}">` : ''}
        <button type="button" class="btn sm ${p[side] ? 'ghost' : ''}" data-pairsnap="${f.id}|${i}|${side}">${p[side] ? 'Retake' : 'Take ' + side}</button></div>`).join('')}</div>
      <div class="cols2"><label>${esc(f.left)}<input data-l value="${esc((keep[i] || {}).l || '')}"></label><label>${esc(f.right)}<input data-r value="${esc((keep[i] || {}).r || '')}"></label></div></div>`).join('');
  }
  function renderThumbs(st, fid) {
    st.form.querySelector(`[data-thumbs="${fid}"]`).innerHTML = st.photos[fid].map((p, i) => `<figure class="thumb"><img src="${p.preview}" alt="Photo ${i + 1}">
      <button type="button" class="icon-btn" data-delphoto="${fid}|${i}" aria-label="Remove photo">✕</button></figure>`).join('');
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
  function snap(st, kind, caption, done) {
    st.ctx.run('Taking photo…', async () => {
      const site = siteOf(st);
      const where = Promise.all([position(), Field.deviceInfo()]); // find the location while the camera is open
      where.catch(() => {});
      const blob = await Field.camera([st.def.title, kind].filter(Boolean).join(' · '));
      if (!blob) return;
      const [pos, dev] = await where;
      const shot = await Field.stampPhoto(blob, { ...pos, time: new Date(), staff: st.ctx.me.name, caption: [kind, caption].filter(Boolean).join(' · '), device: dev.summary, jobLabel: [site, st.def.title].filter(Boolean).join(' · ') });
      const rec = await API.call('uploadPhoto', { jobId: st.reportId, kind, site, formTitle: st.def.title, image: shot.base64, sha256: shot.sha256, lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, caption, device: dev });
      rec.preview = shot.dataUrl;
      st.ctx.addPhoto(rec);
      done(rec);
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
            val = f.items.map((it, i) => ({ item: it, value: pick(F, `${n}_${i}`), note: isIssue(pick(F, `${n}_${i}`)) ? ((F.querySelector(`[name="${n}_${i}_note"]`) || {}).value || '').trim() : '', photos: isIssue(pick(F, `${n}_${i}`)) ? (st.photos[`${n}_${i}`] || []).map(strip) : [] }));
            if (f.required && val.some((x) => !x.value)) errors.push({ f, msg: `${s.title}: answer every item (${val.filter((x) => !x.value).length} left).` });
            break;
          case 'counts':
            val = f.items.map((it, i) => { const raw = F.querySelector(`[name="${n}_${i}"]`).value; return { item: it.item, category: it.category, unit: it.unit, qty: raw === '' ? '' : Math.max(0, Math.round(Number(raw))) }; });
            if (val.some((c, i) => c.qty === '' && !f.items[i].optional)) errors.push({ f, msg: `Enter a quantity for every item (use 0 if out of stock).` });
            break;
          case 'table':
            val = [...F.querySelectorAll(`[data-field="${f.id}"] tr[data-row]`)].map((tr) => { const o = {}; f.columns.forEach((c) => { const el = tr.querySelector(`[data-col="${c.id}"]`); o[c.id] = el ? (el.value !== undefined ? el.value : el.textContent) : ''; }); return o; });
            val = rowsFilled(val);
            break;
          case 'photos': val = st.photos[f.id].map(strip); if (f.required && !val.length) errors.push({ f, msg: `${f.label}: add at least one photo.` }); break;
          case 'pairs': {
            const texts = [...F.querySelectorAll(`[data-pairs="${f.id}"] .pair`)];
            val = st.pairs[f.id].map((p, i) => ({ before: p.before && strip(p.before), after: p.after && strip(p.after), left: texts[i].querySelector('[data-l]').value.trim(), right: texts[i].querySelector('[data-r]').value.trim() }))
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
          case 'pairs': val.forEach((p) => blk.pairs.push({ before: p.before && p.before.fileId, after: p.after && p.after.fileId, left: `${f.left}: ${p.left}`, right: `${f.right}: ${p.right}` })); break;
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
        lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy, address: pos.address, device: dev,
      };
      const rec = await API.call('submitReport', payload);
      st.ctx.closeModal();
      st.ctx.onSubmitted(rec, payload);
    });
  }

  window.Forms = { DEFS, STOCK_ITEMS, open };
})();
