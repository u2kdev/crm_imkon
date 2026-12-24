'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Button, Modal } from '@/components/ui';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import {
  ClipboardList,
  Plus,
  Search,
  RefreshCw,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Target,
  Globe,
  Briefcase,
  Users,
  DollarSign,
  MapPin,
  FileText,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useSocket } from '@/contexts/SocketContext';

// TYPES

interface ROP {
  id: string;
  fullName: string;
  email: string;
}

interface Country {
  id: string;
  name: string;
  code?: string;
  flagUrl?: string;
}

interface Task {
  id: string;
  title: string;
  message: string;
  category: string;
  type: string;
  userId: string;
  recipientId?: string;
  recipientName?: string;
  recipient?: { fullName: string };
  user?: { fullName: string; firstName?: string; lastName?: string };
  metadata?: {
    countryName?: string;
    countryCode?: string;
    jobType?: string;
    workerCount?: number;
    salary?: string;
    requiredCount?: number;
  };
  createdAt: string;
  updatedAt: string;
}

// CONSTANTS

const STATUS_MAP: Record<
  string,
  { label: string; color: string; bg: string; icon: typeof Clock }
> = {
  task: {
    label: 'Yangi',
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
    icon: AlertCircle,
  },
  task_in_progress: {
    label: 'Jarayonda',
    color: 'text-[var(--warning)]',
    bg: 'bg-[var(--warning-soft)]',
    icon: Loader2,
  },
  task_done: {
    label: 'Bajarilgan',
    color: 'text-[var(--success)]',
    bg: 'bg-[var(--success-soft)]',
    icon: CheckCircle2,
  },
};

const COUNTRY_TO_ISO: Record<string, string> = {
  // Alpha-3 → Alpha-2
  uzb: 'uz',
  rus: 'ru',
  kor: 'kr',
  jpn: 'jp',
  deu: 'de',
  tur: 'tr',
  usa: 'us',
  can: 'ca',
  pol: 'pl',
  cze: 'cz',
  fin: 'fi',
  lva: 'lv',
  ltu: 'lt',
  hun: 'hu',
  rou: 'ro',
  ita: 'it',
  esp: 'es',
  fra: 'fr',
  gbr: 'gb',
  are: 'ae',
  sau: 'sa',
  chn: 'cn',
  kaz: 'kz',
  mys: 'my',
  aus: 'au',
  idn: 'id',
  tha: 'th',
  prt: 'pt',
  nld: 'nl',
  bel: 'be',
  swe: 'se',
  nor: 'no',
  dnk: 'dk',
  aut: 'at',
  che: 'ch',
  geo: 'ge',
  ukr: 'ua',
  tjk: 'tj',
  kgz: 'kg',
  tkm: 'tm',
  hrv: 'hr',
  srb: 'rs',
  bgr: 'bg',
  svk: 'sk',
  svn: 'si',
  est: 'ee',
  nzl: 'nz',
  isr: 'il',
  blr: 'by',
  mda: 'md',
  arm: 'am',
  aze: 'az',
  irq: 'iq',
  irn: 'ir',
  qat: 'qa',
  kwt: 'kw',
  omn: 'om',
  bhr: 'bh',
  sgp: 'sg',
  mlt: 'mt',
  cyp: 'cy',
  irl: 'ie',
  lux: 'lu',
  mng: 'mn',
  mongolia: 'mn',
  mongoliya: 'mn',
  // Name → Alpha-2 (Uzbek + English)
  uzbekistan: 'uz',
  "o'zbekiston": 'uz',
  russia: 'ru',
  rossiya: 'ru',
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
  italy: 'it',
  italiya: 'it',
  spain: 'es',
  france: 'fr',
  uk: 'gb',
  'united kingdom': 'gb',
  uae: 'ae',
  'united arab emirates': 'ae',
  saudi: 'sa',
  'saudi arabia': 'sa',
  china: 'cn',
  xitoy: 'cn',
  kazakhstan: 'kz',
  "qozog'iston": 'kz',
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
  georgia: 'ge',
  gruziya: 'ge',
  ukraine: 'ua',
  tajikistan: 'tj',
  tojikiston: 'tj',
  kyrgyzstan: 'kg',
  turkmenistan: 'tm',
  croatia: 'hr',
  serbia: 'rs',
  bulgaria: 'bg',
  slovakia: 'sk',
  slovenia: 'si',
  estonia: 'ee',
  'new zealand': 'nz',
};

function getIsoCode(name?: string | null, code?: string): string | null {
  if (code && code.length === 2) return code.toLowerCase();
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

function FlagImage({
  iso,
  flagUrl,
  size = 20,
}: {
  iso?: string | null;
  flagUrl?: string;
  size?: number;
}) {
  if (!iso)
    return (
      <Globe
        className="flex-shrink-0 text-[var(--text-dim)]"
        style={{ width: size, height: size }}
      />
    );
  return <FlagIcon code={iso} size={size} />;
}

// MAIN PAGE

export default function AdminTasksPage() {
  const { success, error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [rops, setRops] = useState<ROP[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Create modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    recipientId: '',
    title: '',
    message: '',
    countryName: '',
    countryCode: '',
    countryFlagUrl: '',
    jobType: '',
    workerCount: '',
    salary: '',
  });
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const countryDropdownRef = useRef<HTMLDivElement>(null);

  // Detail modal
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Close country dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        countryDropdownRef.current &&
        !countryDropdownRef.current.contains(e.target as Node)
      ) {
        setCountryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminApi.getTasks();
      setTasks(res.data || []);
    } catch {
      toastError('Tasklarni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [toastError]);

  const fetchRops = useCallback(async () => {
    try {
      const res = await adminApi.getRops();
      const list = res.data?.data || res.data || [];
      setRops(
        list.map((r: any) => ({
          id: r.id,
          fullName:
            r.fullName ||
            `${r.firstName || ''} ${r.lastName || ''}`.trim() ||
            r.email,
          email: r.email,
        })),
      );
    } catch {
      // silently fail
    }
  }, []);

  const fetchCountries = useCallback(async () => {
    try {
      const res = await adminApi.getCountries();
      setCountries(res.data || []);
    } catch {
      // silently fail
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchRops();
    fetchCountries();
  }, [fetchTasks, fetchRops, fetchCountries]);

  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewTask = (task: Task) => {
      setTasks((prev) => {
        // Avoid duplicates
        if (prev.some((t) => t.id === task.id)) return prev;
        return [task, ...prev];
      });
      success("Yangi task qo'shildi!");
    };

    socket.on('new-task', handleNewTask);

    return () => {
      socket.off('new-task', handleNewTask);
    };
  }, [socket, isConnected]);

  const resetForm = () => {
    setCreateForm({
      recipientId: '',
      title: '',
      message: '',
      countryName: '',
      countryCode: '',
      countryFlagUrl: '',
      jobType: '',
      workerCount: '',
      salary: '',
    });
    setCountryDropdownOpen(false);
  };

  const handleCreateTask = async () => {
    if (!createForm.recipientId || !createForm.title) {
      toastError("ROP va sarlavha to'ldirilishi shart");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        ropId: createForm.recipientId,
        title: createForm.title,
        message: createForm.message || '',
      };
      if (createForm.countryName) payload.countryName = createForm.countryName;
      if (createForm.countryCode) payload.countryCode = createForm.countryCode;
      if (createForm.jobType) payload.jobType = createForm.jobType;
      if (createForm.workerCount)
        payload.workerCount = parseInt(createForm.workerCount);
      if (createForm.salary) payload.salary = createForm.salary;

      await adminApi.createTask(payload);
      success('Task muvaffaqiyatli yaratildi');
      setShowCreateModal(false);
      resetForm();
      fetchTasks();
    } catch (err: any) {
      console.error('Task yaratishda xatolik:', err?.response?.data || err);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Task yaratishda xatolik';
      toastError(typeof msg === 'string' ? msg : 'Task yaratishda xatolik');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCountrySelect = (countryId: string) => {
    const country = countries.find((c) => c.id === countryId);
    if (country) {
      setCreateForm({
        ...createForm,
        countryName: country.name,
        countryCode: country.code || '',
        countryFlagUrl: country.flagUrl || '',
      });
    } else {
      setCreateForm({
        ...createForm,
        countryName: '',
        countryCode: '',
        countryFlagUrl: '',
      });
    }
  };

  const filteredTasks = tasks.filter((task) => {
    const matchesSearch =
      !searchQuery ||
      task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (task.message || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus =
      filterStatus === 'all' || task.category === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const newCount = tasks.filter((t) => t.category === 'task').length;
  const progressCount = tasks.filter(
    (t) => t.category === 'task_in_progress',
  ).length;
  const doneCount = tasks.filter((t) => t.category === 'task_done').length;

  const getRopName = (task: Task) =>
    task.user?.fullName ||
    (task.user
      ? `${task.user.firstName || ''} ${task.user.lastName || ''}`.trim()
      : '') ||
    task.recipient?.fullName ||
    task.recipientName ||
    '—';

  const toneStyles: Record<string, { fg: string; bg: string }> = {
    accent: { fg: 'text-[var(--accent-primary)]', bg: 'bg-[var(--accent-muted)]' },
    neutral: { fg: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-surface)]' },
    warning: { fg: 'text-[var(--warning)]', bg: 'bg-[var(--warning-soft)]' },
    positive: { fg: 'text-[var(--success)]', bg: 'bg-[var(--success-soft)]' },
  };

  const statTiles = [
    { key: 'all', label: 'Jami', value: tasks.length, icon: ClipboardList, tone: 'neutral' },
    { key: 'task', label: 'Yangi', value: newCount, icon: AlertCircle, tone: 'accent' },
    { key: 'task_in_progress', label: 'Jarayonda', value: progressCount, icon: Loader2, tone: 'warning' },
    { key: 'task_done', label: 'Bajarilgan', value: doneCount, icon: CheckCircle2, tone: 'positive' },
  ];

  const inputCls = 'input w-full';

  return (
    <div className="space-y-4">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'Tasklar' }]}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Tasklar
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            ROPlarga vazifalar berish va kuzatish
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={fetchTasks}
            className="min-h-[40px] px-3"
            aria-label="Yangilash"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setShowCreateModal(true)} className="min-h-[40px]">
            <Plus className="h-4 w-4 mr-1.5" />
            Yangi task
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {statTiles.map((stat) => {
          const tone = toneStyles[stat.tone];
          return (
            <div
              key={stat.key}
              className="bg-[var(--bg-card)] rounded-2xl p-3.5 border border-[var(--border-card)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide truncate">
                  {stat.label}
                </span>
                <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${tone.bg}`}>
                  <stat.icon className={`h-3.5 w-3.5 ${tone.fg}`} />
                </span>
              </div>
              <p className="mt-1.5 text-[22px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1 w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Qidirish..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${inputCls} pl-10 pr-4`}
          />
        </div>
        <div className="flex gap-1 bg-[var(--bg-surface)] p-1 rounded-full border border-[var(--border-primary)] overflow-x-auto max-w-full scrollbar-hide">
          {[
            { key: 'all', label: 'Barchasi' },
            { key: 'task', label: 'Yangi' },
            { key: 'task_in_progress', label: 'Jarayonda' },
            { key: 'task_done', label: 'Bajarilgan' },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilterStatus(f.key)}
              className={`flex-shrink-0 whitespace-nowrap px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                filterStatus === f.key
                  ? 'bg-[var(--bg-card)] text-[var(--accent-primary)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[64px] w-full rounded-xl" />
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 px-6 text-center rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]">
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
            <ClipboardList className="h-5 w-5" />
          </span>
          <p className="text-[13.5px] font-medium text-[var(--text-secondary)]">
            {searchQuery || filterStatus !== 'all'
              ? 'Natija topilmadi'
              : 'Hali tasklar mavjud emas'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-[var(--bg-card)] rounded-2xl border border-[var(--border-card)] overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border-card)]">
                  {['Task', 'ROP', 'Davlat / Kasb', 'Ishchilar', 'Holat', 'Sana'].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-3 text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => {
                  const status = STATUS_MAP[task.category] || STATUS_MAP.task;
                  const StatusIcon = status.icon;
                  const meta = task.metadata;
                  const iso = meta
                    ? getIsoCode(meta.countryName, meta.countryCode)
                    : null;
                  return (
                    <tr
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className="border-b border-[var(--border-card)] last:border-0 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {task.title}
                        </p>
                        {task.message && task.message.trim() !== '' && (
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                            {task.message}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[var(--bg-surface)] flex items-center justify-center">
                            <User className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          </div>
                          <span className="text-sm text-[var(--text-secondary)]">
                            {getRopName(task)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {meta?.countryName || meta?.jobType ? (
                          <div className="flex items-center gap-2">
                            {iso && <FlagImage iso={iso} size={18} />}
                            <div>
                              {meta?.countryName && (
                                <p className="text-xs font-medium text-[var(--text-primary)]">
                                  {meta.countryName}
                                </p>
                              )}
                              {meta?.jobType && (
                                <p className="text-[11px] text-[var(--text-muted)]">
                                  {meta.jobType}
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-dim)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {meta?.workerCount ? (
                          <div className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                            <span className="text-sm text-[var(--text-secondary)] font-medium tabular-nums">
                              {meta.workerCount}
                            </span>
                            {meta?.salary && (
                              <span className="text-[11px] text-[var(--econ-positive)] ml-1 tabular-nums">
                                ${meta.salary}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[var(--text-dim)]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${status.bg} ${status.color}`}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-xs text-[var(--text-muted)]">
                          {formatDate(task.createdAt)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {filteredTasks.map((task) => {
              const status = STATUS_MAP[task.category] || STATUS_MAP.task;
              const StatusIcon = status.icon;
              const meta = task.metadata;
              const iso = meta
                ? getIsoCode(meta.countryName, meta.countryCode)
                : null;
              return (
                <button
                  key={task.id}
                  onClick={() => setSelectedTask(task)}
                  className="w-full text-left rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 transition-colors active:bg-[var(--bg-hover)]"
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl ${status.bg} flex items-center justify-center flex-shrink-0`}>
                      <StatusIcon className={`h-4.5 w-4.5 ${status.color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {task.title}
                      </p>
                      {task.message && task.message.trim() !== '' && (
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                          {task.message}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${status.bg} ${status.color}`}
                        >
                          <StatusIcon className="h-2.5 w-2.5" />
                          {status.label}
                        </span>
                        {meta?.countryName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[11px] text-[var(--text-secondary)]">
                            {iso && <FlagImage iso={iso} size={12} />}
                            {meta.countryName}
                          </span>
                        )}
                        {meta?.workerCount && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[11px] text-[var(--text-secondary)]">
                            <Users className="h-3 w-3" />
                            {meta.workerCount}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <User className="h-3 w-3" />
                        <span className="truncate">{getRopName(task)}</span>
                        <span className="text-[var(--text-dim)]">·</span>
                        <span className="flex-shrink-0">{formatDate(task.createdAt)}</span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[var(--text-tertiary)] flex-shrink-0 mt-1" />
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Create modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          resetForm();
        }}
        title="Yangi task yaratish"
        size="lg"
        footer={
          <div className="flex gap-2 w-full">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setShowCreateModal(false);
                resetForm();
              }}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleCreateTask}
              disabled={isSubmitting || !createForm.recipientId || !createForm.title}
              isLoading={isSubmitting}
            >
              {!isSubmitting && <Send className="h-4 w-4 mr-1.5" />}
              {isSubmitting ? 'Yaratilmoqda...' : 'Yaratish'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              ROP tanlang *
            </label>
            <div className="relative">
              <Target className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
              <select
                title="ROP tanlang"
                value={createForm.recipientId}
                onChange={(e) =>
                  setCreateForm({ ...createForm, recipientId: e.target.value })
                }
                className={`${inputCls} pl-10 pr-8 appearance-none`}
              >
                <option value="">ROPni tanlang</option>
                {rops.map((rop) => (
                  <option key={rop.id} value={rop.id}>
                    {rop.fullName}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)] pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <Globe className="h-3.5 w-3.5 inline mr-1" />
              Davlat
            </label>
            <div className="relative" ref={countryDropdownRef}>
              <button
                type="button"
                onClick={() => setCountryDropdownOpen(!countryDropdownOpen)}
                className={`${inputCls} flex items-center gap-2.5 pl-3 pr-8 text-left`}
              >
                {createForm.countryName ? (
                  <FlagImage
                    iso={getIsoCode(
                      createForm.countryName,
                      createForm.countryCode,
                    )}
                    flagUrl={createForm.countryFlagUrl}
                    size={18}
                  />
                ) : (
                  <MapPin className="h-4 w-4 text-[var(--text-dim)] flex-shrink-0" />
                )}
                <span
                  className={
                    createForm.countryName
                      ? 'text-[var(--text-primary)] truncate'
                      : 'text-[var(--text-dim)]'
                  }
                >
                  {createForm.countryName || 'Davlatni tanlang'}
                </span>
              </button>
              <ChevronDown
                className={`absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)] pointer-events-none transition-transform ${countryDropdownOpen ? 'rotate-180' : ''}`}
              />
              {countryDropdownOpen && (
                <div className="absolute z-50 mt-1 w-full max-h-52 overflow-y-auto rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] shadow-[var(--shadow-lg)] scrollbar-thin">
                  <button
                    type="button"
                    onClick={() => {
                      handleCountrySelect('');
                      setCountryDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left hover:bg-[var(--bg-hover)] transition-colors ${
                      !createForm.countryName
                        ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] font-medium'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    <MapPin className="h-4 w-4 text-[var(--text-dim)] flex-shrink-0" />
                    Davlatni tanlang
                  </button>
                  {countries.map((c) => {
                    const iso = getIsoCode(c.name, c.code);
                    return (
                      <button
                        type="button"
                        key={c.id}
                        onClick={() => {
                          handleCountrySelect(c.id);
                          setCountryDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-left hover:bg-[var(--bg-hover)] transition-colors ${
                          createForm.countryName === c.name
                            ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] font-medium'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        <FlagImage iso={iso} flagUrl={c.flagUrl} size={18} />
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                <Briefcase className="h-3.5 w-3.5 inline mr-1" />
                Ish turi
              </label>
              <input
                type="text"
                value={createForm.jobType}
                onChange={(e) =>
                  setCreateForm({ ...createForm, jobType: e.target.value })
                }
                placeholder="Masalan: Payvandchi"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                <Users className="h-3.5 w-3.5 inline mr-1" />
                Ishchi soni
              </label>
              <input
                type="number"
                min={1}
                value={createForm.workerCount}
                onChange={(e) =>
                  setCreateForm({ ...createForm, workerCount: e.target.value })
                }
                placeholder="Masalan: 10"
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <DollarSign className="h-3.5 w-3.5 inline mr-1" />
              Oylik maosh
            </label>
            <input
              type="text"
              value={createForm.salary}
              onChange={(e) =>
                setCreateForm({ ...createForm, salary: e.target.value })
              }
              placeholder="Masalan: 1500"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Sarlavha *
            </label>
            <input
              type="text"
              value={createForm.title}
              onChange={(e) =>
                setCreateForm({ ...createForm, title: e.target.value })
              }
              placeholder="Task sarlavhasini kiriting"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              <FileText className="h-3.5 w-3.5 inline mr-1" />
              Tavsif
            </label>
            <textarea
              value={createForm.message}
              onChange={(e) =>
                setCreateForm({ ...createForm, message: e.target.value })
              }
              placeholder="Task haqida batafsil ma'lumot kiriting..."
              rows={3}
              className={`${inputCls} resize-none`}
            />
          </div>
          {(createForm.countryName ||
            createForm.jobType ||
            createForm.workerCount) && (
            <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-card)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)] mb-2">
                Ko&apos;rib chiqish
              </p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {createForm.countryName && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs font-medium border border-[var(--border-card)]">
                    <FlagImage
                      iso={getIsoCode(
                        createForm.countryName,
                        createForm.countryCode,
                      )}
                      size={14}
                    />
                    {createForm.countryName}
                  </span>
                )}
                {createForm.jobType && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs font-medium border border-[var(--border-card)]">
                    <Briefcase className="h-3 w-3" />
                    {createForm.jobType}
                  </span>
                )}
                {createForm.workerCount && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs font-medium border border-[var(--border-card)]">
                    <Users className="h-3 w-3" />
                    {createForm.workerCount} kishi
                  </span>
                )}
                {createForm.salary && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs font-medium border border-[var(--border-card)]">
                    <DollarSign className="h-3 w-3" />
                    {createForm.salary}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Detail modal */}
      <Modal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title="Task tafsilotlari"
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--bg-surface)]">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {selectedTask.title}
              </h2>
              {selectedTask.message && selectedTask.message.trim() !== '' && (
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  {selectedTask.message}
                </p>
              )}
            </div>
            {(() => {
              const st = STATUS_MAP[selectedTask.category] || STATUS_MAP.task;
              const StIcon = st.icon;
              return (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--text-dim)]">Holat:</span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full ${st.bg} ${st.color}`}
                  >
                    <StIcon className="h-3 w-3" />
                    {st.label}
                  </span>
                </div>
              );
            })()}
            {selectedTask.metadata && (
              <div className="grid grid-cols-2 gap-2">
                {selectedTask.metadata.countryName && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                    <FlagImage
                      iso={getIsoCode(
                        selectedTask.metadata.countryName,
                        selectedTask.metadata.countryCode,
                      )}
                      size={20}
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">Davlat</p>
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {selectedTask.metadata.countryName}
                      </p>
                    </div>
                  </div>
                )}
                {selectedTask.metadata.jobType && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                    <Briefcase className="h-4 w-4 text-[var(--text-secondary)]" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">Kasb</p>
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {selectedTask.metadata.jobType}
                      </p>
                    </div>
                  </div>
                )}
                {selectedTask.metadata.workerCount && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                    <Users className="h-4 w-4 text-[var(--text-secondary)]" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">Ishchi soni</p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {selectedTask.metadata.workerCount} kishi
                      </p>
                    </div>
                  </div>
                )}
                {selectedTask.metadata.salary && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                    <DollarSign className="h-4 w-4 text-[var(--econ-positive)]" />
                    <div className="min-w-0">
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">Oylik</p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        ${selectedTask.metadata.salary}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-card)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-[var(--bg-surface)] flex items-center justify-center">
                  <User className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                </div>
                <span className="text-xs text-[var(--text-secondary)]">
                  {getRopName(selectedTask)}
                </span>
              </div>
              <span className="text-[11px] text-[var(--text-dim)]">
                {formatDate(selectedTask.createdAt)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
