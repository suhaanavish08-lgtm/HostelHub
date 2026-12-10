// Fixed lists used across the app (dropdowns, badges, rules).
// They match the CHECK constraints in the database.

export const ROLE_HOME = { student: '/student', warden: '/warden', admin: '/admin' } // dashboard for each role

export const DEPARTMENTS = [                 // options for the "Department" dropdown
  'Computer Science',
  'Information Science',
  'Electronics & Communication',
  'Electrical & Electronics',
  'Mechanical',
  'Civil',
  'Artificial Intelligence & ML',
  'Biotechnology',
  'MBA',
  'MCA',
]

export const COMPLAINT_CATEGORIES = [        // value = stored in DB, label = shown to user
  { value: 'electrical', label: 'Electrical' },
  { value: 'plumbing', label: 'Plumbing' },
  { value: 'carpentry', label: 'Carpentry' },
  { value: 'cleaning', label: 'Cleaning' },
  { value: 'internet', label: 'Internet / Wi-Fi' },
  { value: 'furniture', label: 'Furniture' },
  { value: 'other', label: 'Other' },
]

export const PRIORITIES = [                  // complaint priority levels
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
]

export const COMPLAINT_STATUSES = [          // ORDER MATTERS: this is the complaint timeline
  { value: 'submitted', label: 'Submitted' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
]

export const ROOM_TYPES = [                  // room type → default number of beds
  { value: 'single', label: 'Single', capacity: 1 },
  { value: 'double', label: 'Double', capacity: 2 },
  { value: 'triple', label: 'Triple', capacity: 3 },
  { value: 'quad', label: 'Quad', capacity: 4 },
]

export const HOSTEL_TYPES = [                // who the hostel is for
  { value: 'boys', label: 'Boys' },
  { value: 'girls', label: 'Girls' },
  { value: 'co-ed', label: 'Co-ed' },
]

export const STAFF_SPECIALIZATIONS = ['electrical', 'plumbing', 'carpentry', 'cleaning', 'internet', 'general'] // maintenance trades

export const IMAGE_RULES = {                 // complaint photo rules (the DB and bucket enforce the same)
  maxFiles: 5,                               // at most 5 photos per complaint
  maxBytes: 5 * 1024 * 1024,                 // 5 MB per photo
  types: ['image/jpeg', 'image/png', 'image/webp'], // allowed formats
}

export const PAGE_SIZE = 10                  // rows per page in tables
