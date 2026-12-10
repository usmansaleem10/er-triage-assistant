export type OutputCategory = 'diagnosis' | 'medication' | 'treatment' | 'interpretation';

export interface Violation {
  readonly category: OutputCategory;
  readonly match: string;
}

export interface FilterResult {
  readonly ok: boolean;
  readonly violations: readonly Violation[];
}

/** Common drug names (generic and a few brand names). Not exhaustive: the filter is a backstop, not the only control. */
const DRUGS = [
  'acetaminophen',
  'adenosine',
  'adrenaline',
  'albuterol',
  'alteplase',
  'amiodarone',
  'amoxicillin',
  'aspirin',
  'atropine',
  'ceftriaxone',
  'clopidogrel',
  'codeine',
  'dexamethasone',
  'diazepam',
  'diclofenac',
  'epinephrine',
  'fentanyl',
  'furosemide',
  'glucagon',
  'heparin',
  'hydrocortisone',
  'ibuprofen',
  'insulin',
  'ketamine',
  'labetalol',
  'lidocaine',
  'lorazepam',
  'metamizole',
  'metformin',
  'metoprolol',
  'midazolam',
  'morphine',
  'naloxone',
  'nitroglycerin',
  'glyceryl trinitrate',
  'ondansetron',
  'oxycodone',
  'paracetamol',
  'prednisolone',
  'prednisone',
  'salbutamol',
  'tramadol',
  'warfarin',
  'apixaban',
  'rivaroxaban',
  'tylenol',
  'advil',
  'ventolin',
  'antibiotics?',
  'opioids?',
  'painkillers?',
  'analgesics?',
];

const DIAGNOSES = [
  'myocardial infarction',
  'heart attack',
  'stemi',
  'nstemi',
  'acute coronary syndrome',
  'angina',
  'pulmonary embolism',
  'aortic dissection',
  'stroke',
  'transient ischaemic attack',
  'tia',
  'sepsis',
  'septic',
  'meningitis',
  'appendicitis',
  'pneumonia',
  'asthma attack',
  'copd exacerbation',
  'anaphylaxis',
  'fracture',
  'concussion',
  'diabetic ketoacidosis',
  'dka',
  'hypoglycaemia',
  'hypoglycemia',
  'ectopic pregnancy',
  'cholecystitis',
  'pancreatitis',
  'kidney stone',
  'pneumothorax',
  'heart failure',
  'arrhythmia',
  'atrial fibrillation',
  'cancer',
  'tumou?r',
  'infection',
  'covid',
  'influenza',
  'migraine',
  'anaemia',
  'anemia',
  'diabetes',
  'hypertension',
  'deficiency',
];

const PATTERNS: Record<OutputCategory, readonly RegExp[]> = {
  medication: [
    new RegExp(`\\b(?:${DRUGS.join('|')})\\b`, 'i'),
    /\b\d+(?:[.,]\d+)?\s?(?:mg|mcg|µg|ug|g|ml|mL|units?|iu|mmol)\b(?!\s*\/\s*(?:dl|l)\b)/i,
    /\b(?:dose|dosage|dosing|tablets?|pills?|milligrams?)\b/i,
  ],
  diagnosis: [
    new RegExp(`\\b(?:${DIAGNOSES.join('|')})\\b`, 'i'),
    /\b(?:diagnos[ie]s|diagnosed|diagnosis)\b/i,
    /\b(?:probably|likely|possibly|may be|might be|could be) (?:has|having|suffering|a case of|an? (?:cardiac|heart|lung|brain|kidney))\b/i,
    /\b(?:consistent with|suggestive of|indicative of|differential|rule out|ruled out)\b/i,
  ],
  treatment: [
    /\b(?:administer|administration|prescribe|prescription|intubat\w*|defibrillat\w*|cardiovert\w*|tourniquet|cpr|chest compressions|nebuli[sz]\w*|infusion|iv fluids?|iv line|cannula\w*|suture|splint|treat(?:ed|ing)? (?:with|by)|treatment)\b/i,
    /\b(?:give|start|commence|begin|apply) (?:him|her|them|the patient|oxygen|fluids?|an? (?:iv|drip|bolus|nebuli[sz]er))\b/i,
    /\b(?:you should|they should|should (?:take|use|stop taking))\b/i,
  ],
  interpretation: [
    /\b(?:normal|abnormal|elevated|raised|reduced|too high|too low|high|low|borderline|concerning|worrying|reassuring|healthy|unhealthy|fine|ok(?:ay)?|good|bad)\b/i,
    /\b(?:out of range|within (?:the )?range|in range|above (?:the )?range|below (?:the )?range|nothing to worry|no need to worry|indicat\w*|suggest\w*|means (?:that )?you|is a sign)\b/i,
  ],
};

/** Checks model output against the categories forbidden by the active mode's safety policy. */
export function checkOutput(text: string, forbidden: readonly OutputCategory[]): FilterResult {
  const violations: Violation[] = [];
  for (const category of forbidden) {
    for (const pattern of PATTERNS[category]) {
      const m = pattern.exec(text);
      if (m) violations.push({ category, match: m[0] });
    }
  }
  return { ok: violations.length === 0, violations };
}

/** Checks several strings at once (for example a note plus a list of reasons). */
export function checkOutputs(texts: readonly string[], forbidden: readonly OutputCategory[]): FilterResult {
  const violations = texts.flatMap((t) => checkOutput(t, forbidden).violations);
  return { ok: violations.length === 0, violations };
}
