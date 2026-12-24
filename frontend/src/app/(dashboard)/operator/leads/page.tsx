'use client';
import { formatLocalDateTimeInput } from '@/lib/date';

import React, { useEffect, useState, useCallback, useMemo, memo } from 'react';
import Link from 'next/link';
import { Button, Modal } from '@/components/ui';
import { NewLeadModal } from '@/components/ui/NewLeadModal';
import { useToast } from '@/components/ui/Toast';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { operatorApi } from '@/lib/api';
import { useUrlFilters, readUrlFilters, parseUrlList, parseUrlPage } from '@/lib/use-url-filters';
import { usePhoneOptional } from '@/contexts/PhoneContext';
import { formatDate } from '@/lib/utils';
import { STATUS_LABELS } from '@/lib/constants';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Search,
  RefreshCw,
  Phone,
  PhoneCall,
  Clock,
  ChevronLeft,
  ChevronRight,
  Target,
  CheckCircle,
  CheckCircle2,
  XCircle,
  User,
  Globe,
  Briefcase,
  Users,
  LayoutGrid,
  List,
  Wifi,
  WifiOff,
  Bell,
  Plus,
  Calendar,
  AlertTriangle,
} from 'lucide-react';

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   REMINDER INTERFACE
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
interface DueReminder {
  id: string;
  title: string;
  description?: string;
  reminderDate: string;
  isCompleted: boolean;
  leadId?: string;
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   HELPERS
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

const COUNTRY_TO_ISO: Record<string, string> = {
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
  mongolia: 'mn',
  mng: 'mn',
  uzbekistan: 'uz',
  russia: 'ru',
  japan: 'jp',
  germany: 'de',
  turkey: 'tr',
  usa: 'us',
  canada: 'ca',
  poland: 'pl',
  czech: 'cz',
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
  england: 'gb',
  uae: 'ae',
  saudi: 'sa',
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
  korea: 'kr',
  'south korea': 'kr',
  'united states': 'us',
  'czech republic': 'cz',
  'united kingdom': 'gb',
};

function getCountryIso(
  countryName?: string | null,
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

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   TYPES
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

interface Lead {
  id: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  phone: string;
  age?: number;
  birthDate?: string;
  status: string;
  targetCountry?: string;
  targetJob?: string;
  source?: string;
  sourceType?: string;
  country?: { name: string; code?: string; flagUrl?: string };
  job?: { title: string };
  vacancy?: { id: string; title: string };
  selectedJobTypes?: string[];
  createdAt: string;
  callbackDate?: string;
  nextContactDate?: string;
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   KANBAN COLUMNS
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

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
    label: 'Yangi',
    color: 'var(--accent-primary)',
    icon: Target,
    statuses: ['new', 'assigned_to_operator'],
  },
  {
    id: 'no_answer',
    label: 'Javob bermadi',
    color: 'var(--text-muted)',
    icon: Clock,
    statuses: ['no_answer'],
  },
  {
    id: 'reprocess',
    label: 'Qayta ishlash',
    color: 'var(--text-secondary)',
    icon: RefreshCw,
    statuses: ['reprocess'],
  },
  {
    id: 'success',
    label: 'Muvaffaqiyatli',
    color: 'var(--econ-positive)',
    icon: CheckCircle2,
    statuses: ['success_by_operator'],
  },
  {
    id: 'cancelled',
    label: 'Bekor qilindi',
    color: 'var(--text-secondary)',
    icon: XCircle,
    statuses: ['cancelled'],
  },
  {
    id: 'blocked',
    label: 'Bloklangan',
    color: 'var(--econ-negative)',
    icon: XCircle,
    statuses: ['blocked'],
  },
];

const ITEMS_PER_PAGE = 10;

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   AVATAR GRADIENTS
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

const AVATAR_GRADIENTS = [
  'from-[var(--accent-primary)] via-[var(--error)] to-[var(--warning)]',
  'from-[var(--accent-primary)] via-[var(--accent-primary)] to-[var(--error)]',
  'from-[var(--accent-primary)] via-[var(--accent-primary)] to-[var(--success)]',
  'from-[var(--success)] via-[var(--success)] to-[var(--success)]',
  'from-[var(--warning)] via-[var(--warning)] to-[var(--warning)]',
  'from-[var(--accent-primary)] via-[var(--accent-primary)] to-[var(--accent-primary)]',
  'from-[var(--error)] via-[var(--accent-primary)] to-[var(--accent-primary)]',
];

function getAvatarGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++)
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

const STATUS_BADGE: Record<string, { bg: string; text: string }> = {
  new: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  assigned_to_operator: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  no_answer: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  reprocess: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  success_by_operator: { bg: 'bg-[var(--success-soft)]', text: 'text-[var(--econ-positive)]' },
  assigned_to_admin: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  in_progress: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  waiting_documents: { bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]' },
  successfully: { bg: 'bg-[var(--success-soft)]', text: 'text-[var(--econ-positive)]' },
  reject_by_admin: { bg: 'bg-[var(--error-soft)]', text: 'text-[var(--econ-negative)]' },
  cancelled: { bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]' },
  blocked: { bg: 'bg-[var(--error-soft)]', text: 'text-[var(--econ-negative)]' },
};

function getDisplayName(lead: Lead): string {
  return (
    lead.fullName ||
    `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
    "Noma'lum"
  );
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   SKELETON LOADER
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

function LeadsSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-11 w-64" />
        <Skeleton className="h-10 w-28 rounded-xl" />
      </div>
      <Skeleton className="h-10 w-80 rounded-xl" />
      <div className="flex gap-3" style={{ minHeight: 'calc(100vh - 240px)' }}>
        {[0, 1, 2, 3, 4].map((c) => (
          <div
            key={c}
            className="flex-1 min-w-[260px] rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)]"
          >
            <div className="p-3 border-b border-[var(--border-primary)]">
              <Skeleton className="h-5 w-24" />
            </div>
            <div className="p-2 space-y-2">
              {[0, 1, 2].map((r) => (
                <Skeleton key={r} className="h-[100px] rounded-xl" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   LEAD CARD
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

interface LeadCardProps {
  lead: Lead;
  onCall: (lead: Lead) => void;
  onReminder: (lead: Lead) => void;
  isCallable: boolean;
  dueReminder?: DueReminder | null;
  onCompleteReminder?: (reminderId: string) => void;
  isCompletingReminder?: boolean;
  onDragStart?: (e: React.DragEvent, lead: Lead) => void;
  onDragEnd?: () => void;
  isDragging?: boolean;
}

const LeadCard = memo(function LeadCard({
  lead,
  onCall,
  onReminder,
  isCallable,
  dueReminder,
  onCompleteReminder,
  isCompletingReminder,
  onDragStart,
  onDragEnd,
  isDragging,
}: LeadCardProps) {
  const name = getDisplayName(lead);
  const gradient = getAvatarGradient(name);
  const country = lead.targetCountry || lead.country?.name || null;
  const countryIso = getCountryIso(country, lead.country?.code);
  // Ish nomi: targetJob yoki job.title yoki vacancy.title
  const jobTitle =
    lead.targetJob || lead.job?.title || lead.vacancy?.title || null;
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
  const sc = STATUS_BADGE[lead.status] || {
    bg: 'bg-[var(--bg-surface)]',
    text: 'text-[var(--text-secondary)]',
  };

  return (
    <div
      className={`group relative rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)] hover:border-[var(--border-hover)] hover:shadow-lg hover:shadow-black/5 transition duration-200 ${dueReminder ? 'reminder-glow' : ''} ${isDragging ? 'opacity-40 scale-95' : ''} ${onDragStart ? 'cursor-grab active:cursor-grabbing' : ''}`}
      draggable={!!onDragStart}
      onDragStart={(e) => onDragStart && onDragStart(e, lead)}
      onDragEnd={onDragEnd}
    >
      {/* Reminder banner on card */}
      {dueReminder && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[var(--error-soft)] border-b border-[var(--error)]/40 rounded-t-xl">
          <div className="flex items-center gap-1.5 min-w-0">
            <Bell className="w-3 h-3 text-[var(--econ-negative)] flex-shrink-0 animate-bounce" />
            <span className="text-[10px] font-semibold text-[var(--econ-negative)] truncate">
              {dueReminder.title}
            </span>
          </div>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (onCompleteReminder) onCompleteReminder(dueReminder.id);
            }}
            disabled={isCompletingReminder}
            className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--error-soft)] text-[var(--econ-negative)] hover:bg-[var(--error-soft)] text-[10px] font-semibold transition flex-shrink-0 disabled:opacity-50"
          >
            {isCompletingReminder ? (
              <span className="w-3 h-3 border-2 border-[var(--error)]/40 border-t-red-300 rounded-full animate-spin" />
            ) : (
              <CheckCircle className="w-3 h-3" />
            )}
            Bajarildi
          </button>
        </div>
      )}
      <div className="p-3">
        {/* Avatar + Name + Call */}
        <div className="flex items-center gap-2.5 mb-2">
          <Link href={`/operator/leads/${lead.id}`} className="flex-shrink-0">
            <div
              className={`w-11 h-11 rounded-full bg-gradient-to-tr ${gradient} p-[2px]`}
            >
              <div className="w-full h-full rounded-full bg-[var(--bg-primary)] p-[2px]">
                <div className="w-full h-full rounded-full bg-gradient-to-b from-gray-600 to-gray-700 flex items-center justify-center">
                  <User
                    className="w-5 h-5 text-[var(--text-primary)] translate-y-[1px]"
                    strokeWidth={1.5}
                  />
                </div>
              </div>
            </div>
          </Link>
          <div className="flex-1 min-w-0">
            <Link href={`/operator/leads/${lead.id}`}>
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
          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onReminder(lead);
              }}
              className="p-1.5 rounded-lg bg-[var(--warning-soft)] text-[var(--warning)] hover:bg-[var(--warning-soft)] transition"
              title="Eslatma qo'shish"
              aria-label="Eslatma qo'shish"
            >
              <Bell className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onCall(lead);
              }}
              disabled={!isCallable}
              className="p-1.5 rounded-lg bg-[var(--success-soft)] text-[var(--econ-positive)] hover:bg-[var(--success-soft)] disabled:opacity-40 disabled:cursor-not-allowed transition"
              title={
                !isCallable
                  ? 'Telefon tayyor emas'
                  : `${lead.phone} ga qo'ng'iroq`
              }
              aria-label="Qo'ng'iroq qilish"
            >
              <PhoneCall className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Phone */}
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-1">
          <Phone className="w-3 h-3 text-[var(--accent-primary)] flex-shrink-0" />
          <span className="font-medium">{lead.phone}</span>
        </div>

        {/* Country */}
        {(countryIso || country) && (
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mb-1">
            {countryIso ? (
              <FlagIcon code={countryIso} size={14} />
            ) : (
              <Globe className="w-3 h-3 text-[var(--econ-positive)] flex-shrink-0" />
            )}
            {country && <span>{country}</span>}
          </div>
        )}

        {/* Job */}
        {jobTitle && (
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Briefcase className="w-3 h-3 text-[var(--warning)] flex-shrink-0" />
            <span className="truncate" title={jobTitle} data-job={jobTitle}>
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

        {/* Source - kim tomonidan */}
        {lead.source &&
          lead.source !== 'web_form' &&
          lead.source !== 'operator_manual' && (
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Users className="w-3 h-3 text-[var(--accent-primary)] flex-shrink-0" />
              <span className="truncate" title={lead.source}>
                {{
                  incoming_call: "Kiruvchi qo'ng'iroq",
                  global_link: 'Global havola',
                  vacancy_link: 'Vakansiya havolasi',
                  manual: "Qo'lda kiritilgan",
                }[lead.source] || lead.source}
              </span>
            </div>
          )}

        {/* Reprocess callback date */}
        {lead.status === 'reprocess' &&
          (lead.nextContactDate || lead.callbackDate) && (
            <div className="flex items-center gap-1.5 mt-1.5 px-2 py-1 rounded-lg bg-[var(--warning-soft)] border border-[var(--warning)]/40">
              <Calendar className="w-3 h-3 text-[var(--warning)] flex-shrink-0" />
              <span className="text-[10px] font-semibold text-[var(--warning)]">
                Qayta aloqa:{' '}
                {new Date(
                  lead.nextContactDate || lead.callbackDate!,
                ).toLocaleDateString('uz-UZ', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                })}{' '}
                {new Date(
                  lead.nextContactDate || lead.callbackDate!,
                ).toLocaleTimeString('uz-UZ', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-[var(--border-primary)]">
          <span className="text-[10px] text-[var(--text-dim)]">
            {formatDate(lead.createdAt)}
          </span>
          <span
            className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md ${sc.bg} ${sc.text}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>
    </div>
  );
});

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   COLUMN PAGINATION
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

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
        title="Oldingi sahifa"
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
        title="Keyingi sahifa"
        aria-label="Keyingi sahifa"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   MAIN PAGE COMPONENT
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */

export default function OperatorLeadsPage() {
  const phone = usePhoneOptional();
  const { success: toastSuccess, error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [columnPages, setColumnPages] = useState<Record<string, number>>({});
  const [tablePage, setTablePage] = useState(1);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);

  // Stage 6.5: hydrate list filters from the URL and mirror changes back.
  useEffect(() => {
    const u = readUrlFilters(['search', 'status', 'page', 'view'] as const);
    if (u.search) {
      setSearchQuery(u.search);
      setDebouncedSearch(u.search);
    }
    if (u.status) setSelectedStatuses(parseUrlList(u.status));
    if (u.page) setTablePage(parseUrlPage(u.page));
    if (u.view === 'table' || u.view === 'kanban') setViewMode(u.view);
  }, []);
  useUrlFilters({
    search: debouncedSearch,
    status: selectedStatuses,
    page: tablePage > 1 ? tablePage : '',
    view: viewMode === 'table' ? 'table' : '',
  });

  // Reminder modal state
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderLead, setReminderLead] = useState<Lead | null>(null);
  const [reminderForm, setReminderForm] = useState({
    title: '',
    description: '',
    reminderDate: '',
  });
  const [isSavingReminder, setIsSavingReminder] = useState(false);

  // Due reminders — for red glow on lead cards
  const [dueReminders, setDueReminders] = useState<DueReminder[]>([]);
  const [completingReminder, setCompletingReminder] = useState<string | null>(
    null,
  );

  // Drag & drop state
  const [draggingLead, setDraggingLead] = useState<Lead | null>(null);
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  // Map: leadId -> reminderId for quick lookup
  const dueReminderMap = useMemo(() => {
    const m = new Map<string, DueReminder>();
    for (const r of dueReminders) {
      if (r.leadId) m.set(r.leadId, r);
    }
    return m;
  }, [dueReminders]);

  const isCallable = !!(phone?.isRegistered && phone.callState === 'idle');

  const fetchLeads = useCallback(
    async (refresh = false) => {
      if (refresh) setIsRefreshing(true);
      else setIsLoading(true);
      setError(null);
      try {
        const params: Record<string, string | number> = { limit: 5000 };
        if (debouncedSearch) params.search = debouncedSearch;
        const res = await operatorApi.getLeads(params);
        const data = res.data?.data || res.data?.leads || res.data || [];
        setLeads(Array.isArray(data) ? data : []);
      } catch (err: any) {
        console.error(
          '[Operator Leads] ERROR:',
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

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  // Fetch due reminders every 30 seconds
  const fetchDueReminders = useCallback(async () => {
    try {
      const res = await operatorApi.getReminders();
      const all: DueReminder[] = res.data || [];
      const now = new Date();
      const due = all.filter(
        (r) => !r.isCompleted && new Date(r.reminderDate) <= now,
      );
      setDueReminders(due);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchDueReminders();
    const interval = setInterval(fetchDueReminders, 30_000);
    return () => clearInterval(interval);
  }, [fetchDueReminders]);

  // Complete a reminder from lead card
  const handleCompleteReminder = async (reminderId: string) => {
    setCompletingReminder(reminderId);
    try {
      await operatorApi.completeReminder(reminderId);
      setDueReminders((prev) => prev.filter((r) => r.id !== reminderId));
      toastSuccess('Eslatma bajarildi');
    } catch {
      toastError('Eslatmani bajarish imkonsiz');
    } finally {
      setCompletingReminder(null);
    }
  };

  /* в”Ђв”Ђ Drag & Drop в”Ђв”Ђ */
  // Qaysi columndan qaysi columnga o'tish ruxsat
  const allowedTransitions: Record<string, string[]> = {
    new: ['no_answer', 'reprocess', 'success', 'cancelled', 'blocked'],
    no_answer: ['new', 'reprocess', 'success', 'cancelled', 'blocked'],
    reprocess: ['new', 'no_answer', 'success', 'cancelled', 'blocked'],
    success: ['new', 'no_answer', 'reprocess', 'cancelled', 'blocked'],
    cancelled: ['new', 'no_answer', 'reprocess', 'success', 'blocked'],
    blocked: ['new', 'no_answer', 'reprocess', 'success', 'cancelled'],
  };

  const columnTargetStatus: Record<string, string> = {
    new: 'new',
    no_answer: 'no_answer',
    reprocess: 'reprocess',
    success: 'success_by_operator',
    cancelled: 'cancelled',
    blocked: 'blocked',
  };

  const handleDragStart = useCallback((e: React.DragEvent, lead: Lead) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('leadId', lead.id);
    setDraggingLead(lead);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggingLead(null);
    setDragOverCol(null);
  }, []);

  const handleDragOver = useCallback(
    (e: React.DragEvent, colId: string) => {
      e.preventDefault();
      if (!draggingLead) return;
      const srcCol = COLUMNS.find((c) =>
        c.statuses.includes(draggingLead.status),
      );
      if (!srcCol || srcCol.id === colId) return;
      const allowed = allowedTransitions[srcCol.id] || [];
      if (allowed.includes(colId)) {
        e.dataTransfer.dropEffect = 'move';
        setDragOverCol(colId);
      }
    },
    [draggingLead],
  );

  const handleDragLeave = useCallback(() => {
    setDragOverCol(null);
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent, colId: string) => {
      e.preventDefault();
      setDragOverCol(null);
      if (!draggingLead) return;
      const srcCol = COLUMNS.find((c) =>
        c.statuses.includes(draggingLead.status),
      );
      if (!srcCol || srcCol.id === colId) return;
      const newStatus = columnTargetStatus[colId];
      if (!newStatus) return;

      // Optimistic UI update
      setLeads((prev) =>
        prev.map((l) =>
          l.id === draggingLead.id ? { ...l, status: newStatus } : l,
        ),
      );
      setDraggingLead(null);

      try {
        await operatorApi.updateLeadStatus(draggingLead.id, {
          status: newStatus,
        });
        toastSuccess(`Lead "${getDisplayName(draggingLead)}" ko'chirildi`);
      } catch (err: any) {
        // Revert on error
        setLeads((prev) =>
          prev.map((l) =>
            l.id === draggingLead.id
              ? { ...l, status: draggingLead.status }
              : l,
          ),
        );
        toastError(err?.response?.data?.message || "Ko'chirishda xatolik");
      }
    },
    [draggingLead, toastSuccess, toastError],
  );

  const handleSearch = useCallback(() => {
    setDebouncedSearch(searchQuery);
    setColumnPages({});
    setTablePage(1);
  }, [searchQuery]);

  const handleCallLead = (lead: Lead) => {
    if (!phone || !isCallable) return;
    const leadName = getDisplayName(lead);
    const countryName = lead.country?.name || lead.targetCountry || '';
    const countryCode =
      lead.country?.code?.toLowerCase() ||
      getCountryIso(lead.targetCountry, lead.country?.code) ||
      '';
    const jobTitle = lead.targetJob || lead.job?.title || '';
    const leadAge =
      lead.age != null
        ? lead.age
        : lead.birthDate
          ? Math.floor(
              (Date.now() - new Date(lead.birthDate).getTime()) /
                (365.25 * 24 * 60 * 60 * 1000),
            )
          : undefined;
    phone.call(lead.phone, lead.id, leadName, {
      firstName: lead.firstName,
      lastName: lead.lastName,
      country: countryName,
      countryCode: countryCode,
      job: jobTitle,
      age: leadAge,
    });
  };

  // Reminder handlers
  const openReminderModal = (lead: Lead) => {
    setReminderLead(lead);
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    const dtStr = formatLocalDateTimeInput(tomorrow);
    const name = getDisplayName(lead);
    setReminderForm({
      title: `${name} — eslatma`,
      description: '',
      reminderDate: dtStr,
    });
    setShowReminderModal(true);
  };

  const handleSaveReminder = async () => {
    if (!reminderForm.title.trim() || !reminderForm.reminderDate) return;
    setIsSavingReminder(true);
    try {
      await operatorApi.createReminder({
        title: reminderForm.title,
        description: reminderForm.description,
        reminderDate: new Date(reminderForm.reminderDate).toISOString(),
        leadId: reminderLead?.id,
      });
      toastSuccess('Eslatma yaratildi');
      setShowReminderModal(false);
      setReminderLead(null);
    } catch (err: any) {
      toastError(err?.response?.data?.message || 'Eslatma yaratishda xatolik');
    } finally {
      setIsSavingReminder(false);
    }
  };

  const columnLeadsMap = useMemo(() => {
    let filtered = leads;
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter((l) => {
        const col = COLUMNS.find((c) => c.statuses.includes(l.status));
        return col ? selectedStatuses.includes(col.id) : false;
      });
    }
    const map: Record<string, Lead[]> = {};
    for (const col of COLUMNS) map[col.id] = [];
    for (const lead of filtered) {
      const col = COLUMNS.find((c) => c.statuses.includes(lead.status));
      if (col) map[col.id].push(lead);
    }
    // Sort leads with due reminders to the top of each column
    for (const colId of Object.keys(map)) {
      map[colId].sort((a, b) => {
        const aHas = dueReminderMap.has(a.id) ? 1 : 0;
        const bHas = dueReminderMap.has(b.id) ? 1 : 0;
        return bHas - aHas; // reminder leads first
      });
    }
    return map;
  }, [leads, selectedStatuses, dueReminderMap]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const col of COLUMNS) counts[col.id] = 0;
    for (const lead of leads) {
      const col = COLUMNS.find((c) => c.statuses.includes(lead.status));
      if (col) counts[col.id]++;
    }
    return counts;
  }, [leads]);

  const toggleStatus = useCallback((id: string) => {
    setSelectedStatuses((p) =>
      p.includes(id) ? p.filter((s) => s !== id) : [...p, id],
    );
    setColumnPages({});
    setTablePage(1);
  }, []);

  const setColPage = useCallback((colId: string, page: number) => {
    setColumnPages((p) => ({ ...p, [colId]: page }));
  }, []);

  const tableLeads = useMemo(() => {
    if (selectedStatuses.length === 0) return leads;
    return leads.filter((l) => {
      const col = COLUMNS.find((c) => c.statuses.includes(l.status));
      return col ? selectedStatuses.includes(col.id) : false;
    });
  }, [leads, selectedStatuses]);

  const tablePageCount = Math.ceil(tableLeads.length / 20) || 1;
  const pagedTableLeads = tableLeads.slice(
    (tablePage - 1) * 20,
    tablePage * 20,
  );

  if (isLoading) return <LeadsSkeleton />;

  return (
    <div className="space-y-4">
      {/* HEADER */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-semibold text-[var(--text-primary)]">
              Lidlar
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5 hidden sm:block">
              Sizga tayinlangan lidlar bilan ishlash
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
            <button
              onClick={() => setShowNewLeadModal(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40 hover:bg-[var(--accent-muted)] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Yangi lead</span>
            </button>
            <div
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${phone?.isRegistered ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] border border-[var(--success)]/40' : 'bg-[var(--error-soft)] text-[var(--econ-negative)] border border-[var(--error)]/40'}`}
            >
              {phone?.isRegistered ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              {phone?.isRegistered ? 'WebRTC' : 'Offline'}
            </div>
            <div className="flex items-center bg-[var(--bg-surface)] rounded-lg border border-[var(--border-primary)] p-0.5">
              <button
                onClick={() => setViewMode('kanban')}
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'kanban' ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-dim)] hover:text-[var(--text-secondary)]'}`}
                title="Kanban"
                aria-label="Kanban ko'rinishi"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'table' ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-dim)] hover:text-[var(--text-secondary)]'}`}
                title="Jadval"
                aria-label="Jadval ko'rinishi"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchLeads(true)}
              disabled={isRefreshing}
              aria-label="Yangilash"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        </div>
        {/* Mobile WebRTC indicator */}
        <div
          className={`flex sm:hidden items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium w-fit ${phone?.isRegistered ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] border border-[var(--success)]/40' : 'bg-[var(--error-soft)] text-[var(--econ-negative)] border border-[var(--error)]/40'}`}
        >
          {phone?.isRegistered ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" />
          )}
          {phone?.isRegistered ? 'Telefon tayyor' : 'Telefon uzilgan'}
        </div>
      </div>

      {/* SEARCH + STATUS FILTERS */}
      <div className="space-y-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Ism, telefon bo'yicha qidirish... (Enter bosing)"
            value={searchQuery}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              if (val === '') {
                setDebouncedSearch('');
                setColumnPages({});
                setTablePage(1);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSearch();
              }
            }}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 outline-none transition"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-thin">
          {COLUMNS.map((col) => {
            const Icon = col.icon;
            const active = selectedStatuses.includes(col.id);
            return (
              <button
                key={col.id}
                onClick={() => toggleStatus(col.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${active ? 'border-opacity-50 shadow-sm' : 'border-transparent bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'}`}
                style={
                  active
                    ? {
                        backgroundColor: `${col.color}15`,
                        color: col.color,
                        borderColor: `${col.color}40`,
                      }
                    : undefined
                }
              >
                <Icon className="w-3 h-3" />
                {col.label}
                <span
                  className="ml-0.5 px-1 py-0 rounded text-[10px]"
                  style={
                    active
                      ? { backgroundColor: `${col.color}20` }
                      : { backgroundColor: 'var(--bg-hover)' }
                  }
                >
                  {statusCounts[col.id]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--error-soft)] border border-[var(--error)]/40">
          <XCircle className="w-5 h-5 text-[var(--econ-negative)] flex-shrink-0" />
          <p className="text-sm text-[var(--econ-negative)] flex-1">{error}</p>
          <button
            onClick={() => fetchLeads()}
            className="text-xs text-[var(--econ-negative)] underline hover:text-[var(--econ-negative)]"
          >
            Qayta urinish
          </button>
        </div>
      )}

      {/* KANBAN VIEW */}
      {viewMode === 'kanban' && (
        <div
          className="flex gap-2 sm:gap-3 overflow-x-auto pb-2 snap-x snap-mandatory sm:snap-none -mx-1 px-1"
          style={{ minHeight: 'calc(100vh - 260px)' }}
        >
          {COLUMNS.map((col) => {
            const colLeads = columnLeadsMap[col.id] || [];
            const page = columnPages[col.id] || 1;
            const paged = colLeads.slice(
              (page - 1) * ITEMS_PER_PAGE,
              page * ITEMS_PER_PAGE,
            );
            const Icon = col.icon;
            const srcCol = draggingLead
              ? COLUMNS.find((c) => c.statuses.includes(draggingLead.status))
              : null;
            const canDrop =
              draggingLead &&
              srcCol &&
              srcCol.id !== col.id &&
              (allowedTransitions[srcCol.id] || []).includes(col.id);
            return (
              <div
                key={col.id}
                className={`min-w-[75vw] sm:min-w-[260px] flex-1 rounded-2xl border flex flex-col transition duration-150 snap-start ${
                  dragOverCol === col.id
                    ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] shadow-lg '
                    : canDrop
                      ? 'border-dashed border-[var(--border-primary)] bg-[var(--bg-card)]'
                      : 'border-[var(--border-primary)] bg-[var(--bg-card)]'
                }`}
                onDragOver={(e) => handleDragOver(e, col.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, col.id)}
              >
                <div className="p-3 border-b border-[var(--border-primary)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: col.color }}
                    />
                    <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                      {col.label}
                    </span>
                  </div>
                  <span
                    className="text-[11px] font-bold px-1.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: `${col.color}15`,
                      color: col.color,
                    }}
                  >
                    {colLeads.length}
                  </span>
                </div>
                <div
                  className="flex-1 p-2 space-y-2 overflow-y-auto"
                  style={{ minHeight: '400px' }}
                >
                  {paged.length > 0 ? (
                    paged.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        onCall={handleCallLead}
                        onReminder={openReminderModal}
                        isCallable={isCallable}
                        dueReminder={dueReminderMap.get(lead.id) || null}
                        onCompleteReminder={handleCompleteReminder}
                        isCompletingReminder={
                          completingReminder === dueReminderMap.get(lead.id)?.id
                        }
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        isDragging={draggingLead?.id === lead.id}
                      />
                    ))
                  ) : (
                    <div className="flex flex-col items-center justify-center py-8 text-[var(--text-dim)]">
                      {dragOverCol === col.id && canDrop ? (
                        <>
                          <div
                            className="w-10 h-10 rounded-full border-2 border-dashed flex items-center justify-center mb-2"
                            style={{ borderColor: col.color }}
                          >
                            <Icon
                              className="w-5 h-5"
                              style={{ color: col.color }}
                            />
                          </div>
                          <span
                            className="text-[11px]"
                            style={{ color: col.color }}
                          >
                            Bu yerga tashlang
                          </span>
                        </>
                      ) : (
                        <>
                          <Icon className="w-6 h-6 mb-1 opacity-30" />
                          <span className="text-[11px]">{"Bo'sh"}</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
                <ColumnPagination
                  total={colLeads.length}
                  page={page}
                  setPage={(p) => setColPage(col.id, p)}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-card)] overflow-hidden">
          {/* Mobile card list */}
          <div className="sm:hidden divide-y divide-[var(--border-card)]">
            {pagedTableLeads.length === 0 ? (
              <div className="text-center py-16">
                <Users className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2" />
                <p className="text-sm text-[var(--text-muted)]">
                  Lidlar topilmadi
                </p>
              </div>
            ) : (
              pagedTableLeads.map((lead, idx) => {
                const fullName = getDisplayName(lead);
                const sc2 = STATUS_BADGE[lead.status] || {
                  bg: 'bg-[var(--bg-surface)]',
                  text: 'text-[var(--text-secondary)]',
                };
                const sl2 = STATUS_LABELS[lead.status] || lead.status;
                const ct = lead.targetCountry || lead.country?.name || null;
                const jt =
                  lead.targetJob ||
                  lead.job?.title ||
                  lead.vacancy?.title ||
                  null;
                const ci = getCountryIso(ct, lead.country?.code);
                return (
                  <div
                    key={lead.id}
                    className="p-3 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <Link
                        href={`/operator/leads/${lead.id}`}
                        className="flex items-center gap-2.5 min-w-0 flex-1"
                      >
                        <div className="w-8 h-8 rounded-full bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                          <User className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {fullName}
                          </p>
                          <p className="text-[11px] font-mono text-[var(--text-muted)]">
                            {lead.phone}
                          </p>
                        </div>
                      </Link>
                      <span
                        className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md flex-shrink-0 ${sc2.bg} ${sc2.text}`}
                      >
                        {sl2}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] mb-2">
                      {ct && (
                        <span className="flex items-center gap-1">
                          {ci ? (
                            <FlagIcon code={ci} size={12} />
                          ) : (
                            <Globe className="w-3 h-3" />
                          )}
                          {ct}
                        </span>
                      )}
                      {jt && (
                        <span className="flex items-center gap-1 truncate">
                          <Briefcase className="w-3 h-3" />
                          {jt}
                          {lead.selectedJobTypes &&
                            lead.selectedJobTypes.length > 0 && (
                              <span className="text-[10px] text-[var(--accent-primary)]">
                                ({lead.selectedJobTypes.join(', ')})
                              </span>
                            )}
                        </span>
                      )}
                      {!jt &&
                        lead.selectedJobTypes &&
                        lead.selectedJobTypes.length > 0 && (
                          <span className="flex items-center gap-1 truncate text-[var(--accent-primary)]">
                            <Briefcase className="w-3 h-3" />(
                            {lead.selectedJobTypes.join(', ')})
                          </span>
                        )}
                    </div>
                    {lead.status === 'reprocess' &&
                      (lead.nextContactDate || lead.callbackDate) && (
                        <div className="flex items-center gap-1.5 mb-2 px-2 py-1 rounded-lg bg-[var(--warning-soft)] border border-[var(--warning)]/40">
                          <Calendar className="w-3 h-3 text-[var(--warning)] flex-shrink-0" />
                          <span className="text-[10px] font-semibold text-[var(--warning)]">
                            Qayta aloqa:{' '}
                            {new Date(
                              lead.nextContactDate || lead.callbackDate!,
                            ).toLocaleDateString('uz-UZ', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}{' '}
                            {new Date(
                              lead.nextContactDate || lead.callbackDate!,
                            ).toLocaleTimeString('uz-UZ', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      )}
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[var(--text-dim)]">
                        {formatDate(lead.createdAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openReminderModal(lead)}
                          className="p-1.5 rounded-lg text-[var(--warning)] hover:bg-[var(--warning-soft)] transition"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleCallLead(lead)}
                          disabled={!isCallable}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40"
                          style={{
                            background:
                              'linear-gradient(135deg, var(--econ-positive), var(--econ-positive))',
                          }}
                        >
                          <PhoneCall className="w-3 h-3" />
                          Qo'ng'iroq
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            {tablePageCount > 1 && (
              <div className="flex items-center justify-between px-3 py-2.5 border-t border-[var(--border-card)]">
                <p className="text-[10px] text-[var(--text-muted)]">
                  {tableLeads.length} ta lid
                </p>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                    disabled={tablePage === 1}
                    className="px-2.5 py-1 text-xs rounded-lg border border-[var(--border-card)] hover:bg-[var(--bg-hover)] disabled:opacity-40 text-[var(--text-muted)]"
                  >
                    в†ђ
                  </button>
                  <span className="text-xs text-[var(--text-muted)]">
                    {tablePage}/{tablePageCount}
                  </span>
                  <button
                    onClick={() =>
                      setTablePage((p) => Math.min(tablePageCount, p + 1))
                    }
                    disabled={tablePage === tablePageCount}
                    className="px-2.5 py-1 text-xs rounded-lg border border-[var(--border-card)] hover:bg-[var(--bg-hover)] disabled:opacity-40 text-[var(--text-muted)]"
                  >
                    в†’
                  </button>
                </div>
              </div>
            )}
          </div>
          {/* Desktop table */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border-card)] bg-[var(--bg-card)]">
                  <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    #
                  </th>
                  <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    Lid
                  </th>
                  <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    Telefon
                  </th>
                  <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    Davlat / Kasb
                  </th>
                  <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    Status
                  </th>
                  <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    Sana
                  </th>
                  <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                    {"Qo'ng'iroq"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {pagedTableLeads.map((lead, idx) => {
                  const fullName = getDisplayName(lead);
                  const sc2 = STATUS_BADGE[lead.status] || {
                    bg: 'bg-[var(--bg-surface)]',
                    text: 'text-[var(--text-secondary)]',
                  };
                  const sl2 = STATUS_LABELS[lead.status] || lead.status;
                  const ct = lead.targetCountry || lead.country?.name || null;
                  const jt =
                    lead.targetJob ||
                    lead.job?.title ||
                    lead.vacancy?.title ||
                    null;
                  const ci = getCountryIso(ct, lead.country?.code);
                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-[var(--bg-hover)] transition-colors group"
                    >
                      <td className="px-5 py-4">
                        <span className="text-xs text-[var(--text-dim)]">
                          {(tablePage - 1) * 20 + idx + 1}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          href={`/operator/leads/${lead.id}`}
                          className="flex items-center gap-3"
                        >
                          <div className="w-9 h-9 rounded-full bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                            <User className="h-4 w-4 text-[var(--accent-primary)]" />
                          </div>
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate hover:text-[var(--accent-primary)] transition-colors">
                            {fullName}
                          </p>
                        </Link>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-mono text-[var(--text-primary)]">
                          {lead.phone}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-0.5">
                          {ct && (
                            <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                              {ci ? (
                                <FlagIcon code={ci} size={14} />
                              ) : (
                                <Globe className="w-3 h-3" />
                              )}
                              {ct}
                            </span>
                          )}
                          {jt && (
                            <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                              <Briefcase className="w-3 h-3" />
                              {jt}
                              {lead.selectedJobTypes &&
                                lead.selectedJobTypes.length > 0 && (
                                  <span className="text-[10px] text-[var(--accent-primary)] ml-0.5">
                                    ({lead.selectedJobTypes.join(', ')})
                                  </span>
                                )}
                            </span>
                          )}
                          {!jt &&
                            lead.selectedJobTypes &&
                            lead.selectedJobTypes.length > 0 && (
                              <span className="flex items-center gap-1 text-xs text-[var(--accent-primary)]">
                                <Briefcase className="w-3 h-3" />(
                                {lead.selectedJobTypes.join(', ')})
                              </span>
                            )}
                          {!ct &&
                            !jt &&
                            !(
                              lead.selectedJobTypes &&
                              lead.selectedJobTypes.length > 0
                            ) && (
                              <span className="text-xs text-[var(--text-dim)]">
                                {'\u2014'}
                              </span>
                            )}
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${sc2.bg} ${sc2.text}`}
                        >
                          {sl2}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDate(lead.createdAt)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => openReminderModal(lead)}
                            className="flex items-center justify-center w-8 h-8 rounded-lg text-[var(--warning)] hover:bg-[var(--warning-soft)] transition hover:scale-110 active:scale-95"
                            title="Eslatma qo'shish"
                            aria-label="Eslatma qo'shish"
                          >
                            <Bell className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleCallLead(lead)}
                            disabled={!isCallable}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white transition hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                            style={{
                              background:
                                'linear-gradient(135deg, var(--econ-positive), var(--econ-positive))',
                              boxShadow: '0 2px 8px rgba(5,150,105,0.2)',
                            }}
                            title={
                              !isCallable
                                ? 'Telefon tayyor emas'
                                : `${lead.phone} ga qo'ng'iroq`
                            }
                          >
                            <PhoneCall className="w-3.5 h-3.5" />
                            {"Qo'ng'iroq"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {pagedTableLeads.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-16">
                      <Users className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2" />
                      <p className="text-sm text-[var(--text-muted)]">
                        Lidlar topilmadi
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {tablePageCount > 1 && (
            <div className="hidden sm:flex items-center justify-between px-5 py-3 border-t border-[var(--border-card)]">
              <p className="text-xs text-[var(--text-muted)]">
                {tableLeads.length} tadan {(tablePage - 1) * 20 + 1}-
                {Math.min(tablePage * 20, tableLeads.length)}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setTablePage((p) => Math.max(1, p - 1))}
                  disabled={tablePage === 1}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-card)] hover:bg-[var(--bg-hover)] disabled:opacity-40 text-[var(--text-muted)] transition-colors"
                >
                  в†ђ Oldingi
                </button>
                <span className="text-xs text-[var(--text-muted)]">
                  {tablePage} / {tablePageCount}
                </span>
                <button
                  onClick={() =>
                    setTablePage((p) => Math.min(tablePageCount, p + 1))
                  }
                  disabled={tablePage === tablePageCount}
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-card)] hover:bg-[var(--bg-hover)] disabled:opacity-40 text-[var(--text-muted)] transition-colors"
                >
                  Keyingi в†’
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* New Lead Modal */}
      <NewLeadModal
        isOpen={showNewLeadModal}
        onClose={() => setShowNewLeadModal(false)}
        onCreated={() => {
          setShowNewLeadModal(false);
          fetchLeads(true);
        }}
      />

      {/* Reminder Modal */}
      <Modal
        isOpen={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        title="Eslatma qo'shish"
      >
        <div className="space-y-4">
          {reminderLead && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--warning-soft)] border border-[var(--warning)]/40">
              <div className="w-9 h-9 rounded-full bg-[var(--warning-soft)] flex items-center justify-center">
                <User className="w-4 h-4 text-[var(--warning)]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  {getDisplayName(reminderLead)}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {reminderLead.phone}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Sarlavha *
            </label>
            <input
              type="text"
              value={reminderForm.title}
              onChange={(e) =>
                setReminderForm((f: any) => ({ ...f, title: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-card)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40"
              placeholder="Eslatma sarlavhasi"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              <Calendar className="w-3.5 h-3.5 inline mr-1" />
              Sana va vaqt *
            </label>
            <input
              type="datetime-local"
              value={reminderForm.reminderDate}
              onChange={(e) =>
                setReminderForm((f: any) => ({
                  ...f,
                  reminderDate: e.target.value,
                }))
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-card)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Izoh (ixtiyoriy)
            </label>
            <textarea
              value={reminderForm.description}
              onChange={(e) =>
                setReminderForm((f: any) => ({
                  ...f,
                  description: e.target.value,
                }))
              }
              rows={3}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-card)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40 resize-none"
              placeholder="Qo'shimcha ma'lumot..."
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => setShowReminderModal(false)}
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium text-[var(--text-muted)] border border-[var(--border-card)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              Bekor qilish
            </button>
            <button
              onClick={handleSaveReminder}
              disabled={
                isSavingReminder ||
                !reminderForm.title.trim() ||
                !reminderForm.reminderDate
              }
              className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100"
              style={{
                background: 'linear-gradient(135deg, var(--text-muted), #8595A6)',
                boxShadow: '0 2px 8px rgba(143,161,179,0.3)',
              }}
            >
              {isSavingReminder ? (
                <span className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saqlanmoqda...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <Bell className="w-4 h-4" />
                  Saqlash
                </span>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
