/** Synthetic, in-memory demo data. No real people, results or clinicians. */

export interface LabResult {
  readonly analyte: string;
  readonly value: string;
  readonly unit: string;
  /** Reference range exactly as the lab prints it. Shown, never interpreted. */
  readonly reference: string;
}

export interface LabReport {
  readonly id: string;
  readonly title: string;
  readonly collectedOn: string;
  readonly orderedBy: string;
  readonly departmentId: string;
  readonly status: 'final' | 'preliminary';
  readonly keywords: readonly string[];
  readonly results: readonly LabResult[];
}

export interface Appointment {
  readonly id: string;
  readonly startsAt: string;
  readonly departmentId: string;
  readonly clinician: string;
  readonly location: string;
  readonly kind: string;
  readonly preparation: readonly string[];
}

export interface Department {
  readonly id: string;
  readonly name: string;
  readonly specialty: string;
  /** Plain words patients use, matched for routing (not diagnosis). */
  readonly keywords: readonly string[];
  readonly location: string;
  readonly phone: string;
  readonly hours: string;
}

export interface Doctor {
  readonly id: string;
  readonly name: string;
  readonly departmentId: string;
  readonly focus: readonly string[];
}

export interface PatientRecord {
  readonly id: string;
  readonly displayName: string;
  readonly reports: readonly LabReport[];
  readonly appointments: readonly Appointment[];
}

export interface HospitalDirectory {
  readonly name: string;
  readonly outpatientHours: string;
  readonly visitingHours: string;
  readonly switchboard: string;
  readonly departments: readonly Department[];
  readonly doctors: readonly Doctor[];
  readonly generalPreparation: readonly string[];
}

export const DEMO_DIRECTORY: HospitalDirectory = {
  name: 'Demo City Hospital',
  outpatientHours: 'Monday to Friday, 08:00 to 17:00',
  visitingHours: 'Every day, 10:00 to 20:00',
  switchboard: '+49 30 0000 0000 (demo number)',
  generalPreparation: [
    'Bring your health insurance card and photo ID.',
    'Bring a list of the medicines you currently take.',
    'Bring any referral letter and earlier reports.',
    'Arrive 15 minutes early to check in at reception.',
  ],
  departments: [
    {
      id: 'ortho',
      name: 'Orthopaedics',
      specialty: 'Bones, joints and muscles',
      keywords: [
        'knee',
        'hip',
        'shoulder',
        'back',
        'joint',
        'bone',
        'ankle',
        'wrist',
        'spine',
        'sport',
        'muscle',
        'elbow',
      ],
      location: 'Building B, level 2',
      phone: '+49 30 0000 0201',
      hours: 'Mon to Fri, 08:00 to 16:00',
    },
    {
      id: 'derm',
      name: 'Dermatology',
      specialty: 'Skin, hair and nails',
      keywords: [
        'skin',
        'rash',
        'mole',
        'itch',
        'itchy',
        'itching',
        'rashes',
        'moles',
        'eczema',
        'acne',
        'hair',
        'nail',
        'spot',
      ],
      location: 'Building A, level 3',
      phone: '+49 30 0000 0301',
      hours: 'Mon to Thu, 08:30 to 15:30',
    },
    {
      id: 'cardio',
      name: 'Cardiology',
      specialty: 'Heart and circulation',
      keywords: ['heart', 'palpitation', 'palpitations', 'blood pressure', 'pulse', 'circulation'],
      location: 'Building C, level 1',
      phone: '+49 30 0000 0101',
      hours: 'Mon to Fri, 08:00 to 17:00',
    },
    {
      id: 'ent',
      name: 'Ear, Nose and Throat (ENT)',
      specialty: 'Ears, nose, throat and hearing',
      keywords: ['ear', 'nose', 'throat', 'hearing', 'sinus', 'tonsil', 'voice', 'snoring'],
      location: 'Building A, level 1',
      phone: '+49 30 0000 0111',
      hours: 'Mon to Fri, 08:00 to 15:00',
    },
    {
      id: 'eye',
      name: 'Ophthalmology',
      specialty: 'Eyes and vision',
      keywords: ['eye', 'eyes', 'vision', 'sight', 'glasses', 'blurry'],
      location: 'Building A, level 2',
      phone: '+49 30 0000 0211',
      hours: 'Mon to Fri, 08:00 to 16:00',
    },
    {
      id: 'neuro',
      name: 'Neurology',
      specialty: 'Brain, nerves and headaches',
      keywords: ['headache', 'headaches', 'migraine', 'nerve', 'tingling', 'memory', 'dizziness', 'dizzy'],
      location: 'Building C, level 3',
      phone: '+49 30 0000 0331',
      hours: 'Mon to Fri, 08:00 to 16:00',
    },
    {
      id: 'gastro',
      name: 'Gastroenterology',
      specialty: 'Stomach and digestion',
      keywords: ['stomach', 'tummy', 'digestion', 'bowel', 'heartburn', 'reflux', 'nausea', 'liver'],
      location: 'Building B, level 1',
      phone: '+49 30 0000 0121',
      hours: 'Mon to Fri, 08:00 to 15:30',
    },
    {
      id: 'paeds',
      name: 'Paediatrics',
      specialty: 'Children and young people',
      keywords: ['child', 'children', 'baby', 'kid', 'son', 'daughter', 'toddler'],
      location: 'Building D, ground floor',
      phone: '+49 30 0000 0401',
      hours: 'Mon to Fri, 08:00 to 17:00',
    },
    {
      id: 'obgyn',
      name: 'Obstetrics and Gynaecology',
      specialty: 'Pregnancy and women’s health',
      keywords: [
        'pregnancy',
        'pregnant',
        'period',
        'gynaecology',
        'gynecology',
        'gynaecologist',
        'gynecologist',
        'midwife',
      ],
      location: 'Building D, level 1',
      phone: '+49 30 0000 0411',
      hours: 'Mon to Fri, 08:00 to 16:00',
    },
    {
      id: 'gp',
      name: 'General Medicine',
      specialty: 'General adult outpatient care',
      keywords: [
        'cough',
        'cold',
        'tired',
        'fatigue',
        'check-up',
        'checkup',
        'general',
        'blood test',
        'fever',
      ],
      location: 'Building A, ground floor',
      phone: '+49 30 0000 0001',
      hours: 'Mon to Fri, 08:00 to 17:00',
    },
  ],
  doctors: [
    { id: 'd1', name: 'Dr. Lena Hoffmann', departmentId: 'ortho', focus: ['knee', 'sports injuries'] },
    { id: 'd2', name: 'Dr. Jonas Richter', departmentId: 'ortho', focus: ['spine', 'back'] },
    { id: 'd3', name: 'Dr. Aylin Demir', departmentId: 'derm', focus: ['skin checks'] },
    { id: 'd4', name: 'Dr. Paul Becker', departmentId: 'cardio', focus: ['heart rhythm'] },
    { id: 'd5', name: 'Dr. Sara Nowak', departmentId: 'ent', focus: ['hearing'] },
    { id: 'd6', name: 'Dr. Tobias Klein', departmentId: 'eye', focus: ['vision'] },
    { id: 'd7', name: 'Dr. Mira Schulz', departmentId: 'neuro', focus: ['headaches'] },
    { id: 'd8', name: 'Dr. Felix Wagner', departmentId: 'gastro', focus: ['digestion'] },
    { id: 'd9', name: 'Dr. Hanna Vogel', departmentId: 'paeds', focus: ['children'] },
    { id: 'd10', name: 'Dr. Leonie Braun', departmentId: 'obgyn', focus: ['pregnancy care'] },
    { id: 'd11', name: 'Dr. Omar Haddad', departmentId: 'gp', focus: ['general adult care'] },
  ],
};

function isoDate(base: Date, offsetDays: number, hour = 0, minute = 0): string {
  const d = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + offsetDays, hour, minute),
  );
  return d.toISOString();
}

/** The single synthetic demo patient. Dates are relative to `now` so the demo never goes stale. */
export function createDemoPatient(now: Date): PatientRecord {
  return {
    id: 'demo-patient',
    displayName: 'Demo patient',
    reports: [
      {
        id: 'r-fbc',
        title: 'Full blood count',
        collectedOn: isoDate(now, -6).slice(0, 10),
        orderedBy: 'Dr. Omar Haddad',
        departmentId: 'gp',
        status: 'final',
        keywords: ['blood count', 'fbc', 'cbc', 'haemoglobin', 'hemoglobin'],
        results: [
          { analyte: 'Haemoglobin', value: '13.8', unit: 'g/dL', reference: '12.0 – 15.5' },
          { analyte: 'White blood cells', value: '6.2', unit: '10⁹/L', reference: '4.0 – 10.0' },
          { analyte: 'Platelets', value: '245', unit: '10⁹/L', reference: '150 – 400' },
        ],
      },
      {
        id: 'r-lipid',
        title: 'Lipid panel',
        collectedOn: isoDate(now, -6).slice(0, 10),
        orderedBy: 'Dr. Omar Haddad',
        departmentId: 'gp',
        status: 'final',
        keywords: ['lipid', 'cholesterol', 'ldl', 'hdl', 'triglyceride', 'fat'],
        results: [
          { analyte: 'Total cholesterol', value: '212', unit: 'mg/dL', reference: '< 200' },
          { analyte: 'LDL cholesterol', value: '138', unit: 'mg/dL', reference: '< 130' },
          { analyte: 'HDL cholesterol', value: '52', unit: 'mg/dL', reference: '> 40' },
          { analyte: 'Triglycerides', value: '110', unit: 'mg/dL', reference: '< 150' },
        ],
      },
      {
        id: 'r-thyroid',
        title: 'Thyroid function',
        collectedOn: isoDate(now, -40).slice(0, 10),
        orderedBy: 'Dr. Omar Haddad',
        departmentId: 'gp',
        status: 'final',
        keywords: ['thyroid', 'tsh', 't4'],
        results: [
          { analyte: 'TSH', value: '2.1', unit: 'mIU/L', reference: '0.4 – 4.0' },
          { analyte: 'Free T4', value: '1.2', unit: 'ng/dL', reference: '0.9 – 1.7' },
        ],
      },
      {
        id: 'r-vitd',
        title: 'Vitamin D',
        collectedOn: isoDate(now, -2).slice(0, 10),
        orderedBy: 'Dr. Lena Hoffmann',
        departmentId: 'ortho',
        status: 'preliminary',
        keywords: ['vitamin d', 'vitamin', '25-oh'],
        results: [{ analyte: '25-OH vitamin D', value: '18', unit: 'ng/mL', reference: '30 – 100' }],
      },
    ],
    appointments: [
      {
        id: 'a1',
        startsAt: isoDate(now, 5, 8, 30),
        departmentId: 'ortho',
        clinician: 'Dr. Lena Hoffmann',
        location: 'Building B, level 2, room 2.14',
        kind: 'Follow-up consultation',
        preparation: [
          'Bring your knee imaging on CD or the access code.',
          'Wear loose clothing that lets the knee be examined.',
        ],
      },
      {
        id: 'a2',
        startsAt: isoDate(now, 19, 13, 0),
        departmentId: 'gp',
        clinician: 'Dr. Omar Haddad',
        location: 'Building A, ground floor, room 0.07',
        kind: 'Results discussion',
        preparation: ['Write down questions you want to ask about your results.'],
      },
    ],
  };
}
