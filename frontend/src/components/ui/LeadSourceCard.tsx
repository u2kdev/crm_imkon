'use client';

import Link from 'next/link';
import {
  Globe,
  ExternalLink,
  Briefcase,
  MapPin,
  PhoneIncoming,
  UserPlus,
} from 'lucide-react';

/**
 * Lead manba kartochkasi — har bir lead detail sahifasida (admin, rop, operator)
 * leadning qayerdan kelganini boyitilgan formada ko'rsatadi:
 *   - vacancy_link → yashil card: link nomi + vakansiya + davlat + /apply/<code> + platforma + UTM
 *   - global_link  → ko'k: "Umumiy ariza formasi /apply"
 *   - incoming_call → sky: "Kiruvchi qo'ng'iroq"
 *   - manual        → violet: "Qo'lda kiritilgan"
 */

export interface LeadSourceInfo {
  source?: string;
  sourceType?: 'global_link' | 'vacancy_link' | 'manual' | 'incoming_call';
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  vacancyLinkId?: string;
  vacancyLink?: {
    id: string;
    code: string;
    name?: string;
    platform?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    createdBy?: { firstName: string; lastName: string; fullName?: string };
    vacancy?: {
      id: string;
      title: string;
      country?: { name: string; code?: string };
      job?: { title: string };
    };
  };
}

export function LeadSourceCard({ lead }: { lead: LeadSourceInfo }) {
  const sourceType =
    lead.sourceType ||
    (lead.vacancyLinkId
      ? 'vacancy_link'
      : lead.source === 'web_form'
        ? 'global_link'
        : undefined);

  if (!sourceType && !lead.source) return null;

  const utm = [lead.utmSource, lead.utmMedium, lead.utmCampaign]
    .filter(Boolean)
    .join(' / ');

  if (sourceType === 'vacancy_link' && lead.vacancyLink) {
    const vl = lead.vacancyLink;
    const applyUrl = `/apply/${vl.code}`;
    const vlUtm = [vl.utmSource, vl.utmMedium, vl.utmCampaign]
      .filter(Boolean)
      .join(' / ');
    return (
      <div className="rounded-xl border border-[var(--success)]/40 bg-[var(--success-soft)] p-3">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 rounded-lg bg-[var(--success-soft)] flex items-center justify-center">
            <ExternalLink className="h-3.5 w-3.5 text-[var(--econ-positive)]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-[var(--text-muted)] leading-none">
              Manba
            </p>
            <p className="text-sm font-semibold text-[var(--econ-positive)] mt-0.5">
              Vakansiya havolasi
            </p>
          </div>
        </div>
        <div className="space-y-1.5 text-sm pl-1">
          {vl.name && (
            <div
              className="text-[var(--text-primary)] font-medium truncate"
              title={vl.name}
            >
              {vl.name}
            </div>
          )}
          {vl.vacancy?.title && (
            <div className="text-[var(--text-secondary)] text-xs flex items-center gap-1.5">
              <Briefcase className="h-3 w-3 flex-shrink-0" />
              <span className="truncate" title={vl.vacancy.title}>
                {vl.vacancy.title}
              </span>
            </div>
          )}
          {vl.vacancy?.country?.name && (
            <div className="text-[var(--text-muted)] text-xs flex items-center gap-1.5">
              <MapPin className="h-3 w-3 flex-shrink-0" />
              {vl.vacancy.country.name}
            </div>
          )}
          <div className="flex items-center gap-2 pt-1.5 border-t border-[var(--success)]/40 mt-1.5">
            <code className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[11px] font-mono text-[var(--econ-positive)]">
              /apply/{vl.code}
            </code>
            <Link
              href={applyUrl}
              target="_blank"
              className="text-[11px] text-[var(--econ-positive)] hover:text-[var(--econ-positive)] underline"
            >
              ochish
            </Link>
          </div>
          {vl.platform && (
            <div className="text-[11px] text-[var(--text-muted)] mt-1">
              Platforma:{' '}
              <span className="text-[var(--text-secondary)] font-medium capitalize">
                {vl.platform}
              </span>
            </div>
          )}
          {vl.createdBy && (
            <div className="text-[11px] text-[var(--text-muted)]">
              Yaratgan:{' '}
              {vl.createdBy.fullName ||
                `${vl.createdBy.firstName} ${vl.createdBy.lastName}`}
            </div>
          )}
          {(utm || vlUtm) && (
            <div className="text-[11px] text-[var(--text-muted)] mt-1">
              UTM:{' '}
              <span className="text-[var(--text-secondary)] font-mono">
                {utm || vlUtm}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }

  const labelMap: Record<
    string,
    {
      title: string;
      subtitle?: string;
      bg: string;
      fg: string;
      Icon: React.ElementType;
    }
  > = {
    global_link: {
      title: 'Umumiy ariza formasi',
      subtitle: '/apply',
      bg: 'bg-[var(--accent-muted)]',
      fg: 'text-[var(--accent-primary)]',
      Icon: Globe,
    },
    web_form: {
      title: 'Umumiy ariza formasi',
      subtitle: '/apply',
      bg: 'bg-[var(--accent-muted)]',
      fg: 'text-[var(--accent-primary)]',
      Icon: Globe,
    },
    incoming_call: {
      title: "Kiruvchi qo'ng'iroq",
      bg: 'bg-[var(--accent-muted)]',
      fg: 'text-[var(--accent-primary)]',
      Icon: PhoneIncoming,
    },
    manual: {
      title: "Qo'lda kiritilgan",
      subtitle: 'CRM ichida yaratilgan',
      bg: 'bg-[var(--accent-muted)]',
      fg: 'text-[var(--accent-primary)]',
      Icon: UserPlus,
    },
  };

  const key = sourceType || lead.source || 'web_form';
  const cfg = labelMap[key] || {
    title: key,
    bg: 'bg-[var(--bg-surface)]',
    fg: 'text-[var(--text-secondary)]',
    Icon: Globe,
  };
  const Icon = cfg.Icon;

  return (
    <div className="flex items-start gap-3">
      <div
        className={`w-9 h-9 rounded-lg ${cfg.bg} flex items-center justify-center flex-shrink-0`}
      >
        <Icon className={`h-4 w-4 ${cfg.fg}`} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-[var(--text-muted)]">Manba</p>
        <p className="font-medium text-[var(--text-primary)] truncate">
          {cfg.title}
        </p>
        {cfg.subtitle && (
          <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
            {cfg.subtitle}
          </p>
        )}
        {utm && (
          <p className="text-[11px] text-[var(--text-muted)] mt-1">
            UTM:{' '}
            <span className="text-[var(--text-secondary)] font-mono">
              {utm}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

export default LeadSourceCard;
