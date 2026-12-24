'use client';
import { formatLocalDate } from '@/lib/date';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { Button } from '@/components/ui';
import { ceoApi, getFileUrl } from '@/lib/api';
import { useUrlFilters, readUrlFilters } from '@/lib/use-url-filters';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import {
  Users,
  Search,
  RefreshCw,
  Eye,
  ChevronLeft,
  ChevronRight,
  FileText,
  TrendingUp,
  CheckCircle2,
  Clock,
  XOctagon,
  Download,
  Globe,
  Filter,
  ArrowUpDown,
  Loader2,
  Hash,
  Phone,
  Calendar,
  Briefcase,
  Percent,
  List,
  UserCheck,
  X,
  ChevronDown,
  Headphones,
  Shield,
} from 'lucide-react';
import { FlagIcon } from '@/components/ui/FlagIcon';

interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  phone: string;
  email?: string;
  age?: number;
  status: string;
  targetCountry?: string;
  targetJob?: string;
  paymentPercent?: number;
  vacancy?: { title: string; country?: { name: string; code?: string } };
  operator?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
    role?: string;
  };
  admin?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar?: string;
    role?: string;
  };
  createdAt: string;
}

interface StaffMember {
  id: string;
  fullName: string;
  role: string;
}
interface CountryItem {
  id: string;
  name: string;
  code: string;
}

const statusConfig: Record<
  string,
  { label: string; color: string; dot: string; bg: string }
> = {
  new: {
    label: 'Yangi',
    color: 'var(--accent-primary)',
    dot: 'bg-[var(--accent-muted)]',
    bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
  assigned_to_operator: {
    label: 'Operatorga tayinlangan',
    color: 'var(--accent-primary-hover)',
    dot: 'bg-[var(--accent-muted)]',
    bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
  assigned_to_admin: {
    label: 'Adminga tayinlangan',
    color: 'var(--accent-primary)',
    dot: 'bg-[var(--accent-muted)]',
    bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
  in_progress: {
    label: 'Jarayonda',
    color: 'var(--text-muted)',
    dot: 'bg-[var(--warning-soft)]',
    bg: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  },
  waiting_documents: {
    label: 'Hujjatlar kutilmoqda',
    color: 'var(--accent-primary)',
    dot: 'bg-[var(--accent-muted)]',
    bg: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
  success_by_operator: {
    label: 'Operator tasdiqladi',
    color: 'var(--accent-primary)',
    dot: 'bg-[var(--success-soft)]',
    bg: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
  },
  successfully: {
    label: 'Muvaffaqiyatli',
    color: 'var(--econ-positive)',
    dot: 'bg-[var(--success-soft)]',
    bg: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
  },
  reject_by_admin: {
    label: 'Admin rad etdi',
    color: 'var(--text-secondary)',
    dot: 'bg-[var(--error-soft)]',
    bg: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
  },
  blocked: {
    label: 'Bloklangan',
    color: 'var(--text-secondary)',
    dot: 'bg-[var(--bg-surface)]',
    bg: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
  },
  reprocess: {
    label: 'Qayta ishlash',
    color: 'var(--text-secondary)',
    dot: 'bg-[var(--warning-soft)]',
    bg: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  },
  no_answer: {
    label: "Javob yo'q",
    color: '#9ca3af',
    dot: 'bg-[var(--bg-elevated)]',
    bg: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
  },
};

const statusFilters = [
  { value: '', label: 'Barcha statuslar' },
  { value: 'new', label: 'Yangi' },
  { value: 'assigned_to_operator', label: 'Operatorga tayinlangan' },
  { value: 'assigned_to_admin', label: 'Adminga tayinlangan' },
  { value: 'in_progress', label: 'Jarayonda' },
  { value: 'waiting_documents', label: 'Hujjatlar kutilmoqda' },
  { value: 'success_by_operator', label: 'Operator tasdiqladi' },
  { value: 'successfully', label: 'Muvaffaqiyatli' },
  { value: 'reject_by_admin', label: 'Admin rad etdi' },
  { value: 'blocked', label: 'Bloklangan' },
  { value: 'reprocess', label: 'Qayta ishlash' },
  { value: 'no_answer', label: "Javob yo'q" },
];

const COUNTRY_TO_ISO: Record<string, string> = {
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
  netherlands: 'nl',
  belgium: 'be',
  sweden: 'se',
  norway: 'no',
  denmark: 'dk',
  austria: 'at',
  switzerland: 'ch',
  portugal: 'pt',
  greece: 'gr',
  ireland: 'ie',
  uae: 'ae',
  'united arab emirates': 'ae',
  china: 'cn',
  india: 'in',
  brazil: 'br',
  australia: 'au',
  kazakhstan: 'kz',
  kyrgyzstan: 'kg',
  tajikistan: 'tj',
  turkmenistan: 'tm',
  georgia: 'ge',
  azerbaijan: 'az',
  armenia: 'am',
  ukraine: 'ua',
  belarus: 'by',
  moldova: 'md',
  croatia: 'hr',
  serbia: 'rs',
  bulgaria: 'bg',
  'saudi arabia': 'sa',
  qatar: 'qa',
  kuwait: 'kw',
  bahrain: 'bh',
  oman: 'om',
  singapore: 'sg',
  malaysia: 'my',
  thailand: 'th',
  vietnam: 'vn',
  indonesia: 'id',
  philippines: 'ph',
  'new zealand': 'nz',
  argentina: 'ar',
  mexico: 'mx',
  colombia: 'co',
  chile: 'cl',
  peru: 'pe',
  egypt: 'eg',
  morocco: 'ma',
  nigeria: 'ng',
  'south africa': 'za',
  israel: 'il',
  jordan: 'jo',
  iraq: 'iq',
  iran: 'ir',
  pakistan: 'pk',
  bangladesh: 'bd',
  'sri lanka': 'lk',
  nepal: 'np',
  myanmar: 'mm',
  cambodia: 'kh',
  taiwan: 'tw',
  mongolia: 'mn',
  germaniya: 'de',
  koreya: 'kr',
  'janubiy koreya': 'kr',
  yaponiya: 'jp',
  polsha: 'pl',
  chexiya: 'cz',
  chekhiya: 'cz',
  turkiya: 'tr',
  finlandiya: 'fi',
  finlyandiya: 'fi',
  vengriya: 'hu',
  italiya: 'it',
  ispaniya: 'es',
  fransiya: 'fr',
  angliya: 'gb',
  niderlandiya: 'nl',
  gollandiya: 'nl',
  belgiya: 'be',
  shvetsiya: 'se',
  norvegiya: 'no',
  daniya: 'dk',
  avstriya: 'at',
  shveytsariya: 'ch',
  portugaliya: 'pt',
  gretsiya: 'gr',
  irlandiya: 'ie',
  rossiya: 'ru',
  qozogiston: 'kz',
  tojikiston: 'tj',
  turkmaniston: 'tm',
  gruziya: 'ge',
  ozarbayjon: 'az',
  armaniston: 'am',
  ukraina: 'ua',
  xitoy: 'cn',
  hindiston: 'in',
  misr: 'eg',
  "o'zbekiston": 'uz',
  kanada: 'ca',
  avstraliya: 'au',
  ruminiya: 'ro',
  xorvatiya: 'hr',
  serbiya: 'rs',
  bolgariya: 'bg',
  sloveniya: 'si',
  slovakiya: 'sk',
  estoniya: 'ee',
  latviya: 'lv',
  litva: 'lt',
  qirghiziston: 'kg',
  belarusiya: 'by',
  moldaviya: 'md',
  malayziya: 'my',
  tailand: 'th',
  vyetnam: 'vn',
  indoneziya: 'id',
  filippin: 'ph',
  singapur: 'sg',
  mongoliya: 'mn',
  mng: 'mn',
  kor: 'kr',
  jpn: 'jp',
  deu: 'de',
  pol: 'pl',
  cze: 'cz',
  svk: 'sk',
  uzb: 'uz',
  rus: 'ru',
};

function getCountryIso(name?: string | null, code?: string): string | null {
  if (code?.length === 2) return code.toLowerCase();
  if (code) {
    const iso = COUNTRY_TO_ISO[code.toLowerCase()];
    if (iso) return iso;
  }
  if (name) {
    const iso = COUNTRY_TO_ISO[name.toLowerCase()];
    if (iso) return iso;
  }
  return null;
}

/* FlagImage removed — now using FlagIcon component from flag-icons CSS */

const FILTER_STORAGE_KEY = 'ceo-leads-filters';

function saveFiltersToStorage(filters: Record<string, string>) {
  try {
    sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filters));
  } catch {}
}
function loadFiltersFromStorage(): Record<string, string> {
  // Stage 6.5: URL query has priority over the sessionStorage snapshot.
  const urlFilters = readUrlFilters([
    'search',
    'status',
    'country',
    'operator',
    'admin',
    'startDate',
    'endDate',
    'page',
    'sortField',
    'sortDir',
  ] as const);
  try {
    const saved = sessionStorage.getItem(FILTER_STORAGE_KEY);
    const stored = saved ? JSON.parse(saved) : {};
    return { ...stored, ...urlFilters };
  } catch {
    return { ...urlFilters };
  }
}
function getDisplayName(lead: Lead) {
  return (
    lead.fullName ||
    `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
    "Noma'lum"
  );
}
const roleLabels: Record<string, string> = {
  operator: 'Operator',
  admin: 'Admin',
  rop: 'ROP',
  ceo: 'CEO',
};

function LeadsPageSkeleton() {
  return (
    <div className="space-y-3 animate-fade-in">
      <Skeleton className="h-4 w-48" />
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-5"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <Skeleton className="w-11 h-11 rounded-xl" />
            <div>
              <Skeleton className="h-5 w-32 mb-2" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-10 flex-1 rounded-xl" />
        <Skeleton className="h-10 w-40 rounded-xl" />
      </div>
      <TableSkeleton rows={8} columns={9} />
    </div>
  );
}

export default function CEOLeadsPage() {
  // Restore filters from sessionStorage on mount
  const savedFilters = useMemo(() => loadFiltersFromStorage(), []);

  const [isLoading, setIsLoading] = useState(true);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [searchQuery, setSearchQuery] = useState(savedFilters.search || '');
  const [debouncedSearch, setDebouncedSearch] = useState(
    savedFilters.search || '',
  );
  const [statusFilter, setStatusFilter] = useState(savedFilters.status || '');
  const [countryFilter, setCountryFilter] = useState(
    savedFilters.country || '',
  );
  const [operatorFilter, setOperatorFilter] = useState(
    savedFilters.operator || '',
  );
  const [adminFilter, setAdminFilter] = useState(savedFilters.admin || '');
  const [startDate, setStartDate] = useState(savedFilters.startDate || '');
  const [endDate, setEndDate] = useState(savedFilters.endDate || '');
  const [page, setPage] = useState(Number(savedFilters.page) || 1);
  const [total, setTotal] = useState(0);
  const [sortField, setSortField] = useState<'date' | 'name'>(
    (savedFilters.sortField as 'date' | 'name') || 'date',
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(
    (savedFilters.sortDir as 'asc' | 'desc') || 'desc',
  );
  const [isExporting, setIsExporting] = useState(false);
  const [showFilters, setShowFilters] = useState(
    !!(
      savedFilters.operator ||
      savedFilters.admin ||
      savedFilters.country ||
      savedFilters.startDate ||
      savedFilters.endDate
    ),
  );
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [countries, setCountries] = useState<CountryItem[]>([]);
  const limit = 20;
  const toast = useToast();
  const searchRef = useRef<ReturnType<typeof setTimeout>>();

  // Persist filters to sessionStorage whenever they change
  useEffect(() => {
    saveFiltersToStorage({
      search: searchQuery,
      status: statusFilter,
      country: countryFilter,
      operator: operatorFilter,
      admin: adminFilter,
      startDate,
      endDate,
      page: String(page),
      sortField,
      sortDir,
    });
  }, [
    searchQuery,
    statusFilter,
    countryFilter,
    operatorFilter,
    adminFilter,
    startDate,
    endDate,
    page,
    sortField,
    sortDir,
  ]);

  // Stage 6.5: mirror the active filters into the URL.
  useUrlFilters({
    search: searchQuery,
    status: statusFilter,
    country: countryFilter,
    operator: operatorFilter,
    admin: adminFilter,
    startDate,
    endDate,
    page: page > 1 ? page : '',
    sortField: sortField !== 'date' ? sortField : '',
    sortDir: sortDir !== 'desc' ? sortDir : '',
  });

  useEffect(() => {
    if (searchRef.current) clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 400);
    return () => {
      if (searchRef.current) clearTimeout(searchRef.current);
    };
  }, [searchQuery]);

  useEffect(() => {
    ceoApi
      .getStaffList()
      .then((r) => setStaffList(r.data || []))
      .catch(() => {});
    ceoApi
      .getCountries()
      .then((r) => setCountries(r.data || []))
      .catch(() => {});
  }, []);

  const fetchLeads = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: any = { page, limit };
      if (statusFilter) params.status = statusFilter;
      if (debouncedSearch) params.search = debouncedSearch;
      if (operatorFilter) params.operatorId = operatorFilter;
      if (adminFilter) params.adminId = adminFilter;
      if (countryFilter) params.countryId = countryFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate + 'T23:59:59';
      const response = await ceoApi.getLeads(params);
      setLeads(response.data.data || response.data || []);
      setTotal(response.data.total || 0);
    } catch {
      toast.error('Lidlarni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [
    page,
    statusFilter,
    debouncedSearch,
    operatorFilter,
    adminFilter,
    countryFilter,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const sortedLeads = [...leads].sort((a, b) => {
    if (sortField === 'date') {
      const d =
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortDir === 'desc' ? -d : d;
    }
    const na = getDisplayName(a).toLowerCase(),
      nb = getDisplayName(b).toLowerCase();
    return sortDir === 'desc' ? nb.localeCompare(na) : na.localeCompare(nb);
  });

  const totalPages = Math.ceil(total / limit);
  const operators = staffList.filter((s) => s.role === 'operator');
  const admins = staffList.filter((s) => ['admin', 'rop'].includes(s.role));
  const activeFiltersCount = [
    statusFilter,
    operatorFilter,
    adminFilter,
    countryFilter,
    startDate,
    endDate,
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    setStatusFilter('');
    setOperatorFilter('');
    setAdminFilter('');
    setCountryFilter('');
    setStartDate('');
    setEndDate('');
    setSearchQuery('');
    setPage(1);
    try {
      sessionStorage.removeItem(FILTER_STORAGE_KEY);
    } catch {}
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const params: any = { export: 'true' };
      if (statusFilter) params.status = statusFilter;
      if (debouncedSearch) params.search = debouncedSearch;
      if (operatorFilter) params.operatorId = operatorFilter;
      if (adminFilter) params.adminId = adminFilter;
      if (countryFilter) params.countryId = countryFilter;
      const response = await ceoApi.getLeads(params);
      const allLeads: Lead[] = response.data.data || response.data || [];
      const headers = [
        '#',
        'Ism',
        'Telefon',
        'Davlat',
        'Kasb',
        'Yosh',
        "To'lov %",
        'Operator',
        'Admin',
        'Status',
        'Sana',
      ];
      const rows = allLeads.map((lead, idx) => {
        const country =
          lead.targetCountry || lead.vacancy?.country?.name || '-';
        const job = lead.targetJob || lead.vacancy?.title || '-';
        const status = statusConfig[lead.status]?.label || lead.status;
        const date = new Date(lead.createdAt).toLocaleDateString('uz-UZ');
        const opName = lead.operator
          ? `${lead.operator.firstName || ''} ${lead.operator.lastName || ''}`.trim()
          : '-';
        const adName = lead.admin
          ? `${lead.admin.firstName || ''} ${lead.admin.lastName || ''}`.trim()
          : '-';
        return [
          idx + 1,
          getDisplayName(lead),
          lead.phone || '',
          country,
          job,
          lead.age || '-',
          `${lead.paymentPercent || 0}%`,
          opName,
          adName,
          status,
          date,
        ];
      });
      let csv = '\uFEFF' + headers.join(',') + '\n';
      rows.forEach((r) => {
        csv +=
          r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',') + '\n';
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lidlar-${formatLocalDate(new Date())}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${allLeads.length} ta lid eksport qilindi`);
    } catch {
      toast.error('Eksport qilishda xatolik');
    } finally {
      setIsExporting(false);
    }
  };

  const toggleSort = (field: 'date' | 'name') => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  if (isLoading && leads.length === 0) return <LeadsPageSkeleton />;

  return (
    <div className="space-y-3 animate-fade-in">
      <Breadcrumb
        items={[{ label: 'Bosh sahifa', href: '/ceo' }, { label: 'Lidlar' }]}
      />

      {/* Header */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--success)]/[0.04] to-[var(--success)]/[0.02]" />
        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center shadow-lg ">
                <FileText className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-[var(--text-primary)] tracking-tight">
                  Lidlar boshqaruvi
                </h1>
                <p className="text-xs text-[var(--text-dim)] mt-0.5">
                  Jami {total.toLocaleString()} ta lid &middot; Konversiya:{' '}
                  {leads.length > 0
                    ? (
                        (leads.filter((l) => l.status === 'successfully')
                          .length /
                          leads.length) *
                          100 || 0
                      ).toFixed(1)
                    : 0}
                  %
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportExcel}
                disabled={isExporting}
                className="text-xs gap-1.5"
              >
                {isExporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}{' '}
                CSV
              </Button>
              <button
                onClick={fetchLeads}
                className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Search + Filter Bar */}
      <div
        className="rounded-2xl border border-[var(--border-primary)] overflow-hidden"
        style={{ background: 'var(--bg-card)' }}
      >
        {/* Top row: search + main controls */}
        <div className="p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
            <input
              type="text"
              placeholder="Ism, telefon, email bo'yicha qidirish..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 focus:border-[var(--success)]/40 transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="appearance-none pl-3 pr-8 py-2.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 cursor-pointer transition"
              >
                {statusFilters.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)] pointer-events-none" />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border transition ${showFilters || activeFiltersCount > 0 ? 'bg-[var(--success-soft)] border-[var(--success)]/40 text-[var(--econ-positive)] shadow-sm ' : 'bg-[var(--bg-surface)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'}`}
            >
              <Filter className="h-4 w-4" />
              <span className="hidden sm:inline">Filtrlar</span>
              {activeFiltersCount > 0 && (
                <span className="min-w-[20px] h-5 rounded-full bg-[var(--success-soft)] text-white text-[10px] font-bold flex items-center justify-center px-1.5">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Extended Filters */}
        {showFilters && (
          <div className="px-3 sm:px-4 pb-4 space-y-3 border-t border-[var(--border-primary)]">
            <div className="flex items-center justify-between pt-3">
              <span
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--text-dim)' }}
              >
                Kengaytirilgan filtrlar
              </span>
              {activeFiltersCount > 0 && (
                <button
                  onClick={clearAllFilters}
                  className="text-[11px] text-[var(--econ-negative)] hover:text-[var(--econ-negative)] flex items-center gap-1 transition-colors"
                >
                  <X className="h-3 w-3" /> Barchasini tozalash
                </button>
              )}
            </div>

            {/* Date range quick presets + custom */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
              <span
                className="text-[11px] font-medium shrink-0"
                style={{ color: 'var(--text-dim)' }}
              >
                <Calendar className="inline h-3 w-3 mr-1 -mt-0.5" />
                Sana:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  {
                    label: 'Bugun',
                    getRange: () => {
                      const d = formatLocalDate(new Date());
                      return [d, d];
                    },
                  },
                  {
                    label: 'Hafta',
                    getRange: () => {
                      const e = new Date();
                      const s = new Date();
                      s.setDate(e.getDate() - 7);
                      return [
                        formatLocalDate(s),
                        formatLocalDate(e),
                      ];
                    },
                  },
                  {
                    label: 'Oy',
                    getRange: () => {
                      const e = new Date();
                      const s = new Date();
                      s.setDate(e.getDate() - 30);
                      return [
                        formatLocalDate(s),
                        formatLocalDate(e),
                      ];
                    },
                  },
                  {
                    label: '3 oy',
                    getRange: () => {
                      const e = new Date();
                      const s = new Date();
                      s.setDate(e.getDate() - 90);
                      return [
                        formatLocalDate(s),
                        formatLocalDate(e),
                      ];
                    },
                  },
                ].map((preset) => {
                  const [ps, pe] = preset.getRange();
                  const isActive = startDate === ps && endDate === pe;
                  return (
                    <button
                      key={preset.label}
                      onClick={() => {
                        if (isActive) {
                          setStartDate('');
                          setEndDate('');
                        } else {
                          setStartDate(ps);
                          setEndDate(pe);
                        }
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 text-[11px] font-semibold rounded-lg transition ${isActive ? 'bg-[var(--success-soft)] text-white shadow-sm ' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'}`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <div className="flex items-center gap-1.5 ml-1">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setPage(1);
                    }}
                    className="px-2.5 py-1.5 text-[11px] bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 transition"
                  />
                  <span className="text-[10px] text-[var(--text-dim)]">—</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setPage(1);
                    }}
                    max={formatLocalDate(new Date())}
                    className="px-2.5 py-1.5 text-[11px] bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 transition"
                  />
                </div>
              </div>
            </div>

            {/* Dropdowns row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="text-[10px] font-semibold text-[var(--text-dim)] mb-1 block uppercase tracking-wider">
                  Operator
                </label>
                <select
                  value={operatorFilter}
                  onChange={(e) => {
                    setOperatorFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full appearance-none px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 cursor-pointer transition"
                >
                  <option value="">Barcha operatorlar</option>
                  {operators.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-[var(--text-dim)] mb-1 block uppercase tracking-wider">
                  Admin / ROP
                </label>
                <select
                  value={adminFilter}
                  onChange={(e) => {
                    setAdminFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full appearance-none px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 cursor-pointer transition"
                >
                  <option value="">Barcha adminlar</option>
                  {admins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fullName} ({roleLabels[a.role] || a.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-[var(--text-dim)] mb-1 block uppercase tracking-wider">
                  Davlat
                </label>
                <select
                  value={countryFilter}
                  onChange={(e) => {
                    setCountryFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full appearance-none px-3 py-2 text-sm bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 cursor-pointer transition"
                >
                  <option value="">Barcha davlatlar</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active filter tags */}
            {activeFiltersCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {statusFilter && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium ${statusConfig[statusFilter]?.bg || 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'} ring-1 ring-current/10`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${statusConfig[statusFilter]?.dot || 'bg-[var(--bg-surface)]'}`}
                    />
                    {statusConfig[statusFilter]?.label || statusFilter}
                    <button
                      onClick={() => setStatusFilter('')}
                      className="hover:opacity-70 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {operatorFilter && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40">
                    <UserCheck className="h-3 w-3" />
                    {operators.find((o) => o.id === operatorFilter)?.fullName ||
                      'Operator'}
                    <button
                      onClick={() => setOperatorFilter('')}
                      className="hover:opacity-70 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {adminFilter && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40">
                    <UserCheck className="h-3 w-3" />
                    {admins.find((a) => a.id === adminFilter)?.fullName ||
                      'Admin'}
                    <button
                      onClick={() => setAdminFilter('')}
                      className="hover:opacity-70 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {countryFilter && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--success-soft)] text-[var(--econ-positive)] ring-1 ring-[var(--success)]/40">
                    <Globe className="h-3 w-3" />
                    {countries.find((c) => c.id === countryFilter)?.name ||
                      'Davlat'}
                    <button
                      onClick={() => setCountryFilter('')}
                      className="hover:opacity-70 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                {(startDate || endDate) && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-[var(--warning-soft)] text-[var(--warning)] ring-1 ring-[var(--warning)]/40">
                    <Calendar className="h-3 w-3" />
                    {startDate && endDate
                      ? `${startDate} — ${endDate}`
                      : startDate
                        ? `${startDate} dan`
                        : `${endDate} gacha`}
                    <button
                      onClick={() => {
                        setStartDate('');
                        setEndDate('');
                      }}
                      className="hover:opacity-70 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <div
        className="rounded-xl border border-[var(--border-primary)] overflow-hidden"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="sm:hidden divide-y divide-[var(--border-primary)]">
          {sortedLeads.length === 0 ? (
            <div className="text-center py-16">
              <FileText className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-2 opacity-30" />
              <p className="text-sm text-[var(--text-dim)]">Natija topilmadi</p>
            </div>
          ) : (
            sortedLeads.map((lead) => {
              const sc = statusConfig[lead.status];
              const country = lead.targetCountry || lead.vacancy?.country?.name;
              const countryCode = lead.vacancy?.country?.code;
              const iso = getCountryIso(country, countryCode);
              return (
                <Link
                  key={lead.id}
                  href={`/ceo/leads/${lead.id}`}
                  className="block p-3 active:bg-[var(--bg-surface)]"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src="/default-avatar.svg"
                      alt=""
                      className="w-10 h-10 rounded-full flex-shrink-0 ring-1 ring-[var(--border-primary)] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {getDisplayName(lead)}
                        </p>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium flex-shrink-0 ${sc?.bg || 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${sc?.dot || 'bg-[var(--bg-surface)]'}`} />
                          {sc?.label || lead.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)] font-mono truncate">
                        {lead.phone || '-'}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-dim)]">
                        {country && (
                          <span className="inline-flex items-center gap-1">
                            {iso ? <FlagIcon code={iso} size={12} /> : <Globe className="w-3 h-3" />}
                            {country}
                          </span>
                        )}
                        <span>{new Date(lead.createdAt).toLocaleDateString('uz-UZ')}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="border-b border-[var(--border-primary)]"
                style={{ background: 'var(--bg-surface)' }}
              >
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider w-10">
                  #
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  <button
                    onClick={() => toggleSort('name')}
                    className="flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors"
                  >
                    Lid{' '}
                    {sortField === 'name' && (
                      <ArrowUpDown className="h-3 w-3" />
                    )}
                  </button>
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  Telefon
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  Davlat
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  Operator
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  Admin
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  Status
                </th>
                <th className="text-left px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                  <button
                    onClick={() => toggleSort('date')}
                    className="flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors"
                  >
                    Sana{' '}
                    {sortField === 'date' && (
                      <ArrowUpDown className="h-3 w-3" />
                    )}
                  </button>
                </th>
                <th className="text-right px-4 py-3 text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {sortedLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-16">
                    <FileText className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3 opacity-30" />
                    <p className="text-sm text-[var(--text-dim)]">
                      Natija topilmadi
                    </p>
                  </td>
                </tr>
              ) : (
                sortedLeads.map((lead, idx) => {
                  const sc = statusConfig[lead.status];
                  const country =
                    lead.targetCountry || lead.vacancy?.country?.name;
                  const countryCode = lead.vacancy?.country?.code;
                  const iso = getCountryIso(country, countryCode);
                  const opName = lead.operator
                    ? `${lead.operator.firstName || ''} ${lead.operator.lastName || ''}`.trim()
                    : null;
                  const adName = lead.admin
                    ? `${lead.admin.firstName || ''} ${lead.admin.lastName || ''}`.trim()
                    : null;
                  return (
                    <tr
                      key={lead.id}
                      className="hover:bg-[var(--bg-surface)] transition-colors group"
                    >
                      <td className="px-4 py-3 text-[var(--text-dim)] text-xs">
                        {(page - 1) * limit + idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/ceo/leads/${lead.id}`}
                          className="flex items-center gap-3 group/link"
                        >
                          {(() => {
                            return (
                              <img
                                src="/default-avatar.svg"
                                alt=""
                                className="w-9 h-9 rounded-full flex-shrink-0 ring-1 ring-[var(--border-primary)] shadow-sm object-cover"
                              />
                            );
                          })()}
                          <div>
                            <p className="text-sm font-medium text-[var(--text-primary)] group-hover/link:text-[var(--econ-positive)] transition-colors leading-tight">
                              {getDisplayName(lead)}
                            </p>
                            {lead.email && (
                              <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                                {lead.email}
                              </p>
                            )}
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-[var(--text-secondary)] font-mono">
                          {lead.phone || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {country ? (
                          <div className="flex items-center gap-1.5">
                            {iso ? (
                              <FlagIcon code={iso} size={16} />
                            ) : (
                              <Globe className="w-3.5 h-3.5 text-[var(--text-dim)] flex-shrink-0" />
                            )}
                            <span className="text-sm text-[var(--text-secondary)]">
                              {country}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--text-dim)]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {opName ? (
                          <div className="flex items-center gap-2">
                            {lead.operator?.avatar ? (
                              <img
                                src={getFileUrl(lead.operator.avatar)}
                                alt=""
                                className="w-6 h-6 rounded-full object-cover border border-[var(--border-primary)]"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display =
                                    'none';
                                  (
                                    e.target as HTMLImageElement
                                  ).nextElementSibling?.classList.remove(
                                    'hidden',
                                  );
                                }}
                              />
                            ) : null}
                            <div
                              className={`w-6 h-6 rounded-full bg-[var(--accent-muted)] border border-[var(--accent-primary)]/40 flex items-center justify-center ${lead.operator?.avatar ? 'hidden' : ''}`}
                            >
                              <Headphones className="w-3 h-3 text-[var(--accent-primary)]" />
                            </div>
                            <span className="text-sm text-[var(--text-secondary)]">
                              {opName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--text-dim)] text-xs">
                            Tayinlanmagan
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {adName ? (
                          <div className="flex items-center gap-2">
                            {lead.admin?.avatar ? (
                              <img
                                src={getFileUrl(lead.admin.avatar)}
                                alt=""
                                className="w-6 h-6 rounded-full object-cover border border-[var(--border-primary)]"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display =
                                    'none';
                                  (
                                    e.target as HTMLImageElement
                                  ).nextElementSibling?.classList.remove(
                                    'hidden',
                                  );
                                }}
                              />
                            ) : null}
                            <div
                              className={`w-6 h-6 rounded-full bg-[var(--warning-soft)] border border-[var(--warning)]/40 flex items-center justify-center ${lead.admin?.avatar ? 'hidden' : ''}`}
                            >
                              <Shield className="w-3 h-3 text-[var(--warning)]" />
                            </div>
                            <span className="text-sm text-[var(--text-secondary)]">
                              {adName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--text-dim)] text-xs">
                            Tayinlanmagan
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${sc?.bg || 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${sc?.dot || 'bg-[var(--bg-surface)]'}`}
                          />
                          {sc?.label || lead.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-[var(--text-dim)]">
                          {new Date(lead.createdAt).toLocaleDateString('uz-UZ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/ceo/leads/${lead.id}`}
                          className="w-7 h-7 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--econ-positive)] hover:border-[var(--success)]/40 hover:bg-[var(--success-soft)] transition opacity-0 group-hover:opacity-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div
            className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-primary)]"
            style={{ background: 'var(--bg-surface)' }}
          >
            <p className="text-xs text-[var(--text-dim)]">
              {(page - 1) * limit + 1}-{Math.min(page * limit, total)} / {total}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] disabled:opacity-30 disabled:pointer-events-none transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pn: number;
                if (totalPages <= 5) pn = i + 1;
                else if (page <= 3) pn = i + 1;
                else if (page >= totalPages - 2) pn = totalPages - 4 + i;
                else pn = page - 2 + i;
                return (
                  <button
                    key={pn}
                    onClick={() => setPage(pn)}
                    className={`w-8 h-8 rounded-lg text-xs font-medium transition ${page === pn ? 'bg-[var(--success-soft)] text-white shadow-md ' : 'border border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)]'}`}
                  >
                    {pn}
                  </button>
                );
              })}
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] disabled:opacity-30 disabled:pointer-events-none transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
