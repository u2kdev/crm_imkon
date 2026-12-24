'use client';

import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
  memo,
} from 'react';
import Link from 'next/link';
import {
  Button,
  Modal,
  Select,
  SegmentedControl,
  SearchInput,
  EmptyState,
} from '@/components/ui';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { useT } from '@/contexts/LangContext';
import { ropApi } from '@/lib/api';
import { useUrlFilters, readUrlFilters, parseUrlList, parseUrlPage } from '@/lib/use-url-filters';
import { formatDate } from '@/lib/utils';
import { STATUS_LABELS } from '@/lib/constants';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Search,
  RefreshCw,
  Phone,
  Clock,
  ArrowRight,
  MoreHorizontal,
  Eye,
  UserPlus,
  Send,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Target,
  CheckCircle2,
  XCircle,
  TrendingUp,
  User,
  Globe,
  Calendar,
  Plus,
  Pencil,
  Trash2,
  Folder,
  Star,
  Heart,
  Flag,
  Bookmark,
  Tag,
  Zap,
  Award,
  Briefcase,
  Users,
  FolderPlus,
  X,
  Rocket,
  Crown,
  ShieldCheck,
  Flame,
  Sparkles,
  Diamond,
  LayoutGrid,
  List,
  Filter,
  Download,
  SlidersHorizontal,
  AlertCircle,
  Check,
} from 'lucide-react';

/** Country code (e.g. "UZ") → flag emoji (🇺🇿) */
function countryCodeToFlag(code: string): string {
  const upper = code.toUpperCase();
  return String.fromCodePoint(
    ...Array.from(upper).map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
}

/** Category icon name → React component */
const CATEGORY_ICONS: Record<string, React.ElementType> = {
  folder: Folder,
  star: Star,
  heart: Heart,
  flag: Flag,
  bookmark: Bookmark,
  tag: Tag,
  zap: Zap,
  award: Award,
  briefcase: Briefcase,
  users: Users,
  rocket: Rocket,
  crown: Crown,
  shield: ShieldCheck,
  flame: Flame,
  sparkles: Sparkles,
  diamond: Diamond,
};

const ICON_OPTIONS = Object.keys(CATEGORY_ICONS) as string[];

const COLOR_OPTIONS = [
  'var(--accent-primary)',
  'var(--econ-negative)',
  'var(--econ-positive)',
  'var(--text-muted)',
  'var(--text-secondary)',
  'var(--text-secondary)',
  'var(--accent-primary-hover)',
  'var(--text-secondary)',
  'var(--accent-primary)',
  'var(--accent-primary)',
];

const COUNTRY_TO_ISO: Record<string, string> = {
  // Uzbek names
  chekhiya: 'cz',
  germaniya: 'de',
  polsha: 'pl',
  rossiya: 'ru',
  yaponiya: 'jp',
  turkiya: 'tr',
  angliya: 'gb',
  fransiya: 'fr',
  italiya: 'it',
  ispaniya: 'es',
  kanada: 'ca',
  avstraliya: 'au',
  finlyandiya: 'fi',
  vengriya: 'hu',
  ruminiya: 'ro',
  gollandiya: 'nl',
  belgiya: 'be',
  shvetsiya: 'se',
  norvegiya: 'no',
  daniya: 'dk',
  avstriya: 'at',
  shveytsariya: 'ch',
  irlandiya: 'ie',
  gretsiya: 'gr',
  xorvatiya: 'hr',
  serbiya: 'rs',
  bolgariya: 'bg',
  sloveniya: 'si',
  slovakiya: 'sk',
  estoniya: 'ee',
  latviya: 'lv',
  litva: 'lt',
  qozogiston: 'kz',
  tojikiston: 'tj',
  qirghiziston: 'kg',
  turkmaniston: 'tm',
  ozarbayjon: 'az',
  gruziya: 'ge',
  ukraina: 'ua',
  belarusiya: 'by',
  moldaviya: 'md',
  armaniston: 'am',
  hindiston: 'in',
  xitoy: 'cn',
  koreya: 'kr',
  malayziya: 'my',
  tailand: 'th',
  vyetnam: 'vn',
  indoneziya: 'id',
  filippin: 'ph',
  singapur: 'sg',
  mongoliya: 'mn',
  misr: 'eg',
  marokash: 'ma',
  braziliya: 'br',
  meksika: 'mx',
  argentina: 'ar',
  chili: 'cl',
  peru: 'pe',
  kolumbiya: 'co',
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
  colombia: 'co',
  chile: 'cl',
  egypt: 'eg',
  'south africa': 'za',
  nigeria: 'ng',
  morocco: 'ma',
  kenya: 'ke',
  philippines: 'ph',
  vietnam: 'vn',
  taiwan: 'tw',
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
  mng: 'mn',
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

interface Lead {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  phone: string;
  age?: number;
  birthDate?: string;
  status: string;
  targetCountry?: string;
  targetJob?: string;
  country?: { name: string; code?: string; flagUrl?: string };
  job?: { title: string };
  operator?: { id: string; fullName: string };
  admin?: { id: string; fullName: string };
  category?: { id: string; name: string; color: string; icon: string };
  selectedJobTypes?: string[];
  createdAt: string;
}

interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  sortOrder: number;
  leadCount: number;
}

interface ColumnDef {
  id: string;
  label: string;
  color: string;
  icon: React.ElementType;
  statuses: string[];
}

const COLUMNS: ColumnDef[] = [
  {
    id: 'new',
    label: 'rop_dash_col_new',
    color: 'var(--accent-primary)',
    icon: Target,
    statuses: ['new'],
  },
  {
    id: 'operator',
    label: 'rop_dash_col_operator',
    color: 'var(--warning)',
    icon: Clock,
    statuses: ['assigned_to_operator', 'no_answer', 'reprocess'],
  },
  {
    id: 'success_operator',
    label: 'rop_dash_col_success',
    color: 'var(--success)',
    icon: CheckCircle2,
    statuses: ['success_by_operator'],
  },
  {
    id: 'admin_ready',
    label: 'rop_dash_col_admin',
    color: 'var(--text-primary)',
    icon: TrendingUp,
    statuses: [
      'assigned_to_admin',
      'in_progress',
      'waiting_documents',
      'successfully',
    ],
  },
  {
    id: 'rejected',
    label: 'rop_dash_col_rejected',
    color: 'var(--error)',
    icon: XCircle,
    statuses: ['blocked', 'reject_by_admin', 'cancelled'],
  },
];

/** Column id → semantic soft background class */
const COLUMN_SOFT_BG: Record<string, string> = {
  new: 'bg-[var(--accent-muted)]',
  operator: 'bg-[var(--warning-soft)]',
  success_operator: 'bg-[var(--success-soft)]',
  admin_ready: 'bg-[var(--bg-surface)]',
  rejected: 'bg-[var(--error-soft)]',
};

/** Column id → soft inline color (works with CSS variables) */
function softColor(token: string): string {
  if (token === 'var(--accent-primary)') return 'var(--accent-muted)';
  if (token === 'var(--warning)') return 'var(--warning-soft)';
  if (token === 'var(--success)') return 'var(--success-soft)';
  if (token === 'var(--error)') return 'var(--error-soft)';
  return 'var(--bg-surface)';
}

/** "Rad etilgan" ustundagi statuslar — ROP butunlay o'chira oladi */
const REJECTED_STATUSES = ['blocked', 'reject_by_admin', 'cancelled'];

const ITEMS_PER_PAGE = 10;

// columnId → qaysi targetColumnId larga o'tishi mumkin
const allowedColumnTransitions: Record<string, string[]> = {
  new: ['operator', 'success_operator', 'admin_ready', 'rejected'],
  operator: ['success_operator', 'admin_ready', 'rejected'],
  success_operator: ['operator', 'admin_ready', 'rejected'],
  admin_ready: ['operator', 'success_operator', 'rejected'],
  rejected: ['operator', 'success_operator', 'admin_ready'],
};

// Har bir target ustun uchun qaysi statusga o'tishi kerak
const columnTargetStatus: Record<string, string> = {
  new: 'new',
  operator: 'assigned_to_operator',
  success_operator: 'success_by_operator',
  admin_ready: 'assigned_to_admin',
  rejected: 'blocked',
};

function getInitials(name: string): string {
  const parts = name.split(' ');
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.charAt(0).toUpperCase();
}

function getDisplayName(lead: Lead): string {
  return (
    lead.fullName ||
    `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
    "Noma'lum"
  );
}

function LeadsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-3.5 w-64 max-w-full" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((c) => (
            <Skeleton key={c} className="h-[72px] rounded-2xl" />
          ))}
        </div>
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <Skeleton className="h-11 w-full rounded-xl sm:w-80" />
          <Skeleton className="h-11 w-full rounded-xl sm:w-40" />
        </div>
      </div>
      <div className="flex gap-3 overflow-hidden pb-2">
        {[0, 1, 2, 3].map((c) => (
          <div
            key={c}
            className="w-[272px] flex-shrink-0 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] sm:w-[300px]"
          >
            <div className="border-b border-[var(--border-secondary)] p-3">
              <Skeleton className="h-6 w-32" />
            </div>
            <div className="space-y-2 p-2.5">
              {[0, 1, 2].map((r) => (
                <Skeleton key={r} className="h-[106px] rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const DEFAULT_AVATAR = '/default-avatar.svg';

/* Status badge semantic classes (subtle, token-based) */
const STATUS_BADGE_CLASSES: Record<string, string> = {
  new: 'badge-primary',
  assigned_to_operator: 'badge-warning',
  no_answer: 'badge-warning',
  reprocess: 'badge-warning',
  success_by_operator: 'badge-success',
  assigned_to_admin: 'badge-primary',
  in_progress: 'badge-primary',
  waiting_documents: 'badge-warning',
  successfully: 'badge-success',
  blocked: 'badge-error',
  reject_by_admin: 'badge-error',
  cancelled: 'badge-error',
};

const STATUS_BADGE_COLORS: Record<string, { bg: string; text: string }> = {
  new: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  assigned_to_operator: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  no_answer: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  reprocess: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  success_by_operator: { bg: 'bg-[var(--success-soft)]', text: 'text-[var(--success)]' },
  assigned_to_admin: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  in_progress: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  waiting_documents: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  successfully: { bg: 'bg-[var(--success-soft)]', text: 'text-[var(--success)]' },
  blocked: { bg: 'bg-[var(--error-soft)]', text: 'text-[var(--error)]' },
  reject_by_admin: { bg: 'bg-[var(--error-soft)]', text: 'text-[var(--error)]' },
  cancelled: { bg: 'bg-[var(--error-soft)]', text: 'text-[var(--error)]' },
};

interface LeadCardProps {
  lead: Lead;
  column: ColumnDef;
  onAssignOperator: (lead: Lead) => void;
  onAssignAdmin: (lead: Lead) => void;
  onAssignCategory?: (leadId: string, categoryId: string | null) => void;
  onDeleteRejected?: (lead: Lead) => void;
  categories?: Category[];
  onDragStart?: (e: React.DragEvent, lead: Lead) => void;
  onDragEnd?: () => void;
  isDragging?: boolean;
  canDrag?: boolean;
  isSelected?: boolean;
}

const LeadCard = memo(function LeadCard({
  lead,
  column,
  onAssignOperator,
  onAssignAdmin,
  onAssignCategory,
  onDeleteRejected,
  categories = [],
  onDragStart,
  onDragEnd,
  isDragging,
  canDrag,
  isSelected,
}: LeadCardProps) {
  const t = useT();
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setShowMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showMenu]);

  const name = getDisplayName(lead);
  const initials = getInitials(name);
  const ringColor = lead.category?.color || column.color;
  const country = lead.targetCountry || lead.country?.name || null;
  const countryIso = getCountryIso(country, lead.country?.code);
  const flagSrc =
    lead.country?.flagUrl ||
    (countryIso ? `/proxy/flags/w40/${countryIso}.png` : null);
  const jobTitle = lead.targetJob || lead.job?.title || null;
  // Calculate age: use lead.age, or compute from birthDate
  const computedAge =
    lead.age != null
      ? lead.age
      : lead.birthDate
        ? Math.floor(
            (Date.now() - new Date(lead.birthDate).getTime()) /
              (365.25 * 24 * 60 * 60 * 1000),
          )
        : null;
  const statusLabel = STATUS_LABELS[lead.status] || lead.status;
  const statusColors = STATUS_BADGE_COLORS[lead.status] || {
    bg: 'bg-[var(--bg-surface)]',
    text: 'text-[var(--text-secondary)]',
  };

  const canAssignAdmin =
    lead.status === 'success_by_operator' || lead.status === 'reprocess';

  return (
    <div
      data-lead-id={lead.id}
      className={`group relative rounded-xl bg-[var(--bg-primary)] border transition duration-200 select-none ${
        isSelected
          ? 'ring-2 ring-[var(--accent-primary)]/40 bg-[var(--accent-muted)] border-[var(--accent-primary)]/40'
          : isDragging
            ? 'opacity-25 scale-[0.97] border-dashed border-[var(--text-dim)] shadow-none'
            : canDrag
              ? 'border-[var(--border-primary)] hover:border-[var(--border-hover)] hover:shadow-lg hover:shadow-black/5 cursor-grab active:cursor-grabbing'
              : 'border-[var(--border-primary)] hover:border-[var(--border-hover)] hover:shadow-lg hover:shadow-black/5'
      }`}
      draggable={!!canDrag}
      onDragStart={(e) => {
        if (canDrag && onDragStart) {
          // ichki link'lar drag'ni buzmasligi uchun
          e.stopPropagation();
          onDragStart(e, lead);
        }
      }}
      onDragEnd={canDrag ? onDragEnd : undefined}
    >
      <div className="p-3">
        <div className="flex items-center gap-2.5 mb-2">
          <Link
            href={`/rop/leads/${lead.id}`}
            className="flex-shrink-0 group/avatar"
            draggable={false}
          >
            <div
              className="w-11 h-11 rounded-full p-[2.5px] transition duration-200 group-hover/avatar:shadow-lg"
              style={{
                background: ringColor,
                boxShadow: `0 0 0 0px ${ringColor}00`,
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.boxShadow =
                  `0 0 12px ${ringColor}40`;
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.boxShadow =
                  `0 0 0 0px ${ringColor}00`;
              }}
            >
              <div className="w-full h-full rounded-full overflow-hidden bg-[var(--bg-primary)] flex items-center justify-center">
                <img
                  src={DEFAULT_AVATAR}
                  alt="Avatar"
                  className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
                />
              </div>
            </div>
          </Link>
          <div className="flex-1 min-w-0">
            <Link href={`/rop/leads/${lead.id}`} draggable={false}>
              <p className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-tight hover:text-[var(--accent-primary)] transition-colors">
                {lead.firstName || name.split(' ')[0] || name}
                {computedAge != null && computedAge > 0 && (
                  <span className="text-[var(--econ-negative)] font-bold ml-1.5 text-[12px]">
                    {computedAge} yosh
                  </span>
                )}
              </p>
              <p className="text-[12px] text-[var(--text-secondary)] truncate leading-tight">
                {lead.lastName || name.split(' ').slice(1).join(' ')}
              </p>
            </Link>
          </div>
          <div className="relative flex-shrink-0" ref={menuRef}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowMenu(!showMenu);
              }}
              aria-label="Menyu"
              className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] opacity-0 group-hover:opacity-100 transition"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {showMenu && (
              <div
                className="absolute right-0 top-full mt-1 w-44 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)] shadow-xl shadow-black/30 z-50 overflow-hidden"
                role="menu"
              >
                <div className="p-1">
                  <Link
                    href={`/rop/leads/${lead.id}`}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-[12px]"
                    role="menuitem"
                    onClick={() => setShowMenu(false)}
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                    {t('rop_leads_detail')}
                  </Link>

                  {!lead.operator && (
                    <button
                      onClick={() => {
                        onAssignOperator(lead);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-[12px] text-left"
                      role="menuitem"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      {t('rop_leads_assign_op')}
                    </button>
                  )}

                  {canAssignAdmin && !lead.admin && (
                    <button
                      onClick={() => {
                        onAssignAdmin(lead);
                        setShowMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-[12px] text-left"
                      role="menuitem"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {t('rop_leads_send_admin')}
                    </button>
                  )}
                  {categories.length > 0 && onAssignCategory && (
                    <>
                      <div className="border-t border-[var(--border-primary)] my-1" />
                      <p className="px-2.5 py-1 text-[10px] font-semibold text-[var(--text-dim)] uppercase">
                        Kategoriya
                      </p>
                      {categories.map((cat) => {
                        const CatIcon = CATEGORY_ICONS[cat.icon] || Folder;
                        const isActive = lead.category?.id === cat.id;
                        return (
                          <button
                            key={cat.id}
                            onClick={() => {
                              onAssignCategory(
                                lead.id,
                                isActive ? null : cat.id,
                              );
                              setShowMenu(false);
                            }}
                            className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-left transition-colors ${
                              isActive
                                ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'
                            }`}
                            role="menuitem"
                          >
                            <CatIcon
                              className="w-3.5 h-3.5"
                              style={{ color: cat.color }}
                            />
                            {cat.name}
                            {isActive && (
                              <CheckCircle2 className="w-3 h-3 ml-auto" />
                            )}
                          </button>
                        );
                      })}
                      {lead.category && (
                        <button
                          onClick={() => {
                            onAssignCategory(lead.id, null);
                            setShowMenu(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--econ-negative)] hover:bg-[var(--error-soft)] text-[12px] text-left"
                          role="menuitem"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          {t('rop_leads_cat_remove')}
                        </button>
                      )}
                    </>
                  )}

                  {onDeleteRejected &&
                    REJECTED_STATUSES.includes(lead.status) && (
                      <>
                        <div className="border-t border-[var(--border-primary)] my-1" />
                        <button
                          onClick={() => {
                            onDeleteRejected(lead);
                            setShowMenu(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--econ-negative)] hover:bg-[var(--error-soft)] text-[12px] text-left"
                          role="menuitem"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {t('rop_leads_delete_one')}
                        </button>
                      </>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-1">
          <Phone className="w-3 h-3 text-[var(--accent-primary)] flex-shrink-0" />
          <span className="font-medium">{lead.phone}</span>
        </div>
        {(flagSrc || country) && (
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-1">
            {flagSrc && (
              <img
                src={flagSrc}
                alt={country || ''}
                className="w-[18px] h-[13px] object-cover rounded-[2px] flex-shrink-0"
                draggable={false}
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            )}
            {country && <span>{country}</span>}
          </div>
        )}
        {jobTitle && (
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Briefcase className="w-3 h-3 text-[var(--warning)] flex-shrink-0" />
            <span className="truncate">
              ({jobTitle})
              {lead.selectedJobTypes && lead.selectedJobTypes.length > 0 && (
                <span className="text-[10px] text-[var(--accent-primary)] ml-1">
                  ({lead.selectedJobTypes.join(', ')})
                </span>
              )}
            </span>
          </div>
        )}
        {!jobTitle &&
          lead.selectedJobTypes &&
          lead.selectedJobTypes.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Briefcase className="w-3 h-3 text-[var(--warning)] flex-shrink-0" />
              <span className="truncate text-[var(--accent-primary)]">
                ({lead.selectedJobTypes.join(', ')})
              </span>
            </div>
          )}
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-[var(--border-primary)]">
          <div className="flex items-center gap-1 min-w-0">
            {lead.operator ? (
              <div className="flex items-center gap-1 text-[10px] text-[var(--text-dim)]">
                <User className="w-3 h-3 flex-shrink-0" />
                <span className="truncate max-w-[80px]">
                  {lead.operator.fullName.split(' ')[0]}
                </span>
              </div>
            ) : (
              <span className="text-[10px] text-[var(--text-dim)]">
                {formatDate(lead.createdAt)}
              </span>
            )}
          </div>
          <span
            className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md ${statusColors.bg} ${statusColors.text}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>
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
    <div className="flex items-center justify-center gap-1 pt-2 pb-1 border-t border-[var(--border-primary)]">
      <button
        onClick={() => setPage(Math.max(1, page - 1))}
        disabled={page <= 1}
        className="p-0.5 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-colors"
        aria-label="Oldingi sahifa"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <span className="text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
        {page}/{totalPages}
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

export default function RopLeadsPage() {
  const t = useT();
  const [isLoading, setIsLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const confirm = useConfirm();

  // View mode: kanban or table
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');

  // Multi-select (right-click drag)
  const [selectedLeadIds, setSelectedLeadIds] = useState<Set<string>>(
    new Set(),
  );
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const kanbanRef = useRef<HTMLDivElement>(null);
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);
  const [bulkAssignOperatorId, setBulkAssignOperatorId] = useState('');
  const [bulkAssignAdminId, setBulkAssignAdminId] = useState('');
  const [bulkAssignType, setBulkAssignType] = useState<'operator' | 'admin'>(
    'operator',
  );
  const [isBulkAssigning, setIsBulkAssigning] = useState(false);
  const [isAutoDistributing, setIsAutoDistributing] = useState(false);

  // Per-column pagination
  const [columnPages, setColumnPages] = useState<Record<string, number>>({});

  // Drag & Drop state
  const [draggedLead, setDraggedLead] = useState<Lead | null>(null);
  const [dragSourceColumn, setDragSourceColumn] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  // Ref'lar — closure muammosini hal qilish uchun
  const draggedLeadRef = useRef<Lead | null>(null);
  const dragSourceColumnRef = useRef<string | null>(null);

  // Assign modal
  const [operators, setOperators] = useState<
    { id: string; fullName: string; kpi?: number }[]
  >([]);
  const [admins, setAdmins] = useState<{ id: string; fullName: string }[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [assignType, setAssignType] = useState<'operator' | 'admin'>(
    'operator',
  );
  const [selectedAssignee, setSelectedAssignee] = useState('');

  // Filters
  const [filterCountry, setFilterCountry] = useState('');
  const [filterAge, setFilterAge] = useState('');
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);

  // Category management
  const [categories, setCategories] = useState<Category[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    color: 'var(--accent-primary)',
    icon: 'folder',
  });
  const fetchLeads = useCallback(
    async (showRefreshIndicator = false) => {
      if (showRefreshIndicator) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        // Kanban board uchun barcha leadlar kerak — limit yo'q
        const params: Record<string, string | number> = { limit: 100000 };
        if (debouncedSearch) params.search = debouncedSearch;
        const response = await ropApi.getLeads(params);
        const leadsData = response.data?.data || response.data || [];
        setLeads(Array.isArray(leadsData) ? leadsData : []);
      } catch (err: any) {
        console.error(
          '[ROP Leads] ERROR:',
          err?.response?.status,
          err?.response?.data || err.message,
        );
        setError(
          `Xatolik: ${err?.response?.status || ''} ${err?.response?.data?.message || err.message}`,
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [debouncedSearch],
  );

  const fetchOperators = useCallback(async () => {
    try {
      const response = await ropApi.getOperators();
      setOperators(response.data.data || response.data);
    } catch (err) {
      console.error('Operatorlarni yuklashda xatolik:', err);
    }
  }, []);

  const fetchAdmins = useCallback(async () => {
    try {
      const response = await ropApi.getAdmins();
      setAdmins(response.data.data || response.data);
    } catch (err) {
      console.error('Adminlarni yuklashda xatolik:', err);
    }
  }, []);

  // Enter bosganda backend search ni yangilash
  const handleSearchKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      setDebouncedSearch(searchQuery.trim());
    }
  }, [searchQuery]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    fetchOperators();
    fetchAdmins();
  }, [fetchOperators, fetchAdmins]);

  // Fetch categories
  const fetchCategories = useCallback(async () => {
    try {
      const response = await ropApi.getCategories();
      setCategories(response.data?.data || response.data || []);
    } catch (err) {
      console.error('Kategoriyalarni yuklashda xatolik:', err);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  // Category CRUD
  const openCreateCategoryModal = () => {
    setEditingCategory(null);
    setCategoryForm({ name: '', color: 'var(--accent-primary)', icon: 'folder' });
    setShowCategoryModal(true);
  };

  const openEditCategoryModal = (cat: Category) => {
    setEditingCategory(cat);
    setCategoryForm({ name: cat.name, color: cat.color, icon: cat.icon });
    setShowCategoryModal(true);
  };

  const handleSaveCategory = async () => {
    if (!categoryForm.name.trim()) return;
    try {
      if (editingCategory) {
        await ropApi.updateCategory(editingCategory.id, categoryForm);
        toast('success', 'Kategoriya yangilandi');
      } else {
        await ropApi.createCategory(categoryForm);
        toast('success', 'Kategoriya yaratildi');
      }
      setShowCategoryModal(false);
      fetchCategories();
      fetchLeads();
    } catch (err: any) {
      toast('error', err?.response?.data?.message || err.message);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    const ok = await confirm({
      title: "Kategoriyani o'chirish",
      message:
        "Kategoriyani o'chirmoqchimisiz? Undagi barcha leadlar status ustuniga qaytadi.",
      confirmText: "O'chirish",
    });
    if (!ok) return;
    try {
      await ropApi.deleteCategory(catId);
      toast('success', "Kategoriya o'chirildi");
      fetchCategories();
      fetchLeads();
    } catch (err: any) {
      toast('error', err?.response?.data?.message || err.message);
    }
  };

  const handleAssignCategory = async (
    leadId: string,
    categoryId: string | null,
  ) => {
    try {
      await ropApi.assignCategory(leadId, categoryId);
      // Optimistic update
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? {
                ...l,
                category: categoryId
                  ? categories.find((c) => c.id === categoryId)
                    ? {
                        id: categoryId,
                        name: categories.find((c) => c.id === categoryId)!.name,
                        color: categories.find((c) => c.id === categoryId)!
                          .color,
                        icon: categories.find((c) => c.id === categoryId)!.icon,
                      }
                    : l.category
                  : undefined,
              }
            : l,
        ),
      );
      toast(
        'success',
        categoryId ? 'Kategoriyaga tayinlandi' : 'Kategoriyadan chiqarildi',
      );
    } catch (err: any) {
      toast('error', err?.response?.data?.message || err.message);
      fetchLeads();
    }
  };
  // ===== Rad etilgan leadlarni o'chirish =====
  const [showRejectedModal, setShowRejectedModal] = useState(false);
  const [selectedRejectedIds, setSelectedRejectedIds] = useState<Set<string>>(
    new Set(),
  );
  const [isDeletingRejected, setIsDeletingRejected] = useState(false);

  const rejectedLeads = useMemo(
    () => leads.filter((l) => REJECTED_STATUSES.includes(l.status)),
    [leads],
  );

  // Rad etilgan lead qolmasa modalni avtomatik yopamiz
  useEffect(() => {
    if (showRejectedModal && rejectedLeads.length === 0) {
      setShowRejectedModal(false);
      setSelectedRejectedIds(new Set());
    }
  }, [showRejectedModal, rejectedLeads.length]);

  const performDeleteRejected = useCallback(
    async (ids: string[] | null) => {
      const removedIds = ids ?? rejectedLeads.map((l) => l.id);
      if (removedIds.length === 0) {
        toast('error', t('rop_leads_delete_none_selected'));
        return;
      }
      setIsDeletingRejected(true);
      try {
        const res = await ropApi.deleteRejectedLeads(ids ?? undefined);
        const deleted = res.data?.deletedCount ?? removedIds.length;
        // Optimistik: o'chirilganlarni state'dan olib tashlaymiz
        setLeads((prev) => prev.filter((l) => !removedIds.includes(l.id)));
        setSelectedRejectedIds((prev) => {
          const next = new Set(prev);
          removedIds.forEach((id) => next.delete(id));
          return next;
        });
        toast('success', `${deleted} ${t('rop_leads_delete_success')}`);
      } catch (err: any) {
        toast(
          'error',
          err?.response?.data?.message || t('rop_leads_delete_error'),
        );
        fetchLeads(true);
      } finally {
        setIsDeletingRejected(false);
      }
    },
    [rejectedLeads, toast, t, fetchLeads],
  );

  const confirmAndDeleteRejected = useCallback(
    (ids: string[] | null) => {
      const count = ids ? ids.length : rejectedLeads.length;
      if (count === 0) {
        toast('error', t('rop_leads_delete_none_selected'));
        return;
      }
      const msg = ids
        ? `${count} ${t('rop_leads_delete_confirm_count')}`
        : t('rop_leads_delete_confirm_all');
      if (!window.confirm(msg)) return;
      void performDeleteRejected(ids);
    },
    [rejectedLeads.length, toast, t, performDeleteRejected],
  );

  const toggleRejectedSelection = useCallback((id: string) => {
    setSelectedRejectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const openAssignModal = (lead: Lead, type: 'operator' | 'admin') => {
    setSelectedLead(lead);
    setAssignType(type);
    setSelectedAssignee('');
    setShowAssignModal(true);
  };

  const handleAssign = async () => {
    if (!selectedLead || !selectedAssignee) return;
    try {
      if (assignType === 'operator') {
        await ropApi.assignToOperator(selectedLead.id, selectedAssignee);
        // Local state: lead status → assigned_to_operator (Operatorda ustuniga o'tadi)
        setLeads((prev) =>
          prev.map((l) =>
            l.id === selectedLead.id
              ? {
                  ...l,
                  status: 'assigned_to_operator',
                  operator:
                    operators.find((o) => o.id === selectedAssignee) ||
                    l.operator,
                }
              : l,
          ),
        );
      } else {
        await ropApi.assignToAdmin(selectedLead.id, selectedAssignee);
        // Local state: lead status → assigned_to_admin (Adminga tayyor ustuniga o'tadi)
        setLeads((prev) =>
          prev.map((l) =>
            l.id === selectedLead.id
              ? {
                  ...l,
                  status: 'assigned_to_admin',
                  admin:
                    admins.find((a) => a.id === selectedAssignee) || l.admin,
                }
              : l,
          ),
        );
      }
      setShowAssignModal(false);
      setSelectedLead(null);
      toast(
        'success',
        assignType === 'operator'
          ? 'Operatorga tayinlandi'
          : 'Adminga yuborildi',
      );
    } catch (err: any) {
      console.error('Tayinlashda xatolik:', err);
      toast(
        'error',
        err?.response?.data?.message || 'Tayinlashda xatolik yuz berdi',
      );
    }
  };
  const AGE_RANGES = [
    { label: 'Barchasi', value: '' },
    { label: '18–25', value: '18-25' },
    { label: '26–35', value: '26-35' },
    { label: '36–45', value: '36-45' },
    { label: '46–55', value: '46-55' },
    { label: '56+', value: '56-100' },
  ];

  const uniqueCountries = useMemo(() => {
    const countryMap = new Map<
      string,
      { name: string; code?: string; flagUrl?: string }
    >();
    for (const lead of leads) {
      if (lead.country?.name && !countryMap.has(lead.country.name)) {
        countryMap.set(lead.country.name, {
          name: lead.country.name,
          code: lead.country.code,
          flagUrl: lead.country.flagUrl,
        });
      }
    }
    return Array.from(countryMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [leads]);

  // Country dropdown open/close
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const countryDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target as Node)
      ) {
        setCountryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  const columnLeadsMap = useMemo(() => {
    // Client-side filtrlash
    let filtered = leads;

    if (selectedStatuses.length > 0) {
      filtered = filtered.filter((l) => {
        const col = COLUMNS.find((c) => c.statuses.includes(l.status));
        return col ? selectedStatuses.includes(col.id) : false;
      });
    }

    if (filterCountry) {
      filtered = filtered.filter((l) => l.country?.name === filterCountry);
    }

    if (filterAge) {
      const [minStr, maxStr] = filterAge.split('-');
      const min = parseInt(minStr, 10);
      const max = parseInt(maxStr, 10);
      filtered = filtered.filter(
        (l) => l.age != null && l.age >= min && l.age <= max,
      );
    }

    const map: Record<string, Lead[]> = {};
    for (const col of COLUMNS) map[col.id] = [];
    for (const lead of filtered) {
      // Kategoriyasi bor leadlar status ustunida ko'rinmaydi
      if (lead.category) continue;
      const col = COLUMNS.find((c) => c.statuses.includes(lead.status));
      if (col) map[col.id].push(lead);
    }
    return map;
  }, [leads, selectedStatuses, filterCountry, filterAge]);

  // Kategoriya bo'yicha guruhlangan leadlar
  const categoryLeadsMap = useMemo(() => {
    const map: Record<string, Lead[]> = {};
    for (const cat of categories) map[cat.id] = [];

    let filtered = leads.filter((l) => l.category);

    if (filterCountry) {
      filtered = filtered.filter((l) => l.country?.name === filterCountry);
    }
    if (filterAge) {
      const [minStr, maxStr] = filterAge.split('-');
      const min = parseInt(minStr, 10);
      const max = parseInt(maxStr, 10);
      filtered = filtered.filter(
        (l) => l.age != null && l.age >= min && l.age <= max,
      );
    }

    for (const lead of filtered) {
      if (lead.category && map[lead.category.id]) {
        map[lead.category.id].push(lead);
      }
    }
    return map;
  }, [leads, categories, filterCountry, filterAge]);

  const totalLeads = leads.length;
  const filteredTotal = Object.values(columnLeadsMap).reduce(
    (s, arr) => s + arr.length,
    0,
  );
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
    setSearchQuery('');
    setDebouncedSearch('');
    setFilterCountry('');
    setFilterAge('');
    setFilterStatus('');
    setColumnPages({});
    setTablePage(1);
  }, []);
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const col of COLUMNS) counts[col.id] = 0;
    for (const lead of leads) {
      const col = COLUMNS.find((c) => c.statuses.includes(lead.status));
      if (col) counts[col.id]++;
    }
    return counts;
  }, [leads]);

  const setColumnPage = useCallback((colId: string, page: number) => {
    setColumnPages((prev) => ({ ...prev, [colId]: page }));
  }, []);
  const getLeadColumnId = useCallback((lead: Lead): string | null => {
    const col = COLUMNS.find((c) => c.statuses.includes(lead.status));
    return col?.id || null;
  }, []);

  const handleDragStart = useCallback(
    (e: React.DragEvent, lead: Lead) => {
      const colId = getLeadColumnId(lead);
      draggedLeadRef.current = lead;
      dragSourceColumnRef.current = colId;
      setDraggedLead(lead);
      setDragSourceColumn(colId);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', lead.id);

      // Card'ni drag image sifatida ko'rsatish
      const card = e.currentTarget as HTMLElement;
      const rect = card.getBoundingClientRect();
      const offsetX = e.clientX - rect.left;
      const offsetY = e.clientY - rect.top;
      e.dataTransfer.setDragImage(card, offsetX, offsetY);
    },
    [getLeadColumnId],
  );

  const handleDragOver = useCallback((e: React.DragEvent, columnId: string) => {
    const srcCol = dragSourceColumnRef.current;
    if (!srcCol) return;

    // "Yangi" ustuniga tashlash TAQIQLANGAN
    if (columnId === 'new') {
      e.dataTransfer.dropEffect = 'none';
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    // Kategoriya ustuniga tashlash — har doim ruxsat
    if (columnId.startsWith('cat_')) {
      e.dataTransfer.dropEffect = 'move';
      setDragOverColumn(columnId);
      return;
    }

    // Kategoriyadan status ustuniga tashlash — har doim ruxsat
    if (srcCol.startsWith('cat_')) {
      e.dataTransfer.dropEffect = 'move';
      setDragOverColumn(columnId);
      return;
    }

    // Status → Status: faqat ruxsat etilgan o'tishlar
    const transitions = allowedColumnTransitions[srcCol] || [];
    e.dataTransfer.dropEffect = transitions.includes(columnId)
      ? 'move'
      : 'none';
    setDragOverColumn(columnId);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (related && e.currentTarget.contains(related)) return;
    setDragOverColumn(null);
  }, []);

  const handleDragEnd = useCallback(() => {
    draggedLeadRef.current = null;
    dragSourceColumnRef.current = null;
    setDraggedLead(null);
    setDragSourceColumn(null);
    setDragOverColumn(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, targetColumnId: string) => {
      e.preventDefault();
      setDragOverColumn(null);

      const lead = draggedLeadRef.current;
      const srcCol = dragSourceColumnRef.current;

      if (!lead || !srcCol) {
        handleDragEnd();
        return;
      }

      if (srcCol === targetColumnId) {
        handleDragEnd();
        return;
      }

      // "Yangi" ustuniga tashlash TAQIQLANGAN
      if (targetColumnId === 'new') {
        handleDragEnd();
        return;
      }

      if (targetColumnId.startsWith('cat_')) {
        const categoryId = targetColumnId.replace('cat_', '');
        // Allaqachon shu kategoriyada bo'lsa — hech narsa qilmaymiz
        if (lead.category?.id === categoryId) {
          handleDragEnd();
          return;
        }
        handleDragEnd();
        await handleAssignCategory(lead.id, categoryId);
        return;
      }

      // Agar lead kategoriyada bo'lsa va status ustuniga tashlanayotgan bo'lsa
      // — avval kategoriyadan chiqaramiz (categoryId = null)
      if (srcCol.startsWith('cat_') && lead.category) {
        handleDragEnd();
        await handleAssignCategory(lead.id, null);
        return;
      }

      const transitions = allowedColumnTransitions[srcCol] || [];
      if (!transitions.includes(targetColumnId)) {
        handleDragEnd();
        return;
      }

      // Operator ustuniga ko'chirish — operator tayinlash modali kerak
      if (targetColumnId === 'operator') {
        openAssignModal(lead, 'operator');
        handleDragEnd();
        return;
      }

      // Admin tayyor ustuniga ko'chirish — admin tayinlash modali kerak
      if (targetColumnId === 'admin_ready') {
        openAssignModal(lead, 'admin');
        handleDragEnd();
        return;
      }

      // Boshqa holatlar — API orqali statusni o'zgartirish
      const targetStatus = columnTargetStatus[targetColumnId];
      if (!targetStatus) {
        handleDragEnd();
        return;
      }

      // Optimistic update — darhol UI da ko'rsatish
      const previousLeads = [...leads];
      const targetColumn = COLUMNS.find((c) => c.id === targetColumnId);
      setLeads((prev) =>
        prev.map((l) =>
          l.id === lead.id ? { ...l, status: targetStatus } : l,
        ),
      );
      handleDragEnd();

      try {
        await ropApi.updateLeadStatus(lead.id, { status: targetStatus });
        toast(
          'success',
          `Lead "${targetColumn?.label || targetColumnId}" ustuniga ko'chirildi`,
        );
      } catch (err: any) {
        console.error(
          "[ROP Leads] Status o'zgartirish xatosi:",
          err?.response?.data || err.message,
        );
        // Xatolik bo'lsa — eski holatga qaytarish
        setLeads(previousLeads);
        toast(
          'error',
          `Statusni o'zgartirish xatosi: ${err?.response?.data?.message || err.message}`,
        );
      }
    },
    [handleDragEnd, handleAssignCategory, leads, toast],
  );
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoScrollTimerRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const isLongPressRef = useRef(false);
  const lastMousePosRef = useRef<{ clientX: number; clientY: number } | null>(
    null,
  );

  // Helper: find cards intersecting the selection rectangle
  // Only selects leads from 'new' (for operator assignment) and 'success_operator' (for admin assignment) columns
  const findSelectedCards = useCallback(
    (start: { x: number; y: number }, end: { x: number; y: number }) => {
      if (!kanbanRef.current) return new Set<string>();
      const selRect = {
        left: Math.min(start.x, end.x),
        top: Math.min(start.y, end.y),
        right: Math.max(start.x, end.x),
        bottom: Math.max(start.y, end.y),
      };
      const container = kanbanRef.current;
      const cards = container.querySelectorAll('[data-lead-id]');
      const newSelected = new Set<string>();
      const containerRect = container.getBoundingClientRect();
      // Build set of selectable lead IDs (only new and success_operator columns)
      const selectableIds = new Set<string>();
      for (const lead of leads) {
        const col = COLUMNS.find((c) => c.statuses.includes(lead.status));
        if (col && (col.id === 'new' || col.id === 'success_operator')) {
          selectableIds.add(lead.id);
        }
      }
      cards.forEach((card) => {
        const cardRect = card.getBoundingClientRect();
        const cardRelative = {
          left: cardRect.left - containerRect.left + container.scrollLeft,
          top: cardRect.top - containerRect.top + container.scrollTop,
          right: cardRect.right - containerRect.left + container.scrollLeft,
          bottom: cardRect.bottom - containerRect.top + container.scrollTop,
        };
        if (
          cardRelative.left < selRect.right &&
          cardRelative.right > selRect.left &&
          cardRelative.top < selRect.bottom &&
          cardRelative.bottom > selRect.top
        ) {
          const leadId = card.getAttribute('data-lead-id');
          if (leadId && selectableIds.has(leadId)) newSelected.add(leadId);
        }
      });
      return newSelected;
    },
    [leads],
  );

  // Auto-scroll: when dragging near edges, scroll the kanban container
  const startAutoScroll = useCallback(() => {
    if (autoScrollTimerRef.current) return;
    autoScrollTimerRef.current = setInterval(() => {
      if (
        !kanbanRef.current ||
        !lastMousePosRef.current ||
        !isLongPressRef.current
      )
        return;
      const container = kanbanRef.current;
      const rect = container.getBoundingClientRect();
      const { clientX, clientY } = lastMousePosRef.current;
      const EDGE = 60;
      const SPEED = 12;

      // Horizontal auto-scroll
      if (clientX < rect.left + EDGE) {
        container.scrollLeft -= SPEED;
      } else if (clientX > rect.right - EDGE) {
        container.scrollLeft += SPEED;
      }
      // Vertical auto-scroll
      if (clientY < rect.top + EDGE) {
        container.scrollTop -= SPEED;
      } else if (clientY > rect.bottom - EDGE) {
        container.scrollTop += SPEED;
      }

      // Update selection end to match scroll position
      const x = clientX - rect.left + container.scrollLeft;
      const y = clientY - rect.top + container.scrollTop;
      setSelectionEnd({ x, y });
    }, 16);
  }, []);

  const stopAutoScroll = useCallback(() => {
    if (autoScrollTimerRef.current) {
      clearInterval(autoScrollTimerRef.current);
      autoScrollTimerRef.current = null;
    }
  }, []);

  // Right-click down: start long-press timer
  const handleRightMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 2 || !kanbanRef.current) return;
      e.preventDefault();
      const rect = kanbanRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left + kanbanRef.current.scrollLeft;
      const y = e.clientY - rect.top + kanbanRef.current.scrollTop;
      lastMousePosRef.current = { clientX: e.clientX, clientY: e.clientY };

      // Start long-press timer (300ms for fast response)
      longPressTimerRef.current = setTimeout(() => {
        isLongPressRef.current = true;
        setSelectionStart({ x, y });
        setSelectionEnd({ x, y });
        setIsSelecting(true);
        setSelectedLeadIds(new Set());
        startAutoScroll();
      }, 300);
    },
    [startAutoScroll],
  );

  // Mouse move: update selection in real-time
  const handleRightMouseMove = useCallback(
    (e: React.MouseEvent) => {
      lastMousePosRef.current = { clientX: e.clientX, clientY: e.clientY };

      // If long-press hasn't triggered yet, check if mouse moved too much (cancel long-press)
      if (longPressTimerRef.current && !isLongPressRef.current) {
        // Allow some wiggle room (5px)
        return;
      }

      if (!isLongPressRef.current || !isSelecting || !kanbanRef.current) return;

      const rect = kanbanRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left + kanbanRef.current.scrollLeft;
      const y = e.clientY - rect.top + kanbanRef.current.scrollTop;
      setSelectionEnd({ x, y });

      // Real-time card highlighting
      if (selectionStart) {
        const newSelected = findSelectedCards(selectionStart, { x, y });
        setSelectedLeadIds(newSelected);
      }
    },
    [isSelecting, selectionStart, findSelectedCards],
  );

  // Mouse up: finalize selection
  const handleRightMouseUp = useCallback(
    (e: React.MouseEvent) => {
      // Clear long-press timer
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      stopAutoScroll();

      if (e.button !== 2) return;

      if (
        !isLongPressRef.current ||
        !isSelecting ||
        !selectionStart ||
        !selectionEnd ||
        !kanbanRef.current
      ) {
        isLongPressRef.current = false;
        setIsSelecting(false);
        return;
      }

      isLongPressRef.current = false;
      setIsSelecting(false);

      // Final selection
      const newSelected = findSelectedCards(selectionStart, selectionEnd);
      setSelectedLeadIds(newSelected);
      setSelectionStart(null);
      setSelectionEnd(null);
    },
    [
      isSelecting,
      selectionStart,
      selectionEnd,
      findSelectedCards,
      stopAutoScroll,
    ],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
      if (autoScrollTimerRef.current) clearInterval(autoScrollTimerRef.current);
    };
  }, []);

  const selectionRect = useMemo(() => {
    if (!selectionStart || !selectionEnd || !isSelecting) return null;
    return {
      left: Math.min(selectionStart.x, selectionEnd.x),
      top: Math.min(selectionStart.y, selectionEnd.y),
      width: Math.abs(selectionEnd.x - selectionStart.x),
      height: Math.abs(selectionEnd.y - selectionStart.y),
    };
  }, [selectionStart, selectionEnd, isSelecting]);
  const [filterStatus, setFilterStatus] = useState('');
  const allFilteredLeads = useMemo(() => {
    let filtered = leads;
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter((l) => {
        const col = COLUMNS.find((c) => c.statuses.includes(l.status));
        return col ? selectedStatuses.includes(col.id) : false;
      });
    }
    if (filterCountry) {
      filtered = filtered.filter((l) => l.country?.name === filterCountry);
    }
    if (filterAge) {
      const [minStr, maxStr] = filterAge.split('-');
      const min = parseInt(minStr, 10);
      const max = parseInt(maxStr, 10);
      filtered = filtered.filter(
        (l) => l.age != null && l.age >= min && l.age <= max,
      );
    }
    if (filterStatus) {
      filtered = filtered.filter((l) => l.status === filterStatus);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((lead) => {
        const name = getDisplayName(lead).toLowerCase();
        const phone = (lead.phone || '').toLowerCase();
        const country = (
          lead.targetCountry ||
          lead.country?.name ||
          ''
        ).toLowerCase();
        return name.includes(q) || phone.includes(q) || country.includes(q);
      });
    }
    return filtered;
  }, [
    leads,
    selectedStatuses,
    filterCountry,
    filterAge,
    filterStatus,
    searchQuery,
  ]);

  const filteredCount = allFilteredLeads.length;
  const hasActiveFilters =
    selectedStatuses.length > 0 ||
    searchQuery.trim() !== '' ||
    filterCountry !== '' ||
    filterAge !== '' ||
    filterStatus !== '';

  // Table pagination
  const [tablePage, setTablePage] = useState(1);
  const TABLE_PAGE_SIZE = 15;

  // Stage 6.5: hydrate list filters from the URL and mirror changes back.
  useEffect(() => {
    const u = readUrlFilters([
      'search',
      'status',
      'country',
      'age',
      'fstatus',
      'page',
      'view',
    ] as const);
    if (u.search) {
      setSearchQuery(u.search);
      setDebouncedSearch(u.search);
    }
    if (u.status) setSelectedStatuses(parseUrlList(u.status));
    if (u.country) setFilterCountry(u.country);
    if (u.age) setFilterAge(u.age);
    if (u.fstatus) setFilterStatus(u.fstatus);
    if (u.page) setTablePage(parseUrlPage(u.page));
    if (u.view === 'table' || u.view === 'kanban') setViewMode(u.view);
  }, []);
  useUrlFilters({
    search: debouncedSearch,
    status: selectedStatuses,
    country: filterCountry,
    age: filterAge,
    fstatus: filterStatus,
    page: tablePage > 1 ? tablePage : '',
    view: viewMode === 'table' ? 'table' : '',
  });

  // Table multi-select - removed (table is view-only, selection via kanban)

  // Determine what types of leads are selected (new vs success_operator)
  const selectedNewLeadIds = useMemo(() => {
    const newStatuses = COLUMNS.find((c) => c.id === 'new')?.statuses || [];
    return new Set(
      Array.from(selectedLeadIds).filter((id) => {
        const lead = leads.find((l) => l.id === id);
        return lead && newStatuses.includes(lead.status);
      }),
    );
  }, [selectedLeadIds, leads]);

  const selectedSuccessLeadIds = useMemo(() => {
    const successStatuses =
      COLUMNS.find((c) => c.id === 'success_operator')?.statuses || [];
    return new Set(
      Array.from(selectedLeadIds).filter((id) => {
        const lead = leads.find((l) => l.id === id);
        return lead && successStatuses.includes(lead.status);
      }),
    );
  }, [selectedLeadIds, leads]);

  const handleAutoDistribute = useCallback(async () => {
    setIsAutoDistributing(true);
    try {
      const response = await ropApi.autoDistributeLeads();
      const result = response.data || {};
      if (!result.total) {
        toast('info', "Taqsimlanmagan yangi lid yo'q");
      } else {
        toast(
          'success',
          `${result.assigned} ta lid operatorlarga avtomatik tayinlandi${result.skipped ? `, ${result.skipped} ta o'tkazib yuborildi` : ''}`,
        );
      }
      fetchLeads(true);
    } catch (err: any) {
      toast(
        'error',
        err?.response?.data?.message || 'Avtomatik taqsimlashda xatolik yuz berdi',
      );
    } finally {
      setIsAutoDistributing(false);
    }
  }, [fetchLeads, toast]);

  const handleBulkAssign = useCallback(async () => {
    if (bulkAssignType === 'operator') {
      if (selectedNewLeadIds.size === 0 || !bulkAssignOperatorId) return;
      setIsBulkAssigning(true);
      try {
        const promises = Array.from(selectedNewLeadIds).map((leadId) =>
          ropApi.assignToOperator(leadId, bulkAssignOperatorId),
        );
        await Promise.all(promises);
        toast(
          'success',
          `${selectedNewLeadIds.size} ta lid operatorga biriktirildi`,
        );
        setShowBulkAssignModal(false);
        setSelectedLeadIds(new Set());
        setBulkAssignOperatorId('');
        fetchLeads(true);
      } catch {
        toast('error', 'Biriktirishda xatolik yuz berdi');
      } finally {
        setIsBulkAssigning(false);
      }
    } else {
      if (selectedSuccessLeadIds.size === 0 || !bulkAssignAdminId) return;
      setIsBulkAssigning(true);
      try {
        const promises = Array.from(selectedSuccessLeadIds).map((leadId) =>
          ropApi.assignToAdmin(leadId, bulkAssignAdminId),
        );
        await Promise.all(promises);
        toast(
          'success',
          `${selectedSuccessLeadIds.size} ta lid adminga yuborildi`,
        );
        setShowBulkAssignModal(false);
        setSelectedLeadIds(new Set());
        setBulkAssignAdminId('');
        fetchLeads(true);
      } catch {
        toast('error', 'Adminga yuborishda xatolik yuz berdi');
      } finally {
        setIsBulkAssigning(false);
      }
    }
  }, [
    bulkAssignType,
    selectedNewLeadIds,
    selectedSuccessLeadIds,
    bulkAssignOperatorId,
    bulkAssignAdminId,
    fetchLeads,
    toast,
  ]);
  if (isLoading) {
    return (
      <div className="space-y-4">
        <LeadsSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-lg p-4 text-[var(--econ-negative)] text-sm">
          <p className="font-medium">Leadlarni yuklashda xatolik!</p>
          <p className="mt-1 text-[var(--econ-negative)]">{error}</p>
          <button
            onClick={() => fetchLeads()}
            className="mt-2 text-xs underline hover:text-[var(--econ-negative)]"
          >
            Qayta urinish
          </button>
        </div>
      )}
      <div
        className="relative rounded-2xl border border-[var(--border-primary)]"
        style={{
          background: 'var(--bg-card)',
          boxShadow: 'var(--shadow-sm)',
          overflow: 'visible',
        }}
      >
        <div className="relative px-5 py-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40">
                <Target className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                    Leadlar bazasi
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
                    ? t('rop_leads_filtered')
                    : t('rop_leads_subtitle')}
                </p>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
              <div className="hidden lg:flex items-center gap-2">
                {COLUMNS.slice(0, 4).map((col) => {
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
                      title={t(col.label as Parameters<typeof t>[0])}
                    >
                      <ColIcon className="w-3 h-3 opacity-70" />
                      {count}
                    </div>
                  );
                })}
              </div>

              <div className="hidden lg:block w-px h-7 bg-[var(--border-primary)]" />
              <button
                onClick={openCreateCategoryModal}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--econ-positive)] bg-[var(--success-soft)] hover:bg-[var(--success-soft)] border border-[var(--success)]/40 rounded-lg transition"
                title={t('rop_leads_category_create_hint')}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                {t('rop_leads_category_btn')}
              </button>
              {rejectedLeads.length > 0 && (
                <button
                  onClick={() => setShowRejectedModal(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-[var(--econ-negative)] bg-[var(--error-soft)] hover:bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-lg transition"
                  title={t('rop_leads_delete_rejected_title')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t('rop_leads_delete_rejected')}
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-[var(--error-soft)] text-[var(--econ-negative)] text-[10px] font-bold tabular-nums">
                    {rejectedLeads.length}
                  </span>
                </button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={handleAutoDistribute}
                disabled={isAutoDistributing}
                className="text-[var(--econ-positive)] h-8 text-xs border-[var(--success)]/40 hover:bg-[var(--success-soft)]"
                aria-label="Yangi lidlarni avtomatik taqsimlash"
                title="Yangi (NEW) lidlarni eng kam yuklangan operatorlarga avtomatik tayinlash"
              >
                <Zap
                  className={`h-3.5 w-3.5 mr-1.5 ${isAutoDistributing ? 'animate-pulse' : ''}`}
                />
                Avtomatik taqsimlash
              </Button>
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
                {t('rop_leads_refresh')}
              </Button>
              <div className="flex items-center gap-0.5 p-0.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg">
                <button
                  onClick={() => setViewMode('kanban')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                    viewMode === 'kanban'
                      ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                  aria-label={t('rop_leads_kanban_view')}
                >
                  <LayoutGrid className="w-3 h-3" />
                  {t('rop_leads_kanban')}
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                    viewMode === 'table'
                      ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                  }`}
                  aria-label={t('rop_leads_table_view')}
                >
                  <List className="w-3 h-3" />
                  {t('rop_leads_table')}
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
                onKeyDown={handleSearchKeyDown}
                placeholder={t('rop_leads_search_ph')}
                aria-label={t('rop_leads_search_label')}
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
                type="button"
                onClick={() => setCountryDropdownOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 px-2.5 py-[5px] rounded-lg text-[11px] font-medium border transition ${
                  filterCountry
                    ? 'bg-[var(--accent-muted)] border-[var(--accent-primary)]/40 text-[var(--accent-primary)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <Globe className="w-3 h-3" />
                {filterCountry || t('rop_leads_country_filter')}
                <ChevronDown
                  className={`w-2.5 h-2.5 transition-transform ${countryDropdownOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {countryDropdownOpen && (
                <div className="absolute z-[9999] mt-1 w-56 max-h-60 overflow-y-auto bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl shadow-2xl shadow-black/40">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterCountry('');
                      setCountryDropdownOpen(false);
                      setTablePage(1);
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-2 text-[12px] hover:bg-[var(--bg-surface)] transition-colors text-left ${!filterCountry ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]' : 'text-[var(--text-primary)]'}`}
                  >
                    <Globe className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                    {t('rop_leads_country_all')}
                  </button>
                  {uniqueCountries.map((country) => (
                    <button
                      key={country.name}
                      type="button"
                      onClick={() => {
                        setFilterCountry(country.name);
                        setCountryDropdownOpen(false);
                        setTablePage(1);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-[12px] hover:bg-[var(--bg-surface)] transition-colors text-left ${filterCountry === country.name ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]' : 'text-[var(--text-primary)]'}`}
                    >
                      {country.flagUrl ? (
                        <img
                          src={country.flagUrl}
                          alt={country.name}
                          className="w-4 h-3 rounded-sm object-cover"
                        />
                      ) : country.code ? (
                        <span className="text-sm leading-none">
                          {countryCodeToFlag(country.code)}
                        </span>
                      ) : (
                        <Globe className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                      )}
                      <span className="truncate">{country.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <select
              value={filterAge}
              onChange={(e) => {
                setFilterAge(e.target.value);
                setTablePage(1);
              }}
              aria-label="Yosh bo'yicha filter"
              className={`px-2.5 py-[5px] rounded-lg text-[11px] font-medium border transition appearance-none cursor-pointer ${
                filterAge
                  ? 'bg-[var(--accent-muted)] border-[var(--accent-primary)]/40 text-[var(--accent-primary)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-primary)] text-[var(--text-muted)]'
              }`}
            >
              <option value="">{t('rop_leads_age_filter')}</option>
              {AGE_RANGES.filter((r) => r.value).map((range) => (
                <option key={range.value} value={range.value}>
                  {range.label}
                </option>
              ))}
            </select>
            <div className="w-1 h-1 rounded-full bg-[var(--border-hover)]" />
            <div className="flex items-center gap-1.5 flex-wrap">
              <div className="flex items-center gap-1 mr-0.5">
                <Filter className="w-3 h-3 text-[var(--text-dim)]" />
                <span className="text-[9px] font-bold text-[var(--text-dim)] uppercase tracking-wider">
                  Filter
                </span>
              </div>
              {COLUMNS.map((col) => {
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
                    title={t(col.label as Parameters<typeof t>[0])}
                  >
                    <ColIcon className="w-2.5 h-2.5" />
                    {t(col.label as Parameters<typeof t>[0])}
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
                  title={t('rop_leads_clear_filters')}
                >
                  <X className="w-2.5 h-2.5" />
                  {t('rop_leads_clear_filters')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {viewMode === 'kanban' && (
        <div
          ref={kanbanRef}
          onContextMenu={(e) => e.preventDefault()}
          onMouseDown={handleRightMouseDown}
          onMouseMove={handleRightMouseMove}
          onMouseUp={handleRightMouseUp}
          className="relative flex gap-3 overflow-x-auto pb-2 kanban-scroll"
          style={{ minHeight: 'calc(100vh - 240px)' }}
        >
          {selectionRect && (
            <div
              className="absolute border-2 border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] rounded-lg pointer-events-none z-40"
              style={{
                left: selectionRect.left,
                top: selectionRect.top,
                width: selectionRect.width,
                height: selectionRect.height,
              }}
            />
          )}
          {COLUMNS.map((column, colIndex) => {
            const all = columnLeadsMap[column.id] || [];
            const page = columnPages[column.id] || 1;
            const start = (page - 1) * ITEMS_PER_PAGE;
            const paginated = all.slice(start, start + ITEMS_PER_PAGE);
            const ColIcon = column.icon;

            // Drag visual feedback
            const isFromCategory =
              dragSourceColumn?.startsWith('cat_') ?? false;
            const canDrop =
              (isFromCategory && dragSourceColumn !== column.id) ||
              (dragSourceColumn != null &&
                dragSourceColumn !== column.id &&
                (allowedColumnTransitions[dragSourceColumn] || []).includes(
                  column.id,
                ));
            const isDragOver = dragOverColumn === column.id;
            const isSource = dragSourceColumn === column.id;

            return (
              <React.Fragment key={column.id}>
                <div
                  className={`flex flex-col rounded-2xl overflow-hidden bg-[var(--bg-surface)] border-2 transition duration-200 min-w-[280px] w-[280px] flex-shrink-0 ${
                    isDragOver && canDrop
                      ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] scale-[1.01] shadow-lg '
                      : isDragOver && !canDrop && !isSource
                        ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                        : dragSourceColumn && canDrop
                          ? 'border-[var(--accent-primary)]/40 border-dashed'
                          : 'border-[var(--border-primary)]'
                  }`}
                  onDragOver={(e) => handleDragOver(e, column.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, column.id)}
                >
                  <div className="p-3 flex-shrink-0 border-b border-[var(--border-primary)]">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-7 h-7 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: column.color + '18' }}
                        >
                          <ColIcon
                            className="w-3.5 h-3.5"
                            style={{ color: column.color }}
                          />
                        </div>
                        <h2 className="text-[12px] font-bold text-[var(--text-primary)] leading-tight truncate">
                          {t(column.label as Parameters<typeof t>[0])}
                        </h2>
                      </div>
                      <span
                        className="text-[11px] font-bold px-1.5 py-0.5 rounded-md"
                        style={{
                          backgroundColor: column.color + '15',
                          color: column.color,
                        }}
                      >
                        {all.length}
                      </span>
                    </div>
                    <div className="mt-2 h-[3px] rounded-full bg-[var(--bg-primary)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-[width] duration-500"
                        style={{
                          width: `${totalLeads > 0 ? (all.length / totalLeads) * 100 : 0}%`,
                          backgroundColor: column.color,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-2 kanban-scroll">
                    {paginated.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-10 text-center">
                        <ColIcon className="w-5 h-5 text-[var(--text-dim)] mb-1.5" />
                        <p className="text-[11px] text-[var(--text-dim)]">
                          Lid yo&apos;q
                        </p>
                      </div>
                    ) : (
                      paginated.map((lead) => (
                        <LeadCard
                          key={lead.id}
                          lead={lead}
                          column={column}
                          canDrag={
                            (allowedColumnTransitions[column.id] || []).length >
                            0
                          }
                          isDragging={draggedLead?.id === lead.id}
                          isSelected={selectedLeadIds.has(lead.id)}
                          onDragStart={handleDragStart}
                          onDragEnd={handleDragEnd}
                          onAssignOperator={(l) =>
                            openAssignModal(l, 'operator')
                          }
                          onAssignAdmin={(l) => openAssignModal(l, 'admin')}
                          onAssignCategory={handleAssignCategory}
                          onDeleteRejected={(l) =>
                            confirmAndDeleteRejected([l.id])
                          }
                          categories={categories}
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

                {/* "Yangi" ustunidan keyin kategoriya ustunlarini ko'rsatish */}
                {colIndex === 0 &&
                  categories.map((cat) => {
                    const CatIcon = CATEGORY_ICONS[cat.icon] || Folder;
                    const catLeads = categoryLeadsMap[cat.id] || [];
                    const catColId = `cat_${cat.id}`;
                    const isCatDragOver = dragOverColumn === catColId;
                    const isCatDropTarget =
                      draggedLead != null &&
                      draggedLead.category?.id !== cat.id;
                    return (
                      <div
                        key={`cat-${cat.id}`}
                        className={`flex flex-col rounded-2xl overflow-hidden bg-[var(--bg-surface)] border-2 transition duration-200 min-w-[280px] w-[280px] flex-shrink-0 ${
                          isCatDragOver && isCatDropTarget
                            ? 'border-[var(--success)]/40 bg-[var(--success-soft)] scale-[1.01] shadow-lg '
                            : isCatDragOver && !isCatDropTarget
                              ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                              : draggedLead && isCatDropTarget
                                ? 'border-[var(--success)]/40 border-dashed'
                                : ''
                        }`}
                        style={{
                          borderColor:
                            isCatDragOver || (draggedLead && isCatDropTarget)
                              ? undefined
                              : cat.color + '40',
                        }}
                        onDragOver={(e) => handleDragOver(e, catColId)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, catColId)}
                      >
                        <div
                          className="p-3 flex-shrink-0 border-b border-[var(--border-primary)]"
                          style={{ background: cat.color + '08' }}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div
                                className="w-7 h-7 rounded-lg flex items-center justify-center"
                                style={{ backgroundColor: cat.color + '25' }}
                              >
                                <CatIcon
                                  className="w-3.5 h-3.5"
                                  style={{ color: cat.color }}
                                />
                              </div>
                              <h2 className="text-[12px] font-bold text-[var(--text-primary)] leading-tight truncate">
                                {cat.name}
                              </h2>
                            </div>
                            <div className="flex items-center gap-1">
                              <span
                                className="text-[11px] font-bold px-1.5 py-0.5 rounded-md"
                                style={{
                                  backgroundColor: cat.color + '15',
                                  color: cat.color,
                                }}
                              >
                                {catLeads.length}
                              </span>
                              <button
                                onClick={() => openEditCategoryModal(cat)}
                                className="p-1 rounded-lg hover:bg-[var(--bg-primary)] transition-colors"
                                title={t('rop_ops_edit')}
                                aria-label={t('rop_ops_edit')}
                              >
                                <Pencil className="h-3 w-3 text-[var(--text-dim)]" />
                              </button>
                              <button
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="p-1 rounded-lg hover:bg-[var(--error-soft)] transition-colors"
                                title={t('rop_ops_delete')}
                                aria-label={t('rop_ops_delete')}
                              >
                                <Trash2 className="h-3 w-3 text-[var(--econ-negative)]" />
                              </button>
                            </div>
                          </div>
                          <div className="mt-2 h-[3px] rounded-full bg-[var(--bg-primary)] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-[width] duration-500"
                              style={{
                                width: `${totalLeads > 0 ? (catLeads.length / totalLeads) * 100 : 0}%`,
                                backgroundColor: cat.color,
                              }}
                            />
                          </div>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 space-y-2 kanban-scroll">
                          {catLeads.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-10 text-center">
                              <CatIcon className="w-5 h-5 text-[var(--text-dim)] mb-1.5" />
                              <p className="text-[11px] text-[var(--text-dim)]">
                                Bo&apos;sh
                              </p>
                            </div>
                          ) : (
                            catLeads.map((lead) => {
                              // Lead'ning haqiqiy status ustunini topamiz
                              const realCol =
                                COLUMNS.find((c) =>
                                  c.statuses.includes(lead.status),
                                ) || COLUMNS[0];
                              return (
                                <LeadCard
                                  key={lead.id}
                                  lead={lead}
                                  column={realCol}
                                  canDrag
                                  isDragging={draggedLead?.id === lead.id}
                                  isSelected={selectedLeadIds.has(lead.id)}
                                  onDragStart={(e, l) => {
                                    draggedLeadRef.current = l;
                                    dragSourceColumnRef.current = catColId;
                                    setDraggedLead(l);
                                    setDragSourceColumn(catColId);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', l.id);
                                    const card = e.currentTarget as HTMLElement;
                                    const rect = card.getBoundingClientRect();
                                    e.dataTransfer.setDragImage(
                                      card,
                                      e.clientX - rect.left,
                                      e.clientY - rect.top,
                                    );
                                  }}
                                  onDragEnd={handleDragEnd}
                                  onAssignOperator={(l) =>
                                    openAssignModal(l, 'operator')
                                  }
                                  onAssignAdmin={(l) =>
                                    openAssignModal(l, 'admin')
                                  }
                                  onAssignCategory={handleAssignCategory}
                                  onDeleteRejected={(l) =>
                                    confirmAndDeleteRejected([l.id])
                                  }
                                  categories={categories}
                                />
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
              </React.Fragment>
            );
          })}
        </div>
      )}
      {viewMode === 'table' && (
        <div className="rounded-xl bg-[var(--bg-card)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: 'var(--bg-surface)' }}>
                  <th className="text-center px-3 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider w-12">
                    #
                  </th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_name')}
                  </th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_phone')}
                  </th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_country')}
                  </th>
                  <th className="text-center px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_age')}
                  </th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_status')}
                  </th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_operator')}
                  </th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_date')}
                  </th>
                  <th className="text-center px-4 py-2.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    {t('rop_leads_col_actions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const tableStart = (tablePage - 1) * TABLE_PAGE_SIZE;
                  const tableLeads = allFilteredLeads.slice(
                    tableStart,
                    tableStart + TABLE_PAGE_SIZE,
                  );
                  if (tableLeads.length === 0) {
                    return (
                      <tr>
                        <td colSpan={9} className="px-4 py-16 text-center">
                          <div className="flex flex-col items-center gap-2">
                            <Users className="w-8 h-8 text-[var(--text-dim)]" />
                            <p className="text-sm text-[var(--text-dim)]">
                              {t('rop_leads_not_found')}
                            </p>
                          </div>
                        </td>
                      </tr>
                    );
                  }
                  return tableLeads.map((lead, idx) => {
                    const name = getDisplayName(lead);
                    const firstName =
                      lead.firstName || name.split(' ')[0] || name;
                    const lastName =
                      lead.lastName || name.split(' ').slice(1).join(' ');
                    const col = COLUMNS.find((c) =>
                      c.statuses.includes(lead.status),
                    );
                    const country =
                      lead.targetCountry || lead.country?.name || '—';
                    const tblIso = getCountryIso(
                      country !== '—' ? country : null,
                      lead.country?.code,
                    );
                    const flagSrc =
                      lead.country?.flagUrl ||
                      (tblIso ? `/proxy/flags/w40/${tblIso}.png` : null);
                    const rowNumber = tableStart + idx + 1;
                    const tblAge =
                      lead.age != null
                        ? lead.age
                        : lead.birthDate
                          ? Math.floor(
                              (Date.now() -
                                new Date(lead.birthDate).getTime()) /
                                (365.25 * 24 * 60 * 60 * 1000),
                            )
                          : null;

                    return (
                      <tr
                        key={lead.id}
                        className="hover:bg-[var(--bg-hover)] transition-colors group"
                      >
                        <td className="px-3 py-2.5 text-center">
                          <span className="text-[11px] font-medium text-[var(--text-dim)] tabular-nums">
                            {rowNumber}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/rop/leads/${lead.id}`}
                            className="flex items-center gap-2.5 min-w-0"
                          >
                            <div
                              className="w-8 h-8 rounded-full p-[2px] flex-shrink-0"
                              style={{ background: col?.color || 'var(--accent-primary)' }}
                            >
                              <div className="w-full h-full rounded-full overflow-hidden bg-[var(--bg-card)] flex items-center justify-center">
                                <img
                                  src={DEFAULT_AVATAR}
                                  alt="Avatar"
                                  className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
                                />
                              </div>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-[var(--text-primary)] truncate leading-tight hover:text-[var(--accent-primary)] transition-colors">
                                {firstName}
                              </p>
                              <p className="text-[10px] text-[var(--text-dim)] truncate">
                                {lastName}
                              </p>
                            </div>
                          </Link>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-[13px] text-[var(--text-secondary)]">
                            {lead.phone}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
                            {flagSrc ? (
                              <img
                                src={flagSrc}
                                alt={country}
                                className="w-4 h-3 rounded-sm object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display =
                                    'none';
                                }}
                              />
                            ) : country !== '—' ? (
                              <Globe className="w-3.5 h-3.5 text-[var(--text-dim)]" />
                            ) : null}
                            {country}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          {tblAge != null && tblAge > 0 ? (
                            <span className="text-[13px] text-[var(--econ-negative)] font-bold">
                              {tblAge}
                            </span>
                          ) : (
                            <span className="text-[13px] text-[var(--text-dim)]">
                              —
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          {col && (
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold"
                              style={{
                                backgroundColor: col.color + '15',
                                color: col.color,
                              }}
                            >
                              <col.icon className="w-3 h-3" />
                              {t(col.label as Parameters<typeof t>[0])}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-[13px] text-[var(--text-secondary)]">
                            {lead.operator?.fullName || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-[12px] text-[var(--text-muted)]">
                            {formatDate(lead.createdAt)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-center">
                            <Link
                              href={`/rop/leads/${lead.id}`}
                              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition opacity-0 group-hover:opacity-100"
                              title={t('rop_leads_detail')}
                              aria-label={t('rop_leads_detail')}
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
          {allFilteredLeads.length > TABLE_PAGE_SIZE && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-primary)]">
              <p className="text-xs text-[var(--text-muted)]">
                {Math.min(
                  (tablePage - 1) * TABLE_PAGE_SIZE + 1,
                  allFilteredLeads.length,
                )}
                –
                {Math.min(tablePage * TABLE_PAGE_SIZE, allFilteredLeads.length)}
                {' / '}
                {allFilteredLeads.length}
              </p>
              <div className="flex items-center gap-1">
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
                      allFilteredLeads.length / TABLE_PAGE_SIZE,
                    ),
                  },
                  (_, i) => i + 1,
                )
                  .filter((p) => {
                    const total = Math.ceil(
                      allFilteredLeads.length / TABLE_PAGE_SIZE,
                    );
                    if (total <= 5) return true;
                    if (p === 1 || p === total) return true;
                    if (Math.abs(p - tablePage) <= 1) return true;
                    return false;
                  })
                  .map((p, idx, arr) => {
                    const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                    return (
                      <span key={p} className="flex items-center">
                        {showEllipsis && (
                          <span className="px-1 text-[var(--text-dim)] text-xs">
                            …
                          </span>
                        )}
                        <button
                          onClick={() => setTablePage(p)}
                          className={`min-w-[28px] h-7 rounded-lg text-xs font-medium transition ${
                            tablePage === p
                              ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                              : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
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
                        Math.ceil(allFilteredLeads.length / TABLE_PAGE_SIZE),
                        tablePage + 1,
                      ),
                    )
                  }
                  disabled={
                    tablePage >=
                    Math.ceil(allFilteredLeads.length / TABLE_PAGE_SIZE)
                  }
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition"
                  aria-label="Keyingi sahifa"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {selectedLeadIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-5 py-3 bg-[var(--bg-primary)] border border-[var(--accent-primary)]/40 rounded-2xl shadow-2xl shadow-black/40">
          <span className="text-sm font-semibold text-[var(--accent-primary)]">
            {selectedLeadIds.size} ta lid tanlandi
          </span>

          {/* "Yangi" lidlar uchun — Operatorga biriktirish */}
          {selectedNewLeadIds.size > 0 && (
            <Button
              size="sm"
              onClick={() => {
                setBulkAssignType('operator');
                setShowBulkAssignModal(true);
                setBulkAssignOperatorId('');
              }}
              className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
            >
              <UserPlus className="w-4 h-4 mr-1.5" />
              Operatorga ({selectedNewLeadIds.size})
            </Button>
          )}

          {/* "Muvaffaqiyatli sotuv" lidlar uchun — Adminga yuborish */}
          {selectedSuccessLeadIds.size > 0 && (
            <Button
              size="sm"
              onClick={() => {
                setBulkAssignType('admin');
                setShowBulkAssignModal(true);
                setBulkAssignAdminId('');
              }}
              className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
            >
              <Send className="w-4 h-4 mr-1.5" />
              {t('rop_leads_send_admin')} ({selectedSuccessLeadIds.size})
            </Button>
          )}

          <button
            onClick={() => {
              setSelectedLeadIds(new Set());
            }}
            className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors"
            title={t('rop_leads_cancel_selection')}
            aria-label={t('rop_leads_cancel_selection')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      <Modal
        isOpen={showBulkAssignModal}
        onClose={() => setShowBulkAssignModal(false)}
        title={
          bulkAssignType === 'operator'
            ? t('rop_leads_bulk_op')
            : t('rop_leads_bulk_admin')
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-muted)]">
            <span
              className={`font-bold ${bulkAssignType === 'operator' ? 'text-[var(--accent-primary)]' : 'text-[var(--accent-primary)]'}`}
            >
              {bulkAssignType === 'operator'
                ? selectedNewLeadIds.size
                : selectedSuccessLeadIds.size}
            </span>{' '}
            {t('rop_leads_selected')}{' '}
            {bulkAssignType === 'operator'
              ? t('rop_leads_select_op')
              : t('rop_leads_select_admin')}{' '}
            {t('rop_leads_select_suffix')}
          </p>
          <div className="max-h-60 overflow-y-auto border border-[var(--border-primary)] rounded-xl">
            {bulkAssignType === 'operator' ? (
              operators.length === 0 ? (
                <div className="p-3 text-center text-sm text-[var(--text-muted)]">
                  {t('rop_leads_no_operator')}
                </div>
              ) : (
                operators.map((op) => {
                  const kpi = op.kpi || 0;
                  const kpiColor =
                    kpi >= 35
                      ? 'text-[var(--econ-positive)]'
                      : kpi >= 25
                        ? 'text-[var(--warning)]'
                        : 'text-[var(--econ-negative)]';
                  const kpiBg =
                    kpi >= 35
                      ? 'bg-[var(--success-soft)]'
                      : kpi >= 25
                        ? 'bg-[var(--warning-soft)]'
                        : 'bg-[var(--error-soft)]';
                  const isSelected = bulkAssignOperatorId === op.id;
                  return (
                    <div
                      key={op.id}
                      className={`flex items-center justify-between p-3 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[var(--accent-muted)] border-l-2 border-l-blue-500'
                          : 'hover:bg-[var(--bg-surface)] border-l-2 border-l-transparent'
                      }`}
                      onClick={() => setBulkAssignOperatorId(op.id)}
                    >
                      <span
                        className={`text-sm font-medium ${isSelected ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'}`}
                      >
                        {op.fullName}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${kpiBg}`} />
                        <span className={`text-sm font-bold ${kpiColor}`}>
                          {kpi}%
                        </span>
                      </span>
                    </div>
                  );
                })
              )
            ) : admins.length === 0 ? (
              <div className="p-3 text-center text-sm text-[var(--text-muted)]">
                {t('rop_leads_no_admin')}
              </div>
            ) : (
              admins.map((admin) => {
                const isSelected = bulkAssignAdminId === admin.id;
                return (
                  <div
                    key={admin.id}
                    className={`flex items-center justify-between p-3 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[var(--accent-muted)] border-l-2 border-l-violet-500'
                        : 'hover:bg-[var(--bg-surface)] border-l-2 border-l-transparent'
                    }`}
                    onClick={() => setBulkAssignAdminId(admin.id)}
                  >
                    <span
                      className={`text-sm font-medium ${isSelected ? 'text-[var(--accent-primary)]' : 'text-[var(--text-primary)]'}`}
                    >
                      {admin.fullName}
                    </span>
                  </div>
                );
              })
            )}
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowBulkAssignModal(false)}
            >
              {t('rop_ops_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleBulkAssign}
              disabled={
                bulkAssignType === 'operator'
                  ? !bulkAssignOperatorId || isBulkAssigning
                  : !bulkAssignAdminId || isBulkAssigning
              }
            >
              {isBulkAssigning
                ? t('rop_leads_sending')
                : bulkAssignType === 'operator'
                  ? t('rop_leads_assign')
                  : t('rop_leads_send_admin')}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
        title={
          editingCategory
            ? t('rop_leads_category_edit')
            : t('rop_leads_category_new')
        }
      >
        <div className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              {t('rop_leads_cat_name')}
            </label>
            <input
              type="text"
              value={categoryForm.name}
              onChange={(e) =>
                setCategoryForm((f) => ({ ...f, name: e.target.value }))
              }
              placeholder={t('rop_leads_cat_name_ph')}
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              {t('rop_leads_cat_color')}
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={categoryForm.color}
                onChange={(e) =>
                  setCategoryForm((f) => ({ ...f, color: e.target.value }))
                }
                className="w-10 h-10 rounded-lg border border-[var(--border-primary)] cursor-pointer bg-transparent"
              />
              <div className="flex gap-1.5 flex-wrap">
                {COLOR_OPTIONS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setCategoryForm((f) => ({ ...f, color }))}
                    className={`w-7 h-7 rounded-lg border-2 transition ${
                      categoryForm.color === color
                        ? 'border-white scale-110 shadow-lg'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ background: color }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              {t('rop_leads_cat_icon')}
            </label>
            <div className="flex gap-1.5 flex-wrap">
              {ICON_OPTIONS.map((iconName) => {
                const IconComp = CATEGORY_ICONS[iconName];
                return (
                  <button
                    key={iconName}
                    type="button"
                    onClick={() =>
                      setCategoryForm((f) => ({ ...f, icon: iconName }))
                    }
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border-2 transition ${
                      categoryForm.icon === iconName
                        ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] text-[var(--accent-primary)] shadow-sm'
                        : 'border-transparent bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                    }`}
                    title={iconName}
                  >
                    <IconComp
                      className="w-3.5 h-3.5"
                      style={
                        categoryForm.icon === iconName
                          ? { color: categoryForm.color }
                          : undefined
                      }
                    />
                  </button>
                );
              })}
            </div>
          </div>
          {categoryForm.name && (
            <div className="p-3 bg-[var(--bg-surface)] rounded-xl">
              <p className="text-[10px] font-semibold text-[var(--text-dim)] uppercase tracking-wider mb-2">
                Ko&apos;rinishi
              </p>
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: categoryForm.color + '25' }}
                >
                  {(() => {
                    const PreviewIcon =
                      CATEGORY_ICONS[categoryForm.icon] || Folder;
                    return (
                      <PreviewIcon
                        className="w-3.5 h-3.5"
                        style={{ color: categoryForm.color }}
                      />
                    );
                  })()}
                </div>
                <span
                  className="text-[12px] font-semibold"
                  style={{ color: categoryForm.color }}
                >
                  {categoryForm.name}
                </span>
              </div>
            </div>
          )}
          <div className="flex gap-3">
            <button
              onClick={() => setShowCategoryModal(false)}
              className="flex-1 px-4 py-3 border border-[var(--border-primary)] text-[var(--text-secondary)] font-medium rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
            >
              {t('rop_ops_cancel')}
            </button>
            <button
              onClick={handleSaveCategory}
              disabled={!categoryForm.name.trim()}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white font-medium rounded-xl hover:shadow-lg transition disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {editingCategory ? t('rop_ops_save') : t('rop_vac_create_btn')}
            </button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        title={
          assignType === 'operator'
            ? t('rop_leads_assign_op')
            : t('rop_leads_send_admin')
        }
      >
        <div className="space-y-4">
          {selectedLead && (
            <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-xl">
              <div className="w-10 h-10 rounded-full bg-[var(--bg-elevated)] dark:bg-[var(--bg-surface)] flex items-center justify-center text-sm font-bold text-[var(--text-secondary)] dark:text-[var(--text-primary)]">
                {getInitials(getDisplayName(selectedLead))}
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
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              {assignType === 'operator'
                ? t('rop_leads_assign_op_label')
                : t('rop_leads_assign_admin_label')}
            </label>
            {assignType === 'operator' ? (
              <div className="max-h-60 overflow-y-auto border border-[var(--border-primary)] rounded-xl">
                {operators.length === 0 ? (
                  <div className="p-3 text-center text-sm text-[var(--text-muted)]">
                    {t('rop_leads_no_operator')}
                  </div>
                ) : (
                  operators.map((op) => {
                    const kpi = op.kpi || 0;
                    const kpiColor =
                      kpi >= 35
                        ? 'text-[var(--econ-positive)]'
                        : kpi >= 25
                          ? 'text-[var(--warning)]'
                          : 'text-[var(--econ-negative)]';
                    const kpiBg =
                      kpi >= 35
                        ? 'bg-[var(--success-soft)]'
                        : kpi >= 25
                          ? 'bg-[var(--warning-soft)]'
                          : 'bg-[var(--error-soft)]';
                    const isSelected = selectedAssignee === op.id;
                    return (
                      <div
                        key={op.id}
                        className={`flex items-center justify-between p-3 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-brand/10 border-l-2 border-l-brand'
                            : 'hover:bg-[var(--bg-surface)] border-l-2 border-l-transparent'
                        }`}
                        onClick={() => setSelectedAssignee(op.id)}
                      >
                        <span
                          className={`text-sm font-medium ${isSelected ? 'text-brand' : 'text-[var(--text-primary)]'}`}
                        >
                          {op.fullName}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${kpiBg}`} />
                          <span className={`text-sm font-bold ${kpiColor}`}>
                            {kpi}%
                          </span>
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <Select
                options={[
                  { value: '', label: t('rop_leads_select_ph') },
                  ...admins.map((u) => ({
                    value: u.id,
                    label: u.fullName,
                  })),
                ]}
                value={selectedAssignee}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setSelectedAssignee(e.target.value)
                }
              />
            )}
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowAssignModal(false)}
            >
              {t('rop_ops_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleAssign}
              disabled={!selectedAssignee}
            >
              {t('rop_leads_assign')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Rad etilgan leadlarni o'chirish modali */}
      <Modal
        isOpen={showRejectedModal}
        onClose={() => setShowRejectedModal(false)}
        title={t('rop_leads_delete_rejected_title')}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--error-soft)] border border-[var(--error)]/40">
            <Trash2 className="w-4 h-4 text-[var(--econ-negative)] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[var(--econ-negative)] leading-relaxed">
              {t('rop_leads_delete_rejected_desc')}
            </p>
          </div>

          {rejectedLeads.length > 0 && (
            <div className="flex items-center justify-between">
              <button
                onClick={() => {
                  if (selectedRejectedIds.size === rejectedLeads.length) {
                    setSelectedRejectedIds(new Set());
                  } else {
                    setSelectedRejectedIds(
                      new Set(rejectedLeads.map((l) => l.id)),
                    );
                  }
                }}
                className="text-[12px] font-medium text-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                {selectedRejectedIds.size === rejectedLeads.length
                  ? t('rop_leads_delete_deselect_all')
                  : t('rop_leads_delete_select_all')}
              </button>
              <span className="text-[11px] text-[var(--text-dim)] tabular-nums">
                {selectedRejectedIds.size} / {rejectedLeads.length}
              </span>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto border border-[var(--border-primary)] rounded-xl divide-y divide-[var(--border-primary)]">
            {rejectedLeads.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-[var(--text-muted)]">
                {t('rop_leads_delete_empty')}
              </div>
            ) : (
              rejectedLeads.map((lead) => {
                const checked = selectedRejectedIds.has(lead.id);
                const statusLabel = STATUS_LABELS[lead.status] || lead.status;
                return (
                  <div
                    key={lead.id}
                    className="flex items-center gap-2.5 p-2.5 hover:bg-[var(--bg-surface)] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRejectedSelection(lead.id)}
                      className="w-4 h-4 rounded accent-rose-500 cursor-pointer flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-medium text-[var(--text-primary)] truncate">
                        {getDisplayName(lead)}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)] truncate">
                        {lead.phone}
                      </p>
                    </div>
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] flex-shrink-0">
                      {statusLabel}
                    </span>
                    <button
                      onClick={() => confirmAndDeleteRejected([lead.id])}
                      disabled={isDeletingRejected}
                      className="p-1.5 rounded-lg text-[var(--econ-negative)] hover:bg-[var(--error-soft)] disabled:opacity-40 transition-colors flex-shrink-0"
                      title={t('rop_leads_delete_one')}
                      aria-label={t('rop_leads_delete_one')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() =>
                confirmAndDeleteRejected(Array.from(selectedRejectedIds))
              }
              disabled={isDeletingRejected || selectedRejectedIds.size === 0}
            >
              {t('rop_leads_delete_selected')}
              {selectedRejectedIds.size > 0 && ` (${selectedRejectedIds.size})`}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={() => confirmAndDeleteRejected(null)}
              disabled={isDeletingRejected || rejectedLeads.length === 0}
              isLoading={isDeletingRejected}
            >
              {t('rop_leads_delete_all')} ({rejectedLeads.length})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
