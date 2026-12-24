'use client';
import { formatLocalDateTimeInput } from '@/lib/date';

import toast from 'react-hot-toast';
import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Button,
  LoadingSpinner,
  Modal,
  VoicePlayer,
} from '@/components/ui';
import { operatorApi, asteriskApi, getFileUrl } from '@/lib/api';
import { usePhoneOptional } from '@/contexts/PhoneContext';
import { formatDate } from '@/lib/utils';
import { STATUS_LABELS, LEAD_STATUSES } from '@/lib/constants';
import {
  ArrowLeft, Phone, PhoneCall, PhoneIncoming, PhoneOutgoing, PhoneMissed,
  Calendar, MapPin, Briefcase, User, Clock, XCircle, Send, History,
  MessageSquare, Upload, X, FileText, Globe, CheckCircle2, AlertCircle,
  ExternalLink, TrendingUp, Target, Sparkles, ChevronRight, Wifi, WifiOff,
  Pencil,
} from 'lucide-react';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { LeadSourceCard } from '@/components/ui/LeadSourceCard';

// ===== TYPES =====

interface Lead {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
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
  country?: { id: string; name: string; code?: string; flagUrl?: string };
  job?: { id: string; title: string };
  selectedJobTypes?: string[];
  questionnaireAnswers?: Record<string, string>;
  questionnaire?: Record<string, string>;
  checkImagePath?: string;
  operator?: { id: string; firstName: string; lastName: string; fullName?: string };
  createdAt: string;
  updatedAt?: string;
  callbackDate?: string;
  nextContactDate?: string;
  notes?: Array<{
    id: string;
    content: string;
    createdAt: string;
    createdBy: { firstName: string; lastName: string };
  }>;
  history?: Array<{
    id: string;
    status?: string;
    fromStatus?: string;
    toStatus?: string;
    comment?: string;
    description?: string;
    createdAt: string;
    changedBy?: { fullName: string; firstName?: string; lastName?: string };
    user?: { fullName: string };
  }>;
}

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

// ===== STATUS CONFIG =====

const statusConfig: Record<string, { label: string; bg: string; text: string; icon: React.ElementType }> = {
  new: { label: 'Yangi', bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]', icon: Target },
  assigned_to_operator: { label: 'Operatorga tayinlangan', bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]', icon: Clock },
  no_answer: { label: "Javob yo'q", bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]', icon: AlertCircle },
  reprocess: { label: 'Qayta ishlash', bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]', icon: AlertCircle },
  success_by_operator: { label: 'Operator tasdiqladi', bg: 'bg-[var(--success-soft)]', text: 'text-[var(--econ-positive)]', icon: CheckCircle2 },
  assigned_to_admin: { label: 'Adminga tayinlangan', bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]', icon: Send },
  in_progress: { label: 'Jarayonda', bg: 'bg-[var(--accent-muted)]', text: 'text-[var(--accent-primary)]', icon: TrendingUp },
  waiting_documents: { label: 'Hujjatlar kutilmoqda', bg: 'bg-[var(--warning-soft)]', text: 'text-[var(--warning)]', icon: FileText },
  successfully: { label: 'Yakunlangan', bg: 'bg-[var(--success-soft)]', text: 'text-[var(--econ-positive)]', icon: CheckCircle2 },
  blocked: { label: 'Bloklangan', bg: 'bg-[var(--error-soft)]', text: 'text-[var(--econ-negative)]', icon: XCircle },
  cancelled: { label: 'Bekor qilingan', bg: 'bg-[var(--error-soft)]', text: 'text-[var(--econ-negative)]', icon: XCircle },
  reject_by_admin: { label: 'Rad etilgan', bg: 'bg-[var(--error-soft)]', text: 'text-[var(--econ-negative)]', icon: XCircle },
};
const defaultStatusConfig = statusConfig.new;

const operatorStatusOptions = [
  { value: LEAD_STATUSES.NO_ANSWER, label: 'Javob bermadi', icon: Phone },
  { value: LEAD_STATUSES.REPROCESS, label: 'Qayta ishlashga yuborish', icon: Clock },
  { value: LEAD_STATUSES.SUCCESS_BY_OPERATOR, label: 'Muvaffaqiyatli', icon: Send },
  { value: LEAD_STATUSES.CANCELLED, label: 'Bekor qilindi', icon: XCircle },
  { value: LEAD_STATUSES.BLOCKED, label: 'Bloklash', icon: XCircle },
];

// ===== SUB-COMPONENTS =====

function InfoItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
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

function SidebarItem({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
        <Icon className="h-4 w-4 text-[var(--text-muted)]" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-[var(--text-muted)]">{label}</p>
        <p className="font-medium text-[var(--text-primary)] truncate">{value}</p>
      </div>
    </div>
  );
}

// ===== MAIN PAGE =====

export default function OperatorLeadDetailPage() {
  const params = useParams();
  const router = useRouter();
  const phone = usePhoneOptional();
  const leadId = params.id as string;
  const isCallable = !!(phone?.isRegistered && phone.callState === 'idle');

  const [isLoading, setIsLoading] = useState(true);
  const [lead, setLead] = useState<Lead | null>(null);
  const [callRecords, setCallRecords] = useState<CallRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'info' | 'questionnaire' | 'history'>('info');

  // Status modal
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [description, setDescription] = useState('');
  const [callbackDate, setCallbackDate] = useState('');
  const [reprocessDate, setReprocessDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkImage, setCheckImage] = useState<File | null>(null);
  const [checkPreview, setCheckPreview] = useState<string | null>(null);
  const checkInputRef = useRef<HTMLInputElement | null>(null);

  // Post-call
  const [showPostCall, setShowPostCall] = useState(false);
  const [postCallRecordId, setPostCallRecordId] = useState<string | null>(null);
  const [postCallComment, setPostCallComment] = useState('');
  const [postCallDuration, setPostCallDuration] = useState(0);
  const [isSavingComment, setIsSavingComment] = useState(false);

  // Edit lead modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    age: '' as string | number,
    targetCountry: '',
    targetJob: '',
    additionalPhone: '',
    description: '',
  });
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  // Listen for call end
  useEffect(() => {
    if (phone?.lastEndedCall && phone.lastEndedCall.leadId === leadId && phone.lastEndedCall.recordId) {
      setPostCallRecordId(phone.lastEndedCall.recordId);
      setPostCallDuration(phone.lastEndedCall.duration || 0);
      setPostCallComment('');
      setShowPostCall(true);
      phone.clearLastEndedCall?.();
    }
  }, [phone?.lastEndedCall, leadId, phone]);

  const handleSavePostCallComment = async () => {
    if (!postCallRecordId || !postCallComment.trim()) return;
    setIsSavingComment(true);
    try {
      await asteriskApi.addCallComment(postCallRecordId, postCallComment.trim());
      setShowPostCall(false);
      setPostCallComment('');
      setPostCallRecordId(null);
      const callsRes = await asteriskApi.getCallsByLead(leadId).catch(() => ({ data: [] }));
      setCallRecords(callsRes.data || []);
    } catch {
      toast.error('Izoh saqlashda xatolik yuz berdi');
    } finally {
      setIsSavingComment(false);
    }
  };

  const skipPostCallComment = () => {
    setShowPostCall(false);
    setPostCallComment('');
    setPostCallRecordId(null);
    asteriskApi.getCallsByLead(leadId).then((res) => setCallRecords(res.data || [])).catch(() => {});
  };

  const fetchLead = useCallback(async () => {
    setIsLoading(true);
    try {
      const [leadRes, callsRes] = await Promise.all([
        operatorApi.getLead(leadId),
        asteriskApi.getCallsByLead(leadId).catch(() => ({ data: [] })),
      ]);
      setLead(leadRes.data);
      setCallRecords(callsRes.data || []);
    } catch (err) {
      console.error('Lead yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, [leadId]);

  useEffect(() => {
    fetchLead();
  }, [fetchLead]);

  const openEditModal = useCallback(() => {
    if (!lead) return;
    setEditForm({
      firstName: lead.firstName || '',
      lastName: lead.lastName || '',
      phone: lead.phone || '',
      age: lead.age || '',
      targetCountry: lead.targetCountry || lead.country?.name || '',
      targetJob: lead.targetJob || lead.job?.title || '',
      additionalPhone: (lead as any).additionalPhone || '',
      description: lead.description || '',
    });
    setShowEditModal(true);
  }, [lead]);

  const handleEditSubmit = useCallback(async () => {
    if (!lead) return;
    setIsEditSubmitting(true);
    try {
      const data: Record<string, any> = {};
      if (editForm.firstName !== (lead.firstName || '')) data.firstName = editForm.firstName;
      if (editForm.lastName !== (lead.lastName || '')) data.lastName = editForm.lastName;
      if (editForm.phone !== (lead.phone || '')) data.phone = editForm.phone;
      const ageNum = editForm.age !== '' ? Number(editForm.age) : undefined;
      if (ageNum !== undefined && ageNum !== lead.age) data.age = ageNum;
      if (editForm.targetCountry !== (lead.targetCountry || lead.country?.name || '')) data.targetCountry = editForm.targetCountry;
      if (editForm.targetJob !== (lead.targetJob || lead.job?.title || '')) data.targetJob = editForm.targetJob;
      if (editForm.additionalPhone !== ((lead as any).additionalPhone || '')) data.additionalPhone = editForm.additionalPhone;
      if (editForm.description !== (lead.description || '')) data.description = editForm.description;

      if (Object.keys(data).length === 0) {
        setShowEditModal(false);
        return;
      }

      await operatorApi.editLead(lead.id, data);
      toast.success("Lead muvaffaqiyatli yangilandi");
      setShowEditModal(false);
      fetchLead();
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Xatolik yuz berdi";
      toast.error(msg);
    } finally {
      setIsEditSubmitting(false);
    }
  }, [lead, editForm, fetchLead]);

  const handleCall = () => {
    if (!lead || !phone || !isCallable) return;
    const leadName = lead.fullName || `${lead.firstName} ${lead.lastName}`;
    phone.call(lead.phone, lead.id, leadName, {
      firstName: lead.firstName,
      lastName: lead.lastName,
      country: lead.country?.name,
      job: lead.job?.title,
      age: lead.age,
    });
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

  const handleStatusUpdate = async () => {
    if (!selectedStatus) return;
    if (selectedStatus === LEAD_STATUSES.SUCCESS_BY_OPERATOR && !checkImage) {
      toast.error("Muvaffaqiyatli statusga o'tkazish uchun chek rasmi yuklash shart!");
      return;
    }
    if (selectedStatus === LEAD_STATUSES.REPROCESS && !reprocessDate) {
      toast.error("Qayta ishlash uchun sanani ko'rsating!");
      return;
    }
    setIsSubmitting(true);
    try {
      if (selectedStatus === LEAD_STATUSES.SUCCESS_BY_OPERATOR && checkImage) {
        const formData = new FormData();
        formData.append('file', checkImage);
        formData.append('note', description || 'Chek rasmi');
        await operatorApi.uploadCheckImage(leadId, formData);
      }
      await operatorApi.updateLeadStatus(leadId, {
        status: selectedStatus,
        description,
        callbackDate: selectedStatus === 'callback_scheduled' ? callbackDate : undefined,
        nextContactDate: selectedStatus === LEAD_STATUSES.REPROCESS ? reprocessDate : undefined,
      });
      setShowStatusModal(false);
      setSelectedStatus('');
      setDescription('');
      setCallbackDate('');
      setReprocessDate('');
      setCheckImage(null);
      setCheckPreview(null);
      fetchLead();
    } catch (err: any) {
      console.error('Status yangilashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ===== RENDER =====

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[var(--error-soft)] flex items-center justify-center">
            <XCircle className="h-10 w-10 text-[var(--econ-negative)]" />
          </div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">Lead topilmadi</h2>
          <p className="text-[var(--text-muted)] mb-6">So&apos;ralgan ma&apos;lumot mavjud emas</p>
          <Link href="/operator/leads">
            <Button variant="primary">
              <ArrowLeft className="h-4 w-4 mr-2" />Lidlarga qaytish
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const fullName = lead.fullName || `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || "Noma'lum";
  const config = statusConfig[lead.status] || defaultStatusConfig;
  const StatusIcon = config.icon;
  const questionnaireData = lead.questionnaireAnswers || lead.questionnaire || {};
  const questionnaireCount = Object.keys(questionnaireData).length;

  return (
    <div className="space-y-6">
      {/* ===== HEADER CARD ===== */}
      <div className="crm-card rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
            <div className="flex items-start gap-5">
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--accent-primary)] via-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center text-white text-2xl font-bold shadow-xl ">
                  {fullName.charAt(0).toUpperCase()}
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-1">{fullName}</h1>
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
                  {(lead.job || lead.targetJob) && (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--accent-muted)] rounded-lg">
                      <Briefcase className="h-4 w-4 text-[var(--accent-primary)]" />
                      <span className="text-sm font-medium text-[var(--accent-primary)]">
                        {lead.job?.title || lead.targetJob}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            {/* Status badge & edit button */}
            <div className="flex flex-col items-start lg:items-end gap-4">
              <button
                onClick={openEditModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition-colors text-sm font-medium"
              >
                <Pencil className="h-4 w-4" />
                Tahrirlash
              </button>
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl ${config.bg} ${config.text}`} role="status">
                <StatusIcon className="h-5 w-5" />
                <span className="font-semibold">{config.label}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-t border-[var(--border-primary)]">
          <div className="flex gap-0 overflow-x-auto" role="tablist">
            {[
              { key: 'info' as const, label: "Ma'lumotlar", icon: User, badge: null },
              { key: 'questionnaire' as const, label: 'Anketa', icon: FileText, badge: questionnaireCount || null },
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

      {/* ===== POST CALL FORM ===== */}
      {showPostCall && (
        <div className="crm-card rounded-2xl p-6 ring-2 ring-[var(--accent-primary)]/40 bg-[var(--accent-muted)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[var(--accent-primary)]" />Qo&apos;ng&apos;iroq tugadi
          </h2>
          <p className="text-sm text-[var(--text-muted)] mb-3">
            Davomiyligi: {Math.floor(postCallDuration / 60)}:{(postCallDuration % 60).toString().padStart(2, '0')}
          </p>
          <textarea
            value={postCallComment}
            onChange={(e) => setPostCallComment(e.target.value)}
            placeholder="Qo'ng'iroq haqida izoh yozing..."
            className="w-full px-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 outline-none transition resize-none text-sm"
            rows={3}
            autoFocus
          />
          <div className="flex gap-3 mt-3">
            <Button variant="outline" className="flex-1" onClick={skipPostCallComment}>
              O&apos;tkazib yuborish
            </Button>
            <Button
              className="flex-1"
              onClick={handleSavePostCallComment}
              disabled={isSavingComment || !postCallComment.trim()}
            >
              {isSavingComment ? 'Saqlanmoqda...' : 'Izohni saqlash'}
            </Button>
          </div>
        </div>
      )}

      {/* ===== MAIN GRID: CONTENT + SIDEBAR ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* Content Area */}
        <div className="lg:col-span-2 flex flex-col">
          {/* ===== INFO TAB ===== */}
          {activeTab === 'info' && (
            <div className="flex flex-col gap-6 flex-1" role="tabpanel">
              {/* Personal Info */}
              <div className="crm-card rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <User className="h-5 w-5 text-[var(--accent-primary)]" />Shaxsiy ma&apos;lumotlar
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <InfoItem icon={User} label="To'liq ism" value={fullName} />
                  <InfoItem icon={Phone} label="Telefon raqam" value={lead.phone} />
                  {lead.email && <InfoItem icon={User} label="Email" value={lead.email} />}
                  {lead.age && <InfoItem icon={Calendar} label="Yosh" value={`${lead.age} yosh`} />}
                  {lead.birthDate && <InfoItem icon={Calendar} label="Tug'ilgan sana" value={formatDate(lead.birthDate)} />}
                </div>
              </div>

              {/* Work Info */}
              <div className="crm-card rounded-2xl p-6 flex-1">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-[var(--accent-primary)]" />Ish ma&apos;lumotlari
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
                        <p className="text-sm text-[var(--text-muted)]">Manzil davlat</p>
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
                        <p className="text-sm text-[var(--text-muted)]">Ish turi</p>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {lead.targetJob || lead.job?.title}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Callback reminder */}
              {(lead.callbackDate || lead.nextContactDate) && (
                <div className="crm-card rounded-2xl p-5 border-l-4 border-[var(--warning)]/40 bg-[var(--warning-soft)]">
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-[var(--warning)]" />
                    <div>
                      <p className="font-semibold text-[var(--warning)]">Qayta qo&apos;ng&apos;iroq</p>
                      <p className="text-sm text-[var(--text-muted)]">
                        {formatDate(lead.callbackDate || lead.nextContactDate || '')}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Notes */}
              {lead.notes && lead.notes.length > 0 && (
                <div className="crm-card rounded-2xl p-6">
                  <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-[var(--accent-primary)]" />Izohlar
                  </h2>
                  <div className="space-y-4">
                    {lead.notes.map((note) => (
                      <div key={note.id} className="p-4 bg-[var(--bg-surface)] rounded-xl">
                        <p className="text-[var(--text-secondary)]">{note.content}</p>
                        <p className="text-sm text-[var(--text-dim)] mt-2">
                          {note.createdBy?.firstName} {note.createdBy?.lastName} &bull; {formatDate(note.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===== QUESTIONNAIRE TAB ===== */}
          {activeTab === 'questionnaire' && (
            <div className="crm-card rounded-2xl p-6" role="tabpanel">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                <FileText className="h-5 w-5 text-[var(--accent-primary)]" />Anketa javoblari
              </h2>

              {/* Check image */}
              {lead.checkImagePath && (
                <div className="mb-6 p-4 bg-[var(--bg-surface)] rounded-xl border border-[var(--success)]/40">
                  <p className="text-sm font-semibold text-[var(--econ-positive)] mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />To&apos;lov cheki
                  </p>
                  {(() => {
                    const imgUrl = getFileUrl(lead.checkImagePath);
                    return (
                      <a href={imgUrl} target="_blank" rel="noopener noreferrer" className="block">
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
                          <ExternalLink className="w-3.5 h-3.5" />Chekni ko&apos;rish
                        </span>
                      </a>
                    );
                  })()}
                </div>
              )}

              {questionnaireCount > 0 ? (
                <div className="space-y-4">
                  {Object.entries(questionnaireData).map(([question, answer], index) => (
                    <div key={question} className="p-4 bg-[var(--bg-surface)] rounded-xl">
                      <div className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center text-sm font-semibold text-[var(--accent-primary)]">
                          {index + 1}
                        </span>
                        <div className="flex-1">
                          <p className="text-sm text-[var(--text-muted)] mb-1">{question}</p>
                          <p className="font-medium text-[var(--text-primary)]">{String(answer)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <FileText className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4" />
                  <p className="text-[var(--text-muted)]">Anketa javoblari mavjud emas</p>
                </div>
              )}
            </div>
          )}

          {/* ===== HISTORY TAB ===== */}
          {activeTab === 'history' && (
            <div className="space-y-6" role="tabpanel">
              {/* Call Records */}
              <div className="crm-card rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <Phone className="h-5 w-5 text-[var(--accent-primary)]" />Qo&apos;ng&apos;iroqlar tarixi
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
                        (cr.operator?.firstName ? `${cr.operator.firstName} ${cr.operator.lastName || ''}` : "Noma'lum operator");
                      const dur = cr.duration || 0;
                      const durStr = `${Math.floor(dur / 60)}:${(dur % 60).toString().padStart(2, '0')}`;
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
                        missed: "O'tkazib yuborildi",
                      };
                      const statusColor: Record<string, string> = {
                        answered: 'text-[var(--econ-positive)] bg-[var(--success-soft)]',
                        no_answer: 'text-[var(--warning)] bg-[var(--warning-soft)]',
                        busy: 'text-[var(--warning)] bg-[var(--warning-soft)]',
                        failed: 'text-[var(--econ-negative)] bg-[var(--error-soft)]',
                        ringing: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
                        missed: 'text-[var(--econ-negative)] bg-[var(--error-soft)]',
                      };
                      return (
                        <div key={cr.id} className="bg-[var(--bg-surface)] rounded-xl p-4">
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
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-medium text-[var(--text-primary)]">
                                  {opName}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                    statusColor[cr.status] || 'text-[var(--text-secondary)] bg-[var(--bg-surface)]'
                                  }`}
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
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {dateStr} &middot; {timeStr}
                              </p>
                              {cr.comment && (
                                <p className="text-sm text-[var(--text-muted)] flex items-start gap-1.5 mt-1">
                                  <MessageSquare className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                  {cr.comment}
                                </p>
                              )}
                              {cr.duration > 0 && (cr.recordingPath || cr.status === 'answered') && (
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
                    <p className="text-[var(--text-muted)]">Qo&apos;ng&apos;iroqlar tarixi mavjud emas</p>
                  </div>
                )}
              </div>

              {/* Status History */}
              <div className="crm-card rounded-2xl p-6">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                  <History className="h-5 w-5 text-[var(--accent-primary)]" />Status tarixi
                </h2>
                {lead.history && lead.history.length > 0 ? (
                  <div className="relative">
                    <div className="absolute left-5 top-0 bottom-0 w-px bg-[var(--border-primary)]" />
                    <div className="space-y-6">
                      {lead.history.map((item) => {
                        const fromKey = item.fromStatus || '';
                        const toKey = item.toStatus || item.status || '';
                        const fromCfg = statusConfig[fromKey] || defaultStatusConfig;
                        const toCfg = statusConfig[toKey] || defaultStatusConfig;
                        const who =
                          item.changedBy?.fullName ||
                          (item.changedBy?.firstName
                            ? `${item.changedBy.firstName} ${item.changedBy.lastName || ''}`
                            : '') ||
                          item.user?.fullName ||
                          '';
                        return (
                          <div key={item.id} className="relative pl-12">
                            <div className="absolute left-3 top-2 w-5 h-5 rounded-full bg-[var(--bg-surface)] border-2 border-[var(--accent-primary)]/40 flex items-center justify-center">
                              <div className="w-2 h-2 rounded-full bg-[var(--accent-muted)]" />
                            </div>
                            <div className="bg-[var(--bg-surface)] rounded-xl p-4">
                              <div className="flex flex-wrap items-center gap-2 mb-2">
                                {fromKey && (
                                  <>
                                    <span
                                      className={`px-2.5 py-1 rounded-lg text-xs font-medium ${fromCfg.bg} ${fromCfg.text}`}
                                    >
                                      {fromCfg.label}
                                    </span>
                                    <ChevronRight className="h-4 w-4 text-[var(--text-dim)]" />
                                  </>
                                )}
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-xs font-medium ${toCfg.bg} ${toCfg.text}`}
                                >
                                  {toCfg.label}
                                </span>
                              </div>
                              {(item.comment || item.description) && (
                                <p className="text-[var(--text-muted)] text-sm mb-2">
                                  {item.comment || item.description}
                                </p>
                              )}
                              <p className="text-xs text-[var(--text-dim)]">
                                {who && `${who} \u2022 `}{formatDate(item.createdAt)}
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
                    <p className="text-[var(--text-muted)]">Tarix mavjud emas</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ===== SIDEBAR ===== */}
        <div className="lg:col-span-1">
          <div className="crm-card rounded-2xl overflow-hidden h-full flex flex-col">
            <div className="p-6 flex-1">
              <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-5 flex items-center gap-2">
                <Clock className="h-5 w-5 text-[var(--accent-primary)]" />Qo&apos;shimcha ma&apos;lumot
              </h2>
              <div className="space-y-4">
                <SidebarItem icon={Calendar} label="Yaratilgan" value={formatDate(lead.createdAt)} />
                {lead.operator && (
                  <SidebarItem
                    icon={User}
                    label="Operator"
                    value={lead.operator.fullName || `${lead.operator.firstName} ${lead.operator.lastName}`}
                  />
                )}
                <LeadSourceCard lead={lead} />
                <SidebarItem icon={AlertCircle} label="Status" value={config.label} />

                {/* WebRTC status */}
                <div
                  className={`flex items-center gap-3 p-3 rounded-xl ${
                    phone?.isRegistered
                      ? 'bg-[var(--success-soft)] border border-[var(--success)]/40'
                      : 'bg-[var(--error-soft)] border border-[var(--error)]/40'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      phone?.isRegistered ? 'bg-[var(--success-soft)]' : 'bg-[var(--error-soft)]'
                    }`}
                  >
                    {phone?.isRegistered ? (
                      <Wifi className="w-4 h-4 text-[var(--econ-positive)]" />
                    ) : (
                      <WifiOff className="w-4 h-4 text-[var(--econ-negative)]" />
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">Telefon</p>
                    <p
                      className={`font-medium text-sm ${
                        phone?.isRegistered ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'
                      }`}
                    >
                      {phone?.isRegistered ? 'Tayyor' : 'Uzilgan'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="border-t border-[var(--border-primary)] bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] p-6 mt-auto">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
                  <Sparkles className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h2 className="font-semibold text-[var(--text-primary)]">Tez amallar</h2>
                  <p className="text-sm text-[var(--text-muted)]">Lid bilan ishlash</p>
                </div>
              </div>
              <div className="space-y-2">
                <button
                  onClick={handleCall}
                  disabled={!isCallable}
                  className="w-full flex items-center justify-between p-3 bg-[var(--success-soft)] rounded-xl hover:bg-[var(--success-soft)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-[var(--econ-positive)]">
                    <PhoneCall className="h-4 w-4" />Qo&apos;ng&apos;iroq qilish
                  </span>
                  <ExternalLink className="h-4 w-4 text-[var(--econ-positive)]" />
                </button>
                <button
                  onClick={() => setShowStatusModal(true)}
                  className="w-full flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-xl hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                    <TrendingUp className="h-4 w-4" />Status o&apos;zgartirish
                  </span>
                  <ExternalLink className="h-4 w-4 text-[var(--text-dim)]" />
                </button>
                <Link href="/operator/leads" className="w-full">
                  <button className="w-full flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-xl hover:bg-[var(--bg-hover)] transition-colors">
                    <span className="flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
                      <ArrowLeft className="h-4 w-4" />Lidlarga qaytish
                    </span>
                    <ExternalLink className="h-4 w-4 text-[var(--text-dim)]" />
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===== STATUS MODAL ===== */}
      <Modal isOpen={showStatusModal} onClose={() => setShowStatusModal(false)} title="Status o'zgartirish">
        <div className="space-y-4">
          {/* Status options grid */}
          <div className="grid grid-cols-2 gap-2">
            {operatorStatusOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => setSelectedStatus(option.value)}
                className={`p-3 rounded-xl border-2 transition text-left ${
                  selectedStatus === option.value
                    ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)]'
                    : 'border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40'
                }`}
              >
                <div className="flex items-center gap-2">
                  <option.icon className="h-4 w-4" />
                  <span className="text-sm font-medium">{option.label}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Callback date */}
          {selectedStatus === 'callback_scheduled' && (
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Qayta qo&apos;ng&apos;iroq vaqti
              </label>
              <input
                type="datetime-local"
                value={callbackDate}
                onChange={(e) => setCallbackDate(e.target.value)}
                className="w-full px-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 outline-none transition"
              />
            </div>
          )}

          {/* Reprocess date */}
          {selectedStatus === LEAD_STATUSES.REPROCESS && (
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Qayta ishlash sanasi <span className="text-[var(--econ-negative)]">*</span>
              </label>
              <input
                type="datetime-local"
                value={reprocessDate}
                onChange={(e) => setReprocessDate(e.target.value)}
                min={formatLocalDateTimeInput(new Date())}
                className="w-full px-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 outline-none transition"
              />
            </div>
          )}

          {/* Check image for success */}
          {selectedStatus === LEAD_STATUSES.SUCCESS_BY_OPERATOR && (
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Chek rasmi <span className="text-[var(--econ-negative)]">*</span>
              </label>
              {checkPreview ? (
                <div className="relative group">
                  <img
                    src={checkPreview}
                    alt="Chek rasmi"
                    className="w-full max-h-48 object-contain rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)]"
                  />
                  <button
                    type="button"
                    onClick={clearCheckImage}
                    className="absolute top-2 right-2 p-1.5 rounded-lg bg-[var(--error-soft)] text-white hover:bg-[var(--error-soft)] transition-colors shadow-lg"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-[var(--text-muted)] mt-1.5 truncate">
                    {checkImage?.name}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => checkInputRef.current?.click()}
                  className="w-full flex flex-col items-center gap-2 px-4 py-6 border-2 border-dashed border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 rounded-xl transition-colors bg-[var(--bg-surface)]"
                >
                  <Upload className="w-8 h-8 text-[var(--text-muted)]" />
                  <span className="text-sm text-[var(--text-muted)]">Chek rasmini yuklang</span>
                  <span className="text-xs text-[var(--text-muted)]/60">
                    JPG, PNG, PDF &middot; max 10MB
                  </span>
                </button>
              )}
              <input
                ref={checkInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleCheckImageChange}
                className="hidden"
              />
            </div>
          )}

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">Izoh</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Qo'shimcha ma'lumot..."
              className="w-full px-4 py-3 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 outline-none transition resize-none"
              rows={3}
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" onClick={() => setShowStatusModal(false)}>
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleStatusUpdate}
              disabled={
                isSubmitting ||
                !selectedStatus ||
                (selectedStatus === LEAD_STATUSES.SUCCESS_BY_OPERATOR && !checkImage) ||
                (selectedStatus === LEAD_STATUSES.REPROCESS && !reprocessDate)
              }
            >
              {isSubmitting ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* ===== EDIT LEAD MODAL ===== */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Leadni tahrirlash">
        <div className="space-y-4 p-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Ism</label>
              <input
                type="text"
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Familiya</label>
              <input
                type="text"
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Telefon</label>
              <input
                type="text"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Yosh</label>
              <input
                type="number"
                value={editForm.age}
                onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                min={1}
                max={100}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Davlat</label>
              <input
                type="text"
                value={editForm.targetCountry}
                onChange={(e) => setEditForm({ ...editForm, targetCountry: e.target.value })}
                placeholder="Masalan: Germaniya"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Ish turi</label>
              <input
                type="text"
                value={editForm.targetJob}
                onChange={(e) => setEditForm({ ...editForm, targetJob: e.target.value })}
                placeholder="Masalan: Ishchi"
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Qo&apos;shimcha telefon</label>
            <input
              type="text"
              value={editForm.additionalPhone}
              onChange={(e) => setEditForm({ ...editForm, additionalPhone: e.target.value })}
              placeholder="+998..."
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Izoh</label>
            <textarea
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40 resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowEditModal(false)}>
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleEditSubmit}
              disabled={isEditSubmitting}
            >
              {isEditSubmitting ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}