// manba turlari
export const LEAD_SOURCE = {
  GLOBAL_LINK: 'global_link',
  VACANCY_LINK: 'vacancy_link',
  INCOMING_CALL: 'incoming_call',
  MANUAL: 'manual',
} as const;

export type LeadSourceType = (typeof LEAD_SOURCE)[keyof typeof LEAD_SOURCE];

export enum LeadStatus {
  NEW = 'new',
  ASSIGNED_TO_OPERATOR = 'assigned_to_operator',
  NO_ANSWER = 'no_answer',
  REPROCESS = 'reprocess',
  CANCELLED = 'cancelled',
  BLOCKED = 'blocked',
  SUCCESS_BY_OPERATOR = 'success_by_operator',
  ASSIGNED_TO_ADMIN = 'assigned_to_admin',
  IN_PROGRESS = 'in_progress',
  WAITING_DOCUMENTS = 'waiting_documents',

  REJECT_BY_ADMIN = 'reject_by_admin',
  PAYMENT_RETURNED = 'payment_returned',

  SUCCESSFULLY = 'successfully',

  // ===== NEW ADMIN STATUSES =====
  CONTRACT_GIVEN = 'contract_given',
  DEPOSIT_PAID = 'deposit_paid',
  SUBMITTED_MIGRATION = 'submitted_migration',
  PERMIT_RECEIVED = 'permit_received',
  VISA_SUBMITTED = 'visa_submitted',
  VISA_READY = 'visa_ready',
  DEPARTED = 'departed',
  VISA_REJECTED = 'visa_rejected',
  PROBLEMATIC = 'problematic',
}

export const STATUS_FLOW: Record<LeadStatus, LeadStatus[]> = {
  [LeadStatus.NEW]: [LeadStatus.ASSIGNED_TO_OPERATOR],

  // Operator bosqichi
  [LeadStatus.ASSIGNED_TO_OPERATOR]: [
    LeadStatus.SUCCESS_BY_OPERATOR,
    LeadStatus.CANCELLED,
    LeadStatus.BLOCKED,
    LeadStatus.NO_ANSWER,
    LeadStatus.REPROCESS,
  ],
  [LeadStatus.BLOCKED]: [],
  [LeadStatus.CANCELLED]: [],
  [LeadStatus.NO_ANSWER]: [
    LeadStatus.REPROCESS,
    LeadStatus.CANCELLED,
    LeadStatus.BLOCKED,
    LeadStatus.ASSIGNED_TO_OPERATOR,
  ],
  [LeadStatus.REPROCESS]: [
    LeadStatus.ASSIGNED_TO_OPERATOR,
    LeadStatus.SUCCESS_BY_OPERATOR,
    LeadStatus.CANCELLED,
    LeadStatus.BLOCKED,
  ],

  // ROP success leadlarni tekshiradi va adminga tayinlaydi
  [LeadStatus.SUCCESS_BY_OPERATOR]: [
    LeadStatus.ASSIGNED_TO_ADMIN,
    LeadStatus.REPROCESS,
  ],

  // Admin bosqichi — 11 ta status
  [LeadStatus.ASSIGNED_TO_ADMIN]: [
    LeadStatus.IN_PROGRESS,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.IN_PROGRESS]: [
    LeadStatus.CONTRACT_GIVEN,
    LeadStatus.WAITING_DOCUMENTS,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.CONTRACT_GIVEN]: [
    LeadStatus.DEPOSIT_PAID,
    LeadStatus.IN_PROGRESS,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.DEPOSIT_PAID]: [
    LeadStatus.SUBMITTED_MIGRATION,
    LeadStatus.CONTRACT_GIVEN,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.SUBMITTED_MIGRATION]: [
    LeadStatus.PERMIT_RECEIVED,
    LeadStatus.DEPOSIT_PAID,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.PERMIT_RECEIVED]: [
    LeadStatus.VISA_SUBMITTED,
    LeadStatus.SUBMITTED_MIGRATION,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.VISA_SUBMITTED]: [
    LeadStatus.VISA_READY,
    LeadStatus.VISA_REJECTED,
    LeadStatus.PERMIT_RECEIVED,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.VISA_READY]: [
    LeadStatus.DEPARTED,
    LeadStatus.VISA_SUBMITTED,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.DEPARTED]: [],
  [LeadStatus.VISA_REJECTED]: [
    LeadStatus.VISA_SUBMITTED,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.PROBLEMATIC]: [
    LeadStatus.IN_PROGRESS,
    LeadStatus.CONTRACT_GIVEN,
  ],
  [LeadStatus.WAITING_DOCUMENTS]: [
    LeadStatus.IN_PROGRESS,
    LeadStatus.CONTRACT_GIVEN,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.PROBLEMATIC,
  ],
  [LeadStatus.REJECT_BY_ADMIN]: [
    LeadStatus.IN_PROGRESS,
  ],
  [LeadStatus.PAYMENT_RETURNED]: [
    LeadStatus.IN_PROGRESS,
    LeadStatus.CONTRACT_GIVEN,
    LeadStatus.REJECT_BY_ADMIN,
  ],
  [LeadStatus.SUCCESSFULLY]: [],
};

export const STATUS_NAMES: Record<LeadStatus, string> = {
  [LeadStatus.NEW]: 'Yangi',
  [LeadStatus.ASSIGNED_TO_OPERATOR]: 'Operatorga tayinlangan',
  [LeadStatus.BLOCKED]: 'Bloklangan',
  [LeadStatus.NO_ANSWER]: 'Javob bermadi',
  [LeadStatus.REPROCESS]: 'Qayta ishlash',
  [LeadStatus.CANCELLED]: 'Bekor qilindi',
  [LeadStatus.SUCCESS_BY_OPERATOR]: 'Operator muvaffaqiyatli',
  [LeadStatus.ASSIGNED_TO_ADMIN]: 'Yangi lid',
  [LeadStatus.IN_PROGRESS]: 'Jarayonda',
  [LeadStatus.WAITING_DOCUMENTS]: 'Hujjatlar kutilmoqda',
  [LeadStatus.REJECT_BY_ADMIN]: 'Rad etildi',
  [LeadStatus.PAYMENT_RETURNED]: "To'lov qaytarildi",
  [LeadStatus.SUCCESSFULLY]: 'Muvaffaqiyatli yakunlandi',
  [LeadStatus.CONTRACT_GIVEN]: 'Shartnoma berildi',
  [LeadStatus.DEPOSIT_PAID]: "Depozit to'lov qildi",
  [LeadStatus.SUBMITTED_MIGRATION]: 'Migratsiyaga topshirildi',
  [LeadStatus.PERMIT_RECEIVED]: 'Ruxsatnoma keldi',
  [LeadStatus.VISA_SUBMITTED]: 'Vizaga topshirildi',
  [LeadStatus.VISA_READY]: 'Viza tayyor',
  [LeadStatus.DEPARTED]: "Jo'nab ketdi",
  [LeadStatus.VISA_REJECTED]: 'Viza rad etildi',
  [LeadStatus.PROBLEMATIC]: 'Muammolilar',
};

export const ROLE_ALLOWED_STATUSES = {
  rop: [
    LeadStatus.ASSIGNED_TO_OPERATOR,
    LeadStatus.ASSIGNED_TO_ADMIN,
    LeadStatus.REPROCESS,
  ],
  operator: [
    LeadStatus.SUCCESS_BY_OPERATOR,
    LeadStatus.CANCELLED,
    LeadStatus.BLOCKED,
    LeadStatus.NO_ANSWER,
    LeadStatus.REPROCESS,
  ],
  admin: [
    LeadStatus.IN_PROGRESS,
    LeadStatus.WAITING_DOCUMENTS,
    LeadStatus.SUCCESSFULLY,
    LeadStatus.REJECT_BY_ADMIN,
    LeadStatus.CONTRACT_GIVEN,
    LeadStatus.DEPOSIT_PAID,
    LeadStatus.SUBMITTED_MIGRATION,
    LeadStatus.PERMIT_RECEIVED,
    LeadStatus.VISA_SUBMITTED,
    LeadStatus.VISA_READY,
    LeadStatus.DEPARTED,
    LeadStatus.VISA_REJECTED,
    LeadStatus.PAYMENT_RETURNED,
    LeadStatus.PROBLEMATIC,
  ],
};

// BUG-08: Unified success statuses for KPI calculations
// Operator success: lead has passed operator stage (SUCCESS_BY_OPERATOR or further)
export const OPERATOR_SUCCESS_STATUSES = [
  LeadStatus.SUCCESS_BY_OPERATOR,
  LeadStatus.ASSIGNED_TO_ADMIN,
  LeadStatus.IN_PROGRESS,
  LeadStatus.WAITING_DOCUMENTS,
  LeadStatus.CONTRACT_GIVEN,
  LeadStatus.DEPOSIT_PAID,
  LeadStatus.SUBMITTED_MIGRATION,
  LeadStatus.PERMIT_RECEIVED,
  LeadStatus.VISA_SUBMITTED,
  LeadStatus.VISA_READY,
  LeadStatus.DEPARTED,
  LeadStatus.SUCCESSFULLY,
] as const;

// Final success: lead has completed the entire process
export const FINAL_SUCCESS_STATUSES = [
  LeadStatus.SUCCESSFULLY,
  LeadStatus.DEPARTED,
] as const;

export const STATUS_COLORS: Record<LeadStatus, string> = {
  [LeadStatus.NEW]: 'blue',
  [LeadStatus.ASSIGNED_TO_OPERATOR]: 'cyan',
  [LeadStatus.NO_ANSWER]: 'orange',
  [LeadStatus.REPROCESS]: 'gold',
  [LeadStatus.CANCELLED]: 'orange',
  [LeadStatus.BLOCKED]: 'red',
  [LeadStatus.SUCCESS_BY_OPERATOR]: 'lime',
  [LeadStatus.ASSIGNED_TO_ADMIN]: 'purple',
  [LeadStatus.IN_PROGRESS]: 'geekblue',
  [LeadStatus.WAITING_DOCUMENTS]: 'volcano',
  [LeadStatus.REJECT_BY_ADMIN]: 'magenta',
  [LeadStatus.PAYMENT_RETURNED]: 'gold',
  [LeadStatus.SUCCESSFULLY]: 'green',
  [LeadStatus.CONTRACT_GIVEN]: 'cyan',
  [LeadStatus.DEPOSIT_PAID]: 'gold',
  [LeadStatus.SUBMITTED_MIGRATION]: 'geekblue',
  [LeadStatus.PERMIT_RECEIVED]: 'purple',
  [LeadStatus.VISA_SUBMITTED]: 'volcano',
  [LeadStatus.VISA_READY]: 'lime',
  [LeadStatus.DEPARTED]: 'green',
  [LeadStatus.VISA_REJECTED]: 'red',
  [LeadStatus.PROBLEMATIC]: 'magenta',
};

export const STATUS_CURRENT_ROLE: Record<LeadStatus, string> = {
  [LeadStatus.NEW]: 'rop',
  [LeadStatus.ASSIGNED_TO_OPERATOR]: 'operator',
  [LeadStatus.NO_ANSWER]: 'operator',
  [LeadStatus.REPROCESS]: 'operator',
  [LeadStatus.CANCELLED]: 'none',
  [LeadStatus.BLOCKED]: 'none',
  [LeadStatus.SUCCESS_BY_OPERATOR]: 'rop',
  [LeadStatus.ASSIGNED_TO_ADMIN]: 'admin',
  [LeadStatus.IN_PROGRESS]: 'admin',
  [LeadStatus.WAITING_DOCUMENTS]: 'admin',
  [LeadStatus.REJECT_BY_ADMIN]: 'none',
  [LeadStatus.PAYMENT_RETURNED]: 'admin',
  [LeadStatus.SUCCESSFULLY]: 'none',
  [LeadStatus.CONTRACT_GIVEN]: 'admin',
  [LeadStatus.DEPOSIT_PAID]: 'admin',
  [LeadStatus.SUBMITTED_MIGRATION]: 'admin',
  [LeadStatus.PERMIT_RECEIVED]: 'admin',
  [LeadStatus.VISA_SUBMITTED]: 'admin',
  [LeadStatus.VISA_READY]: 'admin',
  [LeadStatus.DEPARTED]: 'none',
  [LeadStatus.VISA_REJECTED]: 'admin',
  [LeadStatus.PROBLEMATIC]: 'admin',
};
