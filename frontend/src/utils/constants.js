export const MIN_REQUEST_LENGTH = 10;
export const MAX_REQUEST_LENGTH = 5000;

export const EXAMPLE_BAKERY_REQUEST =
  'Build a modern website for my bakery. Include a menu page and an enquiry form. It should be simple and user-friendly. I need it ASAP.';

export const REQUIREMENT_CATEGORIES = [
  'all',
  'objective',
  'deliverable',
  'feature',
  'constraint',
  'deadline',
  'dependency',
  'responsibility',
  'content',
  'expectation',
  'exclusion',
];

export const CATEGORY_LABELS = {
  all: 'All Categories',
  objective: 'Objective',
  deliverable: 'Deliverable',
  feature: 'Feature',
  constraint: 'Constraint',
  deadline: 'Deadline',
  dependency: 'Dependency',
  responsibility: 'Responsibility',
  content: 'Content',
  expectation: 'Expectation',
  exclusion: 'Scope Exclusion',
};

export const CHECKLIST_STATUSES = ['Pending', 'In Progress', 'Completed'];

export const BRIEF_SECTIONS = [
  { key: 'project_title', number: 1, label: 'Project Title', type: 'text' },
  { key: 'project_overview', number: 2, label: 'Project Overview', type: 'textarea' },
  { key: 'project_objective', number: 3, label: 'Project Objective', type: 'textarea' },
  { key: 'confirmed_scope', number: 4, label: 'Confirmed Scope', type: 'textarea' },
  { key: 'confirmed_requirements', number: 5, label: 'Confirmed Requirements', type: 'list' },
  { key: 'unclear_requirements', number: 6, label: 'Unclear Requirements', type: 'list' },
  { key: 'missing_information', number: 7, label: 'Missing Information', type: 'list' },
  { key: 'functional_requirements', number: 8, label: 'Functional Requirements', type: 'list' },
  { key: 'deliverables', number: 9, label: 'Deliverables', type: 'list' },
  { key: 'constraints', number: 10, label: 'Constraints', type: 'list' },
  { key: 'responsibilities', number: 11, label: 'Responsibilities', type: 'list' },
  { key: 'acceptance_criteria', number: 12, label: 'Acceptance Criteria', type: 'list' },
  { key: 'clarification_questions', number: 13, label: 'Clarification Questions', type: 'list' },
  { key: 'scope_exclusions', number: 14, label: 'Scope Exclusions', type: 'list' },
  { key: 'pending_decisions', number: 15, label: 'Pending Decisions', type: 'list' },
];

export const ANALYSIS_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'unclear', label: 'Unclear' },
  { id: 'missing', label: 'Missing' },
  { id: 'questions', label: 'Questions' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'brief', label: 'Project Brief' },
];

export const ILLUSTRATIVE_BAKERY_PREVIEW = {
  request: EXAMPLE_BAKERY_REQUEST,
  confirmed: [
    { text: 'Build a website for a bakery.', quote: 'Build a modern website for my bakery.' },
    { text: 'Include a menu page.', quote: 'Include a menu page' },
    { text: 'Include an enquiry form.', quote: 'an enquiry form.' },
  ],
  unclear: [
    { term: 'modern', question: 'What visual style is expected?' },
    { term: 'simple', question: 'What does simple mean in design or functionality?' },
    { term: 'user-friendly', question: 'What usability expectations should be followed?' },
    { term: 'ASAP', question: 'What is the actual deadline?' },
  ],
  missing: [
    'Menu content and prices',
    'Enquiry form fields',
    'Enquiry recipient',
    'Target audience',
    'Content and images',
    'Hosting requirements',
    'Acceptance criteria',
  ],
};
