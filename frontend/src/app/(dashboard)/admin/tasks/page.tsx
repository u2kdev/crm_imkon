'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { Button, Modal } from '@/components/ui';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { TableSkeleton } from '@/components/ui/Skeleton';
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
} from 'lucide-react';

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
    color: 'text-blue-400',
    bg: 'bg-blue-500/15',
    icon: AlertCircle,
  },
  task_in_progress: {
    label: 'Jarayonda',
    color: 'text-amber-400',
    bg: 'bg-amber-500/15',
    icon: Loader2,
  },
  task_done: {
    label: 'Bajarilgan',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15',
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
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('access_token') ||
          document.cookie
            .split('; ')
            .find((c) => c.startsWith('access_token='))
            ?.split('=')[1]
        : null;

    if (!token) return;

    const wsUrl =
      process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') ||
      'http://localhost:3000';

    // Small delay to survive React StrictMode double-mount in dev
    const timerId = setTimeout(() => {
      if (cancelled) return;

      const socket = io(wsUrl, {
        auth: { token },
        transports: ['polling', 'websocket'],
        reconnectionAttempts: 5,
        reconnectionDelay: 3000,
      });

      socket.on('connect', () => {
        // connected
      });

      socket.on('new-task', (task: Task) => {
        setTasks((prev) => {
          // Avoid duplicates
          if (prev.some((t) => t.id === task.id)) return prev;
          return [task, ...prev];
        });
        success("Yangi task qo'shildi!");
      });

      socket.on('connect_error', (err) => {
        console.warn('[WS] Connection error:', err.message);
      });

      socket.on('disconnect', () => {
        // disconnected
      });

      socketRef.current = socket;
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timerId);
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'Tasklar' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-pink-500/[0.04] to-rose-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-rose-500/[0.03] to-pink-500/[0.01]" />
        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-pink-500 to-rose-600 flex items-center justify-center shadow-lg shadow-pink-500/20 ring-2 ring-pink-500/10">
                <ClipboardList className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Tasklar
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  ROPlarga vazifalar berish va kuzatish
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={fetchTasks}
                className="h-8 text-xs border-[var(--border-primary)]"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
              <Button
                onClick={() => setShowCreateModal(true)}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Yangi task
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {[
          {
            label: 'Jami',
            value: tasks.length,
            icon: ClipboardList,
            color: 'text-violet-400',
            bg: 'bg-violet-500/15',
          },
          {
            label: 'Yangi',
            value: newCount,
            icon: AlertCircle,
            color: 'text-blue-400',
            bg: 'bg-blue-500/15',
          },
          {
            label: 'Jarayonda',
            value: progressCount,
            icon: Loader2,
            color: 'text-amber-400',
            bg: 'bg-amber-500/15',
          },
          {
            label: 'Bajarilgan',
            value: doneCount,
            icon: CheckCircle2,
            color: 'text-emerald-400',
            bg: 'bg-emerald-500/15',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[var(--bg-card)] rounded-xl p-3.5 border border-[var(--border-primary)]"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
                {stat.label}
              </span>
              <div className={`p-1.5 rounded-lg ${stat.bg}`}>
                <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
              </div>
            </div>
            <p className={`text-2xl font-semibold mt-1.5 ${stat.color}`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Qidirish..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40"
          />
        </div>
        <div className="flex gap-1.5 bg-[var(--bg-card)] p-1 rounded-lg border border-[var(--border-primary)]">
          {[
            { key: 'all', label: 'Barchasi' },
            { key: 'task', label: 'Yangi' },
            { key: 'task_in_progress', label: 'Jarayonda' },
            { key: 'task_done', label: 'Bajarilgan' },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilterStatus(f.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                filterStatus === f.key
                  ? 'bg-pink-500/20 text-pink-400'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <TableSkeleton rows={5} columns={6} />
      ) : filteredTasks.length === 0 ? (
        <div className="text-center py-16 bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
          <ClipboardList className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
          <p className="text-[var(--text-muted)]">
            {searchQuery || filterStatus !== 'all'
              ? 'Natija topilmadi'
              : 'Hali tasklar mavjud emas'}
          </p>
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-primary)]">
                {[
                  'Task',
                  'ROP',
                  'Davlat / Kasb',
                  'Ishchilar',
                  'Holat',
                  'Sana',
                ].map((h) => (
                  <th
                    key={h}
                    className="text-left px-4 py-3 text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider"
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
                    className="border-b border-[var(--border-primary)] last:border-0 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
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
                        <div className="w-7 h-7 rounded-full bg-pink-500/15 flex items-center justify-center">
                          <User className="h-3.5 w-3.5 text-pink-400" />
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
                        <span className="text-xs text-[var(--text-dim)]">
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {meta?.workerCount ? (
                        <div className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                          <span className="text-sm text-[var(--text-secondary)] font-medium">
                            {meta.workerCount}
                          </span>
                          {meta?.salary && (
                            <span className="text-[11px] text-emerald-400 ml-1">
                              ${meta.salary}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-dim)]">
                          —
                        </span>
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
      )}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          resetForm();
        }}
        title="Yangi task yaratish"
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
                className="w-full pl-10 pr-8 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-pink-500/40 appearance-none"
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
                className="w-full flex items-center gap-2.5 pl-3 pr-8 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-pink-500/40 text-left"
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
                      ? 'text-[var(--text-primary)]'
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
                <div className="absolute z-50 mt-1 w-full max-h-52 overflow-y-auto rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      handleCountrySelect('');
                      setCountryDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-[var(--bg-hover)] transition-colors ${
                      !createForm.countryName
                        ? 'bg-pink-500/10 text-pink-400 font-medium'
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
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-[var(--bg-hover)] transition-colors ${
                          createForm.countryName === c.name
                            ? 'bg-pink-500/10 text-pink-400 font-medium'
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
                className="w-full px-3 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40"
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
                className="w-full px-3 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40"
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
              className="w-full px-3 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40"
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
              className="w-full px-3 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40"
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
              className="w-full px-3 py-2.5 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40 resize-none"
            />
          </div>
          {(createForm.countryName ||
            createForm.jobType ||
            createForm.workerCount) && (
            <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-dim)] mb-2">
                Ko&apos;rib chiqish
              </p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {createForm.countryName && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs font-medium">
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
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-500/10 text-blue-400 text-xs font-medium">
                    <Briefcase className="h-3 w-3" />
                    {createForm.jobType}
                  </span>
                )}
                {createForm.workerCount && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-500/10 text-violet-400 text-xs font-medium">
                    <Users className="h-3 w-3" />
                    {createForm.workerCount} kishi
                  </span>
                )}
                {createForm.salary && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10 text-amber-400 text-xs font-medium">
                    <DollarSign className="h-3 w-3" />
                    {createForm.salary}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setShowCreateModal(false);
                resetForm();
              }}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1 bg-pink-600 hover:bg-pink-700 text-white"
              onClick={handleCreateTask}
              disabled={
                isSubmitting || !createForm.recipientId || !createForm.title
              }
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Yaratilmoqda...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-1.5" />
                  Yaratish
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        title="Task tafsilotlari"
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-[var(--bg-surface)]">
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
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                    <FlagImage
                      iso={getIsoCode(
                        selectedTask.metadata.countryName,
                        selectedTask.metadata.countryCode,
                      )}
                      size={20}
                    />
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">
                        Davlat
                      </p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {selectedTask.metadata.countryName}
                      </p>
                    </div>
                  </div>
                )}
                {selectedTask.metadata.jobType && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                    <Briefcase className="h-4 w-4 text-blue-400" />
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">
                        Kasb
                      </p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {selectedTask.metadata.jobType}
                      </p>
                    </div>
                  </div>
                )}
                {selectedTask.metadata.workerCount && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                    <Users className="h-4 w-4 text-violet-400" />
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">
                        Ishchi soni
                      </p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        {selectedTask.metadata.workerCount} kishi
                      </p>
                    </div>
                  </div>
                )}
                {selectedTask.metadata.salary && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                    <DollarSign className="h-4 w-4 text-emerald-400" />
                    <div>
                      <p className="text-[10px] text-[var(--text-dim)] uppercase">
                        Oylik
                      </p>
                      <p className="text-xs font-semibold text-[var(--text-primary)]">
                        ${selectedTask.metadata.salary}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-primary)]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-pink-500/15 flex items-center justify-center">
                  <User className="h-3.5 w-3.5 text-pink-400" />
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
