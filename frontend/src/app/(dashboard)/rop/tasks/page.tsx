'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { ropApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button, LoadingSpinner, Modal, SegmentedControl } from '@/components/ui';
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
import { useSocket } from '@/contexts/SocketContext';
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
    bg: 'bg-[var(--accent-muted)]',
    text: 'text-[var(--accent-primary)]',
    icon: AlertCircle,
  },
  task_in_progress: {
    label: 'Jarayonda',
    bg: 'bg-[var(--warning-soft)]',
    text: 'text-[var(--warning)]',
    icon: Clock,
  },
  task_done: {
    label: 'Bajarildi',
    bg: 'bg-[var(--success-soft)]',
    text: 'text-[var(--success)]',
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


type FilterKey = 'all' | 'task' | 'task_in_progress' | 'task_done';

export default function RopTasksPage() {
  const { success, error: toastError } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('all');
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

  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewTask = (task: Task) => {
      setTasks((prev) => {
        if (prev.some((t) => t.id === task.id)) return prev;
        return [task, ...prev];
      });
      success("Yangi task keldi!");
    };

    socket.on('new-task', handleNewTask);

    return () => {
      socket.off('new-task', handleNewTask);
    };
  }, [socket, isConnected]);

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

  const statTiles: Array<{
    key: FilterKey;
    label: string;
    value: number;
    icon: React.ElementType;
    tone: 'accent' | 'neutral' | 'warning' | 'positive';
  }> = [
    { key: 'all', label: 'Jami', value: tasks.length, icon: ClipboardList, tone: 'neutral' },
    { key: 'task', label: 'Yangi', value: newCount, icon: AlertCircle, tone: 'accent' },
    { key: 'task_in_progress', label: 'Jarayonda', value: inProgressCount, icon: Clock, tone: 'warning' },
    { key: 'task_done', label: 'Bajarilgan', value: doneCount, icon: CheckCircle2, tone: 'positive' },
  ];

  const toneStyles: Record<string, { fg: string; bg: string }> = {
    accent: { fg: 'text-[var(--accent-primary)]', bg: 'bg-[var(--accent-muted)]' },
    neutral: { fg: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-surface)]' },
    warning: { fg: 'text-[var(--warning)]', bg: 'bg-[var(--warning-soft)]' },
    positive: { fg: 'text-[var(--success)]', bg: 'bg-[var(--success-soft)]' },
  };

  const metaChip =
    'inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] text-[11px] font-medium';

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: 'ROP', href: '/rop' }, { label: 'Tasklar' }]} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Tasklar
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            Admin tomonidan tayinlangan vazifalar
          </p>
        </div>
        <Button
          variant="outline"
          onClick={fetchTasks}
          className="h-9 min-h-[36px] px-3 text-xs"
          aria-label="Yangilash"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Status filter tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {statTiles.map((stat) => {
          const tone = toneStyles[stat.tone];
          const active = filter === stat.key;
          return (
            <button
              key={stat.key}
              onClick={() => setFilter(stat.key)}
              aria-pressed={active}
              className={`rounded-2xl border p-3.5 text-left transition-colors ${
                active
                  ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)]'
                  : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)]'
              }`}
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
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
        <input
          type="text"
          placeholder="Qidirish..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="input w-full pl-10 pr-4"
        />
      </div>

      {/* Task list */}
      <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-card)]">
          <h2 className="text-[13px] sm:text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-[var(--text-muted)]" />
            {filter === 'all' ? 'Barcha tasklar' : statusMap[filter]?.label || 'Tasklar'}
            <span className="text-xs text-[var(--text-dim)] font-normal tabular-nums">
              ({filteredTasks.length})
            </span>
          </h2>
        </div>

        {isLoading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[68px] w-full rounded-xl" />
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
              <ClipboardList className="h-5 w-5" />
            </span>
            <p className="text-[13.5px] font-medium text-[var(--text-secondary)]">
              {filter === 'all' ? 'Hali tasklar mavjud emas' : "Bu kategoriyada tasklar yo'q"}
            </p>
            {searchQuery && (
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                Qidiruv so&apos;zini o&apos;zgartirib ko&apos;ring
              </p>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-card)]">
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
                  className="w-full flex items-start gap-3.5 px-4 py-3.5 sm:px-5 hover:bg-[var(--bg-hover)] active:bg-[var(--bg-hover)] transition-colors text-left"
                >
                  <div className={`w-10 h-10 rounded-xl ${cfg.bg} flex items-center justify-center flex-shrink-0`}>
                    <StatusIcon className={`h-5 w-5 ${cfg.text}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {task.title}
                      </p>
                      <span className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold ${cfg.bg} ${cfg.text}`}>
                        {cfg.label}
                      </span>
                    </div>
                    {task.message && task.message.trim() !== '' && (
                      <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">
                        {task.message}
                      </p>
                    )}
                    {hasVacancyInfo && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {meta?.countryName && (
                          <span className={metaChip}>
                            {iso ? <FlagImage iso={iso} size={14} /> : <Globe className="h-3 w-3" />}
                            {meta.countryName}
                          </span>
                        )}
                        {meta?.jobType && (
                          <span className={metaChip}>
                            <Briefcase className="h-3 w-3" />
                            {meta.jobType}
                          </span>
                        )}
                        {meta?.workerCount && (
                          <span className={metaChip}>
                            <Users className="h-3 w-3" />
                            {meta.workerCount} kishi
                          </span>
                        )}
                        {meta?.salary && (
                          <span className={metaChip}>
                            <DollarSign className="h-3 w-3" />
                            ${meta.salary}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="hidden sm:block text-right flex-shrink-0">
                    <p className="text-[11px] text-[var(--text-dim)]">
                      {formatDate(task.createdAt)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-[var(--text-tertiary)] flex-shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Detail modal (bottom sheet on mobile, dialog on desktop) */}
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
                    <Target className={`h-5 w-5 ${cfg.text}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {selectedTask.title}
                    </h3>
                    <p className="text-xs text-[var(--text-dim)] mt-1">
                      {formatDate(selectedTask.createdAt)}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold ${cfg.bg} ${cfg.text}`}>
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
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                        {iso ? <FlagImage iso={iso} size={22} /> : <Globe className="h-5 w-5 text-[var(--text-secondary)]" />}
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Davlat</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{meta.countryName}</p>
                        </div>
                      </div>
                    )}
                    {meta.jobType && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                        <Briefcase className="h-4 w-4 text-[var(--text-secondary)]" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Kasb</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{meta.jobType}</p>
                        </div>
                      </div>
                    )}
                    {meta.workerCount && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                        <Users className="h-4 w-4 text-[var(--text-secondary)]" />
                        <div className="min-w-0">
                          <p className="text-[10px] text-[var(--text-dim)] uppercase">Ishchi soni</p>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">{meta.workerCount} kishi</p>
                        </div>
                      </div>
                    )}
                    {meta.salary && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-card)]">
                        <DollarSign className="h-4 w-4 text-[var(--econ-positive)]" />
                        <div className="min-w-0">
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
                    className="w-full flex items-center gap-3 p-4 rounded-xl bg-[var(--warning-soft)] hover:bg-[var(--warning-soft)]/70 transition-colors text-left disabled:opacity-60"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[var(--warning)]/15 flex items-center justify-center">
                      <Play className="h-5 w-5 text-[var(--warning)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--warning)]">Jarayonga olish</p>
                      <p className="text-xs text-[var(--text-dim)]">Taskni bajarishni boshlash</p>
                    </div>
                    {isUpdating ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--warning)]/60 ml-auto" />
                    )}
                  </button>
                )}
                {(selectedTask.category === 'task' || selectedTask.category === 'task_in_progress') && (
                  <button
                    onClick={() => handleStatusUpdate(selectedTask.id, 'done')}
                    disabled={isUpdating}
                    className="w-full flex items-center gap-3 p-4 rounded-xl bg-[var(--success-soft)] hover:bg-[var(--success-soft)]/70 transition-colors text-left disabled:opacity-60"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[var(--success)]/15 flex items-center justify-center">
                      <Check className="h-5 w-5 text-[var(--success)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--success)]">Bajarildi</p>
                      <p className="text-xs text-[var(--text-dim)]">Taskni yakunlangan deb belgilash</p>
                    </div>
                    {isUpdating ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-[var(--success)]/60 ml-auto" />
                    )}
                  </button>
                )}
                {selectedTask.category === 'task_done' && (
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--success-soft)]">
                    <CheckCircle2 className="h-5 w-5 text-[var(--success)]" />
                    <p className="text-sm font-medium text-[var(--success)]">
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
