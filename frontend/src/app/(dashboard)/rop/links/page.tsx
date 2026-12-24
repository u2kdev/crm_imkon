'use client';

import React, {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { ropApi } from '@/lib/api';
import { getCountryIso } from '@/lib/flag-utils';
import { useT } from '@/contexts/LangContext';
import {
  Link as LinkIcon,
  Plus,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  Briefcase,
  RefreshCw,
  Eye,
  Globe,
  ChevronDown,
  ToggleLeft,
  ToggleRight,
  Users,
  Search,
  AlertCircle,
  DollarSign,
  FileText,
  ChevronRight,
  BarChart3,
} from 'lucide-react';

import { FlagIcon } from '@/components/ui/FlagIcon';

function FlagImg({
  name,
  code,
  size = 20,
}: {
  name?: string;
  code?: string;
  size?: number;
}) {
  const iso = getCountryIso(name, code);
  if (!iso)
    return (
      <Globe
        className="text-[var(--text-dim)]"
        style={{ width: size, height: size }}
      />
    );
  return <FlagIcon code={iso} size={size} />;
}

const TelegramIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
);

const InstagramIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
  </svg>
);

const FacebookIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
  </svg>
);

const WhatsAppIcon = ({ className = '' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
  </svg>
);

const LinkChainIcon = ({ className = '' }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

const PLATFORMS = [
  {
    id: 'telegram',
    label: 'Telegram',
    icon: <TelegramIcon className="h-4 w-4" />,
    iconSm: <TelegramIcon className="h-3 w-3" />,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    icon: <InstagramIcon className="h-4 w-4" />,
    iconSm: <InstagramIcon className="h-3 w-3" />,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    icon: <FacebookIcon className="h-4 w-4" />,
    iconSm: <FacebookIcon className="h-3 w-3" />,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    icon: <WhatsAppIcon className="h-4 w-4" />,
    iconSm: <WhatsAppIcon className="h-3 w-3" />,
    color: 'text-[var(--econ-positive)]',
    bg: 'bg-[var(--success-soft)]',
  },
  {
    id: 'other',
    label: 'Boshqa',
    icon: <LinkChainIcon className="h-4 w-4" />,
    iconSm: <LinkChainIcon className="h-3 w-3" />,
    color: 'text-[var(--text-secondary)]',
    bg: 'bg-[var(--bg-surface)]',
  },
] as const;

type PlatformInfo = {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconSm: React.ReactNode;
  color: string;
  bg: string;
};

const DEFAULT_PLATFORM: PlatformInfo = {
  id: 'unknown',
  label: 'Umumiy',
  icon: <LinkChainIcon className="h-4 w-4" />,
  iconSm: <LinkChainIcon className="h-3 w-3" />,
  color: 'text-[var(--text-secondary)]',
  bg: 'bg-[var(--bg-surface)]',
};

const getPlatformInfo = (p?: string | null): PlatformInfo =>
  (PLATFORMS.find((pl) => pl.id === p) as PlatformInfo | undefined) || {
    ...DEFAULT_PLATFORM,
    label: p || 'Umumiy',
  };

interface VacancyLink {
  id: string;
  code: string;
  fullUrl?: string;
  name?: string;
  vacancyId: string;
  vacancy?: {
    id: string;
    title: string;
    country?: { id: string; name: string; code?: string };
    job?: { id: string; title: string };
  };
  totalViews: number;
  totalSubmissions: number;
  isActive: boolean;
  expiresAt?: string;
  createdAt: string;
  utmSource?: string;
  platform?: string;
  groupId?: string;
}

// Guruhlanmiş linklar — bitta vakansiya uchun bir nechta platforma linki
interface LinkGroup {
  groupId: string | null;
  mainLink: VacancyLink;
  platformLinks: VacancyLink[];
  totalViews: number;
  totalSubmissions: number;
}

interface Vacancy {
  id: string;
  title: string;
  description?: string;
  countryId: string;
  country?: { id: string; name: string; code?: string };
  jobId?: string;
  job?: { id: string; title: string };
  salaryFrom?: number;
  salaryTo?: number;
  currency?: string;
  requirements?: string;
  isActive: boolean;
}

interface Country {
  id: string;
  name: string;
  code?: string;
}

interface Job {
  id: string;
  title: string;
  countryId: string;
}
const formatDate = (d: string) => {
  try {
    return new Date(d).toLocaleDateString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return d;
  }
};

const getBaseUrl = () => {
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
};

export default function LinksPage() {
  const searchParams = useSearchParams();
  const preselectedVacancyId = searchParams.get('vacancyId');
  const t = useT();

  const [isLoading, setIsLoading] = useState(true);
  const [links, setLinks] = useState<VacancyLink[]>([]);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  const [showResultModal, setShowResultModal] = useState(false);
  const [createdLinks, setCreatedLinks] = useState<
    { code: string; fullUrl: string; platform?: string | null }[]
  >([]);
  const [resultCopiedIdx, setResultCopiedIdx] = useState<number | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'new' | 'existing' | 'global'>(
    'new',
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form for NEW vacancy + link
  const [newVacForm, setNewVacForm] = useState({
    countryId: '',
    jobId: '',
    title: '',
    description: '',
    salaryFrom: '',
    salaryTo: '',
    currency: 'EUR',
    requirements: '',
    linkName: '',
    utmSource: '',
    platforms: [] as string[],
  });

  // Form for EXISTING vacancy link
  const [existForm, setExistForm] = useState({
    vacancyId: preselectedVacancyId || '',
    linkName: '',
    utmSource: '',
    expiresAt: '',
    platforms: [] as string[],
  });

  // Form for GLOBAL link (Bolgariya + 8 ish)
  const GLOBAL_JOBS = [
    'Opalubka',
    'Kafel teruvchilar',
    'Otdelka',
    'Santexnika',
    'Elektro montaj',
    'Oddiy ishchi',
    "Armatura to'quvchi",
    'Gipsokarton ustasi',
  ];
  const [globalForm, setGlobalForm] = useState({
    countryId: '',
    linkName: 'Global Link',
    jobs: GLOBAL_JOBS,
    newJob: '',
    salaryFrom: '',
    salaryTo: '',
    currency: 'EUR',
    platforms: [] as string[],
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    msg: string;
    type: 'ok' | 'err';
  } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  // Country filter dropdown
  const [countryDropOpen, setCountryDropOpen] = useState(false);
  const countryDropRef = useRef<HTMLDivElement>(null);

  // Modal country dropdown
  const [modalCountryOpen, setModalCountryOpen] = useState(false);
  const modalCountryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        countryDropRef.current &&
        !countryDropRef.current.contains(e.target as Node)
      )
        setCountryDropOpen(false);
      if (
        modalCountryRef.current &&
        !modalCountryRef.current.contains(e.target as Node)
      )
        setModalCountryOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [linksRes, vacsRes, countriesRes, jobsRes] = await Promise.all([
        ropApi.getLinks().catch(() => ({ data: [] })),
        ropApi.getVacancies().catch(() => ({ data: [] })),
        ropApi.getCountries().catch(() => ({ data: [] })),
        ropApi.getJobs().catch(() => ({ data: [] })),
      ]);

      const linksArr: VacancyLink[] = Array.isArray(linksRes.data)
        ? linksRes.data
        : [];
      setLinks(linksArr);

      const vacsArr: Vacancy[] = Array.isArray(vacsRes.data)
        ? vacsRes.data
        : [];
      setVacancies(vacsArr);

      const rawCtrs = countriesRes.data?.data || countriesRes.data;
      let ctrs: Country[] = Array.isArray(rawCtrs) ? rawCtrs : [];
      if (!ctrs.length && vacsArr.length) {
        const seen = new Set<string>();
        ctrs = vacsArr
          .filter(
            (v) =>
              v.country && !seen.has(v.country.id) && seen.add(v.country.id),
          )
          .map((v) => ({
            id: v.country!.id,
            name: v.country!.name,
            code: v.country!.code,
          }));
      }
      setCountries(ctrs);
      const rawJobs = jobsRes.data?.data || jobsRes.data;
      setAllJobs(Array.isArray(rawJobs) ? rawJobs : []);
    } catch (err) {
      console.error('Error loading links:', err);
      setToast({ msg: "Ma'lumotlarni yuklashda xatolik", type: 'err' });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (preselectedVacancyId) {
      setModalMode('existing');
      setExistForm((p) => ({ ...p, vacancyId: preselectedVacancyId }));
      setShowModal(true);
    }
  }, [preselectedVacancyId]);

  const jobsForCountry = newVacForm.countryId
    ? allJobs.filter((j) => j.countryId === newVacForm.countryId)
    : allJobs;

  const activeVacancies = useMemo(
    () => vacancies.filter((v) => v.isActive),
    [vacancies],
  );

  const selectedCountry = countries.find((c) => c.id === newVacForm.countryId);

  const openNewModal = () => {
    setModalMode('new');
    setNewVacForm({
      countryId: '',
      jobId: '',
      title: '',
      description: '',
      salaryFrom: '',
      salaryTo: '',
      currency: 'EUR',
      requirements: '',
      linkName: '',
      utmSource: '',
      platforms: [],
    });
    setShowModal(true);
  };

  const openExistingModal = () => {
    setModalMode('existing');
    setExistForm({
      vacancyId: '',
      linkName: '',
      utmSource: '',
      expiresAt: '',
      platforms: [],
    });
    setShowModal(true);
  };

  const openGlobalModal = () => {
    setModalMode('global');
    // Auto-select Bolgariya if exists
    const bolgariya = countries.find((c) =>
      c.name.toLowerCase().includes('bolgar'),
    );
    setGlobalForm({
      countryId: bolgariya?.id || '',
      linkName: 'Global Link',
      jobs: GLOBAL_JOBS,
      newJob: '',
      salaryFrom: '',
      salaryTo: '',
      currency: 'EUR',
      platforms: [],
    });
    setShowModal(true);
  };

  const showCreatedLinksResult = (response: any) => {
    const data = response?.data;
    if (!data) return;
    let linksList: {
      code: string;
      fullUrl: string;
      platform?: string | null;
    }[] = [];
    if (data.links && Array.isArray(data.links)) {
      // Multiple platform links
      linksList = data.links.map((l: any) => ({
        code: l.code,
        fullUrl: `${getBaseUrl()}/apply/${l.code}`,
        platform: l.platform,
      }));
    } else if (data.code) {
      // Single link
      linksList = [
        {
          code: data.code,
          fullUrl: `${getBaseUrl()}/apply/${data.code}`,
          platform: data.platform || null,
        },
      ];
    }
    if (linksList.length > 0) {
      setCreatedLinks(linksList);
      setResultCopiedIdx(null);
      setShowResultModal(true);
    }
  };

  const handleCreateGlobalLink = async () => {
    if (!globalForm.countryId) {
      setToast({ msg: 'Davlatni tanlang!', type: 'err' });
      return;
    }
    if (globalForm.jobs.length === 0) {
      setToast({ msg: "Kamida bitta ish turi qo'shing!", type: 'err' });
      return;
    }
    setIsSubmitting(true);
    try {
      // 1. Har bir ish turi uchun Job DB'ga yaratish (mavjud bo'lsa skip)
      await Promise.all(
        globalForm.jobs.map((jobTitle) =>
          ropApi.createJob({
            title: jobTitle,
            countryId: globalForm.countryId,
          }),
        ),
      );

      // 2. Global vakansiya yaratish (jobId null)
      const globalCountry = countries.find(
        (c) => c.id === globalForm.countryId,
      );
      const globalTitle =
        globalForm.linkName ||
        (globalCountry ? `Global - ${globalCountry.name}` : 'Global Link');
      const vacRes = await ropApi.createVacancy({
        title: globalTitle,
        countryId: globalForm.countryId,
        description: `Global link. Ish turlari: ${globalForm.jobs.join(', ')}`,
        salaryFrom: globalForm.salaryFrom
          ? Number(globalForm.salaryFrom)
          : undefined,
        salaryTo: globalForm.salaryTo ? Number(globalForm.salaryTo) : undefined,
        currency: globalForm.currency || undefined,
      });
      const newVacId = vacRes.data?.id;
      if (!newVacId) throw new Error('Vakansiya yaratilmadi');

      // 3. Global link yaratish
      const linkPayload: Record<string, unknown> = {
        vacancyId: newVacId,
        name: globalForm.linkName || 'Global Link',
      };
      if (globalForm.platforms.length > 0) {
        linkPayload.platforms = globalForm.platforms;
      }
      const linkRes = await ropApi.generateLink(linkPayload);

      setToast({ msg: 'Global link muvaffaqiyatli yaratildi!', type: 'ok' });
      setShowModal(false);
      await fetchData();
      showCreatedLinksResult(linkRes);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setToast({ msg: message || 'Xatolik yuz berdi', type: 'err' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateNewVacancyAndLink = async () => {
    if (!newVacForm.countryId || !newVacForm.title.trim()) return;
    setIsSubmitting(true);
    try {
      const vacPayload: Record<string, unknown> = {
        title: newVacForm.title.trim(),
        description: newVacForm.description.trim() || undefined,
        countryId: newVacForm.countryId,
        jobId: newVacForm.jobId || undefined,
        salaryFrom: newVacForm.salaryFrom
          ? Number(newVacForm.salaryFrom)
          : undefined,
        salaryTo: newVacForm.salaryTo ? Number(newVacForm.salaryTo) : undefined,
        currency: newVacForm.currency || undefined,
        requirements: newVacForm.requirements.trim() || undefined,
      };

      const vacRes = await ropApi.createVacancy(vacPayload);
      const newVacId = vacRes.data?.id;

      if (!newVacId) throw new Error('Vakansiya yaratilmadi');

      const linkPayload: Record<string, unknown> = { vacancyId: newVacId };
      if (newVacForm.linkName) linkPayload.name = newVacForm.linkName;
      if (newVacForm.utmSource) linkPayload.utmSource = newVacForm.utmSource;
      if (newVacForm.platforms.length > 0)
        linkPayload.platforms = newVacForm.platforms;

      const linkRes = await ropApi.generateLink(linkPayload);

      setToast({
        msg: 'Vakansiya va link muvaffaqiyatli yaratildi!',
        type: 'ok',
      });
      setShowModal(false);
      await fetchData();
      showCreatedLinksResult(linkRes);
    } catch (err: unknown) {
      console.error('Error creating vacancy+link:', err);
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setToast({ msg: message || 'Yaratishda xatolik yuz berdi', type: 'err' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLinkExisting = async () => {
    if (!existForm.vacancyId) return;
    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        vacancyId: existForm.vacancyId,
      };
      if (existForm.linkName) payload.name = existForm.linkName;
      if (existForm.utmSource) payload.utmSource = existForm.utmSource;
      if (existForm.expiresAt) payload.expiresAt = existForm.expiresAt;
      if (existForm.platforms.length > 0)
        payload.platforms = existForm.platforms;

      const linkRes = await ropApi.generateLink(payload);
      setToast({ msg: 'Link muvaffaqiyatli yaratildi!', type: 'ok' });
      setShowModal(false);
      await fetchData();
      showCreatedLinksResult(linkRes);
    } catch (err: unknown) {
      console.error('Error generating link:', err);
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setToast({ msg: message || 'Link yaratishda xatolik', type: 'err' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = async (link: VacancyLink) => {
    const url = `${getBaseUrl()}/apply/${link.code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggle = async (linkId: string) => {
    setToggling(linkId);
    try {
      await ropApi.toggleLink(linkId);
      setLinks((prev) =>
        prev.map((l) =>
          l.id === linkId ? { ...l, isActive: !l.isActive } : l,
        ),
      );
      setToast({ msg: 'Link holati yangilandi', type: 'ok' });
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setToast({ msg: message || 'Xatolik yuz berdi', type: 'err' });
    } finally {
      setToggling(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await ropApi.deleteLink(deleteId);
      setLinks((prev) => prev.filter((l) => l.id !== deleteId));
      setToast({ msg: "Link o'chirildi", type: 'ok' });
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setToast({ msg: message || "O'chirishda xatolik", type: 'err' });
    } finally {
      setDeleteId(null);
    }
  };

  const filtered = useMemo(() => {
    return links.filter((l) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        l.code.toLowerCase().includes(q) ||
        l.name?.toLowerCase().includes(q) ||
        l.vacancy?.title?.toLowerCase().includes(q) ||
        l.vacancy?.country?.name?.toLowerCase().includes(q);
      const matchCountry =
        !filterCountry || l.vacancy?.country?.id === filterCountry;
      return matchSearch && matchCountry;
    });
  }, [links, searchQuery, filterCountry]);

  const linkGroups = useMemo(() => {
    const groups: LinkGroup[] = [];
    const grouped = new Map<string, VacancyLink[]>();
    const standalone: VacancyLink[] = [];

    for (const link of filtered) {
      if (link.groupId) {
        const arr = grouped.get(link.groupId) || [];
        arr.push(link);
        grouped.set(link.groupId, arr);
      } else {
        standalone.push(link);
      }
    }

    // Guruhli linklar
    grouped.forEach((platformLinks, gid) => {
      const sorted = platformLinks.sort((a, b) =>
        (a.platform || '').localeCompare(b.platform || ''),
      );
      groups.push({
        groupId: gid,
        mainLink: sorted[0],
        platformLinks: sorted,
        totalViews: sorted.reduce((s, l) => s + (l.totalViews || 0), 0),
        totalSubmissions: sorted.reduce(
          (s, l) => s + (l.totalSubmissions || 0),
          0,
        ),
      });
    });

    // Yakka linklar
    for (const link of standalone) {
      groups.push({
        groupId: null,
        mainLink: link,
        platformLinks: [link],
        totalViews: link.totalViews || 0,
        totalSubmissions: link.totalSubmissions || 0,
      });
    }

    // Sanaga qarab tartiblash
    groups.sort(
      (a, b) =>
        new Date(b.mainLink.createdAt).getTime() -
        new Date(a.mainLink.createdAt).getTime(),
    );
    return groups;
  }, [filtered]);

  const totalActive = links.filter((l) => l.isActive).length;
  const totalViews = links.reduce((s, l) => s + (l.totalViews || 0), 0);
  const totalSubmissions = links.reduce(
    (s, l) => s + (l.totalSubmissions || 0),
    0,
  );

  const platformStats = useMemo(() => {
    const map = new Map<
      string,
      { views: number; submissions: number; count: number }
    >();
    for (const link of links) {
      if (link.platform) {
        const prev = map.get(link.platform) || {
          views: 0,
          submissions: 0,
          count: 0,
        };
        prev.views += link.totalViews || 0;
        prev.submissions += link.totalSubmissions || 0;
        prev.count += 1;
        map.set(link.platform, prev);
      }
    }
    return PLATFORMS.map((p) => ({
      ...p,
      stats: map.get(p.id) || null,
    })).filter((p) => p.stats !== null) as ((typeof PLATFORMS)[number] & {
      stats: { views: number; submissions: number; count: number };
    })[];
  }, [links]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 overflow-x-hidden">
      {toast && (
        <div
          className={`fixed top-6 right-6 z-[99999] px-5 py-3 rounded-xl shadow-2xl border text-sm font-medium flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-[var(--success-soft)] border-[var(--success)]/40 text-[var(--econ-positive)]'
              : 'bg-[var(--error-soft)] border-[var(--error)]/40 text-[var(--econ-negative)]'
          }`}
        >
          {toast.type === 'ok' ? (
            <Check className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          {toast.msg}
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            {t('rop_links_title')}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {t('rop_links_subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={openExistingModal}>
            <LinkIcon className="h-4 w-4 mr-2" />
            {t('rop_links_add_existing')}
          </Button>
          <Button onClick={openNewModal}>
            <Plus className="h-4 w-4 mr-2" />
            {t('rop_links_add_new')}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          {
            label: t('rop_links_total'),
            value: links.length,
            icon: LinkIcon,
            color: 'text-[var(--accent-primary)]',
          },
          {
            label: t('rop_links_active'),
            value: totalActive,
            icon: ToggleRight,
            color: 'text-[var(--econ-positive)]',
          },
          {
            label: t('rop_links_views'),
            value: totalViews,
            icon: Eye,
            color: 'text-[var(--accent-primary)]',
          },
          {
            label: t('rop_links_apps'),
            value: totalSubmissions,
            icon: Users,
            color: 'text-[var(--warning)]',
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4 flex items-center justify-between"
          >
            <div>
              <p className="text-xs text-[var(--text-muted)]">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </div>
            <s.icon className={`h-8 w-8 ${s.color} opacity-30`} />
          </div>
        ))}
      </div>
      {platformStats.length > 0 && (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="h-4 w-4 text-[var(--text-dim)]" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('rop_links_platform_stats')}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {platformStats.map((p) => {
              const totalPlatformAll =
                platformStats.reduce((s, x) => s + x.stats.submissions, 0) || 1;
              const pct = Math.round(
                (p.stats.submissions / totalPlatformAll) * 100,
              );
              return (
                <div
                  key={p.id}
                  className={`relative overflow-hidden rounded-xl border border-[var(--border-primary)] p-3.5 ${p.bg}`}
                >
                  <div
                    className="absolute bottom-0 left-0 h-1 rounded-b-xl opacity-60"
                    style={{
                      width: `${pct}%`,
                      background: 'currentColor',
                    }}
                  />
                  <div className="flex items-center gap-2 mb-2.5">
                    <span className={p.color}>{p.icon}</span>
                    <span className={`text-xs font-semibold ${p.color}`}>
                      {p.label}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] text-[var(--text-dim)]">
                        {t('rop_links_platform_links')}
                      </span>
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {p.stats.count}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Eye className="h-3 w-3 text-[var(--text-dim)]" />
                        <span className="text-[10px] text-[var(--text-dim)]">
                          {t('rop_links_platform_views')}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[var(--text-primary)]">
                        {p.stats.views}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <Users className="h-3 w-3 text-[var(--text-dim)]" />
                        <span className="text-[10px] text-[var(--text-dim)]">
                          {t('rop_links_platform_apps')}
                        </span>
                      </div>
                      <span
                        className={`text-xs font-bold ${p.stats.submissions > 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--text-dim)]'}`}
                      >
                        {p.stats.submissions}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-[var(--border-primary)]">
                      <span className="text-[10px] text-[var(--text-dim)]">
                        {t('rop_links_platform_share')}
                      </span>
                      <span className={`text-xs font-bold ${p.color}`}>
                        {pct}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="bg-[var(--accent-muted)] rounded-xl p-4 border border-[var(--accent-primary)]/40">
        <div className="flex items-start gap-3">
          <LinkIcon className="h-5 w-5 text-[var(--accent-primary)] mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm font-medium text-[var(--accent-primary)]">
              {t('rop_links_info_title')}
            </p>
            <p className="text-xs text-[var(--accent-primary)] mt-1">
              {t('rop_links_info_desc')}
            </p>
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('rop_links_search_ph')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
            title="Qidiruv"
          />
        </div>
        <div className="relative" ref={countryDropRef}>
          <button
            onClick={() => setCountryDropOpen((p) => !p)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm min-w-[180px] justify-between"
            title="Davlat filtri"
          >
            <span className="flex items-center gap-2 text-[var(--text-primary)]">
              {filterCountry ? (
                <>
                  <FlagImg
                    name={countries.find((c) => c.id === filterCountry)?.name}
                    code={countries.find((c) => c.id === filterCountry)?.code}
                    size={16}
                  />
                  {countries.find((c) => c.id === filterCountry)?.name}
                </>
              ) : (
                <>
                  <Globe className="h-4 w-4 text-[var(--text-dim)]" />
                  {t('rop_links_all_countries')}
                </>
              )}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--text-dim)] transition-transform ${countryDropOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {countryDropOpen && (
            <div className="absolute top-full mt-1 left-0 w-[220px] bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-[9999] max-h-[280px] overflow-y-auto py-1">
              <button
                onClick={() => {
                  setFilterCountry('');
                  setCountryDropOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${!filterCountry ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]' : 'text-[var(--text-primary)]'}`}
              >
                <Globe className="h-4 w-4 text-[var(--text-dim)]" />
                {t('rop_links_all_countries')}
                {!filterCountry && (
                  <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                )}
              </button>
              {countries.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setFilterCountry(c.id);
                    setCountryDropOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${filterCountry === c.id ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]' : 'text-[var(--text-primary)]'}`}
                >
                  <FlagImg name={c.name} code={c.code} size={16} />
                  {c.name}
                  {filterCountry === c.id && (
                    <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={fetchData}
          className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition"
          title={t('rop_links_refresh')}
          aria-label={t('rop_links_refresh')}
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-surface)]">
                {[
                  t('rop_links_col_num'),
                  t('rop_links_col_vacancy'),
                  t('rop_links_col_country'),
                  t('rop_links_col_link'),
                  t('rop_links_col_views'),
                  t('rop_links_col_apps'),
                  t('rop_links_col_status'),
                  t('rop_links_col_date'),
                  t('rop_links_col_actions'),
                ].map((h, i) => (
                  <th
                    key={h}
                    className={`text-xs font-medium text-[var(--text-muted)] px-5 py-3.5 ${i === 8 ? 'text-right' : i >= 4 && i <= 7 ? 'text-center' : 'text-left'}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {linkGroups.map((group, idx) => {
                const link = group.mainLink;
                const hasMultiple = group.platformLinks.length > 1;
                const isExpanded = group.groupId
                  ? expandedGroups.has(group.groupId)
                  : false;
                const toggleExpand = () => {
                  if (!group.groupId) return;
                  setExpandedGroups((prev) => {
                    const next = new Set(prev);
                    if (next.has(group.groupId!)) next.delete(group.groupId!);
                    else next.add(group.groupId!);
                    return next;
                  });
                };

                return (
                  <React.Fragment key={group.groupId || link.id}>
                    <tr className="hover:bg-[var(--bg-surface)]/50 transition-colors">
                      <td className="px-5 py-4">
                        <span className="text-xs text-[var(--text-dim)] font-mono">
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                            <Briefcase className="h-4 w-4 text-[var(--accent-primary)]" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)] leading-tight">
                              {link.vacancy?.title || t('rop_links_unknown')}
                            </p>
                            {link.name && (
                              <p className="text-xs text-[var(--text-dim)] mt-0.5">
                                {link.name}
                              </p>
                            )}
                            {hasMultiple && (
                              <div className="flex items-center gap-1 mt-1">
                                {group.platformLinks.map((pl) => {
                                  const pi = getPlatformInfo(pl.platform);
                                  return (
                                    <span
                                      key={pl.id}
                                      className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded ${pi.bg} ${pi.color}`}
                                      title={pi.label}
                                    >
                                      {pi.iconSm}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            {!hasMultiple && link.platform && (
                              <span
                                className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded mt-1 ${getPlatformInfo(link.platform).bg} ${getPlatformInfo(link.platform).color}`}
                              >
                                {getPlatformInfo(link.platform).iconSm}
                                <span>
                                  {getPlatformInfo(link.platform).label}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <FlagImg
                            name={link.vacancy?.country?.name}
                            code={link.vacancy?.country?.code}
                            size={18}
                          />
                          <span className="text-sm text-[var(--text-muted)]">
                            {link.vacancy?.country?.name || '—'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        {hasMultiple ? (
                          <button
                            onClick={toggleExpand}
                            className="flex items-center gap-1.5 text-xs text-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition"
                          >
                            <ChevronRight
                              className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                            />
                            {group.platformLinks.length} ta link
                          </button>
                        ) : (
                          <div className="flex items-center gap-2">
                            <code className="text-xs bg-[var(--bg-surface)] border border-[var(--border-primary)] px-2.5 py-1 rounded-lg font-mono text-[var(--accent-primary)]">
                              {link.code}
                            </code>
                            <button
                              onClick={() => copyToClipboard(link)}
                              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                              title="Nusxa olish"
                              aria-label="Nusxalash"
                            >
                              {copiedId === link.id ? (
                                <Check className="h-3.5 w-3.5 text-[var(--econ-positive)]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 text-sm">
                          <Eye className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                          <span className="text-[var(--text-muted)] font-medium">
                            {group.totalViews}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`text-sm font-bold ${group.totalSubmissions > 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--text-dim)]'}`}
                        >
                          {group.totalSubmissions}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <button
                          onClick={() => handleToggle(link.id)}
                          disabled={toggling === link.id}
                          className="inline-flex items-center gap-1.5 transition"
                          title={link.isActive ? "O'chirish" : 'Yoqish'}
                        >
                          {toggling === link.id ? (
                            <RefreshCw className="h-4 w-4 animate-spin text-[var(--text-dim)]" />
                          ) : link.isActive ? (
                            <ToggleRight className="h-5 w-5 text-[var(--econ-positive)]" />
                          ) : (
                            <ToggleLeft className="h-5 w-5 text-[var(--text-dim)]" />
                          )}
                          <span
                            className={`text-xs font-medium ${link.isActive ? 'text-[var(--econ-positive)]' : 'text-[var(--text-dim)]'}`}
                          >
                            {link.isActive ? t('rop_links_status_active') : t('rop_links_status_inactive')}
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-4 text-center">
                        <span className="text-xs text-[var(--text-dim)]">
                          {formatDate(link.createdAt)}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1">
                          {!hasMultiple && (
                            <>
                              <button
                                onClick={() => copyToClipboard(link)}
                                className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                                title="Link nusxalash"
                                aria-label="Nusxalash"
                              >
                                <Copy className="h-4 w-4" />
                              </button>
                              <a
                                href={`${getBaseUrl()}/apply/${link.code}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-positive)] hover:bg-[var(--success-soft)] transition"
                                title="Linkni ochish"
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </>
                          )}
                          {hasMultiple && (
                            <button
                              onClick={toggleExpand}
                              className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                              title={isExpanded ? t('rop_links_collapse') : t('rop_links_expand')}
                              aria-label={isExpanded ? t('rop_links_collapse') : t('rop_links_expand')}
                            >
                              <ChevronRight
                                className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                              />
                            </button>
                          )}
                          <button
                            onClick={() => setDeleteId(link.id)}
                            className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition"
                            title="O'chirish"
                            aria-label="O'chirish"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    {hasMultiple &&
                      isExpanded &&
                      group.platformLinks.map((pl) => {
                        const pi = getPlatformInfo(pl.platform);
                        return (
                          <tr key={pl.id} className="bg-[var(--bg-surface)]/30">
                            <td className="px-5 py-2.5"></td>
                            <td className="px-5 py-2.5">
                              <div className="flex items-center gap-2 pl-6">
                                <span className={`${pi.color}`}>{pi.icon}</span>
                                <span className="text-xs font-medium text-[var(--text-muted)]">
                                  {pi.label}
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-2.5"></td>
                            <td className="px-5 py-2.5">
                              <div className="flex items-center gap-2">
                                <code className="text-xs bg-[var(--bg-surface)] border border-[var(--border-primary)] px-2 py-0.5 rounded-lg font-mono text-[var(--accent-primary)]">
                                  {pl.code}
                                </code>
                                <button
                                  onClick={() => copyToClipboard(pl)}
                                  className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                                  title="Nusxa olish"
                                  aria-label="Nusxalash"
                                >
                                  {copiedId === pl.id ? (
                                    <Check className="h-3 w-3 text-[var(--econ-positive)]" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="px-5 py-2.5 text-center">
                              <span className="text-xs text-[var(--text-dim)]">
                                {pl.totalViews || 0}
                              </span>
                            </td>
                            <td className="px-5 py-2.5 text-center">
                              <span
                                className={`text-xs font-bold ${(pl.totalSubmissions || 0) > 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--text-dim)]'}`}
                              >
                                {pl.totalSubmissions || 0}
                              </span>
                            </td>
                            <td className="px-5 py-2.5 text-center">
                              <button
                                onClick={() => handleToggle(pl.id)}
                                disabled={toggling === pl.id}
                                className="inline-flex items-center gap-1 transition"
                                aria-label={
                                  pl.isActive ? t('rop_links_toggle_off') : t('rop_links_toggle_on')
                                }
                              >
                                {pl.isActive ? (
                                  <ToggleRight className="h-4 w-4 text-[var(--econ-positive)]" />
                                ) : (
                                  <ToggleLeft className="h-4 w-4 text-[var(--text-dim)]" />
                                )}
                              </button>
                            </td>
                            <td className="px-5 py-2.5"></td>
                            <td className="px-5 py-2.5">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => copyToClipboard(pl)}
                                  className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                                  title="Nusxalash"
                                  aria-label="Nusxalash"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </button>
                                <a
                                  href={`${getBaseUrl()}/apply/${pl.code}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-positive)] hover:bg-[var(--success-soft)] transition"
                                  title="Ochish"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                                <button
                                  onClick={() => setDeleteId(pl.id)}
                                  className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition"
                                  title="O'chirish"
                                  aria-label="O'chirish"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                  </React.Fragment>
                );
              })}
              {linkGroups.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="h-16 w-16 rounded-2xl bg-[var(--bg-surface)] flex items-center justify-center">
                        <LinkIcon className="h-8 w-8 text-[var(--text-dim)]" />
                      </div>
                      <div>
                        <p className="text-[var(--text-muted)] font-medium">
                          {links.length === 0
                            ? t('rop_links_not_found')
                            : "Filtrlarga mos link yo'q"}
                        </p>
                        <p className="text-xs text-[var(--text-dim)] mt-1">
                          {links.length === 0
                            ? t('rop_links_empty_hint')
                            : t('rop_links_filter_change')}
                        </p>
                      </div>
                      {links.length === 0 && (
                        <Button size="sm" onClick={openNewModal}>
                          <Plus className="h-4 w-4 mr-1.5" />
                          {t('rop_links_add_new')}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={
          modalMode === 'new'
            ? t('rop_links_new_vac_modal_title')
            : modalMode === 'global'
              ? t('rop_links_global_modal_title')
              : t('rop_links_existing_modal_title')
        }
      >
        <div className="space-y-1 overflow-hidden">
          <div className="flex rounded-xl bg-[var(--bg-surface)] p-1 mb-4">
            <button
              onClick={() => setModalMode('new')}
              className={`flex-1 py-2 px-2 rounded-lg text-sm font-medium transition ${
                modalMode === 'new'
                  ? 'bg-[var(--accent-muted)] text-white shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Plus className="h-3.5 w-3.5 inline mr-1" />
              {t('rop_links_modal_tab_new')}
            </button>
            <button
              onClick={() => setModalMode('existing')}
              className={`flex-1 py-2 px-2 rounded-lg text-sm font-medium transition ${
                modalMode === 'existing'
                  ? 'bg-[var(--accent-muted)] text-white shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LinkIcon className="h-3.5 w-3.5 inline mr-1" />
              {t('rop_links_modal_tab_existing')}
            </button>
            <button
              onClick={() => {
                setModalMode('global');
                const bolgariya = countries.find((c) =>
                  c.name.toLowerCase().includes('bolgar'),
                );
                setGlobalForm({
                  countryId: bolgariya?.id || '',
                  linkName: 'Global Link',
                  jobs: GLOBAL_JOBS,
                  newJob: '',
                  salaryFrom: '',
                  salaryTo: '',
                  currency: 'EUR',
                  platforms: [],
                });
              }}
              className={`flex-1 py-2 px-2 rounded-lg text-sm font-medium transition ${
                modalMode === 'global'
                  ? 'bg-[var(--success-soft)] text-white shadow'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Globe className="h-3.5 w-3.5 inline mr-1" />
              {t('rop_links_modal_tab_global')}
            </button>
          </div>
          {modalMode === 'new' && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto overflow-x-hidden pr-1">
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Davlat *
                </label>
                <div className="relative" ref={modalCountryRef}>
                  <button
                    type="button"
                    onClick={() => setModalCountryOpen((p) => !p)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm"
                    title="Davlat tanlang"
                  >
                    <span className="flex items-center gap-2 text-[var(--text-primary)]">
                      {selectedCountry ? (
                        <>
                          <FlagImg
                            name={selectedCountry.name}
                            code={selectedCountry.code}
                            size={18}
                          />
                          {selectedCountry.name}
                        </>
                      ) : (
                        <span className="text-[var(--text-dim)]">
                          {t('rop_links_field_country_select')}
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--text-dim)] transition-transform ${modalCountryOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {modalCountryOpen && (
                    <div className="absolute top-full mt-1 left-0 w-full bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-[9999] max-h-[200px] overflow-y-auto py-1">
                      {countries.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setNewVacForm((p) => ({
                              ...p,
                              countryId: c.id,
                              jobId: '',
                            }));
                            setModalCountryOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${
                            newVacForm.countryId === c.id
                              ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <FlagImg name={c.name} code={c.code} size={16} />
                          {c.name}
                          {newVacForm.countryId === c.id && (
                            <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                          )}
                        </button>
                      ))}
                      {countries.length === 0 && (
                        <p className="px-4 py-2 text-xs text-[var(--text-dim)]">
                          {t('rop_links_field_country_none')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Ish turi *
                </label>
                <select
                  value={newVacForm.jobId}
                  onChange={(e) =>
                    setNewVacForm((p) => ({
                      ...p,
                      jobId: e.target.value,
                      title: e.target.value
                        ? jobsForCountry.find((j) => j.id === e.target.value)
                            ?.title || p.title
                        : p.title,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                  disabled={!newVacForm.countryId}
                  title="Ish turi tanlang"
                >
                  <option value="">
                    {newVacForm.countryId
                      ? t('rop_links_field_job_select')
                      : t('rop_links_field_job_country_first')}
                  </option>
                  {jobsForCountry.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Vakansiya nomi *
                </label>
                <input
                  type="text"
                  value={newVacForm.title}
                  onChange={(e) =>
                    setNewVacForm((p) => ({ ...p, title: e.target.value }))
                  }
                  placeholder="masalan: Payvandchi (Welder)"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  title="Vakansiya nomi"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  <DollarSign className="h-3.5 w-3.5 inline mr-1" />
                  Oylik (ixtiyoriy)
                </label>
                <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
                  <select
                    value={newVacForm.currency}
                    onChange={(e) =>
                      setNewVacForm((p) => ({ ...p, currency: e.target.value }))
                    }
                    className="w-[72px] px-2 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                    title="Valyuta"
                  >
                    <option value="EUR">EUR</option>
                    <option value="$">USD</option>
                    <option value="£">GBP</option>
                    <option value="¥">JPY</option>
                    <option value="₽">RUB</option>
                  </select>
                  <input
                    type="number"
                    value={newVacForm.salaryFrom}
                    onChange={(e) =>
                      setNewVacForm((p) => ({
                        ...p,
                        salaryFrom: e.target.value,
                      }))
                    }
                    placeholder="dan"
                    className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                    title="Oylik dan"
                  />
                  <span className="text-[var(--text-dim)] text-sm text-center">
                    –
                  </span>
                  <input
                    type="number"
                    value={newVacForm.salaryTo}
                    onChange={(e) =>
                      setNewVacForm((p) => ({ ...p, salaryTo: e.target.value }))
                    }
                    placeholder="gacha"
                    className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                    title="Oylik gacha"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Talablar (ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={newVacForm.requirements}
                  onChange={(e) =>
                    setNewVacForm((p) => ({
                      ...p,
                      requirements: e.target.value,
                    }))
                  }
                  placeholder="masalan: 2 yil tajriba, MIG/MAG..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  title="Talablar"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  <FileText className="h-3.5 w-3.5 inline mr-1" />
                  Tavsif (ixtiyoriy)
                </label>
                <textarea
                  value={newVacForm.description}
                  onChange={(e) =>
                    setNewVacForm((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Vakansiya haqida qo'shimcha ma'lumot..."
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)] resize-none"
                  title="Tavsif"
                />
              </div>
              <div className="border-t border-[var(--border-primary)] pt-3">
                <p className="text-xs font-medium text-[var(--text-muted)] mb-3 flex items-center gap-1.5">
                  <LinkIcon className="h-3.5 w-3.5" />
                  {t('rop_links_link_settings')}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  {t('rop_links_field_link_name')}
                </label>
                <input
                  type="text"
                  value={newVacForm.linkName}
                  onChange={(e) =>
                    setNewVacForm((p) => ({ ...p, linkName: e.target.value }))
                  }
                  placeholder="masalan: Telegram reklama..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  title="Link nomi"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  📢 Platformalar (ixtiyoriy)
                </label>
                <p className="text-xs text-[var(--text-dim)] mb-2">
                  {t('rop_links_field_platforms_hint')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((pl) => {
                    const sel = newVacForm.platforms.includes(pl.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          setNewVacForm((p) => ({
                            ...p,
                            platforms: sel
                              ? p.platforms.filter((x) => x !== pl.id)
                              : [...p.platforms, pl.id],
                          }))
                        }
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                          sel
                            ? `${pl.bg} border-current ${pl.color}`
                            : 'border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-muted)]'
                        }`}
                      >
                        <span className={sel ? pl.color : ''}>{pl.icon}</span>
                        {pl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              {newVacForm.countryId && newVacForm.title && (
                <div className="bg-[var(--bg-surface)] rounded-xl p-3 border border-[var(--border-primary)]">
                  <p className="text-xs text-[var(--text-dim)] mb-1.5">
                    Yaratiladi:
                  </p>
                  <div className="flex items-center gap-2">
                    <FlagImg
                      name={selectedCountry?.name}
                      code={selectedCountry?.code}
                      size={20}
                    />
                    <div>
                      <p className="text-sm font-medium text-[var(--text-primary)]">
                        {newVacForm.title}
                      </p>
                      {(newVacForm.salaryFrom || newVacForm.salaryTo) && (
                        <p className="text-xs text-[var(--econ-positive)]">
                          {newVacForm.currency}
                          {newVacForm.salaryFrom || '?'} –{' '}
                          {newVacForm.salaryTo || '?'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-primary)]">
                <Button variant="outline" onClick={() => setShowModal(false)}>
                  {t('rop_links_cancel')}
                </Button>
                <Button
                  onClick={handleCreateNewVacancyAndLink}
                  disabled={
                    isSubmitting ||
                    !newVacForm.countryId ||
                    !newVacForm.title.trim()
                  }
                >
                  {isSubmitting ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  Yaratish
                </Button>
              </div>
            </div>
          )}
          {modalMode === 'existing' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Vakansiya *
                </label>
                <select
                  value={existForm.vacancyId}
                  onChange={(e) =>
                    setExistForm((p) => ({ ...p, vacancyId: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                  title="Vakansiya tanlang"
                >
                  <option value="">{t('rop_links_field_vacancy')}</option>
                  {activeVacancies.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.title} — {v.country?.name || 'Nomalum'}
                    </option>
                  ))}
                </select>
                {activeVacancies.length === 0 && (
                  <p className="text-xs text-[var(--warning)] mt-1.5 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {t('rop_links_no_vacancies')}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  {t('rop_links_field_link_name')}
                </label>
                <input
                  type="text"
                  value={existForm.linkName}
                  onChange={(e) =>
                    setExistForm((p) => ({ ...p, linkName: e.target.value }))
                  }
                  placeholder="masalan: Telegram reklama..."
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  title="Link nomi"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  📢 Platformalar (ixtiyoriy)
                </label>
                <p className="text-xs text-[var(--text-dim)] mb-2">
                  {t('rop_links_field_platforms_hint')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((pl) => {
                    const sel = existForm.platforms.includes(pl.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          setExistForm((p) => ({
                            ...p,
                            platforms: sel
                              ? p.platforms.filter((x) => x !== pl.id)
                              : [...p.platforms, pl.id],
                          }))
                        }
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                          sel
                            ? `${pl.bg} border-current ${pl.color}`
                            : 'border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-muted)]'
                        }`}
                      >
                        <span className={sel ? pl.color : ''}>{pl.icon}</span>
                        {pl.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Muddati (ixtiyoriy)
                </label>
                <input
                  type="date"
                  value={existForm.expiresAt}
                  onChange={(e) =>
                    setExistForm((p) => ({ ...p, expiresAt: e.target.value }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                  title="Link muddati"
                />
              </div>
              {existForm.vacancyId &&
                (() => {
                  const sel = vacancies.find(
                    (v) => v.id === existForm.vacancyId,
                  );
                  if (!sel) return null;
                  return (
                    <div className="bg-[var(--bg-surface)] rounded-xl p-3 border border-[var(--border-primary)]">
                      <p className="text-xs text-[var(--text-dim)] mb-1">
                        {t('rop_links_selected_vacancy')}
                      </p>
                      <div className="flex items-center gap-2">
                        <FlagImg
                          name={sel.country?.name}
                          code={sel.country?.code}
                          size={18}
                        />
                        <span className="text-sm font-medium text-[var(--text-primary)]">
                          {sel.title}
                        </span>
                      </div>
                    </div>
                  );
                })()}

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-primary)]">
                <Button variant="outline" onClick={() => setShowModal(false)}>
                  {t('rop_links_cancel')}
                </Button>
                <Button
                  onClick={handleLinkExisting}
                  disabled={isSubmitting || !existForm.vacancyId}
                >
                  {isSubmitting ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <LinkIcon className="h-4 w-4 mr-2" />
                  )}
                  {t('rop_links_create_btn')}
                </Button>
              </div>
            </div>
          )}
          {modalMode === 'global' && (
            <div className="space-y-4 max-h-[60vh] overflow-y-auto overflow-x-hidden pr-1">
              <div className="bg-[var(--success-soft)] rounded-xl p-3 border border-[var(--success)]/40 flex items-start gap-2.5">
                <Globe className="h-4 w-4 text-[var(--econ-positive)] mt-0.5 flex-shrink-0" />
                <p className="text-xs text-[var(--econ-positive)]">
                  Global link — bitta link orqali ariza beruvchi o&apos;zi ish
                  turini tanlaydi. Ariza sahifasida ish tanlash qo&apos;shiladi.
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Davlat *
                </label>
                <div className="relative" ref={modalCountryRef}>
                  <button
                    type="button"
                    onClick={() => setModalCountryOpen((p) => !p)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm"
                  >
                    <span className="flex items-center gap-2 text-[var(--text-primary)]">
                      {globalForm.countryId ? (
                        (() => {
                          const c = countries.find(
                            (x) => x.id === globalForm.countryId,
                          );
                          return (
                            <>
                              <FlagImg
                                name={c?.name}
                                code={c?.code}
                                size={18}
                              />
                              {c?.name}
                            </>
                          );
                        })()
                      ) : (
                        <span className="text-[var(--text-dim)]">
                          {t('rop_links_field_country_select')}
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--text-dim)] transition-transform ${modalCountryOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {modalCountryOpen && (
                    <div className="absolute top-full mt-1 left-0 w-full bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-[9999] max-h-[200px] overflow-y-auto py-1">
                      {countries.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => {
                            setGlobalForm((p) => ({ ...p, countryId: c.id }));
                            setModalCountryOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${
                            globalForm.countryId === c.id
                              ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <FlagImg name={c.name} code={c.code} size={16} />
                          {c.name}
                          {globalForm.countryId === c.id && (
                            <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  {t('rop_links_field_link_name')}
                </label>
                <input
                  type="text"
                  value={globalForm.linkName}
                  onChange={(e) =>
                    setGlobalForm((p) => ({ ...p, linkName: e.target.value }))
                  }
                  placeholder="Global Link"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  Oylik maosh oralig&apos;i
                </label>
                <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
                  <select
                    value={globalForm.currency}
                    onChange={(e) =>
                      setGlobalForm((p) => ({ ...p, currency: e.target.value }))
                    }
                    className="w-[72px] px-2 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                  >
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="GBP">GBP</option>
                    <option value="PLN">PLN</option>
                    <option value="CZK">CZK</option>
                  </select>
                  <input
                    type="number"
                    value={globalForm.salaryFrom}
                    onChange={(e) =>
                      setGlobalForm((p) => ({
                        ...p,
                        salaryFrom: e.target.value,
                      }))
                    }
                    placeholder="dan"
                    min={0}
                    className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  />
                  <span className="text-[var(--text-dim)] text-sm text-center">
                    —
                  </span>
                  <input
                    type="number"
                    value={globalForm.salaryTo}
                    onChange={(e) =>
                      setGlobalForm((p) => ({ ...p, salaryTo: e.target.value }))
                    }
                    placeholder="gacha"
                    min={0}
                    className="w-full min-w-0 px-3 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">
                  Ish turlari ({globalForm.jobs.length} ta)
                </label>
                <div className="space-y-1.5 mb-3 max-h-[200px] overflow-y-auto overflow-x-hidden pr-1">
                  {globalForm.jobs.map((job, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between bg-[var(--bg-surface)] px-3 py-2 rounded-lg border border-[var(--border-primary)] min-w-0"
                    >
                      <span className="text-sm text-[var(--text-primary)] flex items-center gap-2 min-w-0 overflow-hidden">
                        <span className="w-5 h-5 rounded-full bg-[var(--success-soft)] text-[var(--econ-positive)] text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                          {i + 1}
                        </span>
                        <span className="truncate">{job}</span>
                      </span>
                      <button
                        onClick={() =>
                          setGlobalForm((p) => ({
                            ...p,
                            jobs: p.jobs.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="p-1 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition flex-shrink-0 ml-2"
                        aria-label="O'chirish"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 min-w-0">
                  <input
                    type="text"
                    value={globalForm.newJob}
                    onChange={(e) =>
                      setGlobalForm((p) => ({ ...p, newJob: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && globalForm.newJob.trim()) {
                        setGlobalForm((p) => ({
                          ...p,
                          jobs: [...p.jobs, p.newJob.trim()],
                          newJob: '',
                        }));
                      }
                    }}
                    placeholder="Yangi ish turi..."
                    className="min-w-0 flex-1 px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm placeholder:text-[var(--text-dim)]"
                  />
                  <button
                    onClick={() => {
                      if (globalForm.newJob.trim()) {
                        setGlobalForm((p) => ({
                          ...p,
                          jobs: [...p.jobs, p.newJob.trim()],
                          newJob: '',
                        }));
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-[var(--success-soft)] hover:bg-[var(--success-soft)] text-white text-sm font-medium transition flex-shrink-0"
                    aria-label="Qo'shish"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                  📢 Platformalar (ixtiyoriy)
                </label>
                <p className="text-xs text-[var(--text-dim)] mb-2">
                  {t('rop_links_field_platforms_hint')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((pl) => {
                    const sel = globalForm.platforms.includes(pl.id);
                    return (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          setGlobalForm((p) => ({
                            ...p,
                            platforms: sel
                              ? p.platforms.filter((x) => x !== pl.id)
                              : [...p.platforms, pl.id],
                          }))
                        }
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
                          sel
                            ? `${pl.bg} border-current ${pl.color}`
                            : 'border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-muted)]'
                        }`}
                      >
                        <span className={sel ? pl.color : ''}>{pl.icon}</span>
                        {pl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--border-primary)]">
                <Button variant="outline" onClick={() => setShowModal(false)}>
                  {t('rop_links_cancel')}
                </Button>
                <Button
                  onClick={handleCreateGlobalLink}
                  disabled={isSubmitting || !globalForm.countryId}
                  className="bg-[var(--success-soft)] hover:bg-[var(--success-soft)]"
                >
                  {isSubmitting ? (
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Globe className="h-4 w-4 mr-2" />
                  )}
                  {t('rop_links_global_btn')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Linkni o'chirish"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 bg-[var(--error-soft)] rounded-xl p-4 border border-[var(--error)]/40">
            <AlertCircle className="h-5 w-5 text-[var(--econ-negative)] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm text-[var(--econ-negative)] font-medium">Diqqat!</p>
              <p className="text-xs text-[var(--econ-negative)] mt-1">
                Bu linkni o&apos;chirganingizda, u orqali ariza topshirish
                imkonsiz bo&apos;ladi.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              {t('rop_links_cancel')}
            </Button>
            <Button
              onClick={handleDelete}
              className="bg-[var(--error-soft)] hover:bg-[var(--error-soft)] text-white"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              O&apos;chirish
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showResultModal}
        onClose={() => setShowResultModal(false)}
        title="✅ Linklar yaratildi!"
        maxWidth="lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-muted)]">
            {createdLinks.length > 1
              ? `${createdLinks.length} ta platform link yaratildi. Har birini nusxalab kerakli platformaga joylashtiring:`
              : 'Link yaratildi. Nusxalab kerakli joyga joylashtiring:'}
          </p>

          <div className="space-y-2">
            {createdLinks.map((cl, i) => {
              const pi = getPlatformInfo(cl.platform);
              const isCopied = resultCopiedIdx === i;
              return (
                <div
                  key={i}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${pi.bg} border-[var(--border-primary)]`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex-shrink-0 ${pi.color}`}>{pi.icon}</div>
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${pi.color}`}>
                        {pi.label}
                      </p>
                      <p className="text-xs text-[var(--text-dim)] truncate mt-0.5">
                        {cl.fullUrl}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(cl.fullUrl);
                        setResultCopiedIdx(i);
                        setTimeout(() => setResultCopiedIdx(null), 2000);
                      } catch {
                        /* fallback */
                      }
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition flex-shrink-0 ${
                      isCopied
                        ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--accent-primary)] border border-[var(--border-primary)]'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {t('rop_links_result_copied')}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {t('rop_links_result_copy')}
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <Button onClick={() => setShowResultModal(false)}>{t('rop_links_close')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
