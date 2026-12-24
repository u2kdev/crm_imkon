'use client';

import toast from 'react-hot-toast';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Button,
  LoadingSpinner,
  Modal,
  Select,
  VoicePlayer,
} from '@/components/ui';
import { ropApi, asteriskApi, getFileUrl } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { STATUS_LABELS } from '@/lib/constants';
import {
  ArrowLeft,
  User,
  Phone,
  MapPin,
  Briefcase,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  UserPlus,
  FileText,
  Globe,
  History,
  MessageSquare,
  ChevronRight,
  Sparkles,
  AlertCircle,
  ExternalLink,
  TrendingUp,
  Target,
  Send,
  Eye,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Mic,
  Upload,
  X,
} from 'lucide-react';

import { FlagIcon } from '@/components/ui/FlagIcon';
import { LeadSourceCard } from '@/components/ui/LeadSourceCard';

// TYPES

interface CallRecord {
  id: string;
  operatorId?: string;
  operatorName?: string;
  operator?: { fullName?: string; firstName?: string; lastName?: string };
  leadPhone: string;
  type: 'incoming' | 'outgoing';
  status: string;
  duration: number;
  recordingPath?: string;
  comment?: string;
  createdAt: string;
  answeredAt?: string;
  endedAt?: string;
}

interface LeadDetails {
  id: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  phone: string;
  email?: string;
  age?: number;
  birthDate?: string;
  status: string;
  description?: string;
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
  targetCountry?: string;
  targetJob?: string;
  country?: {
    id: string;
    name: string;
    code?: string;
    flagUrl?: string;
  };
  job?: { id: string; title: string };
  selectedJobTypes?: string[];
  questionnaireAnswers?: Record<string, string>;
  checkImagePath?: string;
  operator?: {
    id: string;
    firstName: string;
    lastName: string;
    fullName?: string;
  };
  admin?: {
    id: string;
    firstName: string;
    lastName: string;
    fullName?: string;
  };
  createdAt: string;
  updatedAt: string;
  notes?: Array<{
    id: string;
    content: string;
    createdAt: string;
    createdBy: { firstName: string; lastName: string };
  }>;
  history?: Array<{
    id: string;
    fromStatus: string;
    toStatus: string;
    comment?: string;
    createdAt: string;
    changedBy: { firstName: string; lastName: string };
  }>;
}

// STATUS CONFIG

const statusConfig: Record<
  string,
  { label: string; bg: string; text: string; icon: React.ElementType }
> = {
  new: {
    label: 'Yangi',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    icon: Target,
  },
  assigned_to_operator: {
    label: 'Operatorga tayinlangan',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    icon: Clock,
  },
  no_answer: {
    label: "Javob yo'q",
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    icon: AlertCircle,
  },
  reprocess: {
    label: 'Qayta ishlash',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    icon: AlertCircle,
  },
  success_by_operator: {
    label: 'Operator tasdiqladi',
    bg: 'bg-[var(--success-soft)]',
    text: 'text-[var(--econ-positive)]',
    icon: CheckCircle2,
  },
  assigned_to_admin: {
    label: 'Adminga tayinlangan',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    icon: Send,
  },
  in_progress: {
    label: 'Jarayonda',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    icon: TrendingUp,
  },
  waiting_documents: {
    label: 'Hujjatlar kutilmoqda',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    icon: FileText,
  },
  successfully: {
    label: 'Yakunlangan',
    bg: 'bg-[var(--success-soft)]',
    text: 'text-[var(--econ-positive)]',
    icon: CheckCircle2,
  },
  blocked: {
    label: 'Bloklangan',
    bg: 'bg-[var(--error-soft)]',
    text: 'text-[var(--econ-negative)]',
    icon: XCircle,
  },
  reject_by_admin: {
    label: 'Rad etilgan',
    bg: 'bg-[var(--error-soft)]',
    text: 'text-[var(--econ-negative)]',
    icon: XCircle,
  },
};

const defaultStatusConfig = statusConfig.new;

// SUB-COMPONENTS

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="w-11 h-11 rounded-xl bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
        <Icon className="h-5 w-5 text-[var(--text-muted)]" />
      </div>
      <div>
        <p className="text-sm text-[var(--text-muted)]">{label}</p>
        <p className="font-semibold text-[var(--text-primary)]">{value}</p>
      </div>
    </div>
  );
}

function SidebarItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
        <Icon className="h-4 w-4 text-[var(--text-muted)]" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-[var(--text-muted)]">{label}</p>
        <p className="font-medium text-[var(--text-primary)] truncate">
          {value}
        </p>
      </div>
    </div>
  );
}


// MAIN PAGE

export default function RopLeadDetailPage() {
  const params = useParams();
  const leadId = params.id as string;

  const [lead, setLead] = useState<LeadDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    'info' | 'questionnaire' | 'history'
  >('info');

  const [callRecords, setCallRecords] = useState<CallRecord[]>([]);

  // Assign modals
  const [operators, setOperators] = useState<
    { id: string; fullName: string }[]
  >([]);
  const [admins, setAdmins] = useState<{ id: string; fullName: string }[]>([]);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignType, setAssignType] = useState<'operator' | 'admin'>(
    'operator',
  );
  const [selectedAssignee, setSelectedAssignee] = useState('');
  const [checkImage, setCheckImage] = useState<File | null>(null);
  const [checkPreview, setCheckPreview] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const checkInputRef = useRef<HTMLInputElement | null>(null);

  const fetchLead = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [response, callsRes] = await Promise.all([
        ropApi.getLeadDetails(leadId),
        asteriskApi.getCallsByLead(leadId).catch(() => ({ data: [] })),
      ]);
      setLead(response.data);
      setCallRecords(callsRes.data || []);
    } catch (err: any) {
      console.error('[ROP Lead Detail] Error:', err);
      setError(err?.response?.data?.message || 'Lead topilmadi');
    } finally {
      setIsLoading(false);
    }
  }, [leadId]);

  const fetchStaff = useCallback(async () => {
    try {
      const [opRes, adRes] = await Promise.all([
        ropApi.getOperators(),
        ropApi.getAdmins(),
      ]);
      setOperators(opRes.data?.data || opRes.data || []);
      setAdmins(adRes.data?.data || adRes.data || []);
    } catch (err) {
      console.error('Staff yuklashda xatolik:', err);
    }
  }, []);

  useEffect(() => {
    fetchLead();
    fetchStaff();
  }, [fetchLead, fetchStaff]);

  const openAssignModal = (type: 'operator' | 'admin') => {
    setAssignType(type);
    setSelectedAssignee('');
    setCheckImage(null);
    setCheckPreview(null);
    setShowAssignModal(true);
  };

  const handleCheckImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setCheckImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setCheckPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const clearCheckImage = () => {
    setCheckImage(null);
    setCheckPreview(null);
    if (checkInputRef.current) checkInputRef.current.value = '';
  };

  const handleAssign = async () => {
    if (!lead || !selectedAssignee) return;
    if (assignType === 'admin' && !lead.checkImagePath && !checkImage) {
      toast.error('Adminga yuborish uchun chek rasmi yuklash shart!');
      return;
    }
    setIsAssigning(true);
    try {
      if (assignType === 'admin' && checkImage) {
        const formData = new FormData();
        formData.append('file', checkImage);
        formData.append('note', 'Chek rasmi');
        await ropApi.uploadCheckImage(lead.id, formData);
      }
      if (assignType === 'operator') {
        await ropApi.assignToOperator(lead.id, selectedAssignee);
      } else {
        await ropApi.assignToAdmin(lead.id, selectedAssignee);
      }
      setShowAssignModal(false);
      setCheckImage(null);
      setCheckPreview(null);
      fetchLead();
    } catch (err: any) {
      console.error('Tayinlashda xatolik:', err);
      toast.error(err?.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsAssigning(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[var(--error-soft)] flex items-center justify-center">
            <XCircle className="h-10 w-10 text-[var(--econ-negative)]" />
          </div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
            {error || 'Lead topilmadi'}
          </h2>
          <p className="text-[var(--text-muted)] mb-6">
            So&apos;ralgan ma&apos;lumot mavjud emas
          </p>
          <Link href="/rop/leads">
            <Button variant="primary">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Lidlarga qaytish
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const fullName =
    lead.fullName ||
    `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
    "Noma'lum";
  const config = statusConfig[lead.status] || defaultStatusConfig;
  const StatusIcon = config.icon;

  const canAssignOperator = lead.status === 'new' && !lead.operator;
  const canAssignAdmin =
    (lead.status === 'success_by_operator' || lead.status === 'reprocess') &&
    !lead.admin;

  // RENDER
  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="crm-card rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            {/* Lead Info */}
            <div className="flex items-start gap-5">
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--accent-primary)] via-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center text-white text-2xl font-bold shadow-xl ">
                  {fullName.charAt(0).toUpperCase()}
                </div>
              </div>

              <div>
                <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-1">
                  {fullName}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--text-muted)]">
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-4 w-4" />
                    <span>{lead.phone}</span>
                  </div>
                  {lead.age && (
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" />
                      <span>{lead.age} yosh</span>
                    </div>
                  )}
                </div>

                {/* Country + Job badges with FLAG */}
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  {lead.country && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-surface)] rounded-lg">
                      {lead.country.code ? (
                        <FlagIcon code={lead.country.code} size={18} />
                      ) : (
                        <Globe className="h-4 w-4 text-[var(--text-muted)]" />
                      )}
                      <span className="text-sm font-medium text-[var(--text-secondary)]">
                        {lead.country.name}
                      </span>
                    </div>
                  )}
                  {lead.job && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--accent-muted)] rounded-lg">
                      <Briefcase className="h-4 w-4 text-[var(--accent-primary)]" />
                      <span className="text-sm font-medium text-[var(--accent-primary)]">
                        {lead.job.title}
                      </span>
                    </div>
                  )}
                  {lead.selectedJobTypes &&
                    lead.selectedJobTypes.length > 0 && (
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--accent-muted)] rounded-lg">
                        <svg
                          className="h-4 w-4 text-[var(--accent-primary)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z"
                          />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M6 6h.008v.008H6V6z"
                          />
                        </svg>
                        <span className="text-sm font-medium text-[var(--accent-primary)]">
                          {lead.selectedJobTypes.join(', ')}
                        </span>
                      </div>
                    )}
                </div>
              </div>
            </div>

            {/* Status & Actions */}
            <div className="flex flex-col items-start lg:items-end gap-4">
              <div
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl ${config.bg} ${config.text}`}
                role="status"
              >
                <StatusIcon className="h-5 w-5" />
                <span className="font-semibold">{config.label}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {canAssignOperator && (
                  <Button
                    onClick={() => openAssignModal('operator')}
                    className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Operatorga tayinlash
                  </Button>
                )}
                {canAssignAdmin && (
                  <Button
                    onClick={() => openAssignModal('admin')}
                    className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
                  >
                    <Send className="h-4 w-4 mr-2" />
                    Adminga yuborish
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-t border-[var(--border-primary)]">
          <div className="flex gap-0 overflow-x-auto" role="tablist">
            {[
              {
                key: 'info' as const,
                label: "Ma'lumotlar",
                icon: User,
                badge: null,
              },
              {
                key: 'questionnaire' as const,
                label: 'Anketa',
                icon: FileText,
                badge: lead.questionnaireAnswers
                  ? Object.keys(lead.questionnaireAnswers).length || null
                  : null,
              },
              {
                key: 'history' as const,
                label: 'Tarix',
                icon: History,
                badge: (lead.history?.length || 0) + callRecords.length || null,
              },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'border-[var(--accent-primary)]/40 text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
                {tab.badge && tab.badge > 0 && (
                  <span className="ml-1 px-2 py-0.5 text-xs bg-[var(--accent-muted)] text-[var(--accent-primary)] rounded-full">
                    {tab.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        <div className="lg:col-span-2 flex flex-col">
          {/* Info Tab */}
          {activeTab === 'info' && (
            <div
              className="flex flex-col gap-6 flex-1"
              id="tabpanel-info"
              role="tabpanel"
            >
              <div className="crm-card rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <User className="h-5 w-5 text-[var(--accent-primary)]" />
                  Shaxsiy ma&apos;lumotlar
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <InfoItem icon={User} label="To'liq ism" value={fullName} />
                  <InfoItem
                    icon={Phone}
                    label="Telefon raqam"
                    value={lead.phone}
                  />
                  {lead.email && (
                    <InfoItem icon={User} label="Email" value={lead.email} />
                  )}
                  {lead.age && (
                    <InfoItem
                      icon={Calendar}
                      label="Yosh"
                      value={`${lead.age} yosh`}
                    />
                  )}
                  {lead.birthDate && (
                    <InfoItem
                      icon={Calendar}
                      label="Tug'ilgan sana"
                      value={formatDate(lead.birthDate)}
                    />
                  )}
                </div>
              </div>

              {/* Ish ma'lumotlari with FLAG */}
              <div className="crm-card rounded-2xl p-6 flex-1">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-[var(--accent-primary)]" />
                  Ish ma&apos;lumotlari
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {(lead.targetCountry || lead.country) && (
                    <div className="flex items-start gap-4">
                      <div className="w-11 h-11 rounded-xl bg-[var(--success-soft)] flex items-center justify-center flex-shrink-0">
                        {lead.country?.code ? (
                          <FlagIcon code={lead.country.code} size={24} />
                        ) : (
                          <MapPin className="h-5 w-5 text-[var(--econ-positive)]" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm text-[var(--text-muted)]">
                          Manzil davlat
                        </p>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {lead.targetCountry || lead.country?.name}
                        </p>
                      </div>
                    </div>
                  )}
                  {(lead.targetJob || lead.job) && (
                    <div className="flex items-start gap-4">
                      <div className="w-11 h-11 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                        <Briefcase className="h-5 w-5 text-[var(--accent-primary)]" />
                      </div>
                      <div>
                        <p className="text-sm text-[var(--text-muted)]">
                          Ish turi
                        </p>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {lead.targetJob || lead.job?.title}
                        </p>
                      </div>
                    </div>
                  )}
                  {lead.selectedJobTypes &&
                    lead.selectedJobTypes.length > 0 && (
                      <div className="flex items-start gap-4">
                        <div className="w-11 h-11 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                          <svg
                            className="h-5 w-5 text-[var(--accent-primary)]"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6 6h.008v.008H6V6z"
                            />
                          </svg>
                        </div>
                        <div>
                          <p className="text-sm text-[var(--text-muted)]">
                            Kasb yo'nalishi
                          </p>
                          <p className="font-semibold text-[var(--text-primary)]">
                            {lead.selectedJobTypes.join(', ')}
                          </p>
                        </div>
                      </div>
                    )}
                </div>
              </div>

              {/* Notes */}
              {lead.notes && lead.notes.length > 0 && (
                <div className="crm-card rounded-2xl p-6">
                  <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-[var(--accent-primary)]" />
                    Izohlar
                  </h2>
                  <div className="space-y-4">
                    {lead.notes.map((note) => (
                      <div
                        key={note.id}
                        className="p-4 bg-[var(--bg-surface)] rounded-xl"
                      >
                        <p className="text-[var(--text-secondary)]">
                          {note.content}
                        </p>
                        <p className="text-sm text-[var(--text-dim)] mt-2">
                          {note.createdBy?.firstName} {note.createdBy?.lastName}{' '}
                          • {formatDate(note.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Questionnaire Tab */}
          {activeTab === 'questionnaire' && (
            <div
              className="crm-card rounded-2xl p-6"
              id="tabpanel-questionnaire"
              role="tabpanel"
            >
              <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                <FileText className="h-5 w-5 text-[var(--accent-primary)]" />
                Anketa javoblari
              </h2>

              {/* Chek rasmi */}
              {lead.checkImagePath && (
                <div className="mb-6 p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--success)]/40">
                  <p className="text-sm font-semibold text-[var(--econ-positive)] mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    To&apos;lov cheki
                  </p>
                  {(() => {
                    const imgUrl = getFileUrl(lead.checkImagePath);
                    return (
                      <a
                        href={imgUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block"
                      >
                        <img
                          src={imgUrl}
                          alt="To'lov cheki"
                          className="max-w-xs w-full rounded-xl border border-[var(--border-primary)] hover:opacity-90 transition-opacity cursor-zoom-in"
                          onError={(e) => {
                            const el = e.currentTarget;
                            el.style.display = 'none';
                            const link = el.nextElementSibling as HTMLElement;
                            if (link) link.classList.remove('hidden');
                          }}
                        />
                        <span className="hidden text-sm text-[var(--accent-primary)] hover:underline flex items-center gap-1 mt-1">
                          <ExternalLink className="w-3.5 h-3.5" />
                          Chekni ko&apos;rish
                        </span>
                      </a>
                    );
                  })()}
                </div>
              )}

              {lead.questionnaireAnswers &&
              Object.keys(lead.questionnaireAnswers).length > 0 ? (
                <div className="space-y-4">
                  {Object.entries(lead.questionnaireAnswers).map(
                    ([question, answer], index) => (
                      <div
                        key={question}
                        className="p-4 bg-[var(--bg-surface)] rounded-xl"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center text-sm font-semibold text-[var(--accent-primary)]">
                            {index + 1}
                          </span>
                          <div className="flex-1">
                            <p className="text-sm text-[var(--text-muted)] mb-1">
                              {question}
                            </p>
                            <p className="font-medium text-[var(--text-primary)]">
                              {String(answer)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              ) : (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4" />
                  <p className="text-[var(--text-muted)]">
                    Anketa javoblari mavjud emas
                  </p>
                </div>
              )}
            </div>
          )}

          {/* History Tab */}
          {activeTab === 'history' && (
            <div className="space-y-6" id="tabpanel-history" role="tabpanel">
              {/* Call Records */}
              <div className="crm-card rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <Phone className="h-5 w-5 text-[var(--accent-primary)]" />
                  Qo&apos;ng&apos;iroqlar tarixi
                  {callRecords.length > 0 && (
                    <span className="ml-1 px-2 py-0.5 text-xs bg-[var(--accent-muted)] text-[var(--accent-primary)] rounded-full">
                      {callRecords.length}
                    </span>
                  )}
                </h2>
                {callRecords.length > 0 ? (
                  <div className="space-y-4">
                    {callRecords.map((cr) => {
                      const opName =
                        cr.operatorName ||
                        cr.operator?.fullName ||
                        (cr.operator?.firstName
                          ? `${cr.operator.firstName} ${cr.operator.lastName || ''}`
                          : "Noma'lum operator");
                      const dur = cr.duration || 0;
                      const durMin = Math.floor(dur / 60);
                      const durSec = dur % 60;
                      const durStr = `${durMin}:${durSec.toString().padStart(2, '0')}`;
                      const d = new Date(cr.createdAt);
                      const dateStr = d.toLocaleDateString('uz-UZ', {
                        year: 'numeric',
                        month: '2-digit',
                        day: '2-digit',
                      });
                      const timeStr = d.toLocaleTimeString('uz-UZ', {
                        hour: '2-digit',
                        minute: '2-digit',
                      });

                      const statusLabel: Record<string, string> = {
                        answered: 'Javob berildi',
                        no_answer: "Javob yo'q",
                        busy: 'Band',
                        failed: 'Muvaffaqiyatsiz',
                        ringing: 'Jiringlamoqda',
                      };
                      const statusColor: Record<string, string> = {
                        answered: 'text-[var(--econ-positive)] bg-[var(--success-soft)]',
                        no_answer: 'text-[var(--warning)] bg-[var(--warning-soft)]',
                        busy: 'text-[var(--warning)] bg-[var(--warning-soft)]',
                        failed: 'text-[var(--econ-negative)] bg-[var(--error-soft)]',
                        ringing: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
                      };

                      return (
                        <div
                          key={cr.id}
                          className="bg-[var(--bg-surface)] rounded-xl p-4"
                        >
                          <div className="flex items-start gap-3">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                cr.type === 'incoming'
                                  ? cr.status === 'answered'
                                    ? 'bg-[var(--success-soft)]'
                                    : 'bg-[var(--error-soft)]'
                                  : 'bg-[var(--accent-muted)]'
                              }`}
                            >
                              {cr.type === 'incoming' ? (
                                cr.status === 'answered' ? (
                                  <PhoneIncoming className="w-5 h-5 text-[var(--econ-positive)]" />
                                ) : (
                                  <PhoneMissed className="w-5 h-5 text-[var(--econ-negative)]" />
                                )
                              ) : (
                                <PhoneOutgoing className="w-5 h-5 text-[var(--accent-primary)]" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-1.5">
                              {/* Operator + status */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-[var(--text-primary)]">
                                  {opName}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${statusColor[cr.status] || 'text-[var(--text-secondary)] bg-[var(--bg-surface)]'}`}
                                >
                                  {statusLabel[cr.status] || cr.status}
                                </span>
                                {cr.status === 'answered' && dur > 0 && (
                                  <span className="text-[11px] text-[var(--text-muted)] font-mono flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {durStr}
                                  </span>
                                )}
                              </div>

                              {/* Date / Time */}
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {dateStr} · {timeStr}
                              </p>

                              {/* Comment */}
                              {cr.comment && (
                                <p className="text-sm text-[var(--text-muted)] flex items-start gap-1.5 mt-1">
                                  <MessageSquare className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                  {cr.comment}
                                </p>
                              )}

                              {/* Audio player */}
                              {cr.duration > 0 &&
                                (cr.recordingPath ||
                                  cr.status === 'answered') && (
                                  <div className="mt-2">
                                    <VoicePlayer
                                      callId={cr.id}
                                      recordingPath={cr.recordingPath}
                                      duration={cr.duration}
                                      createdAt={cr.createdAt}
                                    />
                                  </div>
                                )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <Phone className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4" />
                    <p className="text-[var(--text-muted)]">
                      Qo&apos;ng&apos;iroqlar tarixi mavjud emas
                    </p>
                  </div>
                )}
              </div>

              {/* Status History */}
              <div className="crm-card rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <History className="h-5 w-5 text-[var(--accent-primary)]" />
                  Status tarixi
                </h2>
                {lead.history && lead.history.length > 0 ? (
                  <div className="relative">
                    <div className="absolute left-5 top-0 bottom-0 w-px bg-[var(--border-primary)]" />
                    <div className="space-y-6">
                      {lead.history.map((item) => {
                        const fromConfig =
                          statusConfig[item.fromStatus] || defaultStatusConfig;
                        const toConfig =
                          statusConfig[item.toStatus] || defaultStatusConfig;
                        return (
                          <div key={item.id} className="relative pl-12">
                            <div className="absolute left-3 top-2 w-5 h-5 rounded-full bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/40 flex items-center justify-center">
                              <div className="w-2 h-2 rounded-full bg-[var(--accent-muted)]" />
                            </div>
                            <div className="bg-[var(--bg-surface)] rounded-xl p-4">
                              <div className="flex flex-wrap items-center gap-2 mb-2">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-xs font-medium ${fromConfig.bg} ${fromConfig.text}`}
                                >
                                  {fromConfig.label}
                                </span>
                                <ChevronRight className="h-4 w-4 text-[var(--text-dim)]" />
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-xs font-medium ${toConfig.bg} ${toConfig.text}`}
                                >
                                  {toConfig.label}
                                </span>
                              </div>
                              {item.comment && (
                                <p className="text-[var(--text-muted)] text-sm mb-2">
                                  {item.comment}
                                </p>
                              )}
                              <p className="text-xs text-[var(--text-dim)]">
                                {item.changedBy?.firstName}{' '}
                                {item.changedBy?.lastName} •{' '}
                                {formatDate(item.createdAt)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <History className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4" />
                    <p className="text-[var(--text-muted)]">
                      Tarix mavjud emas
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="lg:col-span-1">
          <div className="crm-card rounded-2xl overflow-hidden h-full flex flex-col">
            {/* Qo'shimcha ma'lumot */}
            <div className="p-6 flex-1">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                <Clock className="h-5 w-5 text-[var(--accent-primary)]" />
                Qo&apos;shimcha ma&apos;lumot
              </h2>
              <div className="space-y-4">
                <SidebarItem
                  icon={Calendar}
                  label="Yaratilgan"
                  value={formatDate(lead.createdAt)}
                />
                {lead.operator && (
                  <SidebarItem
                    icon={User}
                    label="Operator"
                    value={
                      lead.operator.fullName ||
                      `${lead.operator.firstName} ${lead.operator.lastName}`
                    }
                  />
                )}
                {lead.admin && (
                  <SidebarItem
                    icon={User}
                    label="Admin"
                    value={
                      lead.admin.fullName ||
                      `${lead.admin.firstName} ${lead.admin.lastName}`
                    }
                  />
                )}
                <LeadSourceCard lead={lead} />
                <SidebarItem
                  icon={AlertCircle}
                  label="Status"
                  value={STATUS_LABELS[lead.status] || lead.status}
                />
              </div>
            </div>

            {/* Tez amallar — bitta card ichida */}
            <div className="border-t border-[var(--border-primary)] bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] p-6 mt-auto">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h2 className="font-semibold text-[var(--text-primary)]">
                    Tez amallar
                  </h2>
                  <p className="text-sm text-[var(--text-muted)]">
                    Lid bilan ishlash
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {canAssignOperator && (
                  <button
                    onClick={() => openAssignModal('operator')}
                    className="w-full flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                      <UserPlus className="h-4 w-4" />
                      Operatorga tayinlash
                    </span>
                    <ExternalLink className="h-4 w-4 text-[var(--text-dim)]" />
                  </button>
                )}
                {canAssignAdmin && (
                  <button
                    onClick={() => openAssignModal('admin')}
                    className="w-full flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                      <Send className="h-4 w-4" />
                      Adminga yuborish
                    </span>
                    <ExternalLink className="h-4 w-4 text-[var(--text-dim)]" />
                  </button>
                )}
                <Link href="/rop/leads" className="w-full">
                  <button className="w-full flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-xl hover:bg-[var(--bg-hover)] transition-colors">
                    <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                      <ArrowLeft className="h-4 w-4" />
                      Lidlarga qaytish
                    </span>
                    <ExternalLink className="h-4 w-4 text-[var(--text-dim)]" />
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        isOpen={showAssignModal}
        onClose={() => setShowAssignModal(false)}
        title={
          assignType === 'operator'
            ? 'Operatorga tayinlash'
            : 'Adminga yuborish'
        }
      >
        <div className="space-y-4">
          <div className="p-3 bg-[var(--bg-surface)] rounded-lg">
            <p className="font-medium text-[var(--text-primary)]">{fullName}</p>
            <p className="text-sm text-[var(--text-muted)]">{lead.phone}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              {assignType === 'operator'
                ? 'Operatorni tanlang'
                : 'Adminni tanlang'}
            </label>
            <Select
              options={[
                { value: '', label: 'Tanlang...' },
                ...(assignType === 'operator' ? operators : admins).map(
                  (u) => ({
                    value: u.id,
                    label: u.fullName,
                  }),
                ),
              ]}
              value={selectedAssignee}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setSelectedAssignee(e.target.value)
              }
            />
          </div>

          {/* Chek rasmi — faqat adminga yuborishda */}
          {assignType === 'admin' && (
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                To&apos;lov cheki{' '}
                {!lead.checkImagePath && (
                  <span className="text-[var(--econ-negative)]">*</span>
                )}
              </label>
              {lead.checkImagePath ? (
                <div className="flex items-center gap-2 p-3 bg-[var(--success-soft)] border border-[var(--success)]/40 rounded-lg">
                  <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)] shrink-0" />
                  <span className="text-sm text-[var(--econ-positive)]">
                    Chek rasmi allaqachon yuklangan
                  </span>
                </div>
              ) : checkPreview ? (
                <div className="relative">
                  <img
                    src={checkPreview}
                    alt="Chek rasmi"
                    className="w-full max-h-48 object-contain rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)]"
                  />
                  <button
                    onClick={clearCheckImage}
                    className="absolute top-2 right-2 w-7 h-7 bg-[var(--error-soft)] rounded-full flex items-center justify-center hover:bg-[var(--error-soft)] transition-colors"
                    aria-label="Rasmni olib tashlash"
                  >
                    <X className="h-4 w-4 text-white" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => checkInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-[var(--border-primary)] rounded-xl hover:border-[var(--accent-primary)]/40 hover:bg-[var(--accent-muted)] transition-colors"
                >
                  <Upload className="h-6 w-6 text-[var(--text-dim)]" />
                  <span className="text-sm text-[var(--text-muted)]">
                    Chek rasmini yuklash uchun bosing
                  </span>
                </button>
              )}
              <input
                ref={checkInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleCheckImageChange}
              />
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowAssignModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleAssign}
              disabled={
                !selectedAssignee ||
                isAssigning ||
                (assignType === 'admin' && !lead.checkImagePath && !checkImage)
              }
            >
              {isAssigning ? 'Yuborilmoqda...' : 'Tayinlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
