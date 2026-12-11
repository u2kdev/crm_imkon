'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { ropApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronRight,
  Play,
  Check,
  Briefcase,
  Target,
  MessageSquare,
  Globe,
  Users,
  DollarSign,
  RefreshCw,
  Search,
} from 'lucide-react';
interface Task {
  id: string;
  title: string;
  message: string;
  type: string;
  category: string;
  entityId?: string;
  isRead: boolean;
  metadata?: {
    countryName?: string;
    countryCode?: string;
    jobType?: string;
    workerCount?: number;
    salary?: string;
    requiredCount?: number;
  };
  createdAt: string;
}
const statusMap: Record<
  string,
  { label: string; bg: string; text: string; icon: React.ElementType }
> = {
  task: {
    label: 'Yangi',
    bg: 'bg-blue-500/15',
    text: 'text-blue-400',
    icon: AlertCircle,
  },
  task_in_progress: {
    label: 'Jarayonda',
    bg: 'bg-amber-500/15',
    text: 'text-amber-400',
    icon: Clock,
  },
  task_done: {
    label: 'Bajarildi',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    icon: CheckCircle2,
  },
};

const COUNTRY_TO_ISO: Record<string, string> = {
  // Alpha-3 → Alpha-2
  uzb: 'uz', rus: 'ru', kor: 'kr', jpn: 'jp', deu: 'de', tur: 'tr',
  usa: 'us', can: 'ca', pol: 'pl', cze: 'cz', fin: 'fi', lva: 'lv',
  ltu: 'lt', hun: 'hu', rou: 'ro', ita: 'it', esp: 'es', fra: 'fr',
  gbr: 'gb', are: 'ae', sau: 'sa', chn: 'cn', kaz: 'kz', mys: 'my',
  aus: 'au', idn: 'id', tha: 'th', prt: 'pt', nld: 'nl', bel: 'be',
  swe: 'se', nor: 'no', dnk: 'dk', aut: 'at', che: 'ch', geo: 'ge',
  ukr: 'ua', tjk: 'tj', kgz: 'kg', tkm: 'tm', hrv: 'hr', srb: 'rs',
  bgr: 'bg', svk: 'sk', svn: 'si', est: 'ee', nzl: 'nz', isr: 'il',
  blr: 'by', mda: 'md', arm: 'am', aze: 'az', irq: 'iq', irn: 'ir',
  qat: 'qa', kwt: 'kw', omn: 'om', bhr: 'bh', sgp: 'sg', mlt: 'mt',
  cyp: 'cy', irl: 'ie', lux: 'lu', mng: 'mn',
  mongolia: 'mn', mongoliya: 'mn',
  // Name → Alpha-2 (Uzbek + English)
  uzbekistan: 'uz', "o'zbekiston": 'uz',
  russia: 'ru', rossiya: 'ru',
  'south korea': 'kr', korea: 'kr', 'janubiy koreya': 'kr', koreya: 'kr',
  japan: 'jp', yaponiya: 'jp',
  germany: 'de', germaniya: 'de',
  turkey: 'tr', turkiya: 'tr',
  'united states': 'us', aqsh: 'us',
  canada: 'ca', kanada: 'ca',
  poland: 'pl', polsha: 'pl',
  czech: 'cz', 'czech republic': 'cz', czechia: 'cz', chexiya: 'cz',
  finland: 'fi', finlandiya: 'fi',
  latvia: 'lv', latviya: 'lv',
  lithuania: 'lt', litva: 'lt',
  hungary: 'hu', vengriya: 'hu',
  romania: 'ro', italy: 'it', italiya: 'it',
  spain: 'es', france: 'fr',
  uk: 'gb', 'united kingdom': 'gb',
  uae: 'ae', 'united arab emirates': 'ae',
  saudi: 'sa', 'saudi arabia': 'sa',
  china: 'cn', xitoy: 'cn',
  kazakhstan: 'kz', "qozog'iston": 'kz',
  malaysia: 'my', australia: 'au', indonesia: 'id', thailand: 'th',
  portugal: 'pt', netherlands: 'nl', belgium: 'be', sweden: 'se',
  norway: 'no', denmark: 'dk', austria: 'at', switzerland: 'ch',
  georgia: 'ge', gruziya: 'ge',
  ukraine: 'ua',
  tajikistan: 'tj', tojikiston: 'tj',
  kyrgyzstan: 'kg', turkmenistan: 'tm',
  croatia: 'hr', serbia: 'rs', bulgaria: 'bg',
  slovakia: 'sk', slovenia: 'si', estonia: 'ee',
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

import { FlagIcon } from '@/components/ui/FlagIcon';


function FlagImage({ iso, size = 20 }: { iso?: string | null; size?: number }) {
  if (!iso) return (
    <Globe
      className="flex-shrink-0 text-[var(--text-dim)]"
      style={{ width: size, height: size }}
    />
  );
  return <FlagIcon code={iso} size={size} />;
}


export default function RopTasksPage() {
  const { success, error: toastError } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'task' | 'task_in_progress' | 'task_done'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  /* Detail modal */
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await ropApi.getTasks();
      setTasks(response.data || []);
    } catch (err) {
      console.error('Tasklar yuklashda xatolik:', err);
      toastError('Tasklar yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('access_token') ||
          document.cookie.split('; ').find((c) => c.startsWith('access_token='))?.split('=')[1]
        : null;
    if (!token) return;

    const wsUrl = process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') || 'http://localhost:3000';

    const timerId = setTimeout(() => {
      if (cancelled) return;
      const socket = io(wsUrl, {
        auth: { token },
        transports: ['polling', 'websocket'],
        reconnectionAttempts: 5,
        reconnectionDelay: 3000,
      });

      socket.on('new-task', (task: Task) => {
        setTasks((prev) => {
          if (prev.some((t) => t.id === task.id)) return prev;
          return [task, ...prev];
        });
        success("Yangi task keldi!");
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

  const handleStatusUpdate = async (taskId: string, newStatus: string) => {
    setIsUpdating(true);
    try {
      await ropApi.updateTaskStatus(taskId, { status: newStatus });
      success(
        newStatus === 'in_progress'
          ? 'Task jarayonga olindi'
          : 'Task bajarildi deb belgilandi',
      );
      fetchTasks();
      setShowDetailModal(false);
    } catch {
      toastError('Status yangilashda xatolik');
    } finally {
      setIsUpdating(false);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    const matchesFilter = filter === 'all' || t.category === filter;
    const matchesSearch =
      !searchQuery ||
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.message || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.metadata?.countryName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.metadata?.jobType || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const newCount = tasks.filter((t) => t.category === 'task').length;
  const inProgressCount = tasks.filter((t) => t.category === 'task_in_progress').length;
  const doneCount = tasks.filter((t) => t.category === 'task_done').length;

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: 'ROP', href: '/rop' }, { label: 'Tasklar' }]} />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-pink-500/[0.04] to-rose-500/[0.02]" />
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
                  Admin tomonidan tayinlangan vazifalar
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {newCount > 0 && (
                <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-500/15">
                  <AlertCircle className="h-3.5 w-3.5 text-blue-400" />
                  <span className="text-xs font-semibold text-blue-400">{newCount} yangi</span>
                </span>
              )}
              <Button
                variant="outline"
                onClick={fetchTasks}
                className="h-8 text-xs border-[var(--border-primary)]"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Jami', value: tasks.length, color: 'text-violet-400', bg: 'bg-violet-500/15', icon: ClipboardList, key: 'all' as const },
          { label: 'Yangi', value: newCount, color: 'text-blue-400', bg: 'bg-blue-500/15', icon: AlertCircle, key: 'task' as const },
          { label: 'Jarayonda', value: inProgressCount, color: 'text-amber-400', bg: 'bg-amber-500/15', icon: Clock, key: 'task_in_progress' as const },
          { label: 'Bajarilgan', value: doneCount, color: 'text-emerald-400', bg: 'bg-emerald-500/15', icon: CheckCircle2, key: 'task_done' as const },
        ].map((stat) => (
          <button
            key={stat.label}
            onClick={() => setFilter(stat.key)}
            className={`bg-[var(--bg-card)] rounded-xl p-3.5 border transition-all text-left ${
              filter === stat.key
                ? 'border-pink-500/40 ring-2 ring-pink-500/20'
                : 'border-[var(--border-primary)] hover:bg-[var(--bg-hover)]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
                {stat.label}
              </span>
              <div className={`p-1.5 rounded-lg ${stat.bg}`}>
                <stat.icon className={`h-3.5 w-3.5 ${stat.color}`} />
              </div>
            </div>
            <p className={`text-2xl font-semibold mt-1.5 ${stat.color}`}>{stat.value}</p>
          </button>
        ))}
      </div>
      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
        <input
          type="text"
          placeholder="Qidirish..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-[var(--bg-input)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-pink-500/40"
        />
      </div>
      <div className="crm-card rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-[var(--border-primary)]">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[var(--text-muted)]" />
            {filter === 'all' ? 'Barcha tasklar' : statusMap[filter]?.label || 'Tasklar'}
            <span className="text-xs text-[var(--text-dim)] font-normal">({filteredTasks.length})</span>
          </h2>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16">
            <ClipboardList className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4 opacity-50" />
            <p className="text-sm text-[var(--text-muted)]">
              {filter === 'all' ? 'Hali tasklar mavjud emas' : "Bu kategoriyada tasklar yo'q"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-primary)]">
            {filteredTasks.map((task) => {
              const cfg = statusMap[task.category] || statusMap.task;
              const StatusIcon = cfg.icon;
              const meta = task.metadata;
              const hasVacancyInfo = meta && (meta.countryName || meta.jobType || meta.workerCount || meta.salary);
              const iso = meta ? getIsoCode(meta.countryName, meta.countryCode) : null;

              return (
                <button
                  key={task.id}
                  onClick={() => {
                    setSelectedTask(task);
                    setShowDetailModal(true);
                  }}
                  className="w-full flex items-start gap-4 p-5 hover:bg-[var(--bg-hover)] transition-colors text-left"
                >
                  <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center flex-shrink-0 mt-0.5`}>
                    <StatusIcon className={`h-5 w-5 ${cfg.text}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {task.title}
                      </p>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${cfg.bg} ${cfg.text}`}>
                        {cfg.label}
                      </span>
                    </div>
                    {task.message && task.message.trim() !== '' && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-1 mb-2">
                        {task.message}
                      </p>
                    )}
                    {hasVacancyInfo && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {meta?.countryName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 text-[11px] font-medium">
                            {iso ? <FlagImage iso={iso} size={14} /> : <Globe className="h-3 w-3" />}
                            {meta.countryName}
                          </span>
                        )}
                        {meta?.jobType && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 text-[11px] font-medium">
                            <Briefcase className="h-3 w-3" />
                            {meta.jobType}
                          </span>
                        )}
                        {meta?.workerCount && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/10 text-violet-400 text-[11px] font-medium">
                            <Users className="h-3 w-3" />
                            {meta.workerCount} kishi
                          </span>
                        )}
                        {meta?.salary && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 text-[11px] font-medium">
                            <DollarSign className="h-3 w-3" />
                            ${meta.salary}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-[11px] text-[var(--text-dim)]">
                      {formatDate(task.createdAt)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-dim)] flex-shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        )}
      </div>
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title="Task tafsilotlari"
      >
        {selectedTask && (() => {
          const cfg = statusMap[selectedTask.category] || statusMap.task;
          const meta = selectedTask.metadata;
          const iso = meta ? getIsoCode(meta.countryName, meta.countryCode) : null;
          return (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[var(--bg-surface)]">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center flex-shrink-0`}>
                    <Target className="h-5 w-5 text-blue-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {selectedTask.title}
                    </h3>
                    <p className="text-xs text-[var(--text-dim)] mt-1">
                      {formatDate(selectedTask.createdAt)}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold ${cfg.bg} ${cfg.text}`}>
                    {cfg.label}
                  </span>
                </div>
              </div>
              {selectedTask.message && selectedTask.message.trim() !== '' && (
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-dim)] flex items-center gap-1.5 mb-2">
                    <MessageSquare className="h-3.5 w-3.5" />
                    Vazifa tavsifi
                  </label>
                  <p className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] rounded-xl p-4">
                    {selectedTask.message}
                  </p>
                </div>
              )}
              {meta && (meta.countryName || meta.jobType || meta.workerCount || meta.salary) && (
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-dim)] flex items-center gap-1.5 mb-2">
                    <Briefcase className="h-3.5 w-3.5" />
                    Vakansiya ma&apos;lumotlari
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {meta.countryName && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                        {iso ? <FlagImage iso={iso} size={22} /> : <Globe className="h-5 w-5 text-emerald-400" />}
                        <div>
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Davlat</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">{meta.countryName}</p>
                        </div>
                      </div>
                    )}
                    {meta.jobType && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                        <Briefcase className="h-4 w-4 text-blue-400" />
                        <div>
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Kasb</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">{meta.jobType}</p>
                        </div>
                      </div>
                    )}
                    {meta.workerCount && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                        <Users className="h-4 w-4 text-violet-400" />
                        <div>
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Ishchi soni</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">{meta.workerCount} kishi</p>
                        </div>
                      </div>
                    )}
                    {meta.salary && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                        <DollarSign className="h-4 w-4 text-emerald-400" />
                        <div>
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Oylik</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">${meta.salary}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="space-y-2">
                {selectedTask.category === 'task' && (
                  <button
                    onClick={() => handleStatusUpdate(selectedTask.id, 'in_progress')}
                    disabled={isUpdating}
                    className="w-full flex items-center gap-3 p-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 transition-colors text-left"
                  >
                    <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                      <Play className="h-5 w-5 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-amber-400">Jarayonga olish</p>
                      <p className="text-xs text-[var(--text-dim)]">Taskni bajarishni boshlash</p>
                    </div>
                    {isUpdating ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-amber-400/50 ml-auto" />
                    )}
                  </button>
                )}
                {(selectedTask.category === 'task' || selectedTask.category === 'task_in_progress') && (
                  <button
                    onClick={() => handleStatusUpdate(selectedTask.id, 'done')}
                    disabled={isUpdating}
                    className="w-full flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors text-left"
                  >
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                      <Check className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-emerald-400">Bajarildi</p>
                      <p className="text-xs text-[var(--text-dim)]">Taskni yakunlangan deb belgilash</p>
                    </div>
                    {isUpdating ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-emerald-400/50 ml-auto" />
                    )}
                  </button>
                )}
                {selectedTask.category === 'task_done' && (
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10">
                    <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    <p className="text-sm font-medium text-emerald-400">
                      Bu task allaqachon bajarilgan
                    </p>
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => setShowDetailModal(false)}
              >
                Yopish
              </Button>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
