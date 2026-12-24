'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { adminApi, getFileUrl } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { LEAD_STATUSES } from '@/lib/constants';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { LeadSourceCard } from '@/components/ui/LeadSourceCard';
import {
  ArrowLeft,
  User,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  UserPlus,
  FileText,
  Copy,
  Check,
  Key,
  Globe,
  History,
  MessageSquare,
  Shield,
  ChevronRight,
  Sparkles,
  AlertCircle,
  ExternalLink,
  TrendingUp,
  Scale,
  Send,
  DollarSign,
  Hash,
  Percent,
  CircleDot,
  Plane,
  Upload,
  Download,
  File,
  Image as ImageIcon,
  X,
  Eye,
  Trash2,
  FolderOpen,
  Plus,
  Pencil,
} from 'lucide-react';

// TYPES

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
  source: string;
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
  paymentPercent?: number;
  country?: {
    id: string;
    name: string;
    code?: string;
    flagUrl?: string;
  };
  job?: { id: string; title: string };
  selectedJobTypes?: string[];
  questionnaireAnswers?: Record<string, string>;
  operator?: { id: string; firstName: string; lastName: string };
  createdAt: string;
  updatedAt: string;
  assignedToAdminAt?: string;
  userPanelId?: string;
  notes?: Array<{
    id: string;
    content: string;
    createdAt: string;
    user?: { firstName: string; lastName: string };
    createdBy?: { firstName: string; lastName: string };
  }>;
  history?: Array<{
    id: string;
    fromStatus: string;
    toStatus: string;
    comment?: string;
    createdAt: string;
    changedBy?: { firstName: string; lastName: string };
  }>;
  documents?: Array<{
    id: string;
    name: string;
    documentType: string;
    fileName: string;
    filePath: string;
    fileSize?: number;
    mimeType?: string;
    status: string;
    comment?: string;
    isVerified: boolean;
    createdAt: string;
    uploadedBy?: { firstName: string; lastName: string };
  }>;
  userDocuments?: Array<{
    id: string;
    documentType: string;
    title: string;
    fileUrl: string;
    fileName: string;
    fileSize?: number;
    mimeType?: string;
    description?: string;
    uploadedBy: string;
    status: string;
    rejectionReason?: string;
    createdAt: string;
  }>;
}

interface TemplateDoc {
  id: string;
  title: string;
  documentType: string;
  fileName: string;
  fileUrl: string;
  description?: string;
  createdAt: string;
}

// STATUS CONFIG

const statusConfig: Record<
  string,
  {
    label: string;
    bg: string;
    text: string;
    dot: string;
    icon: React.ElementType;
  }
> = {
  success_by_operator: {
    label: 'Operator tasdiqladi',
    bg: 'bg-[var(--bg-surface)]',
    text: 'text-[var(--text-secondary)]',
    dot: 'bg-[var(--bg-elevated)]',
    icon: CheckCircle2,
  },
  assigned_to_admin: {
    label: 'Yangi lid',
    bg: 'bg-[var(--accent)]/10',
    text: 'text-[var(--accent)]',
    dot: 'bg-[var(--accent)]',
    icon: Clock,
  },
  in_progress: {
    label: 'Jarayonda',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    dot: 'bg-[var(--accent-muted)]',
    icon: TrendingUp,
  },
  contract_given: {
    label: 'Shartnoma berildi',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    dot: 'bg-[var(--accent-muted)]',
    icon: FileText,
  },
  deposit_paid: {
    label: "Depozit to'lov qildi",
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    dot: 'bg-[var(--warning-soft)]',
    icon: Scale,
  },
  submitted_migration: {
    label: 'Migratsiyaga topshirildi',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    dot: 'bg-[var(--accent-muted)]',
    icon: Plane,
  },
  permit_received: {
    label: 'Ruxsatnoma keldi',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    dot: 'bg-[var(--accent-muted)]',
    icon: Shield,
  },
  visa_submitted: {
    label: 'Vizaga topshirildi',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    dot: 'bg-[var(--warning-soft)]',
    icon: Send,
  },
  visa_ready: {
    label: 'Viza tayyor',
    bg: 'bg-[var(--success-soft)]',
    text: 'text-[var(--econ-positive)]',
    dot: 'bg-[var(--success-soft)]',
    icon: CheckCircle2,
  },
  departed: {
    label: "Jo'nab ketdi",
    bg: 'bg-[var(--success-soft)]',
    text: 'text-[var(--econ-positive)]',
    dot: 'bg-[var(--success-soft)]',
    icon: Plane,
  },
  visa_rejected: {
    label: 'Viza rad etildi',
    bg: 'bg-[var(--error-soft)]',
    text: 'text-[var(--econ-negative)]',
    dot: 'bg-[var(--error-soft)]',
    icon: XCircle,
  },
  problematic: {
    label: 'Muammolilar',
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    dot: 'bg-[var(--accent-muted)]',
    icon: AlertCircle,
  },
  waiting_documents: {
    label: 'Hujjatlar kutilmoqda',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    dot: 'bg-[var(--warning-soft)]',
    icon: Clock,
  },
  reprocess: {
    label: 'Qayta ishlash',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    dot: 'bg-[var(--warning-soft)]',
    icon: AlertCircle,
  },
  successfully: {
    label: 'Yakunlangan',
    bg: 'bg-[var(--success-soft)]',
    text: 'text-[var(--econ-positive)]',
    dot: 'bg-[var(--success-soft)]',
    icon: CheckCircle2,
  },
  reject_by_admin: {
    label: 'Rad etildi',
    bg: 'bg-[var(--error-soft)]',
    text: 'text-[var(--econ-negative)]',
    dot: 'bg-[var(--error-soft)]',
    icon: XCircle,
  },
  payment_returned: {
    label: "To'lov qaytarildi",
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    dot: 'bg-[var(--warning-soft)]',
    icon: AlertCircle,
  },
};

const defaultStatusConfig = statusConfig.assigned_to_admin;

// STATUS TRANSITIONS (forward-only)

const STATUS_TRANSITIONS: Record<string, string[]> = {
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
  problematic: ['in_progress', 'contract_given'],
  waiting_documents: ['in_progress', 'contract_given', 'problematic'],
  successfully: [],
  reject_by_admin: ['in_progress'],
};

// COUNTRY → ISO CODE

const COUNTRY_TO_ISO: Record<string, string> = {
  uzbekistan: 'uz',
  "o'zbekiston": 'uz',
  ўзбекистон: 'uz',
  russia: 'ru',
  rossiya: 'ru',
  россия: 'ru',
  'south korea': 'kr',
  korea: 'kr',
  'janubiy koreya': 'kr',
  koreya: 'kr',
  japan: 'jp',
  yaponiya: 'jp',
  germany: 'de',
  germaniya: 'de',
  turkey: 'tr',
  turkiya: 'tr',
  usa: 'us',
  'united states': 'us',
  aqsh: 'us',
  canada: 'ca',
  kanada: 'ca',
  poland: 'pl',
  polsha: 'pl',
  czech: 'cz',
  'czech republic': 'cz',
  czechia: 'cz',
  chexiya: 'cz',
  finland: 'fi',
  finlandiya: 'fi',
  latvia: 'lv',
  latviya: 'lv',
  lithuania: 'lt',
  litva: 'lt',
  hungary: 'hu',
  vengriya: 'hu',
  romania: 'ro',
  ruminiya: 'ro',
  italy: 'it',
  italiya: 'it',
  spain: 'es',
  ispaniya: 'es',
  france: 'fr',
  fransiya: 'fr',
  uk: 'gb',
  'united kingdom': 'gb',
  england: 'gb',
  angliya: 'gb',
  uae: 'ae',
  'united arab emirates': 'ae',
  baa: 'ae',
  saudi: 'sa',
  'saudi arabia': 'sa',
  'saudiya arabistoni': 'sa',
  china: 'cn',
  xitoy: 'cn',
  kazakhstan: 'kz',
  "qozog'iston": 'kz',
  malaysia: 'my',
  malayziya: 'my',
  australia: 'au',
  avstraliya: 'au',
  indonesia: 'id',
  thailand: 'th',
  tailand: 'th',
  portugal: 'pt',
  portugaliya: 'pt',
  netherlands: 'nl',
  gollandiya: 'nl',
  niderlandiya: 'nl',
  belgium: 'be',
  belgiya: 'be',
  sweden: 'se',
  shvetsiya: 'se',
  norway: 'no',
  norvegiya: 'no',
  denmark: 'dk',
  daniya: 'dk',
  austria: 'at',
  avstriya: 'at',
  switzerland: 'ch',
  shveytsariya: 'ch',
  ireland: 'ie',
  irlandiya: 'ie',
  greece: 'gr',
  gretsiya: 'gr',
  israel: 'il',
  isroil: 'il',
  singapore: 'sg',
  singapur: 'sg',
  india: 'in',
  hindiston: 'in',
  brazil: 'br',
  braziliya: 'br',
  mexico: 'mx',
  meksika: 'mx',
  argentina: 'ar',
  colombia: 'co',
  kolumbiya: 'co',
  chile: 'cl',
  chili: 'cl',
  peru: 'pe',
  egypt: 'eg',
  misr: 'eg',
  'south africa': 'za',
  nigeria: 'ng',
  morocco: 'ma',
  marokash: 'ma',
  kenya: 'ke',
  tanzania: 'tz',
  philippines: 'ph',
  filippin: 'ph',
  vietnam: 'vn',
  vyetnam: 'vn',
  taiwan: 'tw',
  tayvan: 'tw',
  'hong kong': 'hk',
  gonkong: 'hk',
  bangladesh: 'bd',
  pakistan: 'pk',
  pokiston: 'pk',
  nepal: 'np',
  'sri lanka': 'lk',
  myanmar: 'mm',
  georgia: 'ge',
  gruziya: 'ge',
  ukraine: 'ua',
  ukraina: 'ua',
  belarus: 'by',
  belorusiya: 'by',
  belorussiya: 'by',
  moldova: 'md',
  armenia: 'am',
  armaniston: 'am',
  azerbaijan: 'az',
  ozarbayjon: 'az',
  tajikistan: 'tj',
  tojikiston: 'tj',
  kyrgyzstan: 'kg',
  "qirg'iziston": 'kg',
  turkmenistan: 'tm',
  turkmaniston: 'tm',
  mongolia: 'mn',
  mongoliya: 'mn',
  "mo'g'uliston": 'mn',
  qatar: 'qa',
  bahrain: 'bh',
  bahrayn: 'bh',
  kuwait: 'kw',
  quvayt: 'kw',
  oman: 'om',
  ummon: 'om',
  jordan: 'jo',
  iordaniya: 'jo',
  lebanon: 'lb',
  livan: 'lb',
  iraq: 'iq',
  iroq: 'iq',
  iran: 'ir',
  eron: 'ir',
  croatia: 'hr',
  xorvatiya: 'hr',
  serbia: 'rs',
  serbiya: 'rs',
  bulgaria: 'bg',
  bolgariya: 'bg',
  slovakia: 'sk',
  slovakiya: 'sk',
  slovenia: 'si',
  sloveniya: 'si',
  estonia: 'ee',
  estoniya: 'ee',
  cyprus: 'cy',
  kipr: 'cy',
  malta: 'mt',
  iceland: 'is',
  islandiya: 'is',
  luxembourg: 'lu',
  lyuksemburg: 'lu',
  'new zealand': 'nz',
  'yangi zelandiya': 'nz',
};

const ALPHA3_TO_ALPHA2: Record<string, string> = {
  AFG: 'af', ALB: 'al', DZA: 'dz', AND: 'ad', AGO: 'ao', ARG: 'ar',
  ARM: 'am', AUS: 'au', AUT: 'at', AZE: 'az', BHR: 'bh', BGD: 'bd',
  BLR: 'by', BEL: 'be', BIH: 'ba', BRA: 'br', BGR: 'bg', CAN: 'ca',
  CHL: 'cl', CHN: 'cn', COL: 'co', HRV: 'hr', CUB: 'cu', CYP: 'cy',
  CZE: 'cz', DNK: 'dk', EGY: 'eg', EST: 'ee', FIN: 'fi', FRA: 'fr',
  GEO: 'ge', DEU: 'de', GRC: 'gr', HUN: 'hu', ISL: 'is', IND: 'in',
  IDN: 'id', IRN: 'ir', IRQ: 'iq', IRL: 'ie', ISR: 'il', ITA: 'it',
  JPN: 'jp', JOR: 'jo', KAZ: 'kz', KEN: 'ke', KWT: 'kw', KGZ: 'kg',
  LVA: 'lv', LBN: 'lb', LBY: 'ly', LTU: 'lt', LUX: 'lu', MYS: 'my',
  MLT: 'mt', MEX: 'mx', MDA: 'md', MNG: 'mn', MNE: 'me', MAR: 'ma',
  NLD: 'nl', NZL: 'nz', NGA: 'ng', MKD: 'mk', NOR: 'no', OMN: 'om',
  PAK: 'pk', PAN: 'pa', PRY: 'py', PER: 'pe', PHL: 'ph', POL: 'pl',
  PRT: 'pt', QAT: 'qa', ROU: 'ro', RUS: 'ru', SAU: 'sa', SRB: 'rs',
  SGP: 'sg', SVK: 'sk', SVN: 'si', ZAF: 'za', KOR: 'kr', ESP: 'es',
  LKA: 'lk', SWE: 'se', CHE: 'ch', SYR: 'sy', TWN: 'tw', TJK: 'tj',
  THA: 'th', TUR: 'tr', TKM: 'tm', UKR: 'ua', ARE: 'ae', GBR: 'gb',
  USA: 'us', UZB: 'uz', VNM: 'vn', YEM: 'ye', NPL: 'np', MMR: 'mm',
  HKG: 'hk', TZA: 'tz',
};

function getCountryIso(name?: string | null, code?: string): string | null {
  if (code) {
    const upper = code.toUpperCase();
    const lower = code.toLowerCase();
    if (code.length === 2) return lower;
    if (code.length === 3 && ALPHA3_TO_ALPHA2[upper]) {
      return ALPHA3_TO_ALPHA2[upper];
    }
    const iso = COUNTRY_TO_ISO[lower];
    if (iso) return iso;
  }
  if (name) {
    const iso = COUNTRY_TO_ISO[name.toLowerCase().trim()];
    if (iso) return iso;
  }
  return null;
}
function getFlagUrl(iso: string): string {
  return `/proxy/flags/w40/${iso}.png`;
}

function FlagImage({ iso, size = 20 }: { iso: string; size?: number }) {
  const [err, setErr] = useState(false);
  if (err)
    return (
      <Globe
        className="flex-shrink-0 text-[var(--text-dim)]"
        style={{ width: size, height: size }}
      />
    );
  return (
    <img
      src={getFlagUrl(iso)}
      alt={iso.toUpperCase()}
      width={size}
      height={Math.round(size * 0.75)}
      className="rounded-[3px] object-cover flex-shrink-0 border border-black/15 dark:border-white/20"
      style={{ width: size, height: Math.round(size * 0.75) }}
      onError={() => setErr(true)}
      loading="lazy"
    />
  );
}

const DEFAULT_AVATAR = '/default-avatar.svg';

function AvatarProgress({
  percent,
  size = 56,
  strokeWidth = 2.5,
  onClick,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  onClick?: () => void;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.min(100, Math.max(0, percent)) / 100) * circumference;
  const avatarSize = size - strokeWidth * 2 - 3;

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex-shrink-0 focus:outline-none"
      style={{ width: size, height: size }}
      title={`To'lov: ${percent}%`}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-primary)"
          strokeWidth={strokeWidth}
          opacity={0.3}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={
            percent >= 100 ? 'var(--econ-positive)' : percent > 0 ? 'var(--econ-positive)' : 'transparent'
          }
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - filled}
          strokeLinecap="round"
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div
        className="absolute rounded-full overflow-hidden bg-[var(--bg-surface)] flex items-center justify-center"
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
    </button>
  );
}

// LOADING SKELETON

function LeadDetailSkeleton() {
  return (
    <div className="space-y-4">
      <div className="crm-card rounded-xl p-3.5">
        <div className="flex items-center gap-3.5">
          <Skeleton className="w-12 h-12 rounded-full" />
          <div className="space-y-2 flex-1">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </div>
      <div className="crm-card rounded-xl p-4">
        <Skeleton className="h-8 w-64 mb-4" />
        <div className="grid grid-cols-2 gap-2.5">
          {[1, 2, 3, 4].map((j) => (
            <Skeleton key={j} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}

// MAIN PAGE

export default function AdminLeadDetailPage() {
  const params = useParams();
  const { success, error: toastError } = useToast();
  const confirm = useConfirm();
  const leadId = params.id as string;

  const [lead, setLead] = useState<LeadDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'documents' | 'history'>(
    'info',
  );

  /* Action modal */
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedTargetStatus, setSelectedTargetStatus] = useState<string>('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rejectScreenshot, setRejectScreenshot] = useState<File | null>(null);
  const [paymentReturnReceipt, setPaymentReturnReceipt] = useState<File | null>(null);

  /* Decision modal (two-view) */
  const [showDecisionModal, setShowDecisionModal] = useState(false);

  /* User panel modal */
  const [showUserPanelModal, setShowUserPanelModal] = useState(false);
  const [userPanelCredentials, setUserPanelCredentials] = useState<{
    login: string;
    password: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  /* Payment modal */
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentInput, setPaymentInput] = useState('');

  /* Notes */
  const [newNote, setNewNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);

  /* Template upload modal */
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateTitle, setTemplateTitle] = useState('');
  const [templateType, setTemplateType] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [isUploadingTemplate, setIsUploadingTemplate] = useState(false);
  const templateFileRef = useRef<HTMLInputElement>(null);

  /* User doc status */
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingDocId, setRejectingDocId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [docStatusLoading, setDocStatusLoading] = useState<string | null>(null);

  /* Admin lead documents */
  const [adminDocs, setAdminDocs] = useState<Array<{
    id: string; name: string; fileName: string; filePath: string;
    fileSize?: number; mimeType?: string; createdAt: string;
    uploadedBy?: { firstName: string; lastName: string };
  }>>([]);
  const [showDocUploadModal, setShowDocUploadModal] = useState(false);
  const [docName, setDocName] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);
  const docFileRef = useRef<HTMLInputElement>(null);

  /* Templates list */
  const [templates, setTemplates] = useState<TemplateDoc[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);

  /* Edit lead modal */
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    birthDate: '',
    countryId: '',
    jobId: '',
    description: '',
  });
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const [countries, setCountries] = useState<Array<{ id: string; name: string }>>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; title: string }>>([]);

  const fetchLeadDetails = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await adminApi.getLeadDetails(leadId);
      setLead(response.data);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      console.error('Lead details yuklashda xatolik:', err);
      const msg = e.response?.data?.message || 'Lead topilmadi';
      setError(msg);
      toastError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [leadId, toastError]);

  const handleAddNote = useCallback(async () => {
    if (!newNote.trim() || !leadId) return;
    setIsSavingNote(true);
    try {
      await adminApi.addNote(leadId, newNote.trim());
      setNewNote('');
      success("Izoh qo'shildi");
      fetchLeadDetails();
    } catch {
      toastError("Izoh qo'shishda xatolik");
    } finally {
      setIsSavingNote(false);
    }
  }, [leadId, newNote, success, toastError, fetchLeadDetails]);

  const openEditModal = useCallback(() => {
    if (!lead) return;
    setEditForm({
      firstName: lead.firstName || '',
      lastName: lead.lastName || '',
      phone: lead.phone || '',
      email: lead.email || '',
      birthDate: lead.birthDate ? lead.birthDate.slice(0, 10) : '',
      countryId: lead.country?.id || '',
      jobId: lead.job?.id || '',
      description: lead.description || '',
    });
    setShowEditModal(true);
  }, [lead]);

  const handleEditSubmit = useCallback(async () => {
    if (!lead) return;
    setIsEditSubmitting(true);
    try {
      const data: Record<string, any> = {};
      if (editForm.firstName !== lead.firstName) data.firstName = editForm.firstName;
      if (editForm.lastName !== lead.lastName) data.lastName = editForm.lastName;
      if (editForm.phone !== lead.phone) data.phone = editForm.phone;
      if (editForm.email !== (lead.email || '')) data.email = editForm.email;
      if (editForm.birthDate !== (lead.birthDate ? lead.birthDate.slice(0, 10) : '')) {
        data.birthDate = editForm.birthDate || null;
      }
      if (editForm.countryId !== (lead.country?.id || '')) {
        data.countryId = editForm.countryId || null;
      }
      if (editForm.jobId !== (lead.job?.id || '')) {
        data.jobId = editForm.jobId || null;
      }
      if (editForm.description !== (lead.description || '')) {
        data.description = editForm.description;
      }

      if (Object.keys(data).length === 0) {
        setShowEditModal(false);
        return;
      }

      await adminApi.updateLead(lead.id, data);
      success("Lead muvaffaqiyatli yangilandi");
      setShowEditModal(false);
      fetchLeadDetails();
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Xatolik yuz berdi";
      toastError(msg);
    } finally {
      setIsEditSubmitting(false);
    }
  }, [lead, editForm, success, toastError, fetchLeadDetails]);

  const fetchAdminDocs = useCallback(async () => {
    try {
      const res = await adminApi.getLeadDocuments(leadId);
      setAdminDocs(res.data || []);
    } catch (err) {
      console.error('Admin docs error:', err);
    }
  }, [leadId]);

  const fetchTemplates = useCallback(async () => {
    if (!lead?.userPanelId) return;
    setIsLoadingTemplates(true);
    try {
      const response = await adminApi.getLeadTemplates(leadId);
      setTemplates(response.data || []);
    } catch (err) {
      console.error('Templates yuklashda xatolik:', err);
    } finally {
      setIsLoadingTemplates(false);
    }
  }, [leadId, lead?.userPanelId]);

  useEffect(() => {
    fetchLeadDetails();
    fetchAdminDocs();
  }, [fetchLeadDetails, fetchAdminDocs]);

  useEffect(() => {
    if (showEditModal && countries.length === 0) {
      adminApi.getCountries().then((res: any) => {
        setCountries(res.data?.filter((c: any) => c.isActive !== false) || res.data || []);
      }).catch(() => {});
      adminApi.getJobs().then((res: any) => {
        setJobs(res.data || []);
      }).catch(() => {});
    }
  }, [showEditModal, countries.length]);

  useEffect(() => {
    if (activeTab === 'documents' && lead?.userPanelId) {
      fetchTemplates();
    }
  }, [activeTab, lead?.userPanelId, fetchTemplates]);

  const handleSelectTransition = (status: string) => {
    // "Hujjatlar kutilmoqda" ga o'tish uchun User Panel yaratilgan bo'lishi kerak
    if (status === LEAD_STATUSES.WAITING_DOCUMENTS && !lead?.userPanelId) {
      toastError(
        '"Hujjatlar kutilmoqda" statusiga o\'tish uchun avval User Panel yaratish kerak',
      );
      return;
    }
    setSelectedTargetStatus(status);
    setDescription('');
    setRejectScreenshot(null);
    setPaymentReturnReceipt(null);
    setShowDecisionModal(false);
    setShowActionModal(true);
  };

  const submitAction = async () => {
    if (!lead || !selectedTargetStatus) return;
    if ((selectedTargetStatus === LEAD_STATUSES.REJECT_BY_ADMIN || selectedTargetStatus === 'payment_returned') && !description.trim()) return;
    setIsSubmitting(true);
    try {
      if (selectedTargetStatus === LEAD_STATUSES.REJECT_BY_ADMIN || selectedTargetStatus === 'payment_returned') {
        const formData = new FormData();
        formData.append('status', selectedTargetStatus);
        formData.append('description', description);
        if (rejectScreenshot) formData.append('rejectScreenshot', rejectScreenshot);
        if (paymentReturnReceipt) formData.append('paymentReturnReceipt', paymentReturnReceipt);
        await adminApi.updateLeadStatus(lead.id, formData);
      } else {
        await adminApi.updateLeadStatus(lead.id, {
          status: selectedTargetStatus,
          description,
        });
      }
      await fetchLeadDetails();
      setShowActionModal(false);
      const tc = statusConfig[selectedTargetStatus] || defaultStatusConfig;
      success(`Status "${tc.label}" ga o'zgartirildi`);
    } catch (err) {
      console.error('Status yangilashda xatolik:', err);
      toastError("Status o'zgartirishda xatolik yuz berdi");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateUserPanel = async () => {
    if (!lead) return;
    setIsSubmitting(true);
    try {
      const response = await adminApi.createUserPanel({ leadId: lead.id });
      const panel = response.data?.userPanel || response.data;
      setUserPanelCredentials({
        login: panel.login || lead.firstName?.toLowerCase() || '',
        password: panel.password || '',
      });
      setShowUserPanelModal(true);
      setShowDecisionModal(false);
      success('User Panel muvaffaqiyatli yaratildi');
      await fetchLeadDetails();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toastError(e.response?.data?.message || 'User Panel yaratishda xatolik');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaymentSave = async () => {
    if (!lead) return;
    const val = parseInt(paymentInput);
    if (isNaN(val) || val < 0 || val > 100) return;
    setIsSubmitting(true);
    try {
      await adminApi.updatePaymentPercent(lead.id, { paymentPercent: val });
      await fetchLeadDetails();
      setShowPaymentModal(false);
      success(`To'lov ${val}% ga yangilandi`);
    } catch {
      toastError("To'lov yangilashda xatolik");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDocUpload = async () => {
    if (!lead || !docFile || !docName.trim()) return;
    setIsUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.append('file', docFile);
      formData.append('name', docName.trim());
      await adminApi.uploadLeadDocument(lead.id, formData);
      await fetchAdminDocs();
      setShowDocUploadModal(false);
      setDocName('');
      setDocFile(null);
      if (docFileRef.current) docFileRef.current.value = '';
      success('Hujjat yuklandi');
    } catch (err: any) {
      const status = err?.response?.status;
      const msg = status === 413
        ? 'Fayl hajmi juda katta (maksimal 50MB)'
        : err?.response?.data?.message || 'Hujjat yuklashda xatolik';
      toastError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsUploadingDoc(false);
    }
  };

  const handleDocDelete = async (docId: string) => {
    if (!lead) return;
    try {
      await adminApi.deleteLeadDocument(lead.id, docId);
      await fetchAdminDocs();
      success("Hujjat o'chirildi");
    } catch {
      toastError("Hujjat o'chirishda xatolik");
    }
  };

  const handleTemplateUpload = async () => {
    if (!lead || !templateFile || !templateTitle || !templateType) return;
    setIsUploadingTemplate(true);
    try {
      const formData = new FormData();
      formData.append('file', templateFile);
      formData.append('title', templateTitle);
      formData.append('documentType', templateType);
      formData.append('description', templateDescription);
      formData.append('leadId', lead.id);
      await adminApi.uploadLeadTemplate(lead.id, formData);
      success('Namuna hujjat muvaffaqiyatli yuklandi');
      setShowTemplateModal(false);
      setTemplateTitle('');
      setTemplateType('');
      setTemplateDescription('');
      setTemplateFile(null);
      fetchTemplates();
    } catch (err) {
      console.error('Template yuklashda xatolik:', err);
      toastError('Namuna yuklashda xatolik yuz berdi');
    } finally {
      setIsUploadingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    const ok = await confirm({
      title: "Namuna hujjatni o'chirish",
      message: "Namuna hujjatni o'chirmoqchimisiz?",
      confirmText: "O'chirish",
    });
    if (!ok) return;
    try {
      await adminApi.deleteLeadTemplate(leadId, templateId);
      success("Namuna o'chirildi");
      fetchTemplates();
    } catch {
      toastError("O'chirishda xatolik");
    }
  };

  const handleDocStatusChange = async (
    docId: string,
    newStatus: string,
    reason?: string,
  ) => {
    setDocStatusLoading(docId);
    try {
      await adminApi.updateUserDocumentStatus(docId, {
        status: newStatus,
        rejectionReason: reason,
      });
      success(
        newStatus === 'approved'
          ? 'Hujjat tasdiqlandi'
          : newStatus === 'rejected'
            ? 'Hujjat rad etildi'
            : 'Status yangilandi',
      );
      fetchLeadDetails();
    } catch {
      toastError('Status yangilashda xatolik');
    } finally {
      setDocStatusLoading(null);
      setShowRejectModal(false);
      setRejectingDocId(null);
      setRejectionReason('');
    }
  };

  const DOCUMENT_TYPES = [
    { value: 'passport', label: 'Pasport' },
    { value: 'diploma', label: 'Diplom' },
    { value: 'work_book', label: 'Mehnat daftarchasi' },
    { value: 'medical', label: "Tibbiy ma'lumotnoma" },
    { value: 'photo', label: 'Foto 3x4' },
    { value: 'contract', label: 'Shartnoma' },
    { value: 'reference', label: "Ma'lumotnoma" },
    { value: 'other', label: 'Boshqa' },
  ];

  const getDocStatusConfig = (status: string) => {
    const configs: Record<
      string,
      { label: string; bg: string; text: string; icon: React.ElementType }
    > = {
      pending: {
        label: 'Tekshirilmoqda',
        bg: 'bg-[var(--warning-soft)]',
        text: 'text-[var(--warning)]',
        icon: Clock,
      },
      approved: {
        label: 'Tasdiqlangan',
        bg: 'bg-[var(--success-soft)]',
        text: 'text-[var(--econ-positive)]',
        icon: CheckCircle2,
      },
      rejected: {
        label: 'Rad etilgan',
        bg: 'bg-[var(--error-soft)]',
        text: 'text-[var(--econ-negative)]',
        icon: XCircle,
      },
    };
    return configs[status] || configs.pending;
  };

  const getFileIcon = (mimeType?: string) => {
    if (mimeType?.startsWith('image/'))
      return <ImageIcon className="h-5 w-5" />;
    return <File className="h-5 w-5" />;
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    success('Nusxalandi!');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const fullNameForBreadcrumb = lead
    ? lead.fullName || `${lead.firstName} ${lead.lastName}`
    : 'Lid';
  const breadcrumbItems = [
    { label: 'Admin', href: '/admin' },
    { label: 'Lidlar', href: '/admin/leads' },
    { label: fullNameForBreadcrumb },
  ];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumb items={breadcrumbItems} />
        <LeadDetailSkeleton />
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="space-y-6">
        <Breadcrumb items={breadcrumbItems} />
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="text-center max-w-md">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[var(--error-soft)] flex items-center justify-center">
              <XCircle className="h-10 w-10 text-[var(--econ-negative)]" />
            </div>
            <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
              {error || 'Lead topilmadi'}
            </h2>
            <p className="text-[var(--text-muted)] mb-6">
              So&apos;ralgan ma&apos;lumot mavjud emas yoki o&apos;chirilgan
              bo&apos;lishi mumkin
            </p>
            <Link href="/admin/leads">
              <Button variant="primary">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Lidlarga qaytish
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const fullName = lead.fullName || `${lead.firstName} ${lead.lastName}`;
  const config = statusConfig[lead.status] || defaultStatusConfig;
  const StatusIcon = config.icon;
  const paymentPercent = lead.paymentPercent ?? 0;

  const availableTransitions = STATUS_TRANSITIONS[lead.status] || [];
  const canTakeAction = availableTransitions.length > 0;
  const canCreateUserPanel =
    [
      LEAD_STATUSES.IN_PROGRESS,
      LEAD_STATUSES.WAITING_DOCUMENTS,
      LEAD_STATUSES.CONTRACT_GIVEN,
      LEAD_STATUSES.DEPOSIT_PAID,
      LEAD_STATUSES.SUBMITTED_MIGRATION,
      LEAD_STATUSES.PERMIT_RECEIVED,
      LEAD_STATUSES.VISA_SUBMITTED,
      LEAD_STATUSES.VISA_READY,
    ].includes(lead.status as any) && !lead.userPanelId;

  const countryIso = getCountryIso(
    lead.targetCountry || lead.country?.name,
    lead.country?.code,
  );

  // RENDER
  return (
    <div className="space-y-4">
      <Breadcrumb items={breadcrumbItems} />

      {/* IDENTITY CARD */}
      <div className="crm-card rounded-xl p-3.5">
        <div className="flex items-center gap-3.5">
          <AvatarProgress
            percent={paymentPercent}
            size={48}
            strokeWidth={2}
            onClick={() => {
              setPaymentInput(String(paymentPercent));
              setShowPaymentModal(true);
            }}
          />

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-[var(--text-primary)] truncate">
                {fullName}
              </h1>
              <button
                onClick={openEditModal}
                className="p-1 rounded-md hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
                title="Tahrirlash"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${config.bg} ${config.text}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                {config.label}
              </span>
              {lead.userPanelId && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--accent-muted)] text-[var(--accent-primary)] text-[11px] font-semibold">
                  <Key className="h-3 w-3" /> Panel
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-0.5 text-xs text-[var(--text-muted)]">
              <span className="flex items-center gap-1">
                <Phone className="h-3 w-3" />
                {lead.phone}
              </span>
              {lead.email && (
                <span className="flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {lead.email}
                </span>
              )}
              {lead.age && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {lead.age} yosh
                </span>
              )}
              {countryIso && (
                <span className="flex items-center gap-1">
                  <FlagImage iso={countryIso} size={14} />
                  {lead.country?.name}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {(canTakeAction || canCreateUserPanel) && (
              <Button
                onClick={() => setShowDecisionModal(true)}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs rounded-lg"
              >
                <Scale className="h-3.5 w-3.5 mr-1" /> Qaror
              </Button>
            )}
            <Link href="/admin/leads">
              <Button
                variant="outline"
                className="text-[var(--text-secondary)] h-8 text-xs rounded-lg"
                aria-label="Orqaga"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* TABS */}
      <div className="crm-card rounded-xl overflow-hidden">
        <div
          className="flex gap-0 border-b border-[var(--border-primary)]"
          role="tablist"
        >
          {[
            {
              key: 'info' as const,
              label: "Ma'lumotlar",
              icon: User,
              badge: null,
            },
            {
              key: 'documents' as const,
              label: 'Hujjatlar',
              icon: FolderOpen,
              badge: (lead.documents?.length || 0) + templates.length || null,
            },
            {
              key: 'history' as const,
              label: 'Tarix',
              icon: History,
              badge: lead.history?.length || null,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.key
                  ? 'border-[var(--accent)] text-[var(--accent)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
              {tab.badge != null && tab.badge > 0 && (
                <span className="ml-0.5 px-1 py-0 text-[9px] font-bold bg-[var(--accent)]/15 text-[var(--accent)] rounded leading-none">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* INFO TAB */}
        {activeTab === 'info' && (
          <div id="tabpanel-info" role="tabpanel">
            <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[var(--border-primary)]">
              {/* LEFT */}
              <div className="lg:col-span-2 p-4 space-y-5">
                {/* Contact */}
                <section>
                  <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                    <User className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                    Aloqa
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <DetailField
                      label="To'liq ism"
                      value={fullName}
                      icon={User}
                    />
                    <DetailField
                      label="Telefon"
                      value={lead.phone}
                      icon={Phone}
                      copyable
                      onCopy={() => copyToClipboard(lead.phone, 'phone')}
                      copied={copiedField === 'phone'}
                    />
                    {lead.email && (
                      <DetailField
                        label="Email"
                        value={lead.email}
                        icon={Mail}
                        copyable
                        onCopy={() => copyToClipboard(lead.email!, 'email')}
                        copied={copiedField === 'email'}
                      />
                    )}
                    {lead.age && (
                      <DetailField
                        label="Yosh"
                        value={`${lead.age} yosh`}
                        icon={Calendar}
                      />
                    )}
                    {lead.birthDate && (
                      <DetailField
                        label="Tug'ilgan sana"
                        value={formatDate(lead.birthDate)}
                        icon={Calendar}
                      />
                    )}
                  </div>
                </section>

                {/* Destination */}
                {(lead.targetCountry ||
                  lead.country ||
                  lead.targetJob ||
                  lead.job) && (
                  <section>
                    <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                      <Plane className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                      Manzil
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(lead.targetCountry || lead.country) && (
                        <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--bg-surface)]">
                          <div className="w-8 h-8 rounded-md bg-[var(--bg-hover)] flex items-center justify-center flex-shrink-0">
                            {countryIso ? (
                              <FlagImage iso={countryIso} size={18} />
                            ) : (
                              <MapPin className="h-4 w-4 text-[var(--text-muted)]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                              Davlat
                            </p>
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {lead.targetCountry || lead.country?.name}
                            </p>
                          </div>
                        </div>
                      )}
                      {(lead.targetJob || lead.job) && (
                        <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--bg-surface)]">
                          <div className="w-8 h-8 rounded-md bg-[var(--bg-hover)] flex items-center justify-center flex-shrink-0">
                            <Briefcase className="h-4 w-4 text-[var(--text-muted)]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
                              Kasb
                            </p>
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {lead.targetJob || lead.job?.title}
                            </p>
                          </div>
                        </div>
                      )}
                      {lead.selectedJobTypes &&
                        lead.selectedJobTypes.length > 0 && (
                          <div className="p-2.5 rounded-lg bg-[var(--bg-surface)]">
                            <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider mb-1.5">
                              Ish turlari
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {lead.selectedJobTypes.map((jt, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)]"
                                >
                                  {jt}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  </section>
                )}

                {/* Payment */}
                <section>
                  <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                    <DollarSign className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                    To&apos;lov
                  </h2>
                  <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/40">
                    <div className="relative w-11 h-11">
                      <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
                        <circle
                          cx="22"
                          cy="22"
                          r="19"
                          fill="none"
                          stroke="var(--border-primary)"
                          strokeWidth="2.5"
                          opacity={0.3}
                        />
                        <circle
                          cx="22"
                          cy="22"
                          r="19"
                          fill="none"
                          stroke={
                            paymentPercent >= 100
                              ? 'var(--econ-positive)'
                              : paymentPercent > 0
                                ? 'var(--econ-positive)'
                                : 'var(--border-primary)'
                          }
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeDasharray={2 * Math.PI * 19}
                          strokeDashoffset={
                            2 * Math.PI * 19 -
                            (paymentPercent / 100) * 2 * Math.PI * 19
                          }
                          className="transition-[stroke-dashoffset] duration-500"
                        />
                      </svg>
                      <span
                        className="absolute inset-0 flex items-center justify-center text-[11px] font-bold"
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
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        To&apos;lov holati
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {paymentPercent >= 100
                          ? "To'liq to'langan"
                          : paymentPercent > 0
                            ? "Qisman to'langan"
                            : "To'lanmagan"}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setPaymentInput(String(paymentPercent));
                        setShowPaymentModal(true);
                      }}
                      className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
                    >
                      O&apos;zgartirish
                    </button>
                  </div>
                </section>

                {/* Admin Documents */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-2">
                      <FolderOpen className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                      Hujjatlar
                      {adminDocs.length > 0 && (
                        <span className="px-1 text-[9px] font-bold bg-[var(--accent)]/15 text-[var(--accent)] rounded leading-none">
                          {adminDocs.length}
                        </span>
                      )}
                    </h2>
                    <button
                      onClick={() => setShowDocUploadModal(true)}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
                    >
                      <Plus className="h-3 w-3" />
                      Yuklash
                    </button>
                  </div>
                  {adminDocs.length > 0 ? (
                    <div className="space-y-1.5">
                      {adminDocs.map((doc) => {
                        const isImage = doc.mimeType?.startsWith('image/');
                        const isPdf = doc.mimeType === 'application/pdf';
                        return (
                          <div
                            key={doc.id}
                            className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]/40 group"
                          >
                            <div className="w-8 h-8 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                              {isImage ? (
                                <ImageIcon className="h-4 w-4 text-[var(--accent-primary)]" />
                              ) : isPdf ? (
                                <FileText className="h-4 w-4 text-[var(--econ-negative)]" />
                              ) : (
                                <File className="h-4 w-4 text-[var(--text-muted)]" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {doc.name}
                              </p>
                              <p className="text-[10px] text-[var(--text-dim)]">
                                {doc.fileName}
                                {doc.fileSize ? ` · ${(doc.fileSize / 1024).toFixed(0)} KB` : ''}
                                {' · '}
                                {new Date(doc.createdAt).toLocaleDateString('ru-RU')}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <a
                                href={getFileUrl(doc.filePath)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-md hover:bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
                                title="Ko'rish"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </a>
                              <a
                                href={getFileUrl(doc.filePath)}
                                download={doc.fileName}
                                className="p-1.5 rounded-md hover:bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--econ-positive)] transition-colors"
                                title="Yuklab olish"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                              <button
                                onClick={() => handleDocDelete(doc.id)}
                                className="p-1.5 rounded-md hover:bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--econ-negative)] transition-colors"
                                title="O'chirish"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/40">
                      <FolderOpen className="h-6 w-6 text-[var(--text-dim)] mx-auto mb-2" />
                      <p className="text-xs text-[var(--text-dim)]">
                        Hujjatlar yuklanmagan
                      </p>
                    </div>
                  )}
                </section>

                {/* Description */}
                {lead.description && (
                  <section>
                    <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5 flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                      Tavsif
                    </h2>
                    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/40 p-4">
                      <p className="text-sm text-[var(--text-primary)] leading-relaxed whitespace-pre-wrap">
                        {lead.description}
                      </p>
                    </div>
                  </section>
                )}

                {/* Notes */}
                <section>
                  <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-2.5 flex items-center gap-2">
                    <MessageSquare className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                    Izohlar
                    {lead.notes && lead.notes.length > 0 && (
                      <span className="px-1 text-[9px] font-bold bg-[var(--accent)]/15 text-[var(--accent)] rounded leading-none">
                        {lead.notes.length}
                      </span>
                    )}
                  </h2>
                  {lead.notes && lead.notes.length > 0 ? (
                    <div className="space-y-1.5">
                      {lead.notes.map((note) => (
                        <div
                          key={note.id}
                          className="px-3 py-2 bg-[var(--bg-surface)] rounded-lg"
                        >
                          <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                            {note.content}
                          </p>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {(note as any).user?.firstName ||
                                note.createdBy?.firstName}{' '}
                              {(note as any).user?.lastName ||
                                note.createdBy?.lastName}
                            </span>
                            <span className="text-[var(--text-dim)]">
                              &middot;
                            </span>
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {formatDate(note.createdAt)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-[var(--bg-surface)] border border-dashed border-[var(--border-primary)] text-center">
                      <p className="text-xs text-[var(--text-dim)]">
                        Izohlar yo&apos;q
                      </p>
                    </div>
                  )}

                  {/* Add note form */}
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newNote.trim()) handleAddNote();
                      }}
                      placeholder="Izoh yozing..."
                      className="flex-1 px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 transition"
                    />
                    <button
                      onClick={handleAddNote}
                      disabled={!newNote.trim() || isSavingNote}
                      className="px-3 py-2 bg-[var(--accent)] text-white rounded-lg hover:opacity-90 transition disabled:opacity-40 flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </section>
              </div>

              {/* RIGHT SIDEBAR */}
              <div className="p-4 space-y-5">
                <section>
                  <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                    Tafsilotlar
                  </h2>
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/40 px-3.5 divide-y divide-[var(--border-primary)]/30">
                    <MetaRow
                      icon={Calendar}
                      label="Yaratilgan"
                      value={formatDate(lead.createdAt)}
                    />
                    <MetaRow
                      icon={Clock}
                      label="Yangilangan"
                      value={formatDate(lead.updatedAt)}
                    />
                    {lead.assignedToAdminAt && (
                      <MetaRow
                        icon={Shield}
                        label="Adminga"
                        value={formatDate(lead.assignedToAdminAt)}
                      />
                    )}
                    <div className="py-1">
                      <LeadSourceCard lead={lead} />
                    </div>
                    {lead.operator && (
                      <MetaRow
                        icon={User}
                        label="Operator"
                        value={`${lead.operator.firstName} ${lead.operator.lastName}`}
                      />
                    )}
                    <MetaRow
                      icon={Hash}
                      label="ID"
                      value={lead.id.slice(0, 8)}
                      mono
                    />
                  </div>
                </section>

                <section>
                  <h2 className="text-xs font-semibold text-[var(--text-secondary)] mb-3 flex items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--text-muted)]" />{' '}
                    Tez amallar
                  </h2>
                  <div className="space-y-1.5">
                    {(canTakeAction || canCreateUserPanel) && (
                      <button
                        onClick={() => setShowDecisionModal(true)}
                        className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--accent)]/10 hover:bg-[var(--accent)]/18 border border-[var(--accent)]/15 transition-colors text-left"
                      >
                        <Scale className="h-4 w-4 text-[var(--accent)]" />
                        <span className="text-xs font-medium text-[var(--accent)]">
                          Qaror qabul qilish
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 text-[var(--accent)]/40 ml-auto" />
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setPaymentInput(String(paymentPercent));
                        setShowPaymentModal(true);
                      }}
                      className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]/30 transition-colors text-left"
                    >
                      <Percent className="h-4 w-4 text-[var(--text-muted)]" />
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        To&apos;lovni yangilash
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--text-dim)] ml-auto" />
                    </button>
                    <button
                      onClick={() => {
                        if (lead.phone) {
                          window.open(`sms:${lead.phone}`, '_blank');
                        } else {
                          toastError('Telefon raqam mavjud emas');
                        }
                      }}
                      className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]/30 transition-colors text-left"
                    >
                      <Send className="h-4 w-4 text-[var(--text-muted)]" />
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        SMS yuborish
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--text-dim)] ml-auto" />
                    </button>
                  </div>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* DOCUMENTS TAB */}
        {activeTab === 'documents' && (
          <div className="p-4" id="tabpanel-documents" role="tabpanel">
            {/* Templates */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)] flex items-center gap-1.5">
                  <Upload className="h-3 w-3" /> Namuna hujjatlar
                </h2>
                {lead.userPanelId && (
                  <button
                    onClick={() => setShowTemplateModal(true)}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors"
                  >
                    <Plus className="h-3 w-3" /> Yuklash
                  </button>
                )}
              </div>
              {!lead.userPanelId ? (
                <div className="text-center py-6 bg-[var(--bg-surface)] rounded-lg border border-dashed border-[var(--border-primary)]">
                  <Key className="h-6 w-6 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
                  <p className="text-xs text-[var(--text-muted)]">
                    Avval User Panel yaratilishi kerak
                  </p>
                </div>
              ) : templates.length === 0 ? (
                <div className="text-center py-6 bg-[var(--bg-surface)] rounded-lg border border-dashed border-[var(--border-primary)]">
                  <FolderOpen className="h-6 w-6 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
                  <p className="text-xs text-[var(--text-muted)]">
                    Namuna hujjatlar yuklanmagan
                  </p>
                  <button
                    onClick={() => setShowTemplateModal(true)}
                    className="mt-2 inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium rounded-md bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] transition-colors"
                  >
                    <Upload className="h-3 w-3" /> Yuklash
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {templates.map((tmpl) => (
                    <div
                      key={tmpl.id}
                      className="flex items-center gap-2.5 p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]/50 group"
                    >
                      <div className="w-8 h-8 rounded-md bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                        <FileText className="h-4 w-4 text-[var(--accent-primary)]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {tmpl.title}
                        </p>
                        <p className="text-[10px] text-[var(--text-dim)]">
                          {tmpl.documentType} &middot;{' '}
                          {formatDate(tmpl.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <a
                          href={tmpl.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 rounded hover:bg-[var(--accent-muted)] transition-colors"
                          aria-label="Shablonni yuklab olish"
                        >
                          <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        </a>
                        <button
                          onClick={() => handleDeleteTemplate(tmpl.id)}
                          className="p-1 rounded hover:bg-[var(--error-soft)] transition-colors"
                          aria-label="Shablonni o'chirish"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--econ-negative)]" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-[var(--border-primary)] my-4" />

            {/* User Panel Documents */}
            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)] mb-3 flex items-center gap-1.5">
                <FileText className="h-3 w-3" /> Foydalanuvchi hujjatlari
                {lead.userDocuments && lead.userDocuments.length > 0 && (
                  <span className="px-1 text-[9px] font-bold bg-[var(--success-soft)] text-[var(--econ-positive)] rounded leading-none">
                    {lead.userDocuments.length}
                  </span>
                )}
              </h2>
              {lead.userDocuments && lead.userDocuments.length > 0 ? (
                <div className="space-y-2">
                  {lead.userDocuments.map((doc) => {
                    const docStatus = getDocStatusConfig(doc.status);
                    const DocStatusIcon = docStatus.icon;
                    const isLoading = docStatusLoading === doc.id;
                    return (
                      <div
                        key={doc.id}
                        className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--success)]/40 group"
                      >
                        <div
                          className={`w-8 h-8 rounded-md flex items-center justify-center ${docStatus.bg} ${docStatus.text}`}
                        >
                          {getFileIcon(doc.mimeType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {doc.title || doc.fileName}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {doc.documentType}
                            </span>
                            <span className="text-[var(--text-dim)]">
                              &middot;
                            </span>
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {formatDate(doc.createdAt)}
                            </span>
                            <span className="text-[var(--text-dim)]">
                              &middot;
                            </span>
                            <span className="text-[10px] text-[var(--econ-positive)]">
                              {doc.uploadedBy === 'user'
                                ? 'Foydalanuvchi'
                                : 'Admin'}
                            </span>
                          </div>
                          {doc.rejectionReason && doc.status === 'rejected' && (
                            <p className="text-[10px] text-[var(--econ-negative)] mt-0.5">
                              Sabab: {doc.rejectionReason}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {/* Status badge with change controls */}
                          <div className="flex items-center gap-1">
                            {doc.status !== 'approved' && (
                              <button
                                onClick={() =>
                                  handleDocStatusChange(doc.id, 'approved')
                                }
                                disabled={isLoading}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--success-soft)] text-[var(--econ-positive)] hover:bg-[var(--success-soft)] transition-colors disabled:opacity-50"
                                title="Tasdiqlash"
                              >
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                {doc.status === 'pending' ? '' : 'Tasdiqlash'}
                              </button>
                            )}
                            {doc.status !== 'rejected' && (
                              <button
                                onClick={() => {
                                  setRejectingDocId(doc.id);
                                  setShowRejectModal(true);
                                }}
                                disabled={isLoading}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--error-soft)] text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors disabled:opacity-50"
                                title="Rad etish"
                              >
                                <XCircle className="h-2.5 w-2.5" />
                                {doc.status === 'pending' ? '' : 'Rad etish'}
                              </button>
                            )}
                            <span
                              className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${docStatus.bg} ${docStatus.text}`}
                            >
                              <DocStatusIcon className="h-2.5 w-2.5" />
                              {docStatus.label}
                            </span>
                          </div>
                          {doc.fileUrl && (
                            <>
                              <a
                                href={getFileUrl(doc.fileUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded hover:bg-[var(--bg-hover)] transition-colors opacity-0 group-hover:opacity-100"
                                aria-label="Hujjatni ko'rish"
                              >
                                <Eye className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                              </a>
                              <button
                                onClick={async () => {
                                  try {
                                    const url = getFileUrl(doc.fileUrl);
                                    const res = await fetch(url);
                                    const blob = await res.blob();
                                    const fileName =
                                      doc.title || doc.fileName || 'document';
                                    const ext = fileName.includes('.')
                                      ? fileName.split('.').pop() || ''
                                      : '';

                                    // Try native "Save As" dialog
                                    if ('showSaveFilePicker' in window) {
                                      try {
                                        const handle = await (
                                          window as any
                                        ).showSaveFilePicker({
                                          suggestedName: fileName,
                                          types: ext
                                            ? [
                                                {
                                                  description:
                                                    ext.toUpperCase() + ' file',
                                                  accept: {
                                                    [blob.type ||
                                                    'application/octet-stream']:
                                                      ['.' + ext],
                                                  },
                                                },
                                              ]
                                            : undefined,
                                        });
                                        const writable =
                                          await handle.createWritable();
                                        await writable.write(blob);
                                        await writable.close();
                                        return;
                                      } catch (e: any) {
                                        if (e?.name === 'AbortError') return; // user cancelled
                                      }
                                    }

                                    // Fallback: regular download
                                    const a = document.createElement('a');
                                    a.href = URL.createObjectURL(blob);
                                    a.download = fileName;
                                    document.body.appendChild(a);
                                    a.click();
                                    a.remove();
                                    URL.revokeObjectURL(a.href);
                                  } catch {
                                    window.open(
                                      getFileUrl(doc.fileUrl),
                                      '_blank',
                                    );
                                  }
                                }}
                                className="p-1 rounded hover:bg-[var(--bg-hover)] transition-colors opacity-0 group-hover:opacity-100"
                                aria-label="Hujjatni yuklab olish"
                              >
                                <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-6 bg-[var(--bg-surface)] rounded-lg border border-dashed border-[var(--border-primary)]">
                  <FileText className="h-6 w-6 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
                  <p className="text-xs text-[var(--text-muted)]">
                    Foydalanuvchi hujjatlari yuklanmagan
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Rejection Reason Modal */}
        {showRejectModal && (
          <Modal
            isOpen={showRejectModal}
            onClose={() => {
              setShowRejectModal(false);
              setRejectingDocId(null);
              setRejectionReason('');
            }}
            title="Hujjatni rad etish"
          >
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Rad etish sababi
                </label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Sababni kiriting..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--error)]/40 resize-none"
                  rows={3}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setShowRejectModal(false);
                    setRejectingDocId(null);
                    setRejectionReason('');
                  }}
                >
                  Bekor qilish
                </Button>
                <button
                  onClick={() =>
                    rejectingDocId &&
                    handleDocStatusChange(
                      rejectingDocId,
                      'rejected',
                      rejectionReason,
                    )
                  }
                  disabled={docStatusLoading !== null}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--error-soft)] text-white hover:bg-[var(--error-soft)] transition-colors disabled:opacity-50"
                >
                  Rad etish
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="p-4" id="tabpanel-history" role="tabpanel">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)] mb-4 flex items-center gap-1.5">
              <History className="h-3 w-3" /> Faoliyat tarixi
            </h2>
            {lead.history && lead.history.length > 0 ? (
              <div className="relative">
                <div className="absolute left-[9px] top-2 bottom-2 w-px bg-[var(--border-primary)]" />
                <div className="space-y-3">
                  {lead.history.map((item, idx) => {
                    const fromCfg =
                      statusConfig[item.fromStatus] || defaultStatusConfig;
                    const toCfg =
                      statusConfig[item.toStatus] || defaultStatusConfig;
                    return (
                      <div key={item.id} className="relative pl-7">
                        <div
                          className={`absolute left-0 top-2.5 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center ${
                            idx === 0
                              ? 'border-[var(--accent)] bg-[var(--accent)]/15'
                              : 'border-[var(--border-primary)] bg-[var(--bg-primary)]'
                          }`}
                        >
                          <div
                            className={`w-1.5 h-1.5 rounded-full ${idx === 0 ? 'bg-[var(--accent)]' : 'bg-[var(--text-dim)]'}`}
                          />
                        </div>
                        <div className="bg-[var(--bg-surface)] rounded-lg p-3">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${fromCfg.bg} ${fromCfg.text}`}
                            >
                              {fromCfg.label}
                            </span>
                            <ChevronRight className="h-3 w-3 text-[var(--text-dim)]" />
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${toCfg.bg} ${toCfg.text}`}
                            >
                              {toCfg.label}
                            </span>
                          </div>
                          {item.comment && (
                            <p className="text-xs text-[var(--text-muted)] mb-1">
                              {item.comment}
                            </p>
                          )}
                          <p className="text-[10px] text-[var(--text-dim)]">
                            {item.changedBy?.firstName}{' '}
                            {item.changedBy?.lastName} &middot;{' '}
                            {formatDate(item.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-10">
                <History className="h-6 w-6 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
                <p className="text-xs text-[var(--text-muted)]">
                  Tarix mavjud emas
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* DECISION MODAL */}
      <Modal
        isOpen={showDecisionModal}
        onClose={() => setShowDecisionModal(false)}
        title="Qaror qabul qilish"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/40">
            <AvatarProgress
              percent={paymentPercent}
              size={44}
              strokeWidth={2.5}
            />
            <div className="flex-1 min-w-0">
              <p className="text-base font-bold text-[var(--text-primary)] truncate">
                {fullName}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 mt-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${config.bg} ${config.text}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
                {config.label}
              </span>
            </div>
          </div>

          {availableTransitions.length > 0 && (
            <div className="space-y-2">
              {availableTransitions.map((targetSt) => {
                const tc = statusConfig[targetSt] || defaultStatusConfig;
                const TIcon = tc.icon;
                const isReject = targetSt === 'reject_by_admin';
                return (
                  <button
                    key={targetSt}
                    onClick={() => handleSelectTransition(targetSt)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition text-left border ${
                      isReject
                        ? 'bg-[var(--error-soft)] hover:bg-[var(--error-soft)] border-[var(--error)]/40'
                        : `${tc.bg} hover:shadow-sm border-[var(--border-primary)]/30 hover:border-[var(--border-primary)]/60`
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${isReject ? 'bg-[var(--error-soft)]' : tc.bg}`}
                    >
                      <TIcon className={`h-4 w-4 ${tc.text}`} />
                    </div>
                    <span className={`text-sm font-semibold ${tc.text} flex-1`}>
                      {tc.label}
                    </span>
                    <ChevronRight className={`h-4 w-4 ${tc.text} opacity-50`} />
                  </button>
                );
              })}
            </div>
          )}

          {canCreateUserPanel && (
            <button
              onClick={handleCreateUserPanel}
              disabled={isSubmitting}
              className="w-full flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] transition-colors text-left"
            >
              <UserPlus className="h-4 w-4 text-[var(--accent-primary)]" />
              <span className="text-xs font-medium text-[var(--accent-primary)] flex-1">
                User Panel yaratish
              </span>
              {isSubmitting ? (
                <LoadingSpinner size="sm" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              )}
            </button>
          )}
          {lead.userPanelId && (
            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--accent-muted)]">
              <Key className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <p className="text-[11px] font-medium text-[var(--accent-primary)]">
                Panel allaqachon mavjud
              </p>
            </div>
          )}
          {availableTransitions.length === 0 &&
            !canCreateUserPanel &&
            !lead.userPanelId && (
              <div className="text-center py-4">
                <CheckCircle2 className="h-5 w-5 text-[var(--econ-positive)] mx-auto mb-1.5 opacity-50" />
                <p className="text-xs text-[var(--text-muted)]">
                  Bu statusdan boshqa amal mavjud emas
                </p>
              </div>
            )}
        </div>
      </Modal>

      {/* ACTION MODAL */}
      <Modal
        isOpen={showActionModal}
        onClose={() => setShowActionModal(false)}
        title="Statusni o'zgartirish"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)]">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${config.bg} ${config.text}`}
            >
              <StatusIcon className="h-3 w-3" />
              {config.label}
            </span>
            <ChevronRight className="h-3.5 w-3.5 text-[var(--text-dim)]" />
            {(() => {
              const tc =
                statusConfig[selectedTargetStatus] || defaultStatusConfig;
              const TIcon = tc.icon;
              return (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${tc.bg} ${tc.text}`}
                >
                  <TIcon className="h-3 w-3" />
                  {tc.label}
                </span>
              );
            })()}
          </div>

          <div>
            <label
              htmlFor="action-description"
              className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
            >
              Izoh{' '}
              {(selectedTargetStatus === 'reject_by_admin' || selectedTargetStatus === 'payment_returned') ? '*' : '(ixtiyoriy)'}
            </label>
            <textarea
              id="action-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Izoh kiriting..."
              aria-required={selectedTargetStatus === 'reject_by_admin'}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none"
              rows={2}
            />
          </div>

          {(selectedTargetStatus === 'reject_by_admin' || selectedTargetStatus === 'payment_returned') && (
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Rad etish skrinshoti
                </p>
                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white text-xs font-semibold transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    Rasm tanlash
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {rejectScreenshot ? '' : 'Fayl tanlanmagan'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setRejectScreenshot(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                {rejectScreenshot && (
                  <p className="text-xs text-[var(--econ-positive)] mt-1">✓ {rejectScreenshot.name}</p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  To&apos;lov qaytarish kvitansiyasi
                </p>
                <label className="flex items-center gap-3 cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white text-xs font-semibold transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    Rasm tanlash
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">
                    {paymentReturnReceipt ? '' : 'Fayl tanlanmagan'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPaymentReturnReceipt(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
                {paymentReturnReceipt && (
                  <p className="text-xs text-[var(--econ-positive)] mt-1">✓ {paymentReturnReceipt.name}</p>
                )}
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              disabled={isSubmitting}
            >
              Bekor
            </Button>
            <Button
              className={`flex-1 h-8 text-xs ${
                selectedTargetStatus === 'reject_by_admin'
                  ? 'bg-[var(--error-soft)] hover:bg-[var(--error-soft)]'
                  : selectedTargetStatus === 'successfully' || selectedTargetStatus === 'departed'
                    ? 'bg-[var(--success-soft)] hover:bg-[var(--success-soft)]'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
              } text-white`}
              onClick={submitAction}
              disabled={
                isSubmitting ||
                ((selectedTargetStatus === 'reject_by_admin' || selectedTargetStatus === 'payment_returned') &&
                  !description.trim())
              }
            >
              {isSubmitting ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                  Tasdiqlash
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* PAYMENT MODAL */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        title="To'lov foizini yangilash"
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--bg-surface)]">
            <AvatarProgress
              percent={paymentPercent}
              size={36}
              strokeWidth={2}
            />
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {fullName}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Hozirgi: {paymentPercent}%
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="payment-input"
              className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1"
            >
              Yangi foiz (0–100)
            </label>
            <input
              id="payment-input"
              type="number"
              min={0}
              max={100}
              value={paymentInput}
              onChange={(e) => setPaymentInput(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              placeholder="Masalan: 50"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[0, 25, 50, 75, 100].map((v) => (
              <button
                key={v}
                onClick={() => setPaymentInput(String(v))}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  paymentInput === String(v)
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                {v}%
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 h-8 text-xs"
              onClick={() => setShowPaymentModal(false)}
              disabled={isSubmitting}
            >
              Bekor
            </Button>
            <Button
              className="flex-1 h-8 text-xs bg-[var(--success-soft)] hover:bg-[var(--success-soft)] text-white"
              onClick={handlePaymentSave}
              disabled={
                isSubmitting ||
                paymentInput === '' ||
                isNaN(parseInt(paymentInput)) ||
                parseInt(paymentInput) < 0 ||
                parseInt(paymentInput) > 100
              }
            >
              {isSubmitting ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                  Saqlash
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* DOCUMENT UPLOAD MODAL */}
      <Modal
        isOpen={showDocUploadModal}
        onClose={() => {
          setShowDocUploadModal(false);
          setDocName('');
          setDocFile(null);
          if (docFileRef.current) docFileRef.current.value = '';
        }}
        title="Hujjat yuklash"
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Hujjat nomi *
            </label>
            <input
              type="text"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] text-sm"
              placeholder="Masalan: Pasport nusxasi"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Fayl *
            </label>
            <div
              onClick={() => docFileRef.current?.click()}
              className="flex items-center gap-3 px-3 py-3 rounded-lg border-2 border-dashed border-[var(--border-primary)] hover:border-[var(--accent)]/50 cursor-pointer transition-colors bg-[var(--bg-surface)]"
            >
              <Upload className="h-5 w-5 text-[var(--text-muted)]" />
              <div className="flex-1">
                {docFile ? (
                  <p className="text-sm text-[var(--text-primary)] truncate">
                    {docFile.name}{' '}
                    <span className="text-[var(--text-dim)]">
                      ({(docFile.size / 1024).toFixed(0)} KB)
                    </span>
                  </p>
                ) : (
                  <p className="text-sm text-[var(--text-dim)]">
                    Faylni tanlang (PDF, DOC, DOCX, XLS, PNG, JPG...)
                  </p>
                )}
              </div>
              {docFile && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setDocFile(null);
                    if (docFileRef.current) docFileRef.current.value = '';
                  }}
                  className="p-1 rounded hover:bg-[var(--bg-card)] text-[var(--text-dim)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <input
              ref={docFileRef}
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.zip,.rar,.7z"
              onChange={(e) => setDocFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button
              variant="outline"
              className="flex-1 h-8 text-xs"
              onClick={() => {
                setShowDocUploadModal(false);
                setDocName('');
                setDocFile(null);
              }}
              disabled={isUploadingDoc}
            >
              Bekor
            </Button>
            <Button
              className="flex-1 h-8 text-xs bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
              onClick={handleDocUpload}
              disabled={isUploadingDoc || !docName.trim() || !docFile}
            >
              {isUploadingDoc ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5 mr-1" />
                  Yuklash
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* USER PANEL MODAL */}
      <Modal
        isOpen={showUserPanelModal}
        onClose={() => {
          setShowUserPanelModal(false);
          setUserPanelCredentials(null);
        }}
        title="User Panel yaratildi"
      >
        {userPanelCredentials && (
          <div className="space-y-3">
            <div className="p-3 bg-[var(--success-soft)] rounded-lg">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
                <p className="text-sm font-medium text-[var(--econ-positive)]">
                  Muvaffaqiyatli!
                </p>
              </div>
              <div className="space-y-2">
                {[
                  {
                    label: 'Login',
                    value: userPanelCredentials.login,
                    field: 'login',
                  },
                  {
                    label: 'Parol',
                    value: userPanelCredentials.password,
                    field: 'password',
                  },
                ].map((cred) => (
                  <div
                    key={cred.field}
                    className="flex items-center justify-between p-2.5 bg-[var(--bg-surface)] rounded-lg"
                  >
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)]">
                        {cred.label}
                      </p>
                      <p className="font-mono text-sm font-medium text-[var(--text-primary)]">
                        {cred.value}
                      </p>
                    </div>
                    <button
                      onClick={() => copyToClipboard(cred.value, cred.field)}
                      className="p-1.5 rounded hover:bg-[var(--bg-hover)] transition-colors"
                    >
                      {copiedField === cred.field ? (
                        <Check className="h-3.5 w-3.5 text-[var(--econ-positive)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-1.5 p-2 bg-[var(--warning-soft)] rounded-lg">
              <Key className="h-3.5 w-3.5 text-[var(--warning)] flex-shrink-0" />
              <p className="text-[11px] text-[var(--warning)]">
                Parol endi faqat bir marta ko&apos;rsatiladi. Hozir saqlab
                oling yoki nusxalang &mdash; yopgandan keyin qayta ko&apos;rinmaydi.
              </p>
            </div>
            <Button
              className="w-full h-8 text-xs"
              onClick={() => {
                setShowUserPanelModal(false);
                setUserPanelCredentials(null);
              }}
            >
              Yopish
            </Button>
          </div>
        )}
      </Modal>

      {/* TEMPLATE UPLOAD MODAL */}
      <Modal
        isOpen={showTemplateModal}
        onClose={() => {
          setShowTemplateModal(false);
          setTemplateFile(null);
        }}
        title="Namuna hujjat yuklash"
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Hujjat turi *
            </label>
            <select
              value={templateType}
              onChange={(e) => setTemplateType(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            >
              <option value="">Tanlang</option>
              {DOCUMENT_TYPES.map((dt) => (
                <option key={dt.value} value={dt.value}>
                  {dt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Sarlavha *
            </label>
            <input
              type="text"
              value={templateTitle}
              onChange={(e) => setTemplateTitle(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              placeholder="Masalan: Pasport nusxasi namunasi"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Izoh (ixtiyoriy)
            </label>
            <textarea
              value={templateDescription}
              onChange={(e) => setTemplateDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none"
              rows={2}
              placeholder="Foydalanuvchiga ko'rsatma..."
            />
          </div>

          <div>
            <input
              ref={templateFileRef}
              type="file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setTemplateFile(f);
              }}
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
            />
            {templateFile ? (
              <div className="p-2.5 border border-[var(--success)]/40 bg-[var(--success-soft)] rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
                    <div>
                      <p className="text-xs font-medium text-[var(--text-primary)]">
                        {templateFile.name}
                      </p>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        {(templateFile.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setTemplateFile(null)}
                    className="p-1 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => templateFileRef.current?.click()}
                className="w-full p-4 border border-dashed border-[var(--border-primary)] rounded-lg hover:border-[var(--accent)] transition-colors text-center"
              >
                <Upload className="h-5 w-5 text-[var(--text-dim)] mx-auto mb-1" />
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Fayl tanlash
                </p>
                <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                  Rasm, PDF, Word, Excel (max 10MB)
                </p>
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 h-8 text-xs"
              onClick={() => {
                setShowTemplateModal(false);
                setTemplateFile(null);
              }}
            >
              Bekor
            </Button>
            <Button
              className="flex-1 h-8 text-xs bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white"
              onClick={handleTemplateUpload}
              disabled={
                isUploadingTemplate ||
                !templateFile ||
                !templateTitle ||
                !templateType
              }
            >
              {isUploadingTemplate ? (
                <LoadingSpinner size="sm" />
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5 mr-1" />
                  Yuklash
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Lead Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Leadni tahrirlash"
        maxWidth="lg"
      >
        <div className="space-y-4 p-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Ism</label>
              <input
                type="text"
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Familiya</label>
              <input
                type="text"
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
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
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Tug&apos;ilgan sana</label>
            <input
              type="date"
              value={editForm.birthDate}
              onChange={(e) => setEditForm({ ...editForm, birthDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Davlat</label>
              <select
                value={editForm.countryId}
                onChange={(e) => setEditForm({ ...editForm, countryId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              >
                <option value="">Tanlanmagan</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Ish</label>
              <select
                value={editForm.jobId}
                onChange={(e) => setEditForm({ ...editForm, jobId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
              >
                <option value="">Tanlanmagan</option>
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Izoh</label>
            <textarea
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowEditModal(false)}>
              Bekor qilish
            </Button>
            <Button onClick={handleEditSubmit} disabled={isEditSubmitting}>
              {isEditSubmitting ? <LoadingSpinner size="sm" /> : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
function DetailField({
  icon: Icon,
  label,
  value,
  copyable,
  onCopy,
  copied,
  mono,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  copyable?: boolean;
  onCopy?: () => void;
  copied?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--bg-surface)] group">
      <div className="w-8 h-8 rounded-md bg-[var(--bg-hover)] flex items-center justify-center flex-shrink-0">
        <Icon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] text-[var(--text-dim)] uppercase tracking-wider">
          {label}
        </p>
        <p
          className={`text-sm font-medium text-[var(--text-primary)] truncate ${mono ? 'font-mono' : ''}`}
        >
          {value}
        </p>
      </div>
      {copyable && onCopy && (
        <button
          onClick={onCopy}
          className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-hover)] transition"
          title="Nusxalash"
        >
          {copied ? (
            <Check className="h-3 w-3 text-[var(--econ-positive)]" />
          ) : (
            <Copy className="h-3 w-3 text-[var(--text-dim)]" />
          )}
        </button>
      )}
    </div>
  );
}

/* META ROW */
function MetaRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-2.5">
      <div className="flex items-center gap-2 text-[var(--text-muted)]">
        <Icon className="h-3.5 w-3.5 text-[var(--text-dim)]" />
        <span className="text-xs">{label}</span>
      </div>
      <span
        className={`text-xs font-semibold text-[var(--text-primary)] ${mono ? 'font-mono text-[11px]' : ''}`}
      >
        {value}
      </span>
    </div>
  );
}
