'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { ceoApi, getFileUrl } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { LeadSourceCard } from '@/components/ui/LeadSourceCard';
import {
  ArrowLeft,
  RefreshCw,
  User,
  Phone,
  Mail,
  Calendar,
  Globe,
  MapPin,
  Briefcase,
  DollarSign,
  FileText,
  Tag,
  Link2,
  UserCheck,
  Clock,
  History,
  Shield,
  Download,
  Eye,
  File,
  Image,
  CheckCircle2,
  XCircle,
  AlertCircle,
  StickyNote,
} from 'lucide-react';

interface LeadDetail {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  phone: string;
  additionalPhone?: string;
  email?: string;
  birthDate?: string;
  age?: number;
  status: string;
  targetCountry?: string;
  targetJob?: string;
  description?: string;
  source?: string;
  sourceType?: string;
  paymentReceived?: boolean;
  paymentAmount?: number;
  paymentCurrency?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentPercent?: number;
  paymentNote?: string;
  reprocessCount?: number;
  reprocessReason?: string;
  checkImage?: string;
  questionnaireAnswers?: Record<string, any>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  nextContactDate?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
  operator?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
  };
  admin?: { id: string; firstName: string; lastName: string; avatar?: string };
  country?: { id: string; name: string; code?: string };
  job?: { id: string; title: string };
  vacancy?: { id: string; title: string; country?: { name: string } };
  vacancyLinkId?: string;
  vacancyLink?: {
    id: string;
    code: string;
    slug?: string;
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
  documents?: Array<{
    id: string;
    fileName: string;
    fileUrl: string;
    fileType?: string;
    status?: string;
    documentType?: { name: string };
    createdAt: string;
  }>;
  notes?: Array<{
    id: string;
    text: string;
    user?: { firstName: string; lastName: string };
    createdAt: string;
  }>;
  history?: Array<{
    id: string;
    fromStatus?: string;
    toStatus: string;
    comment?: string;
    changedBy?: { firstName: string; lastName: string };
    createdAt: string;
  }>;
}

const statusConfig: Record<string, { label: string; dot: string; bg: string }> =
  {
    new: {
      label: 'Yangi',
      dot: 'bg-[var(--accent-muted)]',
      bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
    },
    assigned_to_operator: {
      label: 'Operatorga tayinlangan',
      dot: 'bg-[var(--accent-muted)]',
      bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
    },
    assigned_to_admin: {
      label: 'Adminga tayinlangan',
      dot: 'bg-[var(--accent-muted)]',
      bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
    },
    in_progress: {
      label: 'Jarayonda',
      dot: 'bg-[var(--warning-soft)]',
      bg: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    },
    success_by_operator: {
      label: 'Operator tasdiqladi',
      dot: 'bg-[var(--success-soft)]',
      bg: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
    },
    successfully: {
      label: 'Muvaffaqiyatli',
      dot: 'bg-[var(--success-soft)]',
      bg: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
    },
    reject_by_admin: {
      label: 'Admin rad etdi',
      dot: 'bg-[var(--error-soft)]',
      bg: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
    },
    blocked: {
      label: 'Bloklangan',
      dot: 'bg-[var(--bg-surface)]',
      bg: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    },
    reprocess: {
      label: 'Qayta ishlash',
      dot: 'bg-[var(--warning-soft)]',
      bg: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    },
    no_answer: {
      label: "Javob yo'q",
      dot: 'bg-[var(--bg-elevated)]',
      bg: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    },
    waiting_documents: {
      label: 'Hujjat kutilmoqda',
      dot: 'bg-[var(--accent-muted)]',
      bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
    },
  };

const sourceLabels: Record<string, string> = {
  global_link: 'Global havola',
  vacancy_link: 'Vakansiya havolasi',
  manual: "Qo'lda qo'shilgan",
  incoming_call: "Kiruvchi qo'ng'iroq",
  web_form: 'Web forma',
};
const paymentMethodLabels: Record<string, string> = {
  operator_card: 'Operator kartasi',
  telegram: 'Telegram',
  cash: 'Naqd',
  other: 'Boshqa',
};

const docStatusConfig: Record<
  string,
  { label: string; color: string; icon: any }
> = {
  pending: {
    label: 'Kutilmoqda',
    color: 'text-[var(--warning)] bg-[var(--warning-soft)]',
    icon: AlertCircle,
  },
  approved: {
    label: 'Tasdiqlangan',
    color: 'text-[var(--econ-positive)] bg-[var(--success-soft)]',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rad etilgan',
    color: 'text-[var(--econ-negative)] bg-[var(--error-soft)]',
    icon: XCircle,
  },
};

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: any;
  label: string;
  value?: string | number | null;
}) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-[var(--border-primary)] last:border-0">
      <Icon className="h-4 w-4 text-[var(--text-dim)] mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-[11px] text-[var(--text-dim)] mb-0.5">{label}</p>
        <p className="text-sm text-[var(--text-primary)] break-words">
          {value}
        </p>
      </div>
    </div>
  );
}

function LeadDetailSkeleton() {
  return (
    <div className="space-y-3 animate-fade-in">
      <Skeleton className="h-4 w-64" />
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-5"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex items-center gap-4">
          <Skeleton className="w-16 h-16 rounded-2xl" />
          <div className="flex-1">
            <Skeleton className="h-6 w-48 mb-2" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 space-y-3">
          <Skeleton className="h-[200px] rounded-xl" />
          <Skeleton className="h-[200px] rounded-xl" />
        </div>
        <div className="space-y-3">
          <Skeleton className="h-[200px] rounded-xl" />
          <Skeleton className="h-[300px] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function CEOLeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    'info' | 'documents' | 'notes' | 'history'
  >('info');
  const toast = useToast();

  const fetchLead = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await ceoApi.getLeadDetails(id);
      setLead(res.data);
    } catch {
      toast.error("Lid ma'lumotlari yuklanmadi");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchLead();
  }, [id, fetchLead]);

  if (isLoading) return <LeadDetailSkeleton />;
  if (!lead)
    return (
      <div className="space-y-3">
        <Breadcrumb
          items={[
            { label: 'Bosh sahifa', href: '/ceo' },
            { label: 'Lidlar', href: '/ceo/leads' },
            { label: 'Topilmadi' },
          ]}
        />
        <div
          className="rounded-xl border border-[var(--border-primary)] p-16 text-center"
          style={{ background: 'var(--bg-card)' }}
        >
          <FileText className="h-16 w-16 text-[var(--text-dim)] mx-auto mb-4 opacity-40" />
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-2">
            Lid topilmadi
          </h2>
          <Button variant="outline" onClick={() => router.push('/ceo/leads')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Qaytish
          </Button>
        </div>
      </div>
    );

  const sc = statusConfig[lead.status];
  const fullName = [lead.firstName, lead.middleName, lead.lastName]
    .filter(Boolean)
    .join(' ');
  const tabs = [
    { key: 'info' as const, label: "Ma'lumotlar", icon: User },
    {
      key: 'documents' as const,
      label: `Hujjatlar (${lead.documents?.length || 0})`,
      icon: File,
    },
    {
      key: 'notes' as const,
      label: `Izohlar (${lead.notes?.length || 0})`,
      icon: StickyNote,
    },
    {
      key: 'history' as const,
      label: `Tarix (${lead.history?.length || 0})`,
      icon: History,
    },
  ];

  return (
    <div className="space-y-3 animate-fade-in">
      <Breadcrumb
        items={[
          { label: 'Bosh sahifa', href: '/ceo' },
          { label: 'Lidlar', href: '/ceo/leads' },
          { label: fullName },
        ]}
      />

      {/* Header */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--success)]/[0.04] to-[var(--success)]/[0.02]" />
        <div className="relative px-5 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/ceo/leads')}
              className="w-9 h-9 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--success)]/40">
              <span className="text-xl font-bold text-white">
                {(lead.firstName || '?')[0]?.toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                {fullName}
              </h1>
              <div className="flex items-center gap-3 mt-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${sc?.bg || 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${sc?.dot || 'bg-[var(--bg-elevated)]'}`}
                  />
                  {sc?.label || lead.status}
                </span>
                <span className="text-[11px] text-[var(--text-dim)]">
                  {new Date(lead.createdAt).toLocaleDateString('uz-UZ')} da
                  yaratilgan
                </span>
              </div>
            </div>
            <button
              onClick={fetchLead}
              className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-1 rounded-xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)' }}
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition ${activeTab === t.key ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'}`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* Info Tab */}
      {activeTab === 'info' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 space-y-3">
            <div
              className="rounded-xl border border-[var(--border-primary)] p-5"
              style={{
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <User className="h-4 w-4 text-[var(--accent-primary)]" /> Shaxsiy
                ma&apos;lumotlar
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                <InfoRow icon={User} label="To'liq ism" value={fullName} />
                <InfoRow icon={Phone} label="Telefon" value={lead.phone} />
                {lead.additionalPhone && (
                  <InfoRow
                    icon={Phone}
                    label="Qo'shimcha telefon"
                    value={lead.additionalPhone}
                  />
                )}
                <InfoRow icon={Mail} label="Email" value={lead.email} />
                <InfoRow
                  icon={Calendar}
                  label="Tug'ilgan sana"
                  value={
                    lead.birthDate
                      ? new Date(lead.birthDate).toLocaleDateString('uz-UZ')
                      : undefined
                  }
                />
                <InfoRow
                  icon={User}
                  label="Yosh"
                  value={lead.age ? `${lead.age} yosh` : undefined}
                />
              </div>
            </div>
            <div
              className="rounded-xl border border-[var(--border-primary)] p-5"
              style={{
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--accent-primary)]" /> Maqsad va
                vakansiya
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                <InfoRow
                  icon={MapPin}
                  label="Maqsad davlat"
                  value={lead.targetCountry || lead.vacancy?.country?.name}
                />
                <InfoRow
                  icon={Briefcase}
                  label="Maqsad ish"
                  value={lead.targetJob}
                />
                <InfoRow
                  icon={Briefcase}
                  label="Vakansiya"
                  value={lead.vacancy?.title}
                />
                <div className="py-1">
                  <LeadSourceCard lead={lead as any} />
                </div>
                {lead.description && (
                  <InfoRow
                    icon={FileText}
                    label="Izoh"
                    value={lead.description}
                  />
                )}
              </div>
            </div>
            {(lead.paymentReceived || lead.paymentAmount) && (
              <div
                className="rounded-xl border border-[var(--border-primary)] p-5"
                style={{
                  background: 'var(--bg-card)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-[var(--econ-positive)]" />{' '}
                  To&apos;lov ma&apos;lumotlari
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                  <InfoRow
                    icon={DollarSign}
                    label="Summa"
                    value={
                      lead.paymentAmount
                        ? `${Number(lead.paymentAmount).toLocaleString()} ${lead.paymentCurrency || 'UZS'}`
                        : undefined
                    }
                  />
                  <InfoRow
                    icon={Tag}
                    label="To'lov usuli"
                    value={
                      paymentMethodLabels[lead.paymentMethod || ''] ||
                      lead.paymentMethod
                    }
                  />
                  <InfoRow
                    icon={Shield}
                    label="To'lov holati"
                    value={
                      lead.paymentStatus === 'confirmed'
                        ? 'Tasdiqlangan'
                        : lead.paymentStatus === 'rejected'
                          ? 'Rad etilgan'
                          : lead.paymentStatus === 'pending'
                            ? 'Kutilmoqda'
                            : lead.paymentStatus
                    }
                  />
                  <InfoRow
                    icon={Tag}
                    label="Foiz"
                    value={
                      lead.paymentPercent
                        ? `${lead.paymentPercent}%`
                        : undefined
                    }
                  />
                  {lead.paymentNote && (
                    <InfoRow
                      icon={FileText}
                      label="To'lov izohi"
                      value={lead.paymentNote}
                    />
                  )}
                </div>
                {lead.checkImage && (
                  <div className="mt-3 pt-3 border-t border-[var(--border-primary)]">
                    <p className="text-[11px] text-[var(--text-dim)] mb-2">
                      Chek rasmi
                    </p>
                    <a
                      href={getFileUrl(lead.checkImage)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <img
                        src={getFileUrl(lead.checkImage)}
                        alt="Chek"
                        className="max-w-[200px] rounded-lg border border-[var(--border-primary)]"
                      />
                    </a>
                  </div>
                )}
              </div>
            )}
            {lead.questionnaireAnswers &&
              Object.keys(lead.questionnaireAnswers).length > 0 && (
                <div
                  className="rounded-xl border border-[var(--border-primary)] p-5"
                  style={{
                    background: 'var(--bg-card)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[var(--warning)]" /> Anketa
                    javoblari
                  </h2>
                  <div className="space-y-2">
                    {Object.entries(lead.questionnaireAnswers).map(
                      ([key, val]) => (
                        <div
                          key={key}
                          className="flex items-start gap-3 py-2 border-b border-[var(--border-primary)] last:border-0"
                        >
                          <div className="flex-1">
                            <p className="text-[11px] text-[var(--text-dim)] mb-0.5">
                              {key}
                            </p>
                            <p className="text-sm text-[var(--text-primary)]">
                              {String(val)}
                            </p>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              )}
            {(lead.utmSource || lead.utmMedium || lead.utmCampaign) && (
              <div
                className="rounded-xl border border-[var(--border-primary)] p-5"
                style={{
                  background: 'var(--bg-card)',
                  boxShadow: 'var(--shadow-sm)',
                }}
              >
                <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[var(--accent-primary)]" /> UTM parametrlari
                </h2>
                <div className="flex flex-wrap gap-2">
                  {lead.utmSource && (
                    <span className="px-3 py-1.5 rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)] text-xs font-medium">
                      source: {lead.utmSource}
                    </span>
                  )}
                  {lead.utmMedium && (
                    <span className="px-3 py-1.5 rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)] text-xs font-medium">
                      medium: {lead.utmMedium}
                    </span>
                  )}
                  {lead.utmCampaign && (
                    <span className="px-3 py-1.5 rounded-lg bg-[var(--warning-soft)] text-[var(--warning)] text-xs font-medium">
                      campaign: {lead.utmCampaign}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="space-y-3">
            <div
              className="rounded-xl border border-[var(--border-primary)] p-5"
              style={{
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-[var(--econ-positive)]" /> Tayinlangan
                xodimlar
              </h2>
              <div className="space-y-3">
                {lead.operator && (
                  <div
                    className="flex items-center gap-3 p-3 rounded-xl"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    {lead.operator.avatar ? (
                      <img
                        src={getFileUrl(lead.operator.avatar)}
                        alt=""
                        className="w-9 h-9 rounded-full object-cover border border-[var(--border-primary)]"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-muted)] font-bold text-xs border border-[var(--border-primary)]">
                        {`${lead.operator.firstName || ''} ${lead.operator.lastName || ''}`.trim().split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase() || '?'}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {lead.operator.firstName} {lead.operator.lastName}
                      </p>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        Operator
                      </p>
                    </div>
                  </div>
                )}
                {lead.admin && (
                  <div
                    className="flex items-center gap-3 p-3 rounded-xl"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    {lead.admin.avatar ? (
                      <img
                        src={getFileUrl(lead.admin.avatar)}
                        alt=""
                        className="w-9 h-9 rounded-full object-cover border border-[var(--border-primary)]"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-muted)] font-bold text-xs border border-[var(--border-primary)]">
                        {`${lead.admin.firstName || ''} ${lead.admin.lastName || ''}`.trim().split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase() || '?'}
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {lead.admin.firstName} {lead.admin.lastName}
                      </p>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        Admin
                      </p>
                    </div>
                  </div>
                )}
                {!lead.operator && !lead.admin && (
                  <p className="text-sm text-[var(--text-dim)] text-center py-4">
                    Hech kim tayinlanmagan
                  </p>
                )}
              </div>
              {(lead.reprocessCount ?? 0) > 0 && (
                <div className="mt-3 pt-3 border-t border-[var(--border-primary)]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-[var(--text-dim)]">
                      Qayta ishlash
                    </span>
                    <span className="text-xs font-bold text-[var(--warning)]">
                      {lead.reprocessCount}
                    </span>
                  </div>
                  {lead.reprocessReason && (
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {lead.reprocessReason}
                    </p>
                  )}
                </div>
              )}
            </div>
            <div
              className="rounded-xl border border-[var(--border-primary)] p-5"
              style={{
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <Clock className="h-4 w-4 text-[var(--accent-primary)]" /> Sanalar
              </h2>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-dim)]">Yaratilgan</span>
                  <span className="text-[var(--text-primary)] font-medium">
                    {new Date(lead.createdAt).toLocaleString('uz-UZ')}
                  </span>
                </div>
                {lead.updatedAt && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-dim)]">Yangilangan</span>
                    <span className="text-[var(--text-primary)] font-medium">
                      {new Date(lead.updatedAt).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                )}
                {lead.completedAt && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-dim)]">Yakunlangan</span>
                    <span className="text-[var(--econ-positive)] font-medium">
                      {new Date(lead.completedAt).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                )}
                {lead.nextContactDate && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-dim)]">
                      Keyingi aloqa
                    </span>
                    <span className="text-[var(--warning)] font-medium">
                      {new Date(lead.nextContactDate).toLocaleDateString(
                        'uz-UZ',
                      )}
                    </span>
                  </div>
                )}
              </div>
            </div>
            <div
              className="rounded-xl border border-[var(--border-primary)] p-5"
              style={{
                background: 'var(--bg-card)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <FileText className="h-4 w-4 text-[var(--accent-primary)]" /> Qisqacha
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <div
                  className="p-2.5 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-[10px] text-[var(--text-dim)] uppercase">
                    Hujjatlar
                  </p>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    {lead.documents?.length || 0}
                  </p>
                </div>
                <div
                  className="p-2.5 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-[10px] text-[var(--text-dim)] uppercase">
                    Izohlar
                  </p>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    {lead.notes?.length || 0}
                  </p>
                </div>
                <div
                  className="p-2.5 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-[10px] text-[var(--text-dim)] uppercase">
                    Tarix
                  </p>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    {lead.history?.length || 0}
                  </p>
                </div>
                <div
                  className="p-2.5 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-[10px] text-[var(--text-dim)] uppercase">
                    To&apos;lov
                  </p>
                  <p className="text-lg font-bold text-[var(--text-primary)]">
                    {lead.paymentPercent || 0}%
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Documents Tab */}
      {activeTab === 'documents' && (
        <div
          className="rounded-xl border border-[var(--border-primary)] p-5"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
            <File className="h-4 w-4 text-[var(--accent-primary)]" /> Hujjatlar
          </h2>
          {lead.documents && lead.documents.length > 0 ? (
            <div className="space-y-3">
              {lead.documents.map((doc) => {
                const ds =
                  docStatusConfig[doc.status || 'pending'] ||
                  docStatusConfig.pending;
                const StatusIcon = ds.icon;
                const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(
                  doc.fileName || doc.fileUrl || '',
                );
                return (
                  <div
                    key={doc.id}
                    className="flex items-center gap-4 p-4 rounded-xl border border-[var(--border-primary)]"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    <div className="w-12 h-12 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                      {isImage ? (
                        <Image className="h-5 w-5 text-[var(--accent-primary)]" />
                      ) : (
                        <File className="h-5 w-5 text-[var(--accent-primary)]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {doc.fileName || 'Hujjat'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        {doc.documentType && (
                          <span className="text-[11px] text-[var(--text-dim)]">
                            {doc.documentType.name}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${ds.color}`}
                        >
                          <StatusIcon className="h-3 w-3" /> {ds.label}
                        </span>
                        <span className="text-[10px] text-[var(--text-dim)]">
                          {new Date(doc.createdAt).toLocaleDateString('uz-UZ')}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isImage && (
                        <a
                          href={getFileUrl(doc.fileUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <a
                        href={getFileUrl(doc.fileUrl)}
                        download
                        className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--econ-positive)] transition"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12">
              <File className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3 opacity-30" />
              <p className="text-sm text-[var(--text-dim)]">
                Hujjatlar topilmadi
              </p>
            </div>
          )}
        </div>
      )}

      {/* Notes Tab */}
      {activeTab === 'notes' && (
        <div
          className="rounded-xl border border-[var(--border-primary)] p-5"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-[var(--warning)]" /> Izohlar
          </h2>
          {lead.notes && lead.notes.length > 0 ? (
            <div className="space-y-3">
              {lead.notes.map((note) => (
                <div
                  key={note.id}
                  className="p-4 rounded-xl border border-[var(--border-primary)]"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-sm text-[var(--text-primary)] whitespace-pre-wrap">
                    {note.text}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    {note.user && (
                      <span className="text-[11px] text-[var(--text-dim)]">
                        {note.user.firstName} {note.user.lastName}
                      </span>
                    )}
                    <span className="text-[10px] text-[var(--text-dim)]">
                      {new Date(note.createdAt).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <StickyNote className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3 opacity-30" />
              <p className="text-sm text-[var(--text-dim)]">
                Izohlar topilmadi
              </p>
            </div>
          )}
        </div>
      )}

      {/* History Tab */}
      {activeTab === 'history' && (
        <div
          className="rounded-xl border border-[var(--border-primary)] p-5"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <h2 className="text-sm font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-[var(--accent-primary)]" /> Tarix
          </h2>
          {lead.history && lead.history.length > 0 ? (
            <div className="relative">
              <div className="absolute left-[7px] top-2 bottom-2 w-px bg-[var(--border-primary)]" />
              <div className="space-y-4">
                {lead.history.map((item, idx) => {
                  const fromCfg = statusConfig[item.fromStatus || ''] || {
                    label: item.fromStatus,
                    dot: 'bg-[var(--bg-elevated)]',
                    bg: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                  };
                  const toCfg = statusConfig[item.toStatus || ''] || {
                    label: item.toStatus,
                    dot: 'bg-[var(--bg-elevated)]',
                    bg: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                  };
                  return (
                    <div key={item.id || idx} className="relative pl-6">
                      <div
                        className={`absolute left-0 top-1.5 w-3.5 h-3.5 rounded-full border-2 border-[var(--bg-card)] ${idx === 0 ? 'bg-[var(--accent-muted)]' : 'bg-[var(--border-primary)]'}`}
                      />
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.fromStatus && (
                            <>
                              <span
                                className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold ${fromCfg.bg}`}
                              >
                                {fromCfg.label}
                              </span>
                              <span className="text-[10px] text-[var(--text-dim)]">
                                →
                              </span>
                            </>
                          )}
                          <span
                            className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold ${toCfg.bg}`}
                          >
                            {toCfg.label}
                          </span>
                        </div>
                        {item.comment && (
                          <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                            {item.comment}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          {item.changedBy && (
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {item.changedBy.firstName}{' '}
                              {item.changedBy.lastName}
                            </span>
                          )}
                          <span className="text-[10px] text-[var(--text-dim)]">
                            {new Date(item.createdAt).toLocaleString('uz-UZ')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <History className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3 opacity-30" />
              <p className="text-sm text-[var(--text-dim)]">Tarix yo&apos;q</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
