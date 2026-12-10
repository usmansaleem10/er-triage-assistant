import type { PartialMessages } from '@usmansaleem10/react-triage-chat';

/**
 * Partial Urdu UI strings, to show that hosts can translate the interface and switch to RTL.
 * Conversation content from the server stays in English in this demo.
 */
export const urMessages: PartialMessages = {
  title: 'ایمرجنسی ٹرائج معاون',
  modeSwitcherLabel: 'معاون کا موڈ',
  newCase: 'نیا کیس',
  newCaseTooltip: 'یہ گفتگو صاف کر کے دوبارہ شروع کریں',
  composerLabel: 'پیغام',
  composerPlaceholder: 'جواب لکھیں…',
  composerHint: 'بھیجنے کے لیے Enter دبائیں',
  patientComposerPlaceholder: 'رپورٹس، اپائنٹمنٹس یا شعبوں کے بارے میں پوچھیں…',
  send: 'بھیجیں',
  typing: 'معاون لکھ رہا ہے',
  quickRepliesLabel: 'تجویز کردہ جوابات',
  editAnswer: 'جواب میں ترمیم کریں',
  provider: { mock: 'فرضی موڈ', remote: 'لائیو ماڈل' },
  casePanel: {
    title: 'کیس',
    progress: '{total} میں سے {done} مکمل',
    proposal: 'مجوزہ ترجیح',
    vitals: 'اہم علامات',
    checklist: 'فہرست',
    rules: 'لاگو قواعد',
    noRules: 'ابھی کوئی قاعدہ لاگو نہیں ہوا۔',
    missing: 'باقی',
    unavailable: 'دستیاب نہیں',
    pending: 'کیس مکمل ہونے یا کسی فوری قاعدے کے لاگو ہونے پر تجویز ظاہر ہو گی۔',
  },
  alert: { title: 'فوری توجہ', body: 'انتہائی فوری معیار پورا ہو گیا۔ مجوزہ ESI {level}۔' },
  decision: { confirm: 'ESI {level} کی تصدیق کریں', override: 'تبدیل کریں' },
  handover: { copy: 'ہینڈ اوور نوٹ کاپی کریں', copied: 'نوٹ کاپی ہو گیا' },
  voice: { talk: 'بولیں', stop: 'روکیں', speakReplies: 'جوابات سنائیں' },
  patient: {
    signInTitle: 'سائن ان',
    signInButton: 'ڈیمو مریض کے طور پر جاری رکھیں',
    signOut: 'سائن آؤٹ',
    reports: 'لیب رپورٹس',
    appointments: 'آنے والی اپائنٹمنٹس',
    startOver: 'دوبارہ شروع کریں',
  },
};
