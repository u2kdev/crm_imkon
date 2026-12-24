import { STATUS_LABELS } from '@/lib/constants';
import { rampColor } from './palette';

export interface StatusMeta {
  label: string;
  color: string;
}

const STATUS_ORDER = [
  'new',
  'assigned_to_operator',
  'assigned_to_admin',
  'in_progress',
  'waiting_documents',
  'success_by_operator',
  'contract_given',
  'deposit_paid',
  'submitted_migration',
  'permit_received',
  'visa_submitted',
  'visa_ready',
  'departed',
  'successfully',
  'reprocess',
  'no_answer',
  'blocked',
  'reject_by_admin',
  'visa_rejected',
  'problematic',
  'cancelled',
  'payment_returned',
];

/**
 * Human-friendly status metadata.
 * Colors come from the single cyan/steel ramp — no rainbow per status.
 */
export const STATUS_META: Record<string, StatusMeta> = {
  new: { label: 'Yangi lid', color: rampColor(0) },
  assigned_to_operator: { label: 'Operatorga tayinlangan', color: rampColor(1) },
  assigned_to_admin: { label: 'Adminga tayinlangan', color: rampColor(2) },
  in_progress: { label: 'Jarayonda', color: rampColor(3) },
  waiting_documents: { label: 'Hujjat kutilmoqda', color: rampColor(4) },
  success_by_operator: { label: 'Operator tasdiqladi', color: rampColor(5) },
  contract_given: { label: 'Shartnoma berildi', color: rampColor(6) },
  deposit_paid: { label: "Depozit to'landi", color: rampColor(7) },
  submitted_migration: { label: 'Migratsiyaga topshirildi', color: rampColor(8) },
  permit_received: { label: 'Ruxsatnoma olingan', color: rampColor(9) },
  visa_submitted: { label: 'Vizaga topshirildi', color: rampColor(10) },
  visa_ready: { label: 'Viza tayyor', color: rampColor(11) },
  departed: { label: "Jo'nab ketdi", color: rampColor(2) },
  successfully: { label: 'Muvaffaqiyatli yakunlandi', color: rampColor(0) },
  reprocess: { label: 'Qayta ishlash', color: rampColor(5) },
  no_answer: { label: 'Javob bermadi', color: rampColor(7) },
  blocked: { label: 'Bloklangan', color: rampColor(9) },
  reject_by_admin: { label: 'Rad etilgan', color: rampColor(8) },
  visa_rejected: { label: 'Viza rad etilgan', color: rampColor(10) },
  problematic: { label: 'Muammoli', color: rampColor(11) },
  cancelled: { label: 'Bekor qilingan', color: rampColor(7) },
  payment_returned: { label: "To'lov qaytarilgan", color: rampColor(4) },
};

export function getStatusMeta(status?: string | null): StatusMeta {
  if (!status) return { label: '—', color: '#8595A6' };
  return (
    STATUS_META[status] || {
      label: STATUS_LABELS[status] || status,
      color: '#8595A6',
    }
  );
}

export interface StatusGroup {
  key: string;
  label: string;
  color: string;
  statuses: string[];
}

/** Business-level grouping so management sees clear stages instead of 20 raw statuses. */
export const STATUS_GROUPS: StatusGroup[] = [
  {
    key: 'new',
    label: 'Yangi lidlar',
    color: rampColor(0),
    statuses: ['new'],
  },
  {
    key: 'operator',
    label: 'Operator ishlayapti',
    color: rampColor(1),
    statuses: ['assigned_to_operator', 'success_by_operator'],
  },
  {
    key: 'admin',
    label: 'Administrator jarayonida',
    color: rampColor(2),
    statuses: ['assigned_to_admin', 'in_progress'],
  },
  {
    key: 'documents',
    label: 'Hujjat kutilmoqda',
    color: rampColor(3),
    statuses: ['waiting_documents'],
  },
  {
    key: 'visa',
    label: 'Shartnoma / viza bosqichi',
    color: rampColor(4),
    statuses: [
      'contract_given',
      'deposit_paid',
      'submitted_migration',
      'permit_received',
      'visa_submitted',
      'visa_ready',
    ],
  },
  {
    key: 'success',
    label: 'Muvaffaqiyatli',
    color: rampColor(5),
    statuses: ['successfully', 'departed'],
  },
  {
    key: 'reprocess',
    label: 'Qayta ishlashga qaytarilgan',
    color: rampColor(6),
    statuses: ['reprocess'],
  },
  {
    key: 'no_answer',
    label: 'Javob bermadi / bekor',
    color: rampColor(7),
    statuses: ['no_answer', 'cancelled'],
  },
  {
    key: 'blocked',
    label: 'Bloklangan / rad etilgan',
    color: rampColor(8),
    statuses: ['blocked', 'reject_by_admin', 'visa_rejected', 'payment_returned'],
  },
  {
    key: 'problematic',
    label: 'Muammoli',
    color: rampColor(9),
    statuses: ['problematic'],
  },
];

/** Group raw `byStatus` rows into clear business buckets. */
export function groupStatusCounts(
  rows:
    | Array<{ status: string; count: number | string }>
    | Record<string, number | string>
    | undefined
    | null,
): Array<{ key: string; name: string; value: number; color: string }> {
  const counts = new Map<string, number>();
  if (Array.isArray(rows)) {
    rows.forEach((r) => {
      counts.set(r.status, (counts.get(r.status) || 0) + Number(r.count || 0));
    });
  } else if (rows && typeof rows === 'object') {
    Object.entries(rows).forEach(([status, count]) => {
      counts.set(status, (counts.get(status) || 0) + Number(count || 0));
    });
  }
  return STATUS_GROUPS.map((g) => ({
    key: g.key,
    name: g.label,
    value: g.statuses.reduce((sum, s) => sum + (counts.get(s) || 0), 0),
    color: g.color,
  })).filter((g) => g.value > 0);
}

export { STATUS_ORDER };
