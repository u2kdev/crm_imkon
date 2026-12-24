'use client';

import { useEffect, useState, useCallback, useRef, useMemo, memo } from 'react';
import Link from 'next/link';
import { Button, Modal, BottomSheet, SegmentedControl } from '@/components/ui';
import { adminApi } from '@/lib/api';
import { useUrlFilters, readUrlFilters, parseUrlList, parseUrlPage } from '@/lib/use-url-filters';
import { formatDate } from '@/lib/utils';
import { LEAD_STATUSES } from '@/lib/constants';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuthStore } from '@/store';
import {
  Search,
  CheckCircle,
  XCircle,
  Eye,
  UserPlus,
  Key,
  Copy,
  Check,
  Users,
  RefreshCw,
  Phone,
  TrendingUp,
  Clock,
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
  List,
  Globe,
  Loader2,
  X,
  Filter,
  Bell,
  ArrowRightLeft,
  Send,
  Scale,
  ChevronRight as ChevronRightIcon,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  CircleDot,
  GripVertical,
  CalendarClock,
  AlarmClock,
  FileSignature,
  Banknote,
  Plane,
  ShieldCheck,
  Stamp,
  BadgeCheck,
  PlaneTakeoff,
  Ban,
  AlertTriangle,
  User,
  Mail,
  CalendarDays,
  Download,
  Hash,
  Calendar,
  Briefcase,
  Percent,
  ArrowUpDown,
  ChevronDown,
} from 'lucide-react';
  // Dynamic import — only loaded when user clicks export
  const loadExcelJS = () => import('exceljs');
  const loadFileSaver = () =>
    import('file-saver').then((m) => m.saveAs || m.default?.saveAs || m.default);

interface Lead {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  phone: string;
  age: number;
  status: string;
  adminStage?: string | null;
  targetCountry?: string;
  targetJob?: string;
  country?: { name: string; code?: string; flagUrl?: string };
  job?: { title: string };
  createdAt: string;
  operator?: { fullName: string; firstName?: string; lastName?: string };
  hasUserPanel?: boolean;
  userPanelId?: string;
  paymentPercent?: number;
  paymentAmount?: number;
  paymentReceivedAt?: string;
  activeReminder?: { id: string; title: string; reminderDate: string } | null;
  isAdminCreated?: boolean;
  middleName?: string;
  email?: string;
  additionalPhone?: string;
  birthDate?: string;
  description?: string;
  countryId?: string;
  jobId?: string;
}

interface KanbanStage {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
  parentStatus: string;
  position: number;
  isActive: boolean;
  createdById?: string | null;
}

interface ColumnDef {
  id: string;
  label: string;
  color: string;
  icon: React.ElementType;
  isSystem: boolean;
  parentStatus?: string; // for custom stages
  stageSlug?: string; // for custom stages
}

const SYSTEM_COLUMNS: ColumnDef[] = [
  {
    id: 'assigned_to_admin',
    label: 'Yangi lid',
    color: 'var(--accent-primary)',
    icon: Clock,
    isSystem: true,
  },
  {
    id: 'in_progress',
    label: 'Jarayonda',
    color: 'var(--text-secondary)',
    icon: TrendingUp,
    isSystem: true,
  },
  {
    id: 'contract_given',
    label: 'Shartnoma berildi',
    color: 'var(--accent-primary-hover)',
    icon: FileSignature,
    isSystem: true,
  },
  {
    id: 'deposit_paid',
    label: "Depozit to'lov qildi",
    color: 'var(--text-muted)',
    icon: Banknote,
    isSystem: true,
  },
  {
    id: 'submitted_migration',
    label: 'Migratsiyaga topshirildi',
    color: 'var(--accent-primary)',
    icon: Plane,
    isSystem: true,
  },
  {
    id: 'permit_received',
    label: 'Ruxsatnoma keldi',
    color: 'var(--accent-solid)',
    icon: ShieldCheck,
    isSystem: true,
  },
  {
    id: 'visa_submitted',
    label: 'Vizaga topshirildi',
    color: 'var(--text-secondary)',
    icon: Stamp,
    isSystem: true,
  },
  {
    id: 'visa_ready',
    label: 'Viza tayyor',
    color: 'var(--econ-positive)',
    icon: BadgeCheck,
    isSystem: true,
  },
  {
    id: 'departed',
    label: "Jo'nab ketdi",
    color: 'var(--econ-positive)',
    icon: PlaneTakeoff,
    isSystem: true,
  },
  {
    id: 'visa_rejected',
    label: 'Viza rad etildi',
    color: 'var(--econ-negative)',
    icon: Ban,
    isSystem: true,
  },
  {
    id: 'problematic',
    label: 'Muammolilar',
    color: 'var(--text-secondary)',
    icon: AlertTriangle,
    isSystem: true,
  },
];

const ITEMS_PER_PAGE = 10;
const TABLE_ITEMS_PER_PAGE = 15;

const SYSTEM_TRANSITIONS: Record<string, string[]> = {
  assigned_to_admin: ['in_progress', 'reject_by_admin', 'problematic'],
  in_progress: ['contract_given', 'reject_by_admin', 'problematic'],
  contract_given: ['deposit_paid', 'in_progress', 'reject_by_admin', 'problematic'],
  deposit_paid: ['submitted_migration', 'contract_given', 'payment_returned', 'problematic'],
  submitted_migration: ['permit_received', 'deposit_paid', 'payment_returned', 'problematic'],
  permit_received: ['visa_submitted', 'submitted_migration', 'payment_returned', 'problematic'],
  visa_submitted: ['visa_ready', 'visa_rejected', 'permit_received', 'payment_returned', 'problematic'],
  visa_ready: ['departed', 'visa_submitted', 'payment_returned', 'problematic'],
  departed: [],
  visa_rejected: ['visa_submitted', 'payment_returned', 'problematic'],
  payment_returned: ['in_progress', 'contract_given', 'reject_by_admin'],
  reject_by_admin: ['in_progress'],
  problematic: ['in_progress', 'contract_given'],
};

/** Map lucide icon name strings to components */
const ICON_MAP: Record<string, React.ElementType> = {
  Clock,
  TrendingUp,
  FileText,
  CheckCircle,
  XCircle,
  CircleDot,
  Users,
  Phone,
  Bell,
  Key,
  Globe,
  Search,
  Eye,
  Scale,
  Send,
  FileSignature,
  Banknote,
  Plane,
  ShieldCheck,
  Stamp,
  BadgeCheck,
  PlaneTakeoff,
  Ban,
  AlertTriangle,
};

const COUNTRY_TO_ISO: Record<string, string> = {
  // English names
  uzbekistan: 'uz',
  russia: 'ru',
  'south korea': 'kr',
  korea: 'kr',
  japan: 'jp',
  germany: 'de',
  turkey: 'tr',
  usa: 'us',
  'united states': 'us',
  canada: 'ca',
  poland: 'pl',
  czech: 'cz',
  'czech republic': 'cz',
  czechia: 'cz',
  finland: 'fi',
  latvia: 'lv',
  lithuania: 'lt',
  hungary: 'hu',
  romania: 'ro',
  italy: 'it',
  spain: 'es',
  france: 'fr',
  uk: 'gb',
  'united kingdom': 'gb',
  england: 'gb',
  uae: 'ae',
  'united arab emirates': 'ae',
  saudi: 'sa',
  'saudi arabia': 'sa',
  china: 'cn',
  kazakhstan: 'kz',
  malaysia: 'my',
  australia: 'au',
  indonesia: 'id',
  thailand: 'th',
  portugal: 'pt',
  netherlands: 'nl',
  belgium: 'be',
  sweden: 'se',
  norway: 'no',
  denmark: 'dk',
  austria: 'at',
  switzerland: 'ch',
  ireland: 'ie',
  greece: 'gr',
  israel: 'il',
  singapore: 'sg',
  india: 'in',
  brazil: 'br',
  mexico: 'mx',
  argentina: 'ar',
  colombia: 'co',
  chile: 'cl',
  peru: 'pe',
  egypt: 'eg',
  'south africa': 'za',
  nigeria: 'ng',
  morocco: 'ma',
  kenya: 'ke',
  tanzania: 'tz',
  philippines: 'ph',
  vietnam: 'vn',
  taiwan: 'tw',
  'hong kong': 'hk',
  bangladesh: 'bd',
  pakistan: 'pk',
  nepal: 'np',
  'sri lanka': 'lk',
  myanmar: 'mm',
  georgia: 'ge',
  ukraine: 'ua',
  belarus: 'by',
  moldova: 'md',
  armenia: 'am',
  azerbaijan: 'az',
  tajikistan: 'tj',
  kyrgyzstan: 'kg',
  turkmenistan: 'tm',
  mongolia: 'mn',
  qatar: 'qa',
  bahrain: 'bh',
  kuwait: 'kw',
  oman: 'om',
  jordan: 'jo',
  lebanon: 'lb',
  iraq: 'iq',
  iran: 'ir',
  croatia: 'hr',
  serbia: 'rs',
  bulgaria: 'bg',
  slovakia: 'sk',
  slovenia: 'si',
  estonia: 'ee',
  cyprus: 'cy',
  malta: 'mt',
  iceland: 'is',
  luxembourg: 'lu',
  'new zealand': 'nz',
  // Uzbek names (O'zbekcha nomlar)
  germaniya: 'de',
  polsha: 'pl',
  chekhiya: 'cz',
  slovakiya: 'sk',
  "o'zbekiston": 'uz',
  rossiya: 'ru',
  xitoy: 'cn',
  yaponiya: 'jp',
  turkiya: 'tr',
  fransiya: 'fr',
  ispaniya: 'es',
  italiya: 'it',
  angliya: 'gb',
  'buyuk britaniya': 'gb',
  qozogiston: 'kz',
  tojikiston: 'tj',
  "qirg'iziston": 'kg',
  turkmaniston: 'tm',
  ozarbayjon: 'az',
  gruziya: 'ge',
  ukraina: 'ua',
  belarusiya: 'by',
  moldaviya: 'md',
  armaniston: 'am',
  ruminiya: 'ro',
  vengriya: 'hu',
  finlandiya: 'fi',
  shvetsiya: 'se',
  norvegiya: 'no',
  daniya: 'dk',
  avstriya: 'at',
  shveytsariya: 'ch',
  niderlandiya: 'nl',
  belgiya: 'be',
  portugaliya: 'pt',
  gretsiya: 'gr',
  irlandiya: 'ie',
  xorvatiya: 'hr',
  serbiya: 'rs',
  bolgariya: 'bg',
  sloveniya: 'si',
  estoniya: 'ee',
  latviya: 'lv',
  litva: 'lt',
  misr: 'eg',
  isroil: 'il',
  hindiston: 'in',
  pokiston: 'pk',
  banglades: 'bd',
  indoneziya: 'id',
  malayziya: 'my',
  filippin: 'ph',
  tailand: 'th',
  vetnam: 'vn',
  avstraliya: 'au',
  braziliya: 'br',
  meksika: 'mx',
  argentiniya: 'ar',
  kanada: 'ca',
  aqsh: 'us',
  koreya: 'kr',
  'janubiy koreya': 'kr',
  monjoliya: 'mn',
  // Russian names
  германия: 'de',
  польша: 'pl',
  чехия: 'cz',
  словакия: 'sk',
  узбекистан: 'uz',
  россия: 'ru',
  казахстан: 'kz',
  турция: 'tr',
  корея: 'kr',
  япония: 'jp',
  китай: 'cn',
  // 2-letter & 3-letter ISO code lookup
  de: 'de',
  pl: 'pl',
  cz: 'cz',
  sk: 'sk',
  uz: 'uz',
  ru: 'ru',
  kz: 'kz',
  tr: 'tr',
  kr: 'kr',
  jp: 'jp',
  cn: 'cn',
  us: 'us',
  gb: 'gb',
  fr: 'fr',
  it: 'it',
  es: 'es',
  at: 'at',
  deu: 'de',
  pol: 'pl',
  cze: 'cz',
  svk: 'sk',
  uzb: 'uz',
  rus: 'ru',
  mng: 'mn',
  mongoliya: 'mn',
};

function getCountryIso(
  countryName: string | null | undefined,
  countryCode?: string,
): string | null {
  if (countryCode && countryCode.length === 2) return countryCode.toLowerCase();
  if (countryCode) {
    const iso = COUNTRY_TO_ISO[countryCode.toLowerCase()];
    if (iso) return iso;
  }
  if (countryName) {
    const iso = COUNTRY_TO_ISO[countryName.toLowerCase()];
    if (iso) return iso;
  }
  return null;
}

/** Flag image URL proxied through Next.js to avoid connection issues */
function getFlagUrl(iso: string): string {
  return `/proxy/flags/w40/${iso}.png`;
}

function FlagImage({
  iso,
  flagUrl,
  size = 16,
}: {
  iso: string;
  flagUrl?: string | null;
  size?: number;
}) {
  const [hasError, setHasError] = useState(false);
  const src =
    (flagUrl
      ? flagUrl.replace('https://flagcdn.com/', '/proxy/flags/')
      : null) || getFlagUrl(iso);
  if (hasError)
    return (
      <Globe
        className="flex-shrink-0 text-[var(--text-dim)]"
        style={{ width: size, height: size }}
      />
    );
  return (
    <img
      src={src}
      alt={iso.toUpperCase()}
      width={size}
      height={Math.round(size * 0.75)}
      className="rounded-[2px] object-cover flex-shrink-0 border border-[var(--border-card)]"
      style={{ width: size, height: Math.round(size * 0.75) }}
      onError={() => setHasError(true)}
      loading="lazy"
    />
  );
}

const DEFAULT_AVATAR = '/default-avatar.svg';

interface AvatarProgressProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  hasActiveReminder?: boolean;
  onClick?: () => void;
}

function AvatarProgress({
  percent,
  size = 36,
  strokeWidth = 2.5,
  hasActiveReminder = false,
  onClick,
}: AvatarProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.min(100, Math.max(0, percent)) / 100) * circumference;
  const avatarSize = size - strokeWidth * 2 - 2;

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex-shrink-0 group/avatar focus:outline-none rounded-full"
      style={{ width: size, height: size }}
      title={`To'lov: ${percent}% — bosing`}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-primary)"
          strokeWidth={strokeWidth}
          opacity={0.6}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={
            hasActiveReminder
              ? 'var(--error)'
              : percent > 0
                ? 'var(--success)'
                : 'transparent'
          }
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - filled}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
        {hasActiveReminder && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--error)"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={0}
            opacity={0.25}
          />
        )}
      </svg>
      <div
        className={`absolute rounded-full overflow-hidden bg-[var(--bg-surface)] flex items-center justify-center transition ${
          hasActiveReminder
            ? 'ring-2 ring-[var(--error)]/50 group-hover/avatar:ring-[var(--error)]'
            : 'group-hover/avatar:ring-2 group-hover/avatar:ring-[var(--accent-primary)]/40'
        }`}
        style={{
          width: avatarSize,
          height: avatarSize,
          top: (size - avatarSize) / 2,
          left: (size - avatarSize) / 2,
        }}
      >
        <img
          src={DEFAULT_AVATAR}
          alt="Avatar"
          className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
        />
      </div>
      {percent > 0 && (
        <span
          className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 text-[7px] font-bold leading-none px-1 py-[1px] rounded-full bg-[var(--bg-primary)] border border-[var(--border-primary)] tabular-nums text-[var(--success)]"
        >
          {percent}%
        </span>
      )}
    </button>
  );
}

function getDisplayName(lead: Lead): string {
  return (
    lead.fullName ||
    `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
    "Noma'lum"
  );
}

/** Reminder urgency helper – checks if reminder is within 1 hour */
function getReminderUrgency(activeReminder: Lead['activeReminder']): {
  isUrgent: boolean;
  minutesLeft: number;
  isPast: boolean;
  timeLabel: string;
} {
  if (!activeReminder)
    return {
      isUrgent: false,
      minutesLeft: Infinity,
      isPast: false,
      timeLabel: '',
    };
  const now = new Date();
  const reminderDate = new Date(activeReminder.reminderDate);
  const diffMs = reminderDate.getTime() - now.getTime();
  const minutesLeft = Math.floor(diffMs / 60000);
  const isPast = diffMs <= 0;
  const isUrgent = diffMs <= 60 * 60 * 1000; // <= 1 hour

  let timeLabel = '';
  if (isPast) {
    const pastMin = Math.abs(minutesLeft);
    timeLabel =
      pastMin < 60
        ? `${pastMin} min oldin`
        : `${Math.floor(pastMin / 60)} soat oldin`;
  } else if (minutesLeft < 60) {
    timeLabel = `${minutesLeft} min qoldi`;
  } else {
    const hours = Math.floor(minutesLeft / 60);
    const mins = minutesLeft % 60;
    timeLabel = mins > 0 ? `${hours} soat ${mins} min` : `${hours} soat`;
  }

  return {
    isUrgent,
    minutesLeft: isPast ? -Math.abs(minutesLeft) : minutesLeft,
    isPast,
    timeLabel,
  };
}

function LeadsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[132px] rounded-2xl" />
      <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {[0, 1, 2, 3].map((c) => (
          <div
            key={c}
            className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] overflow-hidden"
          >
            <div className="p-3.5 border-b border-[var(--border-card)] flex items-center gap-2">
              <Skeleton className="h-7 w-7 rounded-lg" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="p-2.5 space-y-2">
              {[0, 1, 2].map((r) => (
                <Skeleton key={r} className="h-[62px] rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="sm:hidden space-y-2.5">
        {[0, 1, 2, 3].map((r) => (
          <Skeleton key={r} className="h-[76px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

interface LeadCardProps {
  lead: Lead;
  column: ColumnDef;
  allColumns: ColumnDef[];
  allowedTransitions: Record<string, string[]>;
  onAction: (lead: Lead) => void;
  onCreatePanel: (lead: Lead) => void;
  onStatusChange: (lead: Lead, status: string) => void;
  onPaymentClick: (lead: Lead) => void;
  onAddReminder: (lead: Lead) => void;
  onEditManualLead?: (lead: Lead) => void;
  onDeleteManualLead?: (lead: Lead) => void;
  isDragging?: boolean;
  onDragStartCard?: (e: React.DragEvent, lead: Lead) => void;
  onDragEndCard?: () => void;
  tick?: number;
}

const LeadCard = memo(function LeadCard({
  lead,
  column,
  allColumns,
  allowedTransitions,
  onAction,
  onCreatePanel,
  onStatusChange,
  onPaymentClick,
  onAddReminder,
  onEditManualLead,
  onDeleteManualLead,
  isDragging = false,
  onDragStartCard,
  onDragEndCard,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  tick,
}: LeadCardProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [menuView, setMenuView] = useState<'main' | 'decision'>('main');
  const menuRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
        setMenuView('main');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  const name = getDisplayName(lead);
  const country = lead.targetCountry || lead.country?.name || null;
  const countryCode = lead.country?.code;
  const countryFlagUrl = lead.country?.flagUrl || null;
  const iso = getCountryIso(country, countryCode);
  const transitions = allowedTransitions[column.id] || [];
  const paymentPercent = lead.paymentPercent ?? 0;
  const isCompleted = lead.status === 'successfully' || lead.status === 'departed';
  const urgency = getReminderUrgency(lead.activeReminder);
  const hasActiveReminder = urgency.isUrgent;

  const closeMenu = () => {
    setShowMenu(false);
    setMenuView('main');
  };

  return (
    <div
      ref={cardRef}
      draggable
      onDragStart={(e) => {
        const target = e.target as HTMLElement;
        if (
          target.closest('button') ||
          target.closest('a') ||
          target.closest('[data-no-drag]')
        ) {
          e.preventDefault();
          return;
        }
        onDragStartCard?.(e, lead);
      }}
      onDragEnd={() => {
        onDragEndCard?.();
      }}
      className={`group relative rounded-lg bg-[var(--bg-primary)] border transition duration-200 select-none ${
        isDragging
          ? 'opacity-40 scale-[0.96] border-[var(--accent-primary)]/40 shadow-none'
          : hasActiveReminder
            ? 'border-[var(--error)]/40 ring-1 ring-[var(--error)]/40 shadow-[0_0_12px_rgba(226,91,85,0.15)] hover:shadow-[0_0_16px_rgba(226,91,85,0.25)] cursor-grab active:cursor-grabbing'
            : 'border-[var(--border-primary)] hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-sm)] cursor-grab active:cursor-grabbing'
      }`}
    >
      <div className="flex items-center gap-2.5 px-2.5 py-2">
        <AvatarProgress
          percent={paymentPercent}
          size={36}
          hasActiveReminder={hasActiveReminder}
          onClick={() =>
            hasActiveReminder ? onAddReminder(lead) : onPaymentClick(lead)
          }
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <Link
              href={`/admin/leads/${lead.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate leading-snug hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
            >
              {name}
            </Link>
            <div className="flex items-center gap-0.5 flex-shrink-0">
              {lead.isAdminCreated && (
                <div
                  className="w-4 h-4 rounded bg-[var(--accent-muted)] flex items-center justify-center"
                  title="Admin yaratgan lead"
                >
                  <UserPlus className="w-2.5 h-2.5 text-[var(--accent-primary)]" />
                </div>
              )}
              {lead.userPanelId && (
                <div
                  className="w-4 h-4 rounded bg-[var(--accent-muted)] flex items-center justify-center"
                  title="Panel mavjud"
                >
                  <Key className="w-2.5 h-2.5 text-[var(--accent-primary)]" />
                </div>
              )}
              <div className="relative" ref={menuRef}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMenu(!showMenu);
                  }}
                  aria-label="Amallar"
                  aria-expanded={showMenu}
                  className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] opacity-0 group-hover:opacity-100 transition"
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </button>

                {showMenu && (
                  <div
                    className="absolute right-0 top-full mt-1 w-52 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] shadow-xl shadow-black/25 z-50 overflow-hidden"
                    role="menu"
                  >
                    {menuView === 'main' ? (
                      <>
                        <div className="px-3 py-2 border-b border-[var(--border-primary)]">
                          <p className="text-[10px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Amallar
                          </p>
                        </div>
                        <div className="p-1">
                          <Link
                            href={`/admin/leads/${lead.id}`}
                            className="flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] transition-colors"
                            role="menuitem"
                            onClick={closeMenu}
                          >
                            <Eye className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                            Batafsil ko&apos;rish
                          </Link>
                          <button
                            onClick={() => setMenuView('decision')}
                            className="w-full flex items-center justify-between px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                            role="menuitem"
                          >
                            <span className="flex items-center gap-2.5">
                              <Scale className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                              Qaror qilish
                            </span>
                            <ChevronRightIcon className="w-3 h-3 text-[var(--text-dim)]" />
                          </button>
                          <button
                            onClick={() => {
                              onAddReminder(lead);
                              closeMenu();
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                            role="menuitem"
                          >
                            <CalendarClock className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                            Eslatma qo&apos;shish
                          </button>
                          {lead.isAdminCreated && (
                            <>
                              <div className="mx-2 my-1 h-px bg-[var(--border-primary)]" />
                              <button
                                onClick={() => {
                                  onEditManualLead?.(lead);
                                  closeMenu();
                                }}
                                className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-[12px] text-left transition-colors"
                                role="menuitem"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Tahrirlash
                              </button>
                              <button
                                onClick={() => {
                                  onDeleteManualLead?.(lead);
                                  closeMenu();
                                }}
                                className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--econ-negative)] hover:bg-[var(--error-soft)] text-[12px] text-left transition-colors"
                                role="menuitem"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                O&apos;chirish
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="px-3 py-2 border-b border-[var(--border-primary)] flex items-center gap-2">
                          <button
                            onClick={() => setMenuView('main')}
                            className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-dim)] hover:text-[var(--text-secondary)] transition-colors"
                            aria-label="Orqaga"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <p className="text-[10px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Qaror qilish
                          </p>
                        </div>
                        <div className="p-1">
                          {transitions.length > 0 && (
                            <>
                              <p className="px-2.5 pt-1 pb-0.5 text-[9px] font-bold text-[var(--text-dim)] uppercase tracking-wider flex items-center gap-1.5">
                                <ArrowRightLeft className="w-2.5 h-2.5" />
                                Statusni o&apos;zgartirish
                              </p>
                              {transitions.map((st) => {
                                const c = allColumns.find(
                                  (col) => col.id === st,
                                );
                                if (!c) return null;
                                return (
                                  <button
                                    key={st}
                                    onClick={() => {
                                      onStatusChange(lead, st);
                                      closeMenu();
                                    }}
                                    className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                                    style={{ color: c.color }}
                                    role="menuitem"
                                  >
                                    <div
                                      className="w-2 h-2 rounded-full ring-2 ring-current/20"
                                      style={{ backgroundColor: c.color }}
                                    />
                                    {c.label}
                                  </button>
                                );
                              })}
                            </>
                          )}
                          {isCompleted && !lead.userPanelId && (
                            <>
                              <div className="mx-2 my-1 h-px bg-[var(--border-primary)]" />
                              <button
                                onClick={() => {
                                  onCreatePanel(lead);
                                  closeMenu();
                                }}
                                className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-[12px] text-left transition-colors"
                                role="menuitem"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                User Panel yaratish
                              </button>
                            </>
                          )}
                          {isCompleted && lead.userPanelId && (
                            <>
                              <div className="mx-2 my-1 h-px bg-[var(--border-primary)]" />
                              <button
                                onClick={closeMenu}
                                className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                                role="menuitem"
                              >
                                <Bell className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                                Panelga xabar yuborish
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 mt-0.5">
            <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] truncate">
              <Phone className="w-3 h-3 text-[var(--text-dim)] flex-shrink-0" />
              {lead.phone}
            </span>
            {country && (
              <span className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] truncate">
                {iso ? (
                  <FlagImage iso={iso} flagUrl={countryFlagUrl} size={14} />
                ) : (
                  <Globe className="w-3 h-3 text-[var(--text-dim)] flex-shrink-0" />
                )}
                {country}
              </span>
            )}
          </div>
        </div>
      </div>
      {hasActiveReminder && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--error-soft)] border-t border-[var(--error)]/40 rounded-b-lg">
          <AlarmClock className="w-3 h-3 text-[var(--econ-negative)] flex-shrink-0 animate-pulse" />
          <span className="text-[10px] font-bold text-[var(--econ-negative)] truncate">
            {urgency.isPast ? 'Vaqt o\u2019tdi!' : urgency.timeLabel}
          </span>
          {lead.activeReminder?.title && (
            <span className="text-[9px] text-[var(--econ-negative)] truncate ml-auto">
              {lead.activeReminder.title}
            </span>
          )}
        </div>
      )}
    </div>
  );
});

function ColumnPagination({
  total,
  page,
  setPage,
}: {
  total: number;
  page: number;
  setPage: (p: number) => void;
}) {
  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-1.5 px-3 py-2 border-t border-[var(--border-primary)]">
      <button
        onClick={() => setPage(Math.max(1, page - 1))}
        disabled={page <= 1}
        className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
        aria-label="Oldingi sahifa"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <span className="text-[10px] font-medium text-[var(--text-muted)] tabular-nums select-none">
        {page} / {totalPages}
      </span>
      <button
        onClick={() => setPage(Math.min(totalPages, page + 1))}
        disabled={page >= totalPages}
        className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
        aria-label="Keyingi sahifa"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

interface TableRowProps {
  lead: Lead;
  index: number;
  name: string;
  country: string;
  countryCode: string | undefined;
  countryFlagUrl: string | null;
  col: ColumnDef | undefined;
  transitions: string[];
  allColumns: ColumnDef[];
  onAction: (lead: Lead) => void;
  onCreatePanel: (lead: Lead) => void;
  onStatusChange: (lead: Lead, status: string) => void;
  onPaymentClick: (lead: Lead) => void;
  onAddReminder: (lead: Lead) => void;
  onEditManualLead?: (lead: Lead) => void;
  onDeleteManualLead?: (lead: Lead) => void;
  tick?: number;
}

const TableRow = memo(function TableRow({
  lead,
  index,
  name,
  country,
  countryCode,
  countryFlagUrl,
  col,
  transitions,
  allColumns,
  onAction,
  onCreatePanel,
  onStatusChange,
  onPaymentClick,
  onAddReminder,
  onEditManualLead,
  onDeleteManualLead,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  tick,
}: TableRowProps) {
  const [showMenu, setShowMenu] = useState(false);
  const [menuView, setMenuView] = useState<'main' | 'decision'>('main');
  const menuRef = useRef<HTMLDivElement>(null);
  const iso = getCountryIso(country === '—' ? null : country, countryCode);
  const paymentPercent = lead.paymentPercent ?? 0;
  const isCompleted = lead.status === 'successfully' || lead.status === 'departed';
  const urgency = getReminderUrgency(lead.activeReminder);
  const hasActiveReminder = urgency.isUrgent;

  const closeMenu = () => {
    setShowMenu(false);
    setMenuView('main');
  };

  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        closeMenu();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  return (
    <tr
      className={`border-b border-[var(--border-primary)] transition-colors group ${
        hasActiveReminder
          ? 'bg-[var(--error-soft)]/[0.04] hover:bg-[var(--error-soft)]/[0.08]'
          : index % 2 === 0
            ? 'bg-transparent hover:bg-[var(--bg-hover)]'
            : 'bg-[var(--bg-surface)]/50 hover:bg-[var(--bg-hover)]'
      }`}
      style={
        hasActiveReminder
          ? { boxShadow: 'inset 3px 0 0 rgb(217,83,79)' }
          : undefined
      }
    >
      {/* # */}
      <td className="pl-4 pr-2 py-3 w-12">
        <span className="text-[11px] font-mono text-[var(--text-dim)] tabular-nums">
          {index}
        </span>
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2.5">
          <AvatarProgress
            percent={paymentPercent}
            size={34}
            strokeWidth={2}
            hasActiveReminder={hasActiveReminder}
            onClick={() =>
              hasActiveReminder ? onAddReminder(lead) : onPaymentClick(lead)
            }
          />
          <div className="min-w-0">
            <Link
              href={`/admin/leads/${lead.id}`}
              className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-tight hover:text-[var(--accent-primary)] transition-colors block"
            >
              {name}
            </Link>
            {lead.operator && (
              <p className="text-[10px] text-[var(--text-dim)] truncate mt-0.5 flex items-center gap-1">
                <Users className="w-2.5 h-2.5 flex-shrink-0" />
                {lead.operator.fullName}
              </p>
            )}
          </div>
        </div>
      </td>
      <td className="px-3 py-3">
        <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] font-mono">
          <Phone className="w-3 h-3 text-[var(--text-dim)] flex-shrink-0" />
          {lead.phone}
        </span>
      </td>
      <td className="px-3 py-3">
        <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
          {iso ? (
            <FlagImage iso={iso} flagUrl={countryFlagUrl} size={16} />
          ) : country !== '—' ? (
            <Globe className="w-3.5 h-3.5 text-[var(--text-dim)]" />
          ) : null}
          <span className="truncate max-w-[120px]">{country}</span>
        </span>
      </td>
      <td className="px-3 py-3">
        <span className="text-[12px] text-[var(--text-secondary)] truncate block max-w-[120px]">
          {lead.targetJob || lead.job?.title || '—'}
        </span>
      </td>
      <td className="px-3 py-3 text-center">
        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-secondary)] border border-[var(--border-primary)]">
          {lead.age || '—'}
        </span>
      </td>
      <td className="px-3 py-3">
        <button
          onClick={() => onPaymentClick(lead)}
          className="group/pay inline-flex items-center gap-1.5 hover:opacity-80 transition-opacity"
          title={`To'lov: ${paymentPercent}%`}
        >
          <div className="relative w-9 h-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-primary)] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500"
              style={{
                width: `${Math.min(100, paymentPercent)}%`,
                backgroundColor:
                  paymentPercent >= 100
                    ? 'var(--econ-positive)'
                    : paymentPercent > 0
                      ? 'var(--econ-positive)'
                      : 'transparent',
              }}
            />
          </div>
          <span
            className="text-[11px] font-bold tabular-nums"
            style={{
              color:
                paymentPercent >= 100
                  ? 'var(--econ-positive)'
                  : paymentPercent > 0
                    ? 'var(--econ-positive)'
                    : 'var(--text-dim)',
            }}
          >
            {paymentPercent}%
          </span>
        </button>
      </td>
      <td className="px-3 py-3">
        {col && (
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
            style={{
              backgroundColor: col.color + '12',
              color: col.color,
              border: `1px solid ${col.color}25`,
            }}
          >
            <col.icon className="w-3 h-3" />
            {col.label}
          </span>
        )}
      </td>
      <td className="px-3 py-3">
        {hasActiveReminder ? (
          <button
            onClick={() => onAddReminder(lead)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--error-soft)] border border-[var(--error)]/40 text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors"
          >
            <AlarmClock className="w-3 h-3 animate-pulse" />
            <span className="text-[10px] font-bold whitespace-nowrap">
              {urgency.isPast ? 'O\u2019tdi!' : urgency.timeLabel}
            </span>
          </button>
        ) : lead.activeReminder ? (
          <span className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
            <CalendarClock className="w-3 h-3" />
            {formatDate(lead.activeReminder.reminderDate, 'dd.MM HH:mm')}
          </span>
        ) : (
          <button
            onClick={() => onAddReminder(lead)}
            className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--warning)] hover:bg-[var(--warning-soft)] opacity-0 group-hover:opacity-100 transition"
            title="Eslatma qo'shish"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </td>
      <td className="px-3 py-3">
        <span className="inline-flex items-center gap-1.5 text-[12px] text-[var(--text-muted)] whitespace-nowrap">
          <Calendar className="w-3 h-3 text-[var(--text-dim)] flex-shrink-0" />
          {formatDate(lead.createdAt)}
        </span>
      </td>
      <td className="px-3 py-3 text-center">
        {lead.userPanelId ? (
          <div
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-muted)] border border-[var(--accent-primary)]/40"
            title="Panel mavjud"
          >
            <Key className="w-3 h-3 text-[var(--accent-primary)]" />
            <span className="text-[10px] font-semibold text-[var(--accent-primary)]">
              Bor
            </span>
          </div>
        ) : (
          <span className="text-[11px] text-[var(--text-dim)]">—</span>
        )}
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center justify-center gap-0.5" ref={menuRef}>
          <Link
            href={`/admin/leads/${lead.id}`}
            className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition opacity-0 group-hover:opacity-100"
            title="Batafsil"
          >
            <Eye className="w-3.5 h-3.5" />
          </Link>
          <button
            onClick={() => onAddReminder(lead)}
            className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--warning)] hover:bg-[var(--warning-soft)] transition opacity-0 group-hover:opacity-100"
            title="Eslatma"
          >
            <CalendarClock className="w-3.5 h-3.5" />
          </button>
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(!showMenu);
              }}
              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition"
              aria-label="Amallar"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
            {showMenu && (
              <div
                className="absolute right-0 top-full mt-1 w-52 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] shadow-xl shadow-black/30 z-50 overflow-hidden"
                role="menu"
              >
                {menuView === 'main' ? (
                  <>
                    <div className="px-3 py-2 border-b border-[var(--border-primary)]">
                      <p className="text-[10px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                        Amallar
                      </p>
                    </div>
                    <div className="p-1">
                      <Link
                        href={`/admin/leads/${lead.id}`}
                        className="flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] transition-colors"
                        role="menuitem"
                        onClick={closeMenu}
                      >
                        <Eye className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                        Batafsil ko&apos;rish
                      </Link>
                      <button
                        onClick={() => setMenuView('decision')}
                        className="w-full flex items-center justify-between px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                        role="menuitem"
                      >
                        <span className="flex items-center gap-2.5">
                          <Scale className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                          Qaror qilish
                        </span>
                        <ChevronRightIcon className="w-3 h-3 text-[var(--text-dim)]" />
                      </button>
                      <button
                        onClick={() => {
                          onAddReminder(lead);
                          closeMenu();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--warning)] hover:bg-[var(--warning-soft)] text-[12px] text-left transition-colors"
                        role="menuitem"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        Eslatma qo&apos;shish
                      </button>
                      {lead.isAdminCreated && (
                        <>
                          <div className="mx-2 my-1 h-px bg-[var(--border-primary)]" />
                          <button
                            onClick={() => {
                              onEditManualLead?.(lead);
                              closeMenu();
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-[12px] text-left transition-colors"
                            role="menuitem"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Tahrirlash
                          </button>
                          <button
                            onClick={() => {
                              onDeleteManualLead?.(lead);
                              closeMenu();
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--econ-negative)] hover:bg-[var(--error-soft)] text-[12px] text-left transition-colors"
                            role="menuitem"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            O&apos;chirish
                          </button>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="px-3 py-2 border-b border-[var(--border-primary)] flex items-center gap-2">
                      <button
                        onClick={() => setMenuView('main')}
                        className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-dim)] hover:text-[var(--text-secondary)] transition-colors"
                        aria-label="Orqaga"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <p className="text-[10px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                        Qaror qilish
                      </p>
                    </div>
                    <div className="p-1">
                      {transitions.length > 0 && (
                        <>
                          <p className="px-2.5 pt-1 pb-0.5 text-[9px] font-bold text-[var(--text-dim)] uppercase tracking-wider flex items-center gap-1.5">
                            <ArrowRightLeft className="w-2.5 h-2.5" />
                            Statusni o&apos;zgartirish
                          </p>
                          {transitions.map((st) => {
                            const tc = allColumns.find((c) => c.id === st);
                            if (!tc) return null;
                            return (
                              <button
                                key={st}
                                onClick={() => {
                                  onStatusChange(lead, st);
                                  closeMenu();
                                }}
                                className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                                style={{ color: tc.color }}
                                role="menuitem"
                              >
                                <div
                                  className="w-2 h-2 rounded-full ring-2 ring-current/20"
                                  style={{ backgroundColor: tc.color }}
                                />
                                {tc.label}
                              </button>
                            );
                          })}
                        </>
                      )}
                      {isCompleted && !lead.userPanelId && (
                        <>
                          <div className="mx-2 my-1 h-px bg-[var(--border-primary)]" />
                          <button
                            onClick={() => {
                              onCreatePanel(lead);
                              closeMenu();
                            }}
                            className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-[12px] text-left transition-colors"
                            role="menuitem"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            User Panel yaratish
                          </button>
                        </>
                      )}
                      {isCompleted && lead.userPanelId && (
                        <>
                          <div className="mx-2 my-1 h-px bg-[var(--border-primary)]" />
                          <button
                            onClick={closeMenu}
                            className="w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px] text-left transition-colors"
                            role="menuitem"
                          >
                            <Bell className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                            Panelga xabar yuborish
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
});

export default function AdminLeadsPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const { user: currentUser } = useAuthStore();

  const [isLoading, setIsLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [tablePage, setTablePage] = useState(1);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<string>('');

  // Stage 6.5: hydrate list filters from the URL and mirror changes back.
  useEffect(() => {
    const u = readUrlFilters(['search', 'status', 'country', 'page', 'view'] as const);
    if (u.search) setSearchQuery(u.search);
    if (u.status) setSelectedStatuses(parseUrlList(u.status));
    if (u.country) setSelectedCountry(u.country);
    if (u.page) setTablePage(parseUrlPage(u.page));
    if (u.view === 'table' || u.view === 'kanban') setViewMode(u.view);
  }, []);
  useUrlFilters({
    search: searchQuery,
    status: selectedStatuses,
    country: selectedCountry,
    page: tablePage > 1 ? tablePage : '',
    view: viewMode === 'table' ? 'table' : '',
  });
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const countryDropdownRef = useRef<HTMLDivElement>(null);

  // Per-column pagination
  const [columnPages, setColumnPages] = useState<Record<string, number>>({});

  // Modals
  const [showActionModal, setShowActionModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [targetStatus, setTargetStatus] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rejectScreenshot, setRejectScreenshot] = useState<File | null>(null);
  const [paymentReturnReceipt, setPaymentReturnReceipt] = useState<File | null>(null);
  const [showUserPanelModal, setShowUserPanelModal] = useState(false);
  const [userPanelCredentials, setUserPanelCredentials] = useState<{
    login: string;
    password: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Payment percent modal
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentLead, setPaymentLead] = useState<Lead | null>(null);
  const [paymentInput, setPaymentInput] = useState('');
  const [isSavingPayment, setIsSavingPayment] = useState(false);

  // Drag-and-drop state
  const [draggedLead, setDraggedLead] = useState<Lead | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);

  // Kanban stages (sub-stages)
  const [kanbanStages, setKanbanStages] = useState<KanbanStage[]>([]);
  const [showStageModal, setShowStageModal] = useState(false);
  const [editingStage, setEditingStage] = useState<KanbanStage | null>(null);
  const [stageForm, setStageForm] = useState({
    name: '',
    color: 'var(--accent-primary)',
    icon: 'CircleDot',
    parentStatus: '',
  });
  const [isSavingStage, setIsSavingStage] = useState(false);

  // Reminder state
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderLead, setReminderLead] = useState<Lead | null>(null);
  const [reminderForm, setReminderForm] = useState({
    title: '',
    description: '',
    reminderDate: '',
  });
  const [isSavingReminder, setIsSavingReminder] = useState(false);
  const [leadReminders, setLeadReminders] = useState<
    Record<string, { id: string; title: string; reminderDate: string }>
  >({});

  // All countries from backend
  const [allCountries, setAllCountries] = useState<
    { id?: string; name: string; code: string; flagUrl: string | null }[]
  >([]);

  // Manual lead modal (admin o'zi yaratgan lead)
  const [showManualLeadModal, setShowManualLeadModal] = useState(false);
  const [editingManualLead, setEditingManualLead] = useState<Lead | null>(null);
  const [manualLeadForm, setManualLeadForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    birthDate: '',
    countryId: '',
    jobId: '',
    description: '',
    status: '',
  });
  const [isSavingManualLead, setIsSavingManualLead] = useState(false);
  const [allJobs, setAllJobs] = useState<
    { id: string; title: string; countryId: string }[]
  >([]);

  // Reminder urgency recomputes naturally on any user interaction
  // (filter, drag, modal open). The previous 30s setInterval froze the
  // kanban for 1-3s every 30s when 1000+ leads were on the board.
  const [tick] = useState(0);
  const COLUMNS = useMemo<ColumnDef[]>(() => {
    const result: ColumnDef[] = [];
    for (const sysCol of SYSTEM_COLUMNS) {
      result.push(sysCol);
      const subStages = kanbanStages
        .filter((s) => s.parentStatus === sysCol.id && s.isActive)
        .sort((a, b) => a.position - b.position);
      for (const stage of subStages) {
        result.push({
          id: `stage_${stage.slug}`,
          label: stage.name,
          color: stage.color,
          icon: ICON_MAP[stage.icon] || CircleDot,
          isSystem: false,
          parentStatus: stage.parentStatus,
          stageSlug: stage.slug,
        });
      }
    }
    return result;
  }, [kanbanStages]);
  const allowedTransitions = useMemo<Record<string, string[]>>(() => {
    const tr: Record<string, string[]> = {};

    const getColumnsForStatus = (status: string): string[] =>
      COLUMNS.filter((c) => c.id === status || c.parentStatus === status).map(
        (c) => c.id,
      );

    for (const col of COLUMNS) {
      if (col.isSystem) {
        const systemTargets = SYSTEM_TRANSITIONS[col.id] || [];
        const targets: string[] = [];
        // sub-stages of self (organize within same status)
        targets.push(
          ...COLUMNS.filter(
            (c) => !c.isSystem && c.parentStatus === col.id,
          ).map((c) => c.id),
        );
        // system targets + their sub-stages
        for (const t of systemTargets) targets.push(...getColumnsForStatus(t));
        tr[col.id] = targets;
      } else {
        const parentStatus = col.parentStatus!;
        const parentTransitions = SYSTEM_TRANSITIONS[parentStatus] || [];
        const targets: string[] = [parentStatus]; // can move back to parent
        // sibling sub-stages
        targets.push(
          ...COLUMNS.filter(
            (c) =>
              !c.isSystem && c.parentStatus === parentStatus && c.id !== col.id,
          ).map((c) => c.id),
        );
        // system targets of parent + their sub-stages
        for (const t of parentTransitions)
          targets.push(...getColumnsForStatus(t));
        tr[col.id] = targets;
      }
    }
    return tr;
  }, [COLUMNS]);

  const fetchLeads = useCallback(
    async (showRefreshIndicator = false) => {
      if (showRefreshIndicator) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const params: Record<string, string | number> = {
          page: 1,
          limit: 5000,
        };
        const response = await adminApi.getLeads(params);
        const responseData = response.data;
        setLeads(responseData.data || responseData || []);
      } catch (err) {
        console.error('Leads yuklashda xatolik:', err);
        toastRef.current.error('Lidlarni yuklashda xatolik yuz berdi');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const res = await adminApi.getCountries();
        const data = res.data?.data || res.data || [];
        setAllCountries(
          data
            .filter((c: any) => c.isActive !== false)
            .map((c: any) => ({
              id: c.id,
              name: c.name,
              code: c.code,
              flagUrl: c.flagUrl || null,
            })),
        );
      } catch (err) {
        console.error('Davlatlarni yuklashda xatolik:', err);
      }
    };
    fetchCountries();
  }, []);
  useEffect(() => {
    const fetchJobs = async () => {
      try {
        const res = await adminApi.getJobs();
        const data = res.data?.data || res.data || [];
        setAllJobs(
          data
            .filter((j: any) => j.isActive !== false)
            .map((j: any) => ({
              id: j.id,
              title: j.title,
              countryId: j.countryId || j.country_id || '',
            })),
        );
      } catch (err) {
        console.error('Ishlarni yuklashda xatolik:', err);
      }
    };
    fetchJobs();
  }, []);
  const fetchKanbanStages = useCallback(async () => {
    try {
      const res = await adminApi.getKanbanStages();
      setKanbanStages(res.data || []);
    } catch (err) {
      console.error('Kanban bosqichlarini yuklashda xatolik:', err);
    }
  }, []);

  useEffect(() => {
    fetchKanbanStages();
  }, [fetchKanbanStages]);
  const fetchReminders = useCallback(async () => {
    try {
      const res = await adminApi.getReminders();
      const reminders = res.data || [];
      const map: Record<
        string,
        { id: string; title: string; reminderDate: string }
      > = {};
      for (const r of reminders) {
        if (r.leadId && !r.isCompleted) {
          // Keep the earliest active reminder per lead
          if (
            !map[r.leadId] ||
            new Date(r.reminderDate) < new Date(map[r.leadId].reminderDate)
          ) {
            map[r.leadId] = {
              id: r.id,
              title: r.title,
              reminderDate: r.reminderDate,
            };
          }
        }
      }
      setLeadReminders(map);
    } catch (err) {
      console.error('Eslatmalarni yuklashda xatolik:', err);
    }
  }, []);

  useEffect(() => {
    fetchReminders();
    // Auto-refresh every 60s for new reminders
    const interval = setInterval(fetchReminders, 60000);
    return () => clearInterval(interval);
  }, [fetchReminders]);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target as Node)
      ) {
        setShowCountryDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  const enrichedLeads = useMemo(() => {
    return leads.map((l) => ({
      ...l,
      activeReminder: leadReminders[l.id] || null,
    }));
  }, [leads, leadReminders]);
  const toggleStatus = useCallback((statusId: string) => {
    setSelectedStatuses((prev) =>
      prev.includes(statusId)
        ? prev.filter((s) => s !== statusId)
        : [...prev, statusId],
    );
    setColumnPages({});
    setTablePage(1);
  }, []);

  const clearAllFilters = useCallback(() => {
    setSelectedStatuses([]);
    setSelectedCountry('');
    setSearchQuery('');
    setColumnPages({});
    setTablePage(1);
  }, []);
  const uniqueCountries = useMemo(() => {
    const map = new Map<
      string,
      { iso: string | null; flagUrl: string | null }
    >();
    // 1) Add all countries from backend API
    for (const c of allCountries) {
      const iso =
        c.code && c.code.length === 2
          ? c.code.toLowerCase()
          : getCountryIso(c.name, c.code);
      map.set(c.name, { iso, flagUrl: c.flagUrl });
    }
    // 2) Also add any countries from leads that aren't in the backend list
    for (const lead of enrichedLeads) {
      const name = (lead.targetCountry || lead.country?.name || '').trim();
      if (!name || map.has(name)) continue;
      const code = lead.country?.code;
      const iso =
        code && code.length === 2
          ? code.toLowerCase()
          : getCountryIso(name, code);
      const flagUrl = lead.country?.flagUrl || null;
      map.set(name, { iso, flagUrl });
    }
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, iso: data.iso, flagUrl: data.flagUrl }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [enrichedLeads, allCountries]);
  const filteredLeads = useMemo(() => {
    let result = enrichedLeads;
    if (selectedStatuses.length > 0) {
      result = result.filter((l) => selectedStatuses.includes(l.status));
    }
    if (selectedCountry) {
      result = result.filter((lead) => {
        const c = lead.targetCountry || lead.country?.name || '';
        return c.trim() === selectedCountry;
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((lead) => {
        const name = getDisplayName(lead).toLowerCase();
        const firstName = (lead.firstName || '').toLowerCase();
        const lastName = (lead.lastName || '').toLowerCase();
        const phone = (lead.phone || '').toLowerCase();
        const additionalPhone = (lead.additionalPhone || '').toLowerCase();
        const email = (lead.email || '').toLowerCase();
        const country = (
          lead.targetCountry ||
          lead.country?.name ||
          ''
        ).toLowerCase();
        const job = (lead.targetJob || lead.job?.title || '').toLowerCase();
        const operator = (
          lead.operator?.fullName ||
          `${lead.operator?.firstName || ''} ${lead.operator?.lastName || ''}`.trim() ||
          ''
        ).toLowerCase();
        return (
          name.includes(q) ||
          firstName.includes(q) ||
          lastName.includes(q) ||
          phone.includes(q) ||
          additionalPhone.includes(q) ||
          email.includes(q) ||
          country.includes(q) ||
          job.includes(q) ||
          operator.includes(q)
        );
      });
    }
    return result;
  }, [enrichedLeads, selectedStatuses, selectedCountry, searchQuery]);
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const col of COLUMNS) counts[col.id] = 0;
    for (const lead of leads) {
      if (lead.adminStage) {
        const customCol = COLUMNS.find((c) => c.stageSlug === lead.adminStage);
        if (customCol) counts[customCol.id]++;
        else if (counts[lead.status] !== undefined) counts[lead.status]++;
      } else {
        if (counts[lead.status] !== undefined) counts[lead.status]++;
      }
    }
    return counts;
  }, [leads, COLUMNS]);
  const columnLeadsMap = useMemo(() => {
    const map: Record<string, Lead[]> = {};
    for (const col of COLUMNS) map[col.id] = [];
    for (const lead of filteredLeads) {
      if (lead.adminStage) {
        const customCol = COLUMNS.find((c) => c.stageSlug === lead.adminStage);
        if (customCol) map[customCol.id]?.push(lead);
        else if (map[lead.status]) map[lead.status].push(lead);
      } else {
        if (map[lead.status]) map[lead.status].push(lead);
      }
    }
    // Sort: leads with urgent reminders (<= 1 hour) come first,
    // ordered by closest reminder time. Past reminders first.
    for (const colId of Object.keys(map)) {
      map[colId].sort((a, b) => {
        const urgA = getReminderUrgency(a.activeReminder);
        const urgB = getReminderUrgency(b.activeReminder);
        if (urgA.isUrgent && !urgB.isUrgent) return -1;
        if (!urgA.isUrgent && urgB.isUrgent) return 1;
        if (urgA.isUrgent && urgB.isUrgent) {
          // Both urgent — closest (or past) reminder first
          const dateA = new Date(a.activeReminder!.reminderDate).getTime();
          const dateB = new Date(b.activeReminder!.reminderDate).getTime();
          return dateA - dateB;
        }
        return 0; // preserve original order for non-urgent leads
      });
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredLeads, COLUMNS, tick]);

  const totalLeads = leads.length;
  const filteredCount = filteredLeads.length;
  const hasActiveFilters =
    selectedStatuses.length > 0 ||
    selectedCountry !== '' ||
    searchQuery.trim() !== '';
  const handleStatusChange = useCallback(
    async (lead: Lead, newStatus: string, desc?: string) => {
      setIsSubmitting(true);
      try {
        await adminApi.updateLeadStatus(lead.id, {
          status: newStatus,
          description: desc || `Status ${newStatus} ga o'zgartirildi`,
        });
        setLeads((prev) =>
          prev.map((l) => (l.id === lead.id ? { ...l, status: newStatus } : l)),
        );
        toastRef.current.success("Status muvaffaqiyatli o'zgartirildi");
      } catch (err) {
        console.error("Status o'zgartirishda xatolik:", err);
        toastRef.current.error("Status o'zgartirishda xatolik yuz berdi");
      } finally {
        setIsSubmitting(false);
      }
    },
    [],
  );

  const handleReject = useCallback(async () => {
    if (!selectedLead || !description) return;
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('status', LEAD_STATUSES.REJECT_BY_ADMIN);
      formData.append('description', description);
      if (rejectScreenshot) formData.append('rejectScreenshot', rejectScreenshot);
      if (paymentReturnReceipt) formData.append('paymentReturnReceipt', paymentReturnReceipt);
      await adminApi.updateLeadStatus(selectedLead.id, formData);
      setLeads((prev) =>
        prev.map((l) =>
          l.id === selectedLead.id
            ? { ...l, status: LEAD_STATUSES.REJECT_BY_ADMIN }
            : l,
        ),
      );
      toastRef.current.success('Lid rad etildi');
      closeModals();
    } catch (err) {
      console.error('Rad etishda xatolik:', err);
      toastRef.current.error('Rad etishda xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedLead, description, rejectScreenshot, paymentReturnReceipt]);

  const handleConfirm = useCallback(async () => {
    if (!selectedLead) return;
    if (targetStatus === LEAD_STATUSES.PAYMENT_RETURNED) {
      // files are optional
      setIsSubmitting(true);
      try {
        const formData = new FormData();
        formData.append('status', LEAD_STATUSES.PAYMENT_RETURNED);
        if (description) formData.append('description', description);
        if (rejectScreenshot) formData.append('rejectScreenshot', rejectScreenshot);
        if (paymentReturnReceipt) formData.append('paymentReturnReceipt', paymentReturnReceipt);
        await adminApi.updateLeadStatus(selectedLead.id, formData);
        setLeads((prev) =>
          prev.map((l) =>
            l.id === selectedLead.id
              ? { ...l, status: LEAD_STATUSES.PAYMENT_RETURNED }
              : l,
          ),
        );
        toastRef.current.success('Status yangilandi');
        closeModals();
      } catch (err) {
        console.error('Status yangilashda xatolik:', err);
        toastRef.current.error('Status yangilashda xatolik yuz berdi');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      await handleStatusChange(
        selectedLead,
        targetStatus || LEAD_STATUSES.SUCCESSFULLY,
        description,
      );
      closeModals();
    }
  }, [selectedLead, targetStatus, description, rejectScreenshot, paymentReturnReceipt, handleStatusChange]);

  const handleCreateUserPanel = useCallback(
    async (lead: Lead) => {
      setIsSubmitting(true);
      try {
        const response = await adminApi.createUserPanel({
          leadId: lead.id,
        });
        const panel = response.data?.userPanel || response.data;
        setUserPanelCredentials({
          login: panel.login || lead.firstName.toLowerCase(),
          password: panel.password || '',
        });
        setSelectedLead(lead);
        setShowUserPanelModal(true);
        toastRef.current.success('User Panel muvaffaqiyatli yaratildi');
        fetchLeads();
      } catch (err: unknown) {
        const error = err as { response?: { data?: { message?: string } } };
        toastRef.current.error(
          error.response?.data?.message || 'User Panel yaratishda xatolik',
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [fetchLeads],
  );

  const closeModals = () => {
    setShowActionModal(false);
    setShowStatusModal(false);
    setSelectedLead(null);
    setTargetStatus('');
    setDescription('');
    setRejectScreenshot(null);
    setPaymentReturnReceipt(null);
  };

  // Deposit & payment date states
  const [depositAmount, setDepositAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState('');

  const openPaymentModal = useCallback((lead: Lead) => {
    setPaymentLead(lead);
    setPaymentInput(String(lead.paymentPercent ?? 0));
    setShowPaymentModal(true);
  }, []);
  const openReminderModal = useCallback((lead: Lead) => {
    setReminderLead(lead);
    // Default date: tomorrow at 09:00
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    const isoLocal = new Date(
      tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 16);
    setReminderForm({ title: '', description: '', reminderDate: isoLocal });
    setShowReminderModal(true);
  }, []);

  const handleSaveReminder = useCallback(async () => {
    if (!reminderLead || !reminderForm.reminderDate) return;
    setIsSavingReminder(true);
    try {
      await adminApi.createReminder({
        title:
          reminderForm.title || `${getDisplayName(reminderLead)} — eslatma`,
        description: reminderForm.description,
        reminderDate: new Date(reminderForm.reminderDate).toISOString(),
        leadId: reminderLead.id,
      });
      toastRef.current.success("Eslatma qo'shildi");
      setShowReminderModal(false);
      setReminderLead(null);
      fetchReminders();
    } catch {
      toastRef.current.error("Eslatma qo'shishda xatolik");
    } finally {
      setIsSavingReminder(false);
    }
  }, [reminderLead, reminderForm, fetchReminders]);

  const handleConfirmReminder = useCallback(
    async (reminderId: string) => {
      try {
        await adminApi.completeReminder(reminderId);
        toastRef.current.success('Eslatma tasdiqlandi');
        fetchReminders();
      } catch {
        toastRef.current.error('Eslatmani tasdiqlashda xatolik');
      }
    },
    [fetchReminders],
  );

  const handleSavePayment = useCallback(async () => {
    if (!paymentLead) return;
    const val = Math.max(0, Math.min(100, parseInt(paymentInput) || 0));
    setIsSavingPayment(true);
    try {
      await adminApi.updatePaymentPercent(paymentLead.id, {
        paymentPercent: val,
        depositAmount: depositAmount ? parseFloat(depositAmount) : undefined,
        paymentDate: paymentDate || undefined,
      });
      setLeads((prev) =>
        prev.map((l) =>
          l.id === paymentLead.id
            ? {
                ...l,
                paymentPercent: val,
                paymentAmount: depositAmount ? parseFloat(depositAmount) : l.paymentAmount,
                paymentReceivedAt: paymentDate || l.paymentReceivedAt,
              }
            : l,
        ),
      );
      toastRef.current.success(`To'lov foizi ${val}% ga yangilandi`);
      setShowPaymentModal(false);
      setPaymentLead(null);
    } catch {
      toastRef.current.error("To'lov foizini yangilashda xatolik");
    } finally {
      setIsSavingPayment(false);
    }
  }, [paymentLead, paymentInput, depositAmount, paymentDate]);
  const openCreateManualLead = useCallback(() => {
    setEditingManualLead(null);
    setManualLeadForm({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      birthDate: '',
      countryId: '',
      jobId: '',
      description: '',
      status: '',
    });
    setShowManualLeadModal(true);
  }, []);

  const openEditManualLead = useCallback((lead: Lead) => {
    setEditingManualLead(lead);
    setManualLeadForm({
      firstName: lead.firstName || '',
      lastName: lead.lastName || '',
      phone: lead.phone || '',
      email: lead.email || '',
      birthDate: lead.birthDate ? lead.birthDate.split('T')[0] : '',
      countryId: lead.countryId || '',
      jobId: lead.jobId || '',
      description: lead.description || '',
      status: lead.status || '',
    });
    setShowManualLeadModal(true);
  }, []);

  const handleSaveManualLead = useCallback(async () => {
    if (
      !manualLeadForm.firstName.trim() ||
      !manualLeadForm.lastName.trim() ||
      !manualLeadForm.phone.trim()
    ) {
      toastRef.current.error('Ism, familiya va telefon majburiy');
      return;
    }

    setIsSavingManualLead(true);
    try {
      const payload: Record<string, any> = {
        firstName: manualLeadForm.firstName.trim(),
        lastName: manualLeadForm.lastName.trim(),
        phone: manualLeadForm.phone.trim(),
      };

      if (manualLeadForm.email) payload.email = manualLeadForm.email.trim();
      if (manualLeadForm.birthDate)
        payload.birthDate = manualLeadForm.birthDate;
      if (manualLeadForm.countryId)
        payload.countryId = manualLeadForm.countryId;
      if (manualLeadForm.jobId) payload.jobId = manualLeadForm.jobId;
      if (manualLeadForm.description)
        payload.description = manualLeadForm.description.trim();

      if (editingManualLead) {
        // Update
        if (
          manualLeadForm.status &&
          manualLeadForm.status !== editingManualLead.status
        ) {
          payload.status = manualLeadForm.status;
        }
        await adminApi.updateManualLead(editingManualLead.id, payload);
        toastRef.current.success('Lead muvaffaqiyatli yangilandi');
      } else {
        // Create
        await adminApi.createManualLead(payload);
        toastRef.current.success('Lead muvaffaqiyatli yaratildi');
      }

      setShowManualLeadModal(false);
      setEditingManualLead(null);
      fetchLeads(true);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toastRef.current.error(
        error.response?.data?.message ||
          (editingManualLead
            ? 'Leadni yangilashda xatolik'
            : 'Lead yaratishda xatolik'),
      );
    } finally {
      setIsSavingManualLead(false);
    }
  }, [manualLeadForm, editingManualLead, fetchLeads]);

  const handleDeleteManualLead = useCallback(
    async (lead: Lead) => {
      const ok = await confirm({
        title: 'Leadni o\'chirish',
        message: `${lead.firstName} ${lead.lastName} leadni o'chirmoqchimisiz?`,
        confirmText: "O'chirish",
      });
      if (!ok) return;
      try {
        await adminApi.deleteManualLead(lead.id);
        toastRef.current.success("Lead o'chirildi");
        fetchLeads(true);
      } catch {
        toastRef.current.error("Lead o'chirishda xatolik");
      }
    },
    [fetchLeads],
  );

  // Filtered jobs by selected country
  const filteredJobs = useMemo(() => {
    if (!manualLeadForm.countryId) return allJobs;
    return allJobs.filter((j) => j.countryId === manualLeadForm.countryId);
  }, [manualLeadForm.countryId, allJobs]);
  const handleExportExcel = useCallback(async () => {
    const leadsToExport = filteredLeads;
    if (leadsToExport.length === 0) {
      toastRef.current.error('Eksport qilish uchun lid topilmadi');
      return;
    }

    const STATUS_LABELS: Record<string, string> = {};
    for (const col of COLUMNS) {
      STATUS_LABELS[col.id] = col.label;
      if (col.stageSlug) STATUS_LABELS[col.stageSlug] = col.label;
    }

    const data = leadsToExport.map((lead, idx) => {
      const col = lead.adminStage
        ? COLUMNS.find((c) => c.stageSlug === lead.adminStage) ||
          COLUMNS.find((c) => c.id === lead.status)
        : COLUMNS.find((c) => c.id === lead.status);

      return {
        '#': idx + 1,
        Ism: getDisplayName(lead),
        Telefon: lead.phone || '',
        Davlat: lead.targetCountry || lead.country?.name || '',
        Kasb: lead.targetJob || lead.job?.title || '',
        Yosh: lead.age || '',
        Operator: lead.operator?.fullName || '',
        "To'lov (%)": lead.paymentPercent ?? 0,
        Status: col?.label || lead.status || '',
        Eslatma: lead.activeReminder
          ? `${lead.activeReminder.title || 'Eslatma'} — ${new Date(lead.activeReminder.reminderDate).toLocaleString('uz-UZ')}`
          : '',
        Panel: lead.userPanelId ? 'Bor' : "Yo'q",
        'Yaratilgan sana': lead.createdAt
          ? new Date(lead.createdAt).toLocaleDateString('uz-UZ')
          : '',
      };
    });

    const ExcelJS = await loadExcelJS();
    const saveAs = await loadFileSaver();

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Lidlar');

    // Add header row
    const headers = Object.keys(data[0]);
    worksheet.addRow(headers);

    // Add data rows
    data.forEach((row) => {
      worksheet.addRow(Object.values(row));
    });

    // Set column widths
    worksheet.columns = [
      { width: 5 }, // #
      { width: 22 }, // Ism
      { width: 16 }, // Telefon
      { width: 16 }, // Davlat
      { width: 18 }, // Kasb
      { width: 6 }, // Yosh
      { width: 20 }, // Operator
      { width: 10 }, // To'lov
      { width: 20 }, // Status
      { width: 30 }, // Eslatma
      { width: 8 }, // Panel
      { width: 14 }, // Sana
    ];

    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const fileName = `Lidlar_${dateStr}.xlsx`;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    saveAs(blob, fileName);

    toastRef.current.success(`${leadsToExport.length} ta lid eksport qilindi`);
  }, [filteredLeads, COLUMNS]);
  const handleDragStart = useCallback((e: React.DragEvent, lead: Lead) => {
    setDraggedLead(lead);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        id: lead.id,
        status: lead.status,
        adminStage: lead.adminStage,
      }),
    );
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggedLead(null);
    setDragOverColumn(null);
  }, []);

  const handleColumnDragOver = useCallback(
    (e: React.DragEvent, isValid: boolean) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = isValid ? 'move' : 'none';
    },
    [],
  );

  /** Move lead to a custom sub-stage */
  const handleStageChange = useCallback(
    async (lead: Lead, stageSlug: string | null, parentStatus: string) => {
      try {
        await adminApi.updateLeadStage(lead.id, stageSlug);
        setLeads((prev) =>
          prev.map((l) =>
            l.id === lead.id
              ? { ...l, adminStage: stageSlug, status: parentStatus }
              : l,
          ),
        );
        toastRef.current.success("Lid bosqichi o'zgartirildi");
      } catch (err) {
        console.error("Bosqich o'zgartirishda xatolik:", err);
        toastRef.current.error("Bosqich o'zgartirishda xatolik yuz berdi");
      }
    },
    [],
  );

  const handleColumnDrop = useCallback(
    async (e: React.DragEvent, targetColumnId: string) => {
      e.preventDefault();
      setDragOverColumn(null);
      setDraggedLead(null);

      let dragData: { id: string; status: string; adminStage?: string | null };
      try {
        dragData = JSON.parse(e.dataTransfer.getData('application/json'));
      } catch {
        return;
      }

      const lead = leads.find((l) => l.id === dragData.id);
      if (!lead) return;

      // Determine current column id for this lead
      const currentColId = lead.adminStage
        ? COLUMNS.find((c) => c.stageSlug === lead.adminStage)?.id ||
          lead.status
        : lead.status;

      const validTargets = allowedTransitions[currentColId] || [];
      if (
        !validTargets.includes(targetColumnId) ||
        currentColId === targetColumnId
      )
        return;

      const targetCol = COLUMNS.find((c) => c.id === targetColumnId);
      if (!targetCol) return;

      if (targetColumnId === 'reject_by_admin' || targetColumnId === 'payment_returned') {
        setSelectedLead(lead);
        setTargetStatus(targetColumnId);
        setShowStatusModal(true);
      } else if (targetCol.isSystem) {
        // Moving to a system column
        if (lead.adminStage) {
          // Clear sub-stage first, then change status
          await handleStageChange(lead, null, targetCol.id);
          if (lead.status !== targetCol.id) {
            await handleStatusChange(lead, targetCol.id);
          }
        } else {
          await handleStatusChange(lead, targetCol.id);
        }
      } else {
        // Moving to a custom sub-stage
        await handleStageChange(
          lead,
          targetCol.stageSlug!,
          targetCol.parentStatus!,
        );
      }
    },
    [leads, handleStatusChange, handleStageChange, allowedTransitions, COLUMNS],
  );

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toastRef.current.success('Nusxalandi!');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const setColumnPage = useCallback((colId: string, page: number) => {
    setColumnPages((prev) => ({ ...prev, [colId]: page }));
  }, []);
  if (isLoading) {
    return (
      <div className="space-y-4">
        <Breadcrumb
          items={[{ label: 'Admin', href: '/admin' }, { label: 'Lidlar' }]}
        />
        <LeadsSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'Lidlar' }]}
      />
      <div
        className="relative overflow-x-clip rounded-2xl border border-[var(--border-primary)]"
        style={{
          background: 'var(--bg-card)',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02] pointer-events-none overflow-hidden" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.03] to-[var(--accent-primary)]/[0.01] pointer-events-none overflow-hidden" />

        <div className="relative px-5 py-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40">
                <Users className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                    Lidlar
                  </h1>
                  <div
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold tabular-nums"
                    style={{
                      background: 'var(--accent-muted)',
                      color: 'var(--accent-primary)',
                    }}
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-[var(--success-soft)] animate-pulse" />
                    {hasActiveFilters ? (
                      <>
                        {filteredCount}
                        <span className="font-normal opacity-60">
                          / {totalLeads}
                        </span>
                      </>
                    ) : (
                      totalLeads
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-dim)] mt-0.5 font-medium">
                  {hasActiveFilters
                    ? 'Filtrlangan natijalar'
                    : "Barcha lidlar ro'yxati"}
                </p>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
              <div className="hidden lg:flex items-center gap-2">
                {SYSTEM_COLUMNS.slice(0, 7).map((col) => {
                  const count = statusCounts[col.id] || 0;
                  const ColIcon = col.icon;
                  return (
                    <div
                      key={col.id}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold tabular-nums border transition-colors cursor-default"
                      style={{
                        backgroundColor: col.color + '0a',
                        borderColor: col.color + '20',
                        color: col.color,
                      }}
                      title={col.label}
                    >
                      <ColIcon className="w-3 h-3 opacity-70" />
                      {count}
                    </div>
                  );
                })}
              </div>
              <div className="hidden lg:block w-px h-7 bg-[var(--border-primary)]" />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchLeads(true)}
                disabled={isRefreshing}
                className="text-[var(--text-secondary)] h-8 text-xs border-[var(--border-primary)]"
                aria-label="Yangilash"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                Yangilash
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={openCreateManualLead}
                className="text-[var(--accent-primary)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] h-8 text-xs border-[var(--accent-primary)]/40 hover:border-[var(--accent-primary)]/40"
                aria-label="Lead yaratish"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Lead yaratish
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleExportExcel()}
                className="text-[var(--econ-positive)] hover:text-[var(--econ-positive)] hover:bg-[var(--success-soft)] h-8 text-xs border-[var(--success)]/40 hover:border-[var(--success)]/40"
                aria-label="Excelga eksport"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Excel
              </Button>
              <div className="flex items-center gap-0.5 p-0.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg">
                <button
                  onClick={() => {
                    setViewMode('kanban');
                    setSelectedStatuses([]);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                    viewMode === 'kanban'
                      ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                  aria-label="Kanban ko'rinish"
                >
                  <LayoutGrid className="w-3 h-3" />
                  Kanban
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                    viewMode === 'table'
                      ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                  aria-label="Jadval ko'rinish"
                >
                  <List className="w-3 h-3" />
                  Jadval
                </button>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setTablePage(1);
                  setColumnPages({});
                }}
                placeholder="Ism, telefon, email, davlat, kasb bo'yicha qidirish..."
                aria-label="Qidirish"
                className="w-full pl-9 pr-8 py-[7px] bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-[12px] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setTablePage(1);
                    setColumnPages({});
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--text-secondary)] transition-colors"
                  aria-label="Qidiruvni tozalash"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="relative" ref={countryDropdownRef}>
              <button
                onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                className={`flex items-center gap-2 pl-2.5 pr-2 py-[7px] bg-[var(--bg-surface)] border rounded-lg text-[12px] transition cursor-pointer min-w-[150px] ${
                  selectedCountry
                    ? 'border-[var(--accent-primary)]/40 ring-1 ring-[var(--accent-primary)]/40'
                    : 'border-[var(--border-primary)] hover:border-[var(--border-hover)]'
                }`}
              >
                {selectedCountry ? (
                  <>
                    {(() => {
                      const found = uniqueCountries.find(
                        (c) => c.name === selectedCountry,
                      );
                      return found?.iso ? (
                        <FlagImage
                          iso={found.iso}
                          flagUrl={found.flagUrl}
                          size={16}
                        />
                      ) : (
                        <Globe className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                      );
                    })()}
                    <span className="text-[var(--text-primary)] truncate flex-1 text-left">
                      {selectedCountry}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCountry('');
                        setTablePage(1);
                        setColumnPages({});
                        setShowCountryDropdown(false);
                      }}
                      className="p-0.5 rounded hover:bg-[var(--bg-hover)] text-[var(--text-dim)] hover:text-[var(--text-secondary)]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </>
                ) : (
                  <>
                    <Globe className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                    <span className="text-[var(--text-dim)] flex-1 text-left">
                      Barcha davlatlar
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                  </>
                )}
              </button>
              {showCountryDropdown && (
                <div
                  className="absolute top-full left-0 mt-1 w-56 max-h-64 overflow-y-auto rounded-xl border border-[var(--border-primary)] z-50 py-1"
                  style={{
                    background: 'var(--bg-card)',
                    boxShadow: 'var(--shadow-lg)',
                  }}
                >
                  <button
                    onClick={() => {
                      setSelectedCountry('');
                      setTablePage(1);
                      setColumnPages({});
                      setShowCountryDropdown(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-left transition-colors ${
                      !selectedCountry
                        ? 'bg-[var(--accent-muted)] text-[var(--accent)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <Globe className="w-4 h-4 flex-shrink-0" />
                    <span>Barcha davlatlar</span>
                  </button>
                  {uniqueCountries.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => {
                        setSelectedCountry(c.name);
                        setTablePage(1);
                        setColumnPages({});
                        setShowCountryDropdown(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-[12px] text-left transition-colors ${
                        selectedCountry === c.name
                          ? 'bg-[var(--accent-muted)] text-[var(--accent)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {c.iso ? (
                        <FlagImage iso={c.iso} flagUrl={c.flagUrl} size={18} />
                      ) : (
                        <Globe className="w-4 h-4 flex-shrink-0 text-[var(--text-dim)]" />
                      )}
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {viewMode === 'table' && (
              <>
                <div className="w-1 h-1 rounded-full bg-[var(--border-hover)]" />
                <div className="flex items-center gap-1.5 flex-wrap">
              <div className="flex items-center gap-1 mr-0.5">
                <Filter className="w-3 h-3 text-[var(--text-dim)]" />
                <span className="text-[9px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                  Filter
                </span>
              </div>
              {SYSTEM_COLUMNS.map((col) => {
                const isActive = selectedStatuses.includes(col.id);
                const count = statusCounts[col.id] || 0;
                const ColIcon = col.icon;
                return (
                  <button
                    key={col.id}
                    onClick={() => toggleStatus(col.id)}
                    className={`inline-flex items-center gap-1 px-2 py-[4px] rounded-md text-[10px] font-semibold transition border ${
                      isActive
                        ? 'shadow-sm'
                        : 'border-transparent bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
                    }`}
                    style={
                      isActive
                        ? {
                            backgroundColor: col.color + '18',
                            borderColor: col.color + '40',
                            color: col.color,
                          }
                        : undefined
                    }
                  >
                    <ColIcon className="w-2.5 h-2.5" />
                    {col.label}
                    <span
                      className="text-[9px] tabular-nums px-0.5 rounded"
                      style={
                        isActive
                          ? { backgroundColor: col.color + '20', opacity: 0.8 }
                          : { opacity: 0.5 }
                      }
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
              {hasActiveFilters && (
                <button
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-0.5 px-2 py-[4px] rounded-md text-[10px] font-semibold text-[var(--text-muted)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] border border-transparent hover:border-[var(--error)]/40 transition"
                >
                  <X className="w-2.5 h-2.5" />
                  Tozalash
                </button>
              )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {viewMode === 'kanban' ? (
        <div
          className="grid gap-2.5 overflow-x-auto kanban-scroll pb-2"
          style={{
            gridTemplateColumns: `repeat(${COLUMNS.length}, 260px)`,
            minHeight: 'calc(100vh - 280px)',
          }}
        >
          {COLUMNS.map((column) => {
            const all = columnLeadsMap[column.id] || [];
            const page = columnPages[column.id] || 1;
            const start = (page - 1) * ITEMS_PER_PAGE;
            const paginated = all.slice(start, start + ITEMS_PER_PAGE);
            const ColIcon = column.icon;

            // Drag target logic
            const dragSourceColId = draggedLead
              ? draggedLead.adminStage
                ? COLUMNS.find((c) => c.stageSlug === draggedLead.adminStage)
                    ?.id || draggedLead.status
                : draggedLead.status
              : null;
            const isValidTarget =
              draggedLead && dragSourceColId
                ? (allowedTransitions[dragSourceColId] || []).includes(
                    column.id,
                  ) && dragSourceColId !== column.id
                : false;
            const isDragSource = dragSourceColId === column.id;
            const isHovering = dragOverColumn === column.id && isValidTarget;

            return (
              <div
                key={column.id}
                onDragOver={(e) => handleColumnDragOver(e, isValidTarget)}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragOverColumn(column.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverColumn((prev) =>
                      prev === column.id ? null : prev,
                    );
                  }
                }}
                onDrop={(e) => handleColumnDrop(e, column.id)}
                className={`group/col flex flex-col rounded-xl overflow-hidden bg-[var(--bg-surface)] transition duration-300 ease-out ${
                  isHovering
                    ? 'scale-[1.02] z-10'
                    : draggedLead && !isValidTarget && !isDragSource
                      ? 'opacity-40 scale-[0.98]'
                      : draggedLead && isDragSource
                        ? 'opacity-60'
                        : ''
                }`}
                style={{
                  border: isHovering
                    ? `2px solid ${column.color}`
                    : isValidTarget && draggedLead
                      ? `2px dashed ${column.color}60`
                      : '1px solid var(--border-primary)',
                  boxShadow: isHovering
                    ? `0 0 24px ${column.color}25, 0 8px 32px rgba(0,0,0,0.15)`
                    : isValidTarget && draggedLead
                      ? `0 0 12px ${column.color}10`
                      : 'none',
                }}
              >
                <div className="px-3 py-2.5 flex-shrink-0 border-b border-[var(--border-primary)]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: column.color + '15' }}
                      >
                        <ColIcon
                          className="w-3 h-3"
                          style={{ color: column.color }}
                        />
                      </div>
                      <h2 className="text-[11px] font-semibold text-[var(--text-primary)] leading-tight truncate">
                        {column.label}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums"
                        style={{
                          backgroundColor: column.color + '12',
                          color: column.color,
                        }}
                      >
                        {all.length}
                      </span>
                      {/* "+" button on system columns to add sub-stage */}
                      {column.isSystem && (
                        <button
                          onClick={() => {
                            setEditingStage(null);
                            setStageForm({
                              name: '',
                              color: column.color,
                              icon: 'CircleDot',
                              parentStatus: column.id,
                            });
                            setShowStageModal(true);
                          }}
                          className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition"
                          title="Sub-bosqich qo'shish"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      )}
                      {!column.isSystem && column.stageSlug && column.stageSlug !== 'tolov-qaytarildi' && (() => {
                        const stage = kanbanStages.find(
                          (s) => s.slug === column.stageSlug,
                        );
                        // B2: faqat o'z bosqichimizni tahrirlash/o'chirish mumkin
                        const canManage =
                          !!stage &&
                          (!stage.createdById ||
                            stage.createdById === currentUser?.id);
                        if (!stage || !canManage) return null;
                        return (
                        <div className="flex items-center gap-0.5">
                          <button
                            onClick={() => {
                              setEditingStage(stage);
                              setStageForm({
                                name: stage.name,
                                color: stage.color,
                                icon: stage.icon,
                                parentStatus: stage.parentStatus,
                              });
                              setShowStageModal(true);
                            }}
                            className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                            title="Tahrirlash"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                          <button
                            onClick={async () => {
                              if (
                                await confirm({
                                  title: 'Bosqichni o\'chirish',
                                  message: `"${stage.name}" bosqichini o'chirmoqchimisiz?`,
                                  confirmText: "O'chirish",
                                })
                              ) {
                                try {
                                  await adminApi.deleteKanbanStage(stage.id);
                                  toastRef.current.success(
                                    "Bosqich o'chirildi",
                                  );
                                  fetchKanbanStages();
                                  fetchLeads(true);
                                } catch {
                                  toastRef.current.error(
                                    "Bosqichni o'chirishda xatolik",
                                  );
                                }
                              }
                            }}
                            className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition"
                            title="O'chirish"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        );
                      })()}
                    </div>
                  </div>
                  <div className="mt-2 h-[2px] rounded-full bg-[var(--bg-primary)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{
                        width: `${totalLeads > 0 ? (all.length / totalLeads) * 100 : 0}%`,
                        backgroundColor: column.color,
                      }}
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-1.5 space-y-1.5 kanban-scroll">
                  {isHovering && (
                    <div
                      className="flex items-center justify-center py-3 mb-1 rounded-lg border-2 border-dashed transition duration-300"
                      style={{
                        borderColor: column.color + '50',
                        backgroundColor: column.color + '08',
                      }}
                    >
                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: column.color }}
                      >
                        Shu yerga tashlang
                      </span>
                    </div>
                  )}
                  {paginated.length === 0 && !isHovering ? (
                    <div className="flex items-center justify-center py-10">
                      <p className="text-[11px] text-[var(--text-dim)]">
                        Lid topilmadi
                      </p>
                    </div>
                  ) : (
                    paginated.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        column={column}
                        allColumns={COLUMNS}
                        allowedTransitions={allowedTransitions}
                        isDragging={draggedLead?.id === lead.id}
                        onDragStartCard={handleDragStart}
                        onDragEndCard={handleDragEnd}
                        onAction={(l) => {
                          setSelectedLead(l);
                          setShowActionModal(true);
                        }}
                        onCreatePanel={handleCreateUserPanel}
                        onStatusChange={(l, status) => {
                          const col = COLUMNS.find((c) => c.id === status);
                          if (status === 'reject_by_admin' || status === 'payment_returned') {
                            setSelectedLead(l);
                            setTargetStatus(status);
                            setShowStatusModal(true);
                          } else if (col && !col.isSystem) {
                            handleStageChange(
                              l,
                              col.stageSlug!,
                              col.parentStatus!,
                            );
                          } else {
                            if (l.adminStage) {
                              handleStageChange(l, null, status);
                            }
                            handleStatusChange(l, status);
                          }
                        }}
                        onPaymentClick={openPaymentModal}
                        onAddReminder={openReminderModal}
                        onEditManualLead={openEditManualLead}
                        onDeleteManualLead={handleDeleteManualLead}
                        tick={tick}
                      />
                    ))
                  )}
                </div>
                <ColumnPagination
                  total={all.length}
                  page={page}
                  setPage={(p) => setColumnPage(column.id, p)}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden shadow-sm">
          <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-primary)] bg-[var(--bg-surface)]">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-sm">
                  <List className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-[var(--text-primary)] leading-none">
                    Jadval ko&apos;rinishi
                  </p>
                  <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                    {filteredLeads.length} ta lid
                    {hasActiveFilters ? ' (filtrlangan)' : ''}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleExportExcel()}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--success-soft)] border border-[var(--success)]/40 text-[var(--econ-positive)] hover:bg-[var(--success-soft)] hover:border-[var(--success)]/40 text-[12px] font-semibold transition hover:shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Excelga eksport
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr
                  className="border-b-2 border-[var(--border-primary)]"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <th className="text-left pl-4 pr-2 py-3 w-12">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Hash className="w-3 h-3" />
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Users className="w-3 h-3" />
                      Ism
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Phone className="w-3 h-3" />
                      Telefon
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Globe className="w-3 h-3" />
                      Davlat
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Briefcase className="w-3 h-3" />
                      Kasb
                    </span>
                  </th>
                  <th className="text-center px-3 py-3">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      Yosh
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Percent className="w-3 h-3" />
                      To&apos;lov
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <ArrowUpDown className="w-3 h-3" />
                      Status
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <AlarmClock className="w-3 h-3" />
                      Eslatma
                    </span>
                  </th>
                  <th className="text-left px-3 py-3">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Calendar className="w-3 h-3" />
                      Sana
                    </span>
                  </th>
                  <th className="text-center px-3 py-3">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      <Key className="w-3 h-3" />
                      Panel
                    </span>
                  </th>
                  <th className="text-center px-3 py-3">
                    <span className="text-[10px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                      Amallar
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const tableStart = (tablePage - 1) * TABLE_ITEMS_PER_PAGE;
                  const tableLeads = filteredLeads.slice(
                    tableStart,
                    tableStart + TABLE_ITEMS_PER_PAGE,
                  );
                  if (tableLeads.length === 0) {
                    return (
                      <tr>
                        <td colSpan={12} className="px-4 py-20 text-center">
                          <div className="flex flex-col items-center gap-3">
                            <div className="w-14 h-14 rounded-2xl bg-[var(--bg-surface)] flex items-center justify-center border border-[var(--border-primary)]">
                              <Users className="w-7 h-7 text-[var(--text-dim)]" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-[var(--text-muted)]">
                                Lid topilmadi
                              </p>
                              <p className="text-xs text-[var(--text-dim)] mt-0.5">
                                Qidiruv yoki filtrlarni o&apos;zgartirib
                                ko&apos;ring
                              </p>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                  return tableLeads.map((lead, idx) => {
                    const col = lead.adminStage
                      ? COLUMNS.find((c) => c.stageSlug === lead.adminStage) ||
                        COLUMNS.find((c) => c.id === lead.status)
                      : COLUMNS.find((c) => c.id === lead.status);
                    const name = getDisplayName(lead);
                    const country =
                      lead.targetCountry || lead.country?.name || '—';
                    const countryCode = lead.country?.code;
                    const countryFlagUrl = lead.country?.flagUrl || null;
                    const currentColId = lead.adminStage
                      ? COLUMNS.find((c) => c.stageSlug === lead.adminStage)
                          ?.id || lead.status
                      : lead.status;
                    const transitions = allowedTransitions[currentColId] || [];

                    return (
                      <TableRow
                        key={lead.id}
                        lead={lead}
                        index={tableStart + idx + 1}
                        name={name}
                        country={country}
                        countryCode={countryCode}
                        countryFlagUrl={countryFlagUrl}
                        col={col}
                        transitions={transitions}
                        allColumns={COLUMNS}
                        onAction={(l) => {
                          setSelectedLead(l);
                          setShowActionModal(true);
                        }}
                        onCreatePanel={handleCreateUserPanel}
                        onStatusChange={(l, status) => {
                          if (status === 'reject_by_admin' || status === 'payment_returned') {
                            setSelectedLead(l);
                            setTargetStatus(status);
                            setShowStatusModal(true);
                          } else {
                            handleStatusChange(l, status);
                          }
                        }}
                        onPaymentClick={openPaymentModal}
                        onAddReminder={openReminderModal}
                        onEditManualLead={openEditManualLead}
                        onDeleteManualLead={handleDeleteManualLead}
                        tick={tick}
                      />
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
          {filteredLeads.length > TABLE_ITEMS_PER_PAGE && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-primary)] bg-[var(--bg-surface)]">
              <div className="flex items-center gap-3">
                <p className="text-[12px] text-[var(--text-muted)]">
                  Ko&apos;rsatilmoqda{' '}
                  <span className="font-bold text-[var(--text-primary)]">
                    {Math.min(
                      (tablePage - 1) * TABLE_ITEMS_PER_PAGE + 1,
                      filteredLeads.length,
                    )}
                    –
                    {Math.min(
                      tablePage * TABLE_ITEMS_PER_PAGE,
                      filteredLeads.length,
                    )}
                  </span>{' '}
                  /{' '}
                  <span className="font-semibold">{filteredLeads.length}</span>{' '}
                  ta lid
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setTablePage(1)}
                  disabled={tablePage <= 1}
                  className="px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition"
                >
                  Birinchi
                </button>
                <button
                  onClick={() => setTablePage(Math.max(1, tablePage - 1))}
                  disabled={tablePage <= 1}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition"
                  aria-label="Oldingi sahifa"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from(
                  {
                    length: Math.ceil(
                      filteredLeads.length / TABLE_ITEMS_PER_PAGE,
                    ),
                  },
                  (_, i) => i + 1,
                )
                  .filter((p) => {
                    const total = Math.ceil(
                      filteredLeads.length / TABLE_ITEMS_PER_PAGE,
                    );
                    if (total <= 7) return true;
                    if (p === 1 || p === total) return true;
                    if (Math.abs(p - tablePage) <= 1) return true;
                    return false;
                  })
                  .map((p, idx, arr) => {
                    const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                    return (
                      <span key={p} className="flex items-center">
                        {showEllipsis && (
                          <span className="px-1 text-[var(--text-dim)] text-xs select-none">
                            …
                          </span>
                        )}
                        <button
                          onClick={() => setTablePage(p)}
                          className={`min-w-[32px] h-8 rounded-lg text-xs font-semibold transition ${
                            tablePage === p
                              ? 'bg-gradient-to-b from-[var(--accent-primary)] to-[var(--accent-primary)] text-white shadow-md '
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {p}
                        </button>
                      </span>
                    );
                  })}
                <button
                  onClick={() =>
                    setTablePage(
                      Math.min(
                        Math.ceil(filteredLeads.length / TABLE_ITEMS_PER_PAGE),
                        tablePage + 1,
                      ),
                    )
                  }
                  disabled={
                    tablePage >=
                    Math.ceil(filteredLeads.length / TABLE_ITEMS_PER_PAGE)
                  }
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition"
                  aria-label="Keyingi sahifa"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() =>
                    setTablePage(
                      Math.ceil(filteredLeads.length / TABLE_ITEMS_PER_PAGE),
                    )
                  }
                  disabled={
                    tablePage >=
                    Math.ceil(filteredLeads.length / TABLE_ITEMS_PER_PAGE)
                  }
                  className="px-2 py-1 rounded-lg text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition"
                >
                  Oxirgi
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      <Modal
        isOpen={showActionModal}
        onClose={closeModals}
        title="Lid bo'yicha qaror"
      >
        <div className="space-y-5">
          {selectedLead && (
            <>
              <div className="flex items-center gap-4 p-4 bg-[var(--bg-surface)] rounded-xl">
                <div className="w-11 h-11 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-center overflow-hidden shadow-sm">
                  <img
                    src={DEFAULT_AVATAR}
                    alt="Avatar"
                    className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
                  />
                </div>
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {selectedLead.fullName}
                  </p>
                  <p className="text-sm text-[var(--text-muted)]">
                    {selectedLead.phone}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-[var(--bg-surface)] rounded-lg">
                  <p className="text-xs text-[var(--text-muted)]">Yosh</p>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {selectedLead.age}
                  </p>
                </div>
                <div className="p-3 bg-[var(--bg-surface)] rounded-lg">
                  <p className="text-xs text-[var(--text-muted)]">Davlat</p>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {selectedLead.targetCountry ||
                      selectedLead.country?.name ||
                      '-'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-[var(--text-secondary)] mb-2">
                  Statusni o&apos;zgartirish
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(() => {
                    const currentColId = selectedLead.adminStage
                      ? COLUMNS.find(
                          (c) => c.stageSlug === selectedLead.adminStage,
                        )?.id || selectedLead.status
                      : selectedLead.status;
                    return (allowedTransitions[currentColId] || []).map(
                      (st) => {
                        const col = COLUMNS.find((c) => c.id === st);
                        if (!col) return null;
                        return (
                          <button
                            key={st}
                            onClick={() => {
                              if (st === 'reject_by_admin' || st === 'payment_returned') {
                                setTargetStatus(st);
                                setShowActionModal(false);
                                setShowStatusModal(true);
                              } else if (!col.isSystem) {
                                handleStageChange(
                                  selectedLead,
                                  col.stageSlug!,
                                  col.parentStatus!,
                                );
                                closeModals();
                              } else {
                                if (selectedLead.adminStage) {
                                  handleStageChange(selectedLead, null, st);
                                }
                                handleStatusChange(selectedLead, st);
                                closeModals();
                              }
                            }}
                            disabled={isSubmitting}
                            className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--border-primary)] hover:border-current/30 transition text-left disabled:opacity-50"
                            style={{ color: col.color }}
                          >
                            <col.icon className="w-4 h-4 flex-shrink-0" />
                            <span className="text-[13px] font-medium">
                              {col.label}
                            </span>
                          </button>
                        );
                      },
                    );
                  })()}
                </div>
              </div>

              {selectedLead.status === 'successfully' || selectedLead.status === 'departed' &&
                !selectedLead.userPanelId && (
                  <button
                    onClick={() => {
                      handleCreateUserPanel(selectedLead);
                      closeModals();
                    }}
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white font-medium rounded-xl hover:shadow-lg hover: transition disabled:opacity-50"
                  >
                    <UserPlus className="h-5 w-5" />
                    User Panel yaratish
                  </button>
                )}
            </>
          )}
        </div>
      </Modal>
      <Modal
        isOpen={showStatusModal}
        onClose={closeModals}
        title="Statusni o'zgartirish"
      >
        <div className="space-y-5">
          {selectedLead && (
            <>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-xl">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-center overflow-hidden shadow-sm">
                  <img
                    src={DEFAULT_AVATAR}
                    alt="Avatar"
                    className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
                  />
                </div>
                <div>
                  <p className="font-semibold text-[var(--text-primary)] text-sm">
                    {selectedLead.fullName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    →{' '}
                    {COLUMNS.find((c) => c.id === targetStatus)?.label ||
                      targetStatus}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="status-reason"
                  className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
                >
                  Sabab / Izoh *
                </label>
                <textarea
                  id="status-reason"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Sababni yozing..."
                  aria-required="true"
                  className="w-full px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 resize-none"
                  rows={3}
                />
              </div>

              {(targetStatus === 'reject_by_admin' || targetStatus === 'payment_returned') && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                      Rad etish skrinshoti
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setRejectScreenshot(e.target.files?.[0] || null)}
                      className="w-full text-sm text-[var(--text-primary)] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[var(--accent-muted)] file:text-white hover:file:bg-[var(--accent-muted)] cursor-pointer"
                    />
                    {rejectScreenshot && (
                      <p className="text-xs text-[var(--econ-positive)] mt-1">✓ {rejectScreenshot.name}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                      To&apos;lov qaytarish kvitansiyasi
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPaymentReturnReceipt(e.target.files?.[0] || null)}
                      className="w-full text-sm text-[var(--text-primary)] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[var(--accent-muted)] file:text-white hover:file:bg-[var(--accent-muted)] cursor-pointer"
                    />
                    {paymentReturnReceipt && (
                      <p className="text-xs text-[var(--econ-positive)] mt-1">✓ {paymentReturnReceipt.name}</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={closeModals}
                  className="flex-1 px-4 py-3 border border-[var(--border-primary)] text-[var(--text-secondary)] font-medium rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
                >
                  Bekor qilish
                </button>
                <button
                  onClick={
                    (targetStatus === 'reject_by_admin' || targetStatus === 'payment_returned')
                      ? (targetStatus === 'reject_by_admin' ? handleReject : handleConfirm)
                      : handleConfirm
                  }
                  disabled={
                    isSubmitting ||
                    ((targetStatus === 'reject_by_admin' || targetStatus === 'payment_returned') && !description)
                  }
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white font-medium rounded-xl hover:shadow-lg transition disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Tasdiqlash
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
      <Modal
        isOpen={showUserPanelModal}
        onClose={() => {
          setShowUserPanelModal(false);
          setUserPanelCredentials(null);
          setSelectedLead(null);
        }}
        title="User Panel yaratildi"
      >
        <div className="space-y-5">
          <div className="text-center py-4">
            <div className="w-16 h-16 rounded-full bg-[var(--success-soft)] mx-auto mb-4 flex items-center justify-center">
              <Check className="h-8 w-8 text-[var(--econ-positive)]" />
            </div>
            <p className="text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-primary)]">
                {selectedLead?.fullName}
              </span>{' '}
              uchun panel tayyor
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                label: 'Login',
                value: userPanelCredentials?.login,
                field: 'login',
              },
              {
                label: 'Parol',
                value: userPanelCredentials?.password,
                field: 'password',
              },
            ].map((cred) => (
              <div
                key={cred.field}
                className="flex items-center justify-between p-4 bg-[var(--bg-surface)] rounded-xl"
              >
                <div>
                  <p className="text-xs text-[var(--text-muted)] mb-1">
                    {cred.label}
                  </p>
                  <p className="font-mono text-lg font-semibold text-[var(--text-primary)]">
                    {cred.value}
                  </p>
                </div>
                <button
                  onClick={() => copyToClipboard(cred.value || '', cred.field)}
                  aria-label={`${cred.label} nusxalash`}
                  className={`p-2.5 rounded-lg transition-colors ${
                    copiedField === cred.field
                      ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                      : 'hover:bg-[var(--bg-hover)] text-[var(--text-muted)]'
                  }`}
                >
                  {copiedField === cred.field ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <Copy className="h-5 w-5" />
                  )}
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-start gap-2 p-3 bg-[var(--warning-soft)] border border-[var(--warning)]/40 rounded-xl">
            <Key className="h-4 w-4 text-[var(--warning)] mt-0.5 flex-shrink-0" />
            <p className="text-xs text-[var(--warning)]">
              Parol endi faqat bir marta ko&apos;rsatiladi. Hozir saqlab
              oling yoki nusxalang &mdash; yopgandan keyin qayta
              ko&apos;rinmaydi. Unutilgan parolni User Panels bo&apos;limida
              yangilash mumkin.
            </p>
          </div>

          <Button
            variant="primary"
            className="w-full py-3"
            onClick={() => {
              setShowUserPanelModal(false);
              setUserPanelCredentials(null);
              setSelectedLead(null);
            }}
          >
            Yopish
          </Button>
        </div>
      </Modal>
      <Modal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setPaymentLead(null);
        }}
        title="To'lov foizini o'zgartirish"
      >
        <div className="space-y-6">
          {paymentLead && (
            <>
              <div className="flex flex-col items-center gap-3 py-2">
                <AvatarProgress
                  percent={Math.max(
                    0,
                    Math.min(100, parseInt(paymentInput) || 0),
                  )}
                  size={72}
                />
                <div className="text-center">
                  <p className="font-semibold text-[var(--text-primary)]">
                    {paymentLead.fullName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {paymentLead.phone || '—'}
                  </p>
                </div>
              </div>
              <div>
                <label
                  htmlFor="payment-percent-input"
                  className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
                >
                  To&apos;lov foizi (0–100%)
                </label>
                <div className="relative">
                  <input
                    id="payment-percent-input"
                    type="number"
                    min={0}
                    max={100}
                    value={paymentInput}
                    onChange={(e) => setPaymentInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSavePayment();
                    }}
                    className="w-full px-4 py-3 pr-12 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 transition-shadow"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-semibold">
                    %
                  </span>
                </div>
                <div className="flex gap-2 mt-3">
                  {[0, 25, 50, 75, 100].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setPaymentInput(String(v))}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition ${
                        parseInt(paymentInput) === v
                          ? 'bg-[var(--success-soft)] text-white shadow-md'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Deposit amount */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                  Depozit summasi
                </label>
                <div className="relative">
                  <input
                    id="deposit-amount-input"
                    type="number"
                    className="w-full px-4 py-3 pr-16 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 transition-shadow"
                    placeholder="0"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-semibold">
                    so&apos;m
                  </span>
                </div>
              </div>

              {/* Payment date */}
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                  To&apos;lov sanasi
                </label>
                <input
                  type="date"
                  className="w-full px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 transition-shadow"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowPaymentModal(false);
                    setPaymentLead(null);
                  }}
                  className="flex-1 px-4 py-3 border border-[var(--border-primary)] text-[var(--text-secondary)] font-medium rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
                >
                  Bekor qilish
                </button>
                <button
                  onClick={handleSavePayment}
                  disabled={isSavingPayment}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--success)] to-[var(--success)] text-white font-medium rounded-xl hover:shadow-lg transition disabled:opacity-50"
                >
                  {isSavingPayment ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Saqlash
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
      <Modal
        isOpen={showStageModal}
        onClose={() => {
          setShowStageModal(false);
          setEditingStage(null);
          setStageForm({
            name: '',
            color: 'var(--accent-primary)',
            icon: 'CircleDot',
            parentStatus: '',
          });
        }}
        title={editingStage ? 'Bosqichni tahrirlash' : "Yangi bosqich qo'shish"}
      >
        <div className="space-y-5">
          <div>
            <label
              htmlFor="stage-name"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Nomi *
            </label>
            <input
              id="stage-name"
              type="text"
              value={stageForm.name}
              onChange={(e) =>
                setStageForm((f) => ({ ...f, name: e.target.value }))
              }
              placeholder="Masalan: Intervyu tayyorlash"
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition"
            />
          </div>
          <div>
            <label
              htmlFor="stage-parent"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Asosiy status *
            </label>
            <select
              id="stage-parent"
              value={stageForm.parentStatus}
              onChange={(e) =>
                setStageForm((f) => ({ ...f, parentStatus: e.target.value }))
              }
              disabled={!!editingStage}
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition disabled:opacity-60"
            >
              <option value="">Tanlang...</option>
              {SYSTEM_COLUMNS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="stage-color"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Rang
            </label>
            <div className="flex items-center gap-3">
              <input
                id="stage-color"
                type="color"
                value={stageForm.color}
                onChange={(e) =>
                  setStageForm((f) => ({ ...f, color: e.target.value }))
                }
                className="w-10 h-10 rounded-lg border border-[var(--border-primary)] cursor-pointer bg-transparent"
              />
              <div className="flex gap-1.5 flex-wrap">
                {[
                  'var(--accent-primary)',
                  'var(--text-secondary)',
                  'var(--text-muted)',
                  'var(--econ-positive)',
                  'var(--econ-negative)',
                  'var(--text-secondary)',
                  'var(--accent-primary-hover)',
                  'var(--text-secondary)',
                ].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setStageForm((f) => ({ ...f, color: c }))}
                    className={`w-7 h-7 rounded-lg border-2 transition ${
                      stageForm.color === c
                        ? 'border-white scale-110 shadow-lg'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Ikonka
            </label>
            <div className="flex gap-1.5 flex-wrap">
              {Object.entries(ICON_MAP).map(([name, IconComp]) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setStageForm((f) => ({ ...f, icon: name }))}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center border-2 transition ${
                    stageForm.icon === name
                      ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] text-[var(--accent-primary)]'
                      : 'border-transparent bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                  }`}
                  title={name}
                >
                  <IconComp className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </div>
          {stageForm.name && stageForm.parentStatus && (
            <div className="p-3 bg-[var(--bg-surface)] rounded-xl">
              <p className="text-[10px] font-semibold text-[var(--text-dim)] uppercase tracking-wider mb-2">
                Ko&apos;rinishi
              </p>
              <div className="flex items-center gap-2">
                <div
                  className="w-6 h-6 rounded-md flex items-center justify-center"
                  style={{ backgroundColor: stageForm.color + '15' }}
                >
                  {(() => {
                    const PreviewIcon = ICON_MAP[stageForm.icon] || CircleDot;
                    return (
                      <PreviewIcon
                        className="w-3 h-3"
                        style={{ color: stageForm.color }}
                      />
                    );
                  })()}
                </div>
                <span
                  className="text-[12px] font-semibold"
                  style={{ color: stageForm.color }}
                >
                  {stageForm.name}
                </span>
                <span className="text-[10px] text-[var(--text-dim)]">
                  (
                  {
                    SYSTEM_COLUMNS.find((c) => c.id === stageForm.parentStatus)
                      ?.label
                  }{' '}
                  ichida)
                </span>
              </div>
            </div>
          )}
          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowStageModal(false);
                setEditingStage(null);
                setStageForm({
                  name: '',
                  color: 'var(--accent-primary)',
                  icon: 'CircleDot',
                  parentStatus: '',
                });
              }}
              className="flex-1 px-4 py-3 border border-[var(--border-primary)] text-[var(--text-secondary)] font-medium rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
            >
              Bekor qilish
            </button>
            <button
              onClick={async () => {
                if (!stageForm.name.trim() || !stageForm.parentStatus) {
                  toastRef.current.error(
                    "Iltimos, barcha majburiy maydonlarni to'ldiring",
                  );
                  return;
                }
                setIsSavingStage(true);
                try {
                  if (editingStage) {
                    await adminApi.updateKanbanStage(editingStage.id, {
                      name: stageForm.name,
                      color: stageForm.color,
                      icon: stageForm.icon,
                    });
                    toastRef.current.success('Bosqich yangilandi');
                  } else {
                    await adminApi.createKanbanStage({
                      name: stageForm.name,
                      color: stageForm.color,
                      icon: stageForm.icon,
                      parentStatus: stageForm.parentStatus,
                    });
                    toastRef.current.success("Yangi bosqich qo'shildi");
                  }
                  setShowStageModal(false);
                  setEditingStage(null);
                  setStageForm({
                    name: '',
                    color: 'var(--accent-primary)',
                    icon: 'CircleDot',
                    parentStatus: '',
                  });
                  fetchKanbanStages();
                } catch (err) {
                  console.error('Bosqich saqlashda xatolik:', err);
                  toastRef.current.error(
                    'Bosqichni saqlashda xatolik yuz berdi',
                  );
                } finally {
                  setIsSavingStage(false);
                }
              }}
              disabled={
                isSavingStage ||
                !stageForm.name.trim() ||
                !stageForm.parentStatus
              }
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white font-medium rounded-xl hover:shadow-lg transition disabled:opacity-50"
            >
              {isSavingStage ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              {editingStage ? 'Yangilash' : "Qo'shish"}
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showReminderModal}
        onClose={() => {
          setShowReminderModal(false);
          setReminderLead(null);
        }}
        title="Eslatma qo'shish"
      >
        <div className="space-y-5">
          {reminderLead && (
            <>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-xl">
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-center overflow-hidden shadow-sm">
                  <img
                    src={DEFAULT_AVATAR}
                    alt="Avatar"
                    className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
                  />
                </div>
                <div>
                  <p className="font-semibold text-[var(--text-primary)] text-sm">
                    {reminderLead.fullName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {reminderLead.phone}
                  </p>
                </div>
              </div>
              {reminderLead.activeReminder && (
                <div className="flex items-center gap-3 p-3 bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-xl">
                  <AlarmClock className="w-5 h-5 text-[var(--econ-negative)] flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold text-[var(--econ-negative)]">
                      Faol eslatma mavjud
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {reminderLead.activeReminder.title} —{' '}
                      {new Date(
                        reminderLead.activeReminder.reminderDate,
                      ).toLocaleString('uz-UZ')}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      handleConfirmReminder(reminderLead.activeReminder!.id)
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--error-soft)] text-white text-[11px] font-medium hover:bg-[var(--error-soft)] transition-colors flex-shrink-0"
                  >
                    Tasdiqlash
                  </button>
                </div>
              )}
              <div>
                <label
                  htmlFor="reminder-title"
                  className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Sarlavha
                </label>
                <input
                  id="reminder-title"
                  type="text"
                  value={reminderForm.title}
                  onChange={(e) =>
                    setReminderForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder={`${getDisplayName(reminderLead)} — eslatma`}
                  className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40 transition"
                />
              </div>
              <div>
                <label
                  htmlFor="reminder-date"
                  className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Sana va vaqt *
                </label>
                <input
                  id="reminder-date"
                  type="datetime-local"
                  value={reminderForm.reminderDate}
                  onChange={(e) =>
                    setReminderForm((f) => ({
                      ...f,
                      reminderDate: e.target.value,
                    }))
                  }
                  className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40 transition"
                />
              </div>
              <div>
                <label
                  htmlFor="reminder-desc"
                  className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  Tavsif
                </label>
                <textarea
                  id="reminder-desc"
                  value={reminderForm.description}
                  onChange={(e) =>
                    setReminderForm((f) => ({
                      ...f,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Masalan: Suhbatga kiradi, hujjatlarni tekshirish kerak..."
                  className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40 resize-none transition"
                  rows={3}
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowReminderModal(false);
                    setReminderLead(null);
                  }}
                  className="flex-1 px-4 py-3 border border-[var(--border-primary)] text-[var(--text-secondary)] font-medium rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
                >
                  Bekor qilish
                </button>
                <button
                  onClick={handleSaveReminder}
                  disabled={isSavingReminder || !reminderForm.reminderDate}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--warning)] to-[var(--warning)] text-white font-medium rounded-xl hover:shadow-lg hover: transition disabled:opacity-50"
                >
                  {isSavingReminder ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CalendarClock className="h-4 w-4" />
                  )}
                  Eslatma qo&apos;shish
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
      <Modal
        isOpen={showManualLeadModal}
        onClose={() => {
          setShowManualLeadModal(false);
          setEditingManualLead(null);
        }}
        title={editingManualLead ? 'Leadni tahrirlash' : 'Yangi lead yaratish'}
        size="lg"
      >
        <div className="space-y-5 p-1">
          {!editingManualLead && (
            <div className="relative overflow-hidden rounded-xl border border-[var(--accent-primary)]/40 bg-gradient-to-r from-[var(--accent-primary)] via-[var(--accent-primary)] to-transparent p-4">
              <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--accent-muted)] rounded-full -translate-y-8 translate-x-8" />
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                  <UserPlus className="w-5 h-5 text-[var(--accent-primary)]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--accent-primary)]">
                    Yangi lead qo&apos;lda yaratish
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Bu lead operator bosqichini chetlab o&apos;tib,
                    to&apos;g&apos;ridan-to&apos;g&apos;ri sizga tayinlanadi
                  </p>
                </div>
              </div>
            </div>
          )}
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-muted)]" />
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Shaxsiy ma'lumotlar
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Ism <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    value={manualLeadForm.firstName}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        firstName: e.target.value,
                      }))
                    }
                    placeholder="Ism kiriting..."
                    className="w-full pl-9 pr-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Familiya <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    value={manualLeadForm.lastName}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        lastName: e.target.value,
                      }))
                    }
                    placeholder="Familiya kiriting..."
                    className="w-full pl-9 pr-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Tug&apos;ilgan sana
                </label>
                <div className="relative">
                  <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="date"
                    value={manualLeadForm.birthDate}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        birthDate: e.target.value,
                      }))
                    }
                    className="w-full pl-9 pr-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition [color-scheme:dark]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Yosh
                </label>
                <div className="w-full px-3 py-2.5 bg-[var(--bg-surface)]/50 border border-[var(--border-primary)] rounded-xl text-sm min-h-[42px] flex items-center gap-2">
                  {manualLeadForm.birthDate ? (
                    <>
                      <div className="w-6 h-6 rounded-lg bg-[var(--success-soft)] flex items-center justify-center">
                        <span className="text-[10px] font-bold text-[var(--econ-positive)]">
                          {(() => {
                            const birth = new Date(manualLeadForm.birthDate);
                            const today = new Date();
                            let age = today.getFullYear() - birth.getFullYear();
                            const m = today.getMonth() - birth.getMonth();
                            if (
                              m < 0 ||
                              (m === 0 && today.getDate() < birth.getDate())
                            )
                              age--;
                            return age > 0 ? age : '—';
                          })()}
                        </span>
                      </div>
                      <span className="text-[var(--text-primary)] font-medium">
                        {(() => {
                          const birth = new Date(manualLeadForm.birthDate);
                          const today = new Date();
                          let age = today.getFullYear() - birth.getFullYear();
                          const m = today.getMonth() - birth.getMonth();
                          if (
                            m < 0 ||
                            (m === 0 && today.getDate() < birth.getDate())
                          )
                            age--;
                          return age > 0 ? `${age} yosh` : "Noto'g'ri sana";
                        })()}
                      </span>
                    </>
                  ) : (
                    <span className="text-[var(--text-dim)] text-xs italic">
                      Sana tanlanmagan
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--success-soft)]" />
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Aloqa
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Telefon <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="tel"
                    value={manualLeadForm.phone}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        phone: e.target.value,
                      }))
                    }
                    placeholder="+998 90 123 45 67"
                    className="w-full pl-9 pr-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="email"
                    value={manualLeadForm.email}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        email: e.target.value,
                      }))
                    }
                    placeholder="email@example.com"
                    className="w-full pl-9 pr-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--warning-soft)]" />
              <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                Yo&apos;nalish
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Davlat
                </label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)] pointer-events-none" />
                  <select
                    value={manualLeadForm.countryId}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        countryId: e.target.value,
                        jobId: '',
                      }))
                    }
                    className="w-full pl-9 pr-8 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition appearance-none cursor-pointer"
                  >
                    <option value="">Tanlang...</option>
                    {allCountries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)] pointer-events-none" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Kasb / Ish
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)] pointer-events-none" />
                  <select
                    value={manualLeadForm.jobId}
                    onChange={(e) =>
                      setManualLeadForm((f) => ({
                        ...f,
                        jobId: e.target.value,
                      }))
                    }
                    disabled={!manualLeadForm.countryId}
                    className="w-full pl-9 pr-8 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="">
                      {manualLeadForm.countryId
                        ? 'Tanlang...'
                        : 'Avval davlat tanlang'}
                    </option>
                    {filteredJobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)] pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
          {editingManualLead && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-muted)]" />
                <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                  Status
                </span>
              </div>
              <div className="relative">
                <select
                  value={manualLeadForm.status}
                  onChange={(e) =>
                    setManualLeadForm((f) => ({ ...f, status: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition appearance-none cursor-pointer"
                >
                  <option value="assigned_to_admin">
                    📋 Adminga tayinlangan
                  </option>
                  <option value="in_progress">🔄 Jarayonda</option>
                  <option value="waiting_documents">
                    📄 Hujjatlar kutilmoqda
                  </option>
                  <option value="successfully">
                    ✅ Muvaffaqiyatli yakunlandi
                  </option>
                  <option value="reject_by_admin">❌ Rad etildi</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)] pointer-events-none" />
              </div>
            </div>
          )}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[var(--text-secondary)]">
              Izoh
            </label>
            <textarea
              value={manualLeadForm.description}
              onChange={(e) =>
                setManualLeadForm((f) => ({
                  ...f,
                  description: e.target.value,
                }))
              }
              placeholder="Qo'shimcha ma'lumot yozing..."
              className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 resize-none transition"
              rows={2}
            />
          </div>
          <div className="border-t border-[var(--border-primary)]" />
          <div className="flex gap-3">
            <button
              onClick={() => {
                setShowManualLeadModal(false);
                setEditingManualLead(null);
              }}
              className="flex-1 px-4 py-3 border border-[var(--border-primary)] text-[var(--text-secondary)] font-medium rounded-xl hover:bg-[var(--bg-hover)] transition duration-200"
            >
              Bekor qilish
            </button>
            <button
              onClick={handleSaveManualLead}
              disabled={
                isSavingManualLead ||
                !manualLeadForm.firstName.trim() ||
                !manualLeadForm.lastName.trim() ||
                !manualLeadForm.phone.trim()
              }
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white font-semibold rounded-xl hover:shadow-lg hover: hover:scale-[1.01] active:scale-[0.99] transition duration-200 disabled:opacity-40 disabled:hover:shadow-none disabled:hover:scale-100"
            >
              {isSavingManualLead ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editingManualLead ? (
                <Pencil className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingManualLead ? 'Saqlash' : 'Lead yaratish'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
