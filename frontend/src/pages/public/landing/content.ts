/**
 * Landing page copy. Kept out of the JSX so wording can be reviewed and edited
 * by the whole team in one place. Every claim must match the approved scope:
 * prototype, synthetic data, simulated (in-app) notifications.
 */

export const problems = [
  {
    number: '01',
    problem: 'Waiting on a phone call',
    detail:
      'Leaving the hostel means finding the warden in person and, when policy requires it, waiting until a parent picks up the phone. A simple request can stay pending for hours.',
    answer: 'Request, confirm and track your exit digitally, from wherever you are.',
  },
  {
    number: '02',
    problem: 'Explaining symptoms to the wrong people',
    detail:
      'After curfew, reaching the Medical Center starts with describing what is wrong to hostel staff and waiting for permission.',
    answer: 'Your request goes to the doctor. The warden only learns that a visit is needed, never why.',
  },
] as const

export type ExitStepId = 'request' | 'guardian' | 'warden' | 'pass' | 'gate'

export const exitSteps: { id: ExitStepId; title: string; body: string; note?: string }[] = [
  {
    id: 'request',
    title: 'Tell us where and until when',
    body: 'Add your reason, destination and expected return time. It takes about a minute, and you can follow it from the moment you submit.',
  },
  {
    id: 'guardian',
    title: 'A guardian confirms, if needed',
    body: 'When hostel policy asks for it, your parent or guardian gets a secure one-time link. No app to install, no late-night phone tag.',
    note: 'Only when policy requires it',
  },
  {
    id: 'warden',
    title: 'Your warden decides',
    body: 'Wardens see a clear queue of pending requests and approve or reject with a short remark. Your status updates in the app straight away.',
  },
  {
    id: 'pass',
    title: 'Your pass appears',
    body: 'Approval creates a time-limited QR pass for that request only. The code is random, so it carries none of your personal details.',
  },
  {
    id: 'gate',
    title: 'Scan out, scan back in',
    body: 'Gate security scans the pass on the way out and again on return, or types the short code if the camera is not available. Both moments are logged.',
  },
]

export const sampleDoctors = [
  { initials: 'AR', name: 'Dr. Amna R.', specialty: 'General physician', status: 'on-duty', statusText: 'On duty until 10 pm' },
  { initials: 'FS', name: 'Dr. Farah S.', specialty: 'Women’s health', status: 'on-call', statusText: 'On call after curfew' },
  { initials: 'ZM', name: 'Dr. Zainab M.', specialty: 'General physician', status: 'off', statusText: 'Back tomorrow, 9 am' },
] as const

export const healthcareFeatures = [
  { title: 'See who is on duty', body: 'A short directory of MC doctors with specialty, schedule and live availability.' },
  { title: 'Request, don’t queue', body: 'Send an appointment request with a preferred time and follow its status.' },
  { title: 'Clear answers', body: 'Doctors accept, defer, or ask you to come in person, so you always know the next step.' },
] as const

export const howItWorks = [
  { title: 'Sign in with your role', body: 'Students, wardens, gate staff and doctors each get only the screens they need.' },
  { title: 'Make a request', body: 'An exit or an appointment, in a short form that checks your details as you type.' },
  { title: 'Follow every update', body: 'Status changes show up in-app the moment someone acts on your request.' },
] as const

export const roles = [
  {
    id: 'student',
    label: 'Student',
    summary: 'Ask to leave, see a doctor, and always know where things stand.',
    can: ['Submit and track exit requests', 'Show a QR pass at the gate', 'Browse MC doctors and availability', 'Request appointments, including after curfew'],
    never: ['Other students’ requests or passes'],
  },
  {
    id: 'warden',
    label: 'Warden',
    summary: 'A calm queue instead of a stream of knocks on the door.',
    can: ['Review exit requests for their hostel', 'Approve or reject with a remark', 'Receive after-curfew MC visit alerts'],
    never: ['Appointment reasons or medical notes'],
  },
  {
    id: 'security',
    label: 'Gate security',
    summary: 'One scan tells you if a pass is valid right now.',
    can: ['Scan a pass or enter its short code', 'Record exits and returns', 'See clear accept or reject results'],
    never: ['Any healthcare information'],
  },
  {
    id: 'doctor',
    label: 'MC doctor',
    summary: 'A short, manageable request list with no expectation of instant replies.',
    can: ['Set availability and duty schedule', 'Accept, defer or redirect to an in-person visit', 'See requests addressed to them'],
    never: ['Exit or movement records', 'Requests sent to other doctors'],
  },
  {
    id: 'guardian',
    label: 'Parent / guardian',
    summary: 'Confirm from a secure link, without an account.',
    can: ['Confirm or decline one exit request', 'Use any browser, nothing to install'],
    never: ['Anything beyond the request they were asked about'],
  },
] as const

export const privacyPrinciples = [
  { title: 'Random pass codes', body: 'QR codes hold an unguessable reference that only the server can check, not your name or room.' },
  { title: 'Synthetic data only', body: 'Every student, doctor and appointment in this prototype is made up for demonstration.' },
  { title: 'Key actions are logged', body: 'Approvals, scans and administrator changes leave an audit trail.' },
] as const
