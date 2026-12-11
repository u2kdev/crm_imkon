// Lead status constants according to TZ v2.0
export const LEAD_STATUSES = {
  // Initial
  NEW: 'new',

  // Operator statuses
  BLOCKED: 'blocked',
  CANCELLED: 'cancelled',
  NO_ANSWER: 'no_answer',
  REPROCESS: 'reprocess',
  SUCCESS_BY_OPERATOR: 'success_by_operator',

  // ROP assigns to admin
  ASSIGNED_TO_OPERATOR: 'assigned_to_operator',
  ASSIGNED_TO_ADMIN: 'assigned_to_admin',

  // Admin statuses (legacy)
  IN_PROGRESS: 'in_progress',
  WAITING_DOCUMENTS: 'waiting_documents',
  REJECT_BY_ADMIN: 'reject_by_admin',
  PAYMENT_RETURNED: 'payment_returned',

  // Final success - User Panel created
  SUCCESSFULLY: 'successfully',

  // ===== NEW ADMIN STATUSES =====
  CONTRACT_GIVEN: 'contract_given',
  DEPOSIT_PAID: 'deposit_paid',
  SUBMITTED_MIGRATION: 'submitted_migration',
  PERMIT_RECEIVED: 'permit_received',
  VISA_SUBMITTED: 'visa_submitted',
  VISA_READY: 'visa_ready',
  DEPARTED: 'departed',
  VISA_REJECTED: 'visa_rejected',
  PROBLEMATIC: 'problematic',
} as const;

export type LeadStatus = (typeof LEAD_STATUSES)[keyof typeof LEAD_STATUSES];

// Status labels in Uzbek
export const STATUS_LABELS: Record<string, string> = {
  [LEAD_STATUSES.NEW]: 'Yangi',
  [LEAD_STATUSES.BLOCKED]: 'Bloklangan',
  [LEAD_STATUSES.CANCELLED]: 'Bekor qilindi',
  [LEAD_STATUSES.NO_ANSWER]: 'Javob bermadi',
  [LEAD_STATUSES.REPROCESS]: 'Qayta ishlash',
  [LEAD_STATUSES.SUCCESS_BY_OPERATOR]: 'Operator muvaffaqiyatli',
  [LEAD_STATUSES.ASSIGNED_TO_OPERATOR]: 'Operatorga tayinlangan',
  [LEAD_STATUSES.ASSIGNED_TO_ADMIN]: 'Yangi lid',
  [LEAD_STATUSES.IN_PROGRESS]: 'Jarayonda',
  [LEAD_STATUSES.WAITING_DOCUMENTS]: 'Hujjatlar kutilmoqda',
  [LEAD_STATUSES.REJECT_BY_ADMIN]: 'Rad etildi',
  [LEAD_STATUSES.PAYMENT_RETURNED]: "To'lov qaytarildi",
  [LEAD_STATUSES.SUCCESSFULLY]: 'Muvaffaqiyatli yakunlandi',
  [LEAD_STATUSES.CONTRACT_GIVEN]: 'Shartnoma berildi',
  [LEAD_STATUSES.DEPOSIT_PAID]: "Depozit to'lov qildi",
  [LEAD_STATUSES.SUBMITTED_MIGRATION]: 'Migratsiyaga topshirildi',
  [LEAD_STATUSES.PERMIT_RECEIVED]: 'Ruxsatnoma keldi',
  [LEAD_STATUSES.VISA_SUBMITTED]: 'Vizaga topshirildi',
  [LEAD_STATUSES.VISA_READY]: 'Viza tayyor',
  [LEAD_STATUSES.DEPARTED]: "Jo'nab ketdi",
  [LEAD_STATUSES.VISA_REJECTED]: 'Viza rad etildi',
  [LEAD_STATUSES.PROBLEMATIC]: 'Muammolilar',
};

// Status colors for badges
export const STATUS_COLORS: Record<
  string,
  'success' | 'warning' | 'error' | 'default' | 'info'
> = {
  [LEAD_STATUSES.NEW]: 'default',
  [LEAD_STATUSES.BLOCKED]: 'error',
  [LEAD_STATUSES.CANCELLED]: 'warning',
  [LEAD_STATUSES.NO_ANSWER]: 'warning',
  [LEAD_STATUSES.REPROCESS]: 'warning',
  [LEAD_STATUSES.SUCCESS_BY_OPERATOR]: 'success',
  [LEAD_STATUSES.ASSIGNED_TO_OPERATOR]: 'info',
  [LEAD_STATUSES.ASSIGNED_TO_ADMIN]: 'info',
  [LEAD_STATUSES.IN_PROGRESS]: 'info',
  [LEAD_STATUSES.WAITING_DOCUMENTS]: 'warning',
  [LEAD_STATUSES.REJECT_BY_ADMIN]: 'error',
  [LEAD_STATUSES.PAYMENT_RETURNED]: 'warning',
  [LEAD_STATUSES.SUCCESSFULLY]: 'success',
  [LEAD_STATUSES.CONTRACT_GIVEN]: 'info',
  [LEAD_STATUSES.DEPOSIT_PAID]: 'warning',
  [LEAD_STATUSES.SUBMITTED_MIGRATION]: 'info',
  [LEAD_STATUSES.PERMIT_RECEIVED]: 'success',
  [LEAD_STATUSES.VISA_SUBMITTED]: 'warning',
  [LEAD_STATUSES.VISA_READY]: 'success',
  [LEAD_STATUSES.DEPARTED]: 'success',
  [LEAD_STATUSES.VISA_REJECTED]: 'error',
  [LEAD_STATUSES.PROBLEMATIC]: 'error',
};

// Status options for filters
export const STATUS_OPTIONS = [
  { value: '', label: 'Barcha statuslar' },
  { value: LEAD_STATUSES.NEW, label: STATUS_LABELS[LEAD_STATUSES.NEW] },
  { value: LEAD_STATUSES.BLOCKED, label: STATUS_LABELS[LEAD_STATUSES.BLOCKED] },
  {
    value: LEAD_STATUSES.NO_ANSWER,
    label: STATUS_LABELS[LEAD_STATUSES.NO_ANSWER],
  },
  {
    value: LEAD_STATUSES.REPROCESS,
    label: STATUS_LABELS[LEAD_STATUSES.REPROCESS],
  },
  {
    value: LEAD_STATUSES.SUCCESS_BY_OPERATOR,
    label: STATUS_LABELS[LEAD_STATUSES.SUCCESS_BY_OPERATOR],
  },
  {
    value: LEAD_STATUSES.ASSIGNED_TO_ADMIN,
    label: STATUS_LABELS[LEAD_STATUSES.ASSIGNED_TO_ADMIN],
  },
  {
    value: LEAD_STATUSES.IN_PROGRESS,
    label: STATUS_LABELS[LEAD_STATUSES.IN_PROGRESS],
  },
  {
    value: LEAD_STATUSES.CONTRACT_GIVEN,
    label: STATUS_LABELS[LEAD_STATUSES.CONTRACT_GIVEN],
  },
  {
    value: LEAD_STATUSES.DEPOSIT_PAID,
    label: STATUS_LABELS[LEAD_STATUSES.DEPOSIT_PAID],
  },
  {
    value: LEAD_STATUSES.SUBMITTED_MIGRATION,
    label: STATUS_LABELS[LEAD_STATUSES.SUBMITTED_MIGRATION],
  },
  {
    value: LEAD_STATUSES.PERMIT_RECEIVED,
    label: STATUS_LABELS[LEAD_STATUSES.PERMIT_RECEIVED],
  },
  {
    value: LEAD_STATUSES.VISA_SUBMITTED,
    label: STATUS_LABELS[LEAD_STATUSES.VISA_SUBMITTED],
  },
  {
    value: LEAD_STATUSES.VISA_READY,
    label: STATUS_LABELS[LEAD_STATUSES.VISA_READY],
  },
  {
    value: LEAD_STATUSES.DEPARTED,
    label: STATUS_LABELS[LEAD_STATUSES.DEPARTED],
  },
  {
    value: LEAD_STATUSES.VISA_REJECTED,
    label: STATUS_LABELS[LEAD_STATUSES.VISA_REJECTED],
  },
  {
    value: LEAD_STATUSES.PROBLEMATIC,
    label: STATUS_LABELS[LEAD_STATUSES.PROBLEMATIC],
  },
  {
    value: LEAD_STATUSES.WAITING_DOCUMENTS,
    label: STATUS_LABELS[LEAD_STATUSES.WAITING_DOCUMENTS],
  },
  {
    value: LEAD_STATUSES.REJECT_BY_ADMIN,
    label: STATUS_LABELS[LEAD_STATUSES.REJECT_BY_ADMIN],
  },
  {
    value: LEAD_STATUSES.PAYMENT_RETURNED,
    label: STATUS_LABELS[LEAD_STATUSES.PAYMENT_RETURNED],
  },
  {
    value: LEAD_STATUSES.SUCCESSFULLY,
    label: STATUS_LABELS[LEAD_STATUSES.SUCCESSFULLY],
  },
];

// Operator status options (only what operators can set)
export const OPERATOR_STATUS_OPTIONS = [
  { value: LEAD_STATUSES.BLOCKED, label: 'Bloklash' },
  { value: LEAD_STATUSES.NO_ANSWER, label: 'Javob bermadi' },
  { value: LEAD_STATUSES.REPROCESS, label: 'Qayta ishlashga yuborish' },
  { value: LEAD_STATUSES.SUCCESS_BY_OPERATOR, label: 'Muvaffaqiyatli' },
];

// Admin status options
export const ADMIN_STATUS_OPTIONS = [
  { value: LEAD_STATUSES.IN_PROGRESS, label: 'Jarayonda' },
  { value: LEAD_STATUSES.CONTRACT_GIVEN, label: 'Shartnoma berildi' },
  { value: LEAD_STATUSES.DEPOSIT_PAID, label: "Depozit to'lov qildi" },
  { value: LEAD_STATUSES.SUBMITTED_MIGRATION, label: 'Migratsiyaga topshirildi' },
  { value: LEAD_STATUSES.PERMIT_RECEIVED, label: 'Ruxsatnoma keldi' },
  { value: LEAD_STATUSES.VISA_SUBMITTED, label: 'Vizaga topshirildi' },
  { value: LEAD_STATUSES.VISA_READY, label: 'Viza tayyor' },
  { value: LEAD_STATUSES.DEPARTED, label: "Jo'nab ketdi" },
  { value: LEAD_STATUSES.VISA_REJECTED, label: 'Viza rad etildi' },
  { value: LEAD_STATUSES.PROBLEMATIC, label: 'Muammolilar' },
  { value: LEAD_STATUSES.REJECT_BY_ADMIN, label: 'Rad etish' },
  { value: LEAD_STATUSES.PAYMENT_RETURNED, label: "To'lov qaytarildi" },
];

// User roles - TZ v2.0
export const USER_ROLES = {
  CEO: 'ceo',
  ROP: 'rop',
  ADMIN: 'admin',
  OPERATOR: 'operator',
  USER: 'user',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

// Role labels
export const ROLE_LABELS: Record<string, string> = {
  [USER_ROLES.CEO]: 'CEO',
  [USER_ROLES.ROP]: 'ROP',
  [USER_ROLES.ADMIN]: 'Admin',
  [USER_ROLES.OPERATOR]: 'Operator',
  [USER_ROLES.USER]: 'Foydalanuvchi',
};
