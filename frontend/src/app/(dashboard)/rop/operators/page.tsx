'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Modal, ConfirmModal, Input, Button } from '@/components/ui';
import TelegramInviteButton from '@/components/telegram/TelegramInviteButton';
import { ropApi } from '@/lib/api';
import {
  Search,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Phone,
  Copy,
  Headphones,
  ClipboardList,
  Bell,
  Eye,
  ChevronRight,
  ChevronLeft,
  Users,
  TrendingUp,
  Target,
  Wifi,
  WifiOff,
  Clock,
  PhoneCall,
  PhoneOff,
  Timer,
  Lock,
  Check,
  User,
  Activity,
  Calendar,
} from 'lucide-react';

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   TYPES
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
interface Operator {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone: string;
  isActive: boolean;
  isOnline?: boolean;
  isOnCall?: boolean;
  telegramLinked?: boolean;
  sipExtension?: string;
  avatar?: string;
  avatarUrl?: string;
  createdAt: string;
  lastLoginAt?: string;
  leadsCount?: number;
  total?: number;
  assigned?: number;
  success?: number;
  kpi?: number;
  todayCalls?: number;
  todayCallDuration?: number;
  lastCall?: {
    leadName?: string;
    leadPhone?: string;
    duration?: number;
    status?: string;
    createdAt?: string;
  } | null;
}

interface SipLine {
  line: string;
  extension: string;
  holder: { id: string; fullName: string; role?: string } | null;
}

function sipExtKey(raw?: string): string {
  if (!raw) return '';
  return /^\d+$/.test(raw) ? `operator${raw}` : raw.replace(/\s+/g, '');
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   HELPERS
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
function formatDurationShort(seconds: number): string {
  if (!seconds) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}s ${m}m` : `${m}m`;
}

function timeAgo(dateStr?: string): string {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Hozir';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  return `${days} kun oldin`;
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

function getAvatarUrl(op: Operator): string | null {
  const API_URL = process.env.NEXT_PUBLIC_API_URL || '';
  if (op.avatarUrl) return op.avatarUrl.startsWith('http') ? op.avatarUrl : `${API_URL}${op.avatarUrl}`;
  if (op.avatar) return op.avatar.startsWith('http') ? op.avatar : `${API_URL}${op.avatar}`;
  return null;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   MAIN PAGE
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
export default function RopOperatorsPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [search, setSearch] = useState('');
  const [filterOnline, setFilterOnline] = useState<'all' | 'online' | 'offline'>('all');

  // Calendar
  const [selectedDate, setSelectedDate] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const calRef = useRef<HTMLDivElement>(null);

  // CRUD modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedOperator, setSelectedOperator] = useState<Operator | null>(null);
  const [formData, setFormData] = useState({ fullName: '', email: '', phone: '', password: '', sipExtension: '' });
  const [sipLines, setSipLines] = useState<SipLine[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{
    fullName: string;
    email: string;
    password: string;
  } | null>(null);

  // Task modal
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskOperator, setTaskOperator] = useState<Operator | null>(null);
  const [taskForm, setTaskForm] = useState({ title: '', description: '', priority: 'medium', dueDate: '' });
  const [isTaskSubmitting, setIsTaskSubmitting] = useState(false);

  // Notification modal
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [notifOperator, setNotifOperator] = useState<Operator | null>(null);
  const [notifForm, setNotifForm] = useState({ title: '', message: '', type: 'notification' });
  const [isNotifSubmitting, setIsNotifSubmitting] = useState(false);

  /* в”Ђв”Ђв”Ђ FETCH в”Ђв”Ђв”Ђ */
  const fetchOperators = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: any = {};
      if (selectedDate) params.date = selectedDate;
      const response = await ropApi.getOperators(params);
      const raw = response.data.data || response.data;
      const normalized = (Array.isArray(raw) ? raw : []).map((op: any) => ({
        ...op,
        fullName: op.fullName || `${op.firstName || ''} ${op.lastName || ''}`.trim() || op.email,
        phone: op.phone || '',
      }));
      setOperators(normalized);
    } catch (err) {
      console.error('Operatorlarni yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    fetchOperators();
    // Auto-refresh every 30s to update isOnCall/isOnline status
    const interval = setInterval(fetchOperators, 30000);
    return () => clearInterval(interval);
  }, [fetchOperators]);

  const fetchSipLines = useCallback(async () => {
    try {
      const response = await ropApi.getSipLines();
      const raw = response.data?.data ?? response.data;
      setSipLines(Array.isArray(raw) ? raw : []);
    } catch (err) {
      console.error('SIP liniyalarni yuklashda xatolik:', err);
    }
  }, []);

  // Calendar tashqarisiga bosilganda yopish
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (calRef.current && !calRef.current.contains(e.target as Node)) {
        setShowCalendar(false);
      }
    };
    if (showCalendar) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCalendar]);

  // Calendar helper
  const getCalendarDays = () => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const startDay = firstDay === 0 ? 6 : firstDay - 1; // Monday start
    const prevMonthDays = new Date(calYear, calMonth, 0).getDate();
    const days: { day: number; current: boolean; dateStr: string }[] = [];
    // Previous month
    for (let i = startDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const pm = calMonth === 0 ? 11 : calMonth - 1;
      const py = calMonth === 0 ? calYear - 1 : calYear;
      days.push({ day: d, current: false, dateStr: `${py}-${String(pm + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
    }
    // Current month
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({ day: i, current: true, dateStr: `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}` });
    }
    // Next month fill
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const nm = calMonth === 11 ? 0 : calMonth + 1;
      const ny = calMonth === 11 ? calYear + 1 : calYear;
      days.push({ day: i, current: false, dateStr: `${ny}-${String(nm + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}` });
    }
    return days;
  };

  const MONTH_NAMES = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];
  const WEEKDAYS = ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Ya'];
  const todayStr = (() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; })();

  /* в”Ђв”Ђв”Ђ CRUD в”Ђв”Ђв”Ђ */
  const handleCreate = async () => {
    setIsSubmitting(true);
    try {
      const nameParts = formData.fullName.trim().split(/\s+/);
      await ropApi.createOperator({
        firstName: nameParts[0] || '',
        lastName: nameParts.slice(1).join(' ') || '',
        email: formData.email,
        phone: formData.phone,
        password: formData.password,
        sipExtension: formData.sipExtension || undefined,
      });
      setShowCreateModal(false);
      setCreatedCredentials({ fullName: formData.fullName, email: formData.email, password: formData.password });
      setFormData({ fullName: '', email: '', phone: '', password: '', sipExtension: '' });
      fetchOperators();
      fetchSipLines();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedOperator) return;
    setIsSubmitting(true);
    try {
      const nameParts = formData.fullName.trim().split(/\s+/);
      await ropApi.updateOperator(selectedOperator.id, {
        firstName: nameParts[0] || '',
        lastName: nameParts.slice(1).join(' ') || '',
        phone: formData.phone,
        sipExtension: formData.sipExtension || undefined,
      });
      setShowEditModal(false);
      setSelectedOperator(null);
      fetchOperators();
      fetchSipLines();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedOperator) return;
    try {
      await ropApi.deleteOperator(selectedOperator.id);
      setShowDeleteModal(false);
      setSelectedOperator(null);
      fetchOperators();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    }
  };

  const openEditModal = (op: Operator) => {
    setSelectedOperator(op);
    setFormData({
      fullName: op.fullName,
      email: op.email,
      phone: op.phone,
      password: '',
      sipExtension: sipExtKey(op.sipExtension),
    });
    setShowEditModal(true);
    fetchSipLines();
  };

  const openDeleteModal = (op: Operator) => {
    setSelectedOperator(op);
    setShowDeleteModal(true);
  };

  /* в”Ђв”Ђв”Ђ TASK / NOTIF в”Ђв”Ђв”Ђ */
  const openTaskModal = (op: Operator) => {
    setTaskOperator(op);
    setTaskForm({ title: '', description: '', priority: 'medium', dueDate: '' });
    setShowTaskModal(true);
  };

  const openNotifModal = (op: Operator) => {
    setNotifOperator(op);
    setNotifForm({ title: '', message: '', type: 'notification' });
    setShowNotifModal(true);
  };

  const handleSendTask = async () => {
    if (!taskOperator || !taskForm.title.trim()) return;
    setIsTaskSubmitting(true);
    try {
      await ropApi.createTaskForOperator(taskOperator.id, {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || undefined,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || undefined,
      });
      setShowTaskModal(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsTaskSubmitting(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notifOperator || !notifForm.title.trim()) return;
    setIsNotifSubmitting(true);
    try {
      await ropApi.sendNotificationToOperator(notifOperator.id, {
        title: notifForm.title.trim(),
        message: notifForm.message.trim() || undefined,
        type: notifForm.type,
      });
      setShowNotifModal(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsNotifSubmitting(false);
    }
  };

  /* в”Ђв”Ђв”Ђ FILTER в”Ђв”Ђв”Ђ */
  const filteredOperators = operators.filter((op) => {
    const matchSearch =
      op.fullName.toLowerCase().includes(search.toLowerCase()) ||
      op.email.toLowerCase().includes(search.toLowerCase()) ||
      (op.phone || '').includes(search);
    if (filterOnline === 'online') return matchSearch && op.isOnline;
    if (filterOnline === 'offline') return matchSearch && !op.isOnline;
    return matchSearch;
  });

  /* в”Ђв”Ђв”Ђ STATS в”Ђв”Ђв”Ђ */
  const totalOps = operators.length;
  const onlineOps = operators.filter((o) => o.isOnline).length;
  const avgKpi = totalOps > 0 ? Math.round(operators.reduce((s, o) => s + (o.kpi || 0), 0) / totalOps) : 0;
  const totalLeads = operators.reduce((s, o) => s + (o.total || 0), 0);
  const todayCallsTotal = operators.reduce((s, o) => s + (o.todayCalls || 0), 0);
  const missingPhoneCount = operators.filter((o) => !(o.phone || '').trim()).length;

  /* в”Ђв”Ђв”Ђ COPY HELPER в”Ђв”Ђв”Ђ */
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const copyToClipboard = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  /* в”Ђв”Ђв”Ђ LOGIN INFO TOGGLE в”Ђв”Ђв”Ђ */
  const [expandedLoginCards, setExpandedLoginCards] = useState<Set<string>>(new Set());
  const toggleLoginInfo = (opId: string) => {
    setExpandedLoginCards((prev) => {
      const next = new Set(prev);
      if (next.has(opId)) next.delete(opId);
      else next.add(opId);
      return next;
    });
  };

  /* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
     RENDER
     в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
  return (
    <div className="space-y-4 animate-fade-in">
      {/* в”Ђв”Ђ Header в”Ђв”Ђ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center shadow-lg">
            <Headphones className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              Operatorlar
            </h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Operatorlarni boshqarish va monitoring
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {/* Custom Calendar */}
          <div className="relative" ref={calRef}>
            <button
              type="button"
              onClick={() => {
                if (!showCalendar) {
                  if (selectedDate) {
                    const d = new Date(selectedDate + 'T00:00:00');
                    setCalMonth(d.getMonth());
                    setCalYear(d.getFullYear());
                  } else {
                    setCalMonth(new Date().getMonth());
                    setCalYear(new Date().getFullYear());
                  }
                }
                setShowCalendar(!showCalendar);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-[var(--border-primary)] transition hover:bg-[var(--bg-hover)]"
              style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
            >
              <Calendar className="w-3.5 h-3.5" />
              {selectedDate
                ? new Date(selectedDate + 'T00:00:00').toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric' })
                : 'Bugun'}
            </button>

            {showCalendar && (
              <div
                className="absolute right-0 top-full mt-2 z-50 w-[300px] rounded-2xl border border-[var(--border-primary)] shadow-2xl shadow-black/40 backdrop-blur-xl overflow-hidden"
                style={{ background: 'var(--bg-card)' }}
              >
                {/* Month/Year header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-primary)]">
                  <button
                    onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear(calYear - 1); } else setCalMonth(calMonth - 1); }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--bg-hover)] transition"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {MONTH_NAMES[calMonth]} {calYear}
                  </span>
                  <button
                    onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); } else setCalMonth(calMonth + 1); }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[var(--bg-hover)] transition"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Weekday headers */}
                <div className="grid grid-cols-7 px-3 pt-2">
                  {WEEKDAYS.map((d) => (
                    <div key={d} className="text-center text-[10px] font-semibold py-1.5" style={{ color: 'var(--text-muted)' }}>
                      {d}
                    </div>
                  ))}
                </div>

                {/* Days grid */}
                <div className="grid grid-cols-7 px-3 pb-2 gap-0.5">
                  {getCalendarDays().map((d, i) => {
                    const isToday = d.dateStr === todayStr;
                    const isSelected = d.dateStr === selectedDate;
                    return (
                      <button
                        key={i}
                        onClick={() => {
                          setSelectedDate(d.dateStr);
                          setShowCalendar(false);
                        }}
                        className={`
                          h-8 w-full rounded-lg text-xs font-medium transition
                          ${!d.current ? 'opacity-30' : ''}
                          ${isSelected ? 'bg-[var(--accent-solid)] text-white shadow-lg' : ''}
                          ${isToday && !isSelected ? 'ring-1 ring-[var(--border-active)] text-[var(--accent-primary)]' : ''}
                          ${!isSelected && d.current ? 'hover:bg-[var(--bg-hover)]' : ''}
                        `}
                        style={!isSelected ? { color: d.current ? 'var(--text-primary)' : 'var(--text-muted)' } : {}}
                      >
                        {d.day}
                      </button>
                    );
                  })}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between px-3 py-2.5 border-t border-[var(--border-primary)]">
                  <button
                    onClick={() => { setSelectedDate(''); setShowCalendar(false); }}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] transition"
                  >
                    Tozalash
                  </button>
                  <button
                    onClick={() => {
                      setSelectedDate(todayStr);
                      setCalMonth(new Date().getMonth());
                      setCalYear(new Date().getFullYear());
                      setShowCalendar(false);
                    }}
                    className="text-xs font-medium px-3 py-1.5 rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                  >
                    Bugun
                  </button>
                </div>
              </div>
            )}
          </div>
          {selectedDate && (
            <button
              onClick={() => setSelectedDate('')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-xl bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition"
            >
              вњ•
            </button>
          )}
          <button
            onClick={fetchOperators}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-[var(--border-primary)] transition hover:bg-[var(--bg-hover)]"
            style={{ background: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" /> Yangilash
          </button>
          <button
            onClick={() => {
              setFormData({ fullName: '', email: '', phone: '', password: '', sipExtension: '' });
              setShowCreateModal(true);
              fetchSipLines();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold rounded-xl bg-[var(--accent-solid)] hover:brightness-110 text-white transition shadow-lg"
          >
            <Plus className="w-3.5 h-3.5" /> Yangi operator
          </button>
        </div>
      </div>

      {/* в”Ђв”Ђ Stats в”Ђв”Ђ */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        {[
          { icon: <Users className="w-4 h-4 text-[var(--accent-primary)]" />, label: 'Jami', value: totalOps, bg: 'bg-[var(--accent-muted)]' },
          { icon: <Wifi className="w-4 h-4 text-[var(--econ-positive)]" />, label: 'Online', value: onlineOps, bg: 'bg-[var(--econ-positive)]/10' },
          { icon: <TrendingUp className="w-4 h-4 text-[var(--text-secondary)]" />, label: "O'rtacha KPI", value: `${avgKpi}%`, bg: 'bg-[var(--warning-soft)]' },
          { icon: <Target className="w-4 h-4 text-[var(--accent-primary)]" />, label: 'Jami lidlar', value: totalLeads, bg: 'bg-[var(--accent-muted)]' },
          { icon: <PhoneCall className="w-4 h-4 text-[var(--accent-primary)]" />, label: selectedDate ? "Qo'ng'iroqlar" : "Bugungi qo'ng'iroqlar", value: todayCallsTotal, bg: 'bg-[var(--accent-muted)]' },
        ].map((s, i) => (
          <div
            key={i}
            className="rounded-xl border border-[var(--border-primary)] p-3.5 transition hover:shadow-md"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.bg}`}>{s.icon}</div>
              <div>
                <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{s.value}</p>
                <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* в”Ђв”Ђ Search & Filter в”Ђв”Ђ */}
      {missingPhoneCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-3.5 py-2.5"
        >
          <Phone className="mt-0.5 w-4 h-4 flex-shrink-0 text-[var(--warning)]" />
          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
              {missingPhoneCount} ta operatorda telefon raqami yo&apos;q.
            </span>{' '}
            Telefon kiritilmagan operatorlar faqat email orqali kira oladi.
            Tahrirlash orqali raqamni kiriting.
          </p>
        </div>
      )}

      <div
        className="rounded-xl border border-[var(--border-primary)] p-3.5 flex items-center gap-3 flex-wrap"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Operator qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'online', 'offline'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilterOnline(f)}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition ${
                filterOnline === f ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)]' : 'text-[var(--text-dim)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              {f === 'all' ? 'Barchasi' : f === 'online' ? 'Online' : 'Offline'}
            </button>
          ))}
        </div>
      </div>

      {/* в”Ђв”Ђ Grid в”Ђв”Ђ */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-7 h-7 border-2 border-[var(--accent-primary)]/40 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredOperators.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-primary)] p-12 text-center" style={{ background: 'var(--bg-card)' }}>
          <Headphones className="w-10 h-10 mx-auto mb-2" style={{ color: 'var(--text-muted)' }} />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Operator topilmadi</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredOperators.map((op) => {
            const avatarSrc = getAvatarUrl(op);
            const isLoginExpanded = expandedLoginCards.has(op.id);

            // Status ranglar
            const statusColor = op.isOnCall
              ? 'text-[var(--text-secondary)]'
              : op.isOnline
                ? 'text-[var(--econ-positive)]'
                : 'text-[var(--text-muted)]';
            const statusText = op.isOnCall
              ? "Qo'ng'iroqda"
              : op.isOnline
                ? 'Online'
                : 'Offline';
            const statusDot = op.isOnCall
              ? 'bg-[var(--text-secondary)] animate-pulse'
              : op.isOnline
                ? 'bg-[var(--econ-positive)]'
                : 'bg-[var(--text-muted)]';

            return (
              <div
                key={op.id}
                className="rounded-xl border border-[var(--border-primary)] overflow-hidden transition hover:shadow-lg hover:border-[var(--border-active)] group"
                style={{ background: 'var(--bg-card)' }}
              >
                {/* в”Ђв”Ђ Top: Avatar + Name + Status + Action Icons в”Ђв”Ђ */}
                <div className="p-4 pb-0">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="relative flex-shrink-0">
                        {avatarSrc ? (
                          <Image
                            src={avatarSrc}
                            alt={op.fullName}
                            width={44}
                            height={44}
                            className="w-11 h-11 rounded-xl object-cover shadow-md"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center shadow-md">
                            <Headphones className="w-5 h-5 text-white" />
                          </div>
                        )}
                        {/* Online/Call status dot */}
                        <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[var(--bg-card)] ${statusDot}`} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                          {op.fullName}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className={`text-[10px] font-semibold ${statusColor}`}>
                            {statusText}
                          </span>
                          {op.sipExtension && (
                            <span
                              className="text-[9px] px-1.5 py-0.5 rounded"
                              style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                            >
                              SIP: {op.sipExtension}
                            </span>
                          )}
                          {op.telegramLinked && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--econ-positive-soft)] text-[var(--econ-positive)]">
                              Telegram ulangan
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {/* Action icons */}
                    <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                      <TelegramInviteButton
                        userId={op.id}
                        employeeName={op.fullName || op.email}
                        telegramLinked={op.telegramLinked}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                      />
                      <button
                        onClick={() => openTaskModal(op)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                        title="Task berish"
                      >
                        <ClipboardList className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openNotifModal(op)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition"
                        title="Xabar yuborish"
                      >
                        <Bell className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditModal(op)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                        title="Tahrirlash"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openDeleteModal(op)}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--econ-negative)] hover:bg-[var(--bg-hover)] transition"
                        title="O'chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* в”Ђв”Ђ Phone в”Ђв”Ђ */}
                  <div className="flex items-center gap-2 mb-3 text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                    <Phone className="w-3.5 h-3.5 text-[var(--econ-positive)] flex-shrink-0" />
                    <span>{op.phone || '—'}</span>
                  </div>

                  {/* в”Ђв”Ђ Today Stats: Calls + Duration в”Ђв”Ђ */}
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: 'var(--bg-surface)' }}>
                      <PhoneCall className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <div>
                        <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{op.todayCalls || 0}</p>
                        <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>Bugun qo&apos;ng&apos;iroq</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: 'var(--bg-surface)' }}>
                      <Timer className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      <div>
                        <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{formatDurationShort(op.todayCallDuration || 0)}</p>
                        <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>Gaplashgan</p>
                      </div>
                    </div>
                  </div>

                  {/* в”Ђв”Ђ Separator в”Ђв”Ђ */}
                  <div className="h-px w-full" style={{ background: 'var(--border-primary)' }} />

                  {/* в”Ђв”Ђ Konversiya в”Ђв”Ђ */}
                  <div className="py-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                        <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>Konversiya</span>
                      </div>
                      <span className={`text-sm font-bold ${(op.kpi || 0) >= 35 ? 'text-[var(--econ-positive)]' : (op.kpi || 0) >= 25 ? 'text-[var(--text-muted)]' : 'text-[var(--econ-negative)]'}`}>
                        {op.kpi || 0}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface)' }}>
                      <div
                        className={`h-full rounded-full transition-[width] duration-500 ${(op.kpi || 0) >= 35 ? 'bg-[var(--econ-positive)]' : (op.kpi || 0) >= 25 ? 'bg-[var(--text-muted)]' : 'bg-[var(--econ-negative)]'}`}
                        style={{ width: `${Math.min(op.kpi || 0, 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                      <span>Muvaffaqiyatli: {op.success || 0}</span>
                      <span>Jami: {op.total || 0}</span>
                    </div>
                  </div>

                  {/* в”Ђв”Ђ Separator в”Ђв”Ђ */}
                  <div className="h-px w-full" style={{ background: 'var(--border-primary)' }} />

                  {/* в”Ђв”Ђ Last Activity: Online time + Last call lead в”Ђв”Ђ */}
                  <div className="py-3 space-y-2">
                    {/* Oxirgi online vaqti */}
                    <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3 h-3" />
                        <span>Oxirgi online:</span>
                      </div>
                      <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {timeAgo(op.lastLoginAt) || 'Hech qachon'}
                      </span>
                    </div>
                    {/* Oxirgi gaplashgan lead */}
                    {op.lastCall && (
                      <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        <div className="flex items-center gap-1.5">
                          <User className="w-3 h-3" />
                          <span>Oxirgi lead:</span>
                        </div>
                        <span className="font-medium truncate max-w-[140px]" style={{ color: 'var(--text-secondary)' }}>
                          {op.lastCall.leadName || op.lastCall.leadPhone || '—'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* в”Ђв”Ђ Separator в”Ђв”Ђ */}
                  <div className="h-px w-full" style={{ background: 'var(--border-primary)' }} />

                  {/* в”Ђв”Ђ Login ma'lumotlari в”Ђв”Ђ */}
                  <div className="py-3">
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleLoginInfo(op.id); }}
                      className="flex items-center gap-2 text-[11px] font-medium w-full hover:opacity-80 transition-opacity"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Login ma&apos;lumotlari</span>
                      <ChevronRight className={`w-3 h-3 ml-auto transition-transform duration-200 ${isLoginExpanded ? 'rotate-90' : ''}`} />
                    </button>
                    {isLoginExpanded && (
                      <div className="mt-2.5 rounded-lg p-3 space-y-2.5" style={{ background: 'var(--bg-surface)' }}>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Login:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-mono font-medium" style={{ color: 'var(--text-primary)' }}>{op.email}</span>
                            <button
                              onClick={(e) => { e.stopPropagation(); copyToClipboard(op.email, `login-${op.id}`); }}
                              className="p-1 rounded hover:bg-[var(--border-primary)] transition-colors"
                              title="Nusxa olish"
                            >
                              {copiedField === `login-${op.id}` ? (
                                <Check className="w-3 h-3 text-[var(--econ-positive)]" />
                              ) : (
                                <Copy className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                              )}
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Parol:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-mono tracking-wider" style={{ color: 'var(--text-primary)' }}>••••••••</span>
                            <div className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* в”Ђв”Ђ Footer: Created date + Batafsil в”Ђв”Ђ */}
                <div
                  className="px-4 py-2.5 text-[10px] flex items-center justify-between"
                  style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                >
                  <span>Yaratilgan: {formatDate(op.createdAt)}</span>
                  <button
                    onClick={() => router.push(`/rop/operators/${op.id}`)}
                    className="flex items-center gap-1 text-[10px] font-medium text-[var(--accent-primary)] hover:brightness-110 transition-colors"
                  >
                    <Eye className="w-3 h-3" /> Batafsil
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ MODALS в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */}

      {/* Create */}
      <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title="Yangi operator">
        <div className="space-y-4">
          <Input label="To'liq ism" value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} placeholder="Ism Familiya" />
          <Input label="Email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="email@example.com" />
          <Input label="Telefon" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+998901234567" />
          <p className="-mt-2 text-[10px]" style={{ color: 'var(--text-dim)' }}>Telefon orqali tizimga kirish uchun ishlatiladi</p>
          <Input label="Parol" type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} placeholder="••••••••" />
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">SIP liniya</label>
            <select
              value={formData.sipExtension}
              onChange={(e) => setFormData({ ...formData, sipExtension: e.target.value })}
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-muted)]"
            >
              <option value="">Avtomatik (birinchi bo&apos;sh liniya)</option>
              {sipLines.map((l) => (
                <option key={l.line} value={l.extension} disabled={!!l.holder}>
                  {l.extension} — {l.holder ? `band: ${l.holder.fullName}` : "bo'sh"}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              Liniya operator yaratilganda biriktiriladi, CRM&apos;ga kirish tartibiga bog&apos;liq emas.
            </p>
          </div>
          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" onClick={() => setShowCreateModal(false)}>Bekor qilish</Button>
            <Button className="flex-1" onClick={handleCreate} disabled={isSubmitting}>{isSubmitting ? 'Saqlanmoqda...' : 'Yaratish'}</Button>
          </div>
        </div>
      </Modal>

      {/* Edit */}
      <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Operatorni tahrirlash">
        <div className="space-y-4">
          <Input label="To'liq ism" value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} />
          <Input label="Email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
          <Input label="Telefon" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
          <p className="-mt-2 text-[10px]" style={{ color: 'var(--text-dim)' }}>Telefon orqali tizimga kirish uchun ishlatiladi</p>
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">SIP liniya</label>
            <select
              value={formData.sipExtension}
              onChange={(e) => setFormData({ ...formData, sipExtension: e.target.value })}
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-muted)]"
            >
              <option value="">Avtomatik (tanlanmagan)</option>
              {sipLines.map((l) => {
                const own = !!selectedOperator && sipExtKey(selectedOperator.sipExtension) === l.extension;
                const busy = !!l.holder && !own;
                return (
                  <option key={l.line} value={l.extension} disabled={busy}>
                    {l.extension} — {busy ? `band: ${l.holder!.fullName}` : own ? 'joriy liniya' : "bo'sh"}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="flex gap-3 pt-4">
            <Button variant="outline" className="flex-1" onClick={() => setShowEditModal(false)}>Bekor qilish</Button>
            <Button className="flex-1" onClick={handleEdit} disabled={isSubmitting}>{isSubmitting ? 'Saqlanmoqda...' : 'Saqlash'}</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirm */}
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="Operatorni o'chirish"
        message={`${selectedOperator?.fullName} operatorini o'chirishni tasdiqlaysizmi?`}
        confirmText="O'chirish"
        cancelText="Bekor qilish"
        variant="danger"
      />

      {/* Created Credentials */}
      <Modal isOpen={!!createdCredentials} onClose={() => setCreatedCredentials(null)} title="вњ… Operator yaratildi">
        {createdCredentials && (
          <div className="space-y-4">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              <strong>{createdCredentials.fullName}</strong> operatori muvaffaqiyatli yaratildi. Login ma&apos;lumotlarini saqlang:
            </p>
            <div className="rounded-xl p-4 space-y-3" style={{ background: 'var(--bg-surface)' }}>
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Login:</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-medium" style={{ color: 'var(--text-primary)' }}>{createdCredentials.email}</span>
                  <button onClick={() => navigator.clipboard.writeText(createdCredentials.email)} className="p-1 rounded hover:bg-[var(--border-primary)] transition-colors">
                    <Copy className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Parol:</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-medium" style={{ color: 'var(--text-primary)' }}>{createdCredentials.password}</span>
                  <button onClick={() => navigator.clipboard.writeText(createdCredentials.password)} className="p-1 rounded hover:bg-[var(--border-primary)] transition-colors">
                    <Copy className="h-3.5 w-3.5" style={{ color: 'var(--text-muted)' }} />
                  </button>
                </div>
              </div>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">вљ пёЏ Parol faqat shu yerda ko&apos;rsatiladi. Eslab qoling yoki nusxa oling!</p>
            <Button className="w-full" onClick={() => setCreatedCredentials(null)}>Tushunarli</Button>
          </div>
        )}
      </Modal>

      {/* Task Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center" style={{ pointerEvents: 'auto' }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowTaskModal(false)} />
          <div className="relative w-[480px] max-w-[90vw] rounded-2xl p-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', boxShadow: '0 25px 60px -12px rgba(0,0,0,0.35)' }}>
            <h3 className="text-base font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <ClipboardList className="w-5 h-5 text-[var(--accent-primary)]" /> Task berish — {taskOperator?.fullName}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Task sarlavhasi *</label>
                <input type="text" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} placeholder="Masalan: 50 ta qo'ng'iroq qiling" className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Tavsif</label>
                <textarea value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} rows={3} placeholder="Task haqida batafsil..." className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Muhimlik</label>
                  <select value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                    <option value="low">Past</option>
                    <option value="medium">O&apos;rta</option>
                    <option value="high">Yuqori</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Deadline</label>
                  <input type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowTaskModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]" style={{ color: 'var(--text-secondary)', background: 'var(--bg-surface)' }}>Bekor qilish</button>
                <button onClick={handleSendTask} disabled={isTaskSubmitting || !taskForm.title.trim()} className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-solid)] hover:brightness-110 text-white disabled:opacity-50">{isTaskSubmitting ? 'Yuborilmoqda...' : 'Task yuborish'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      {showNotifModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center" style={{ pointerEvents: 'auto' }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowNotifModal(false)} />
          <div className="relative w-[480px] max-w-[90vw] rounded-2xl p-6" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', boxShadow: '0 25px 60px -12px rgba(0,0,0,0.35)' }}>
            <h3 className="text-base font-bold mb-4 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Bell className="w-5 h-5 text-[var(--text-secondary)]" /> Bildirishnoma — {notifOperator?.fullName}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Sarlavha *</label>
                <input type="text" value={notifForm.title} onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })} placeholder="Masalan: Muhim xabar" className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Xabar matni</label>
                <textarea value={notifForm.message} onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })} rows={3} placeholder="Xabar matnini yozing..." className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Tur</label>
                <select value={notifForm.type} onChange={(e) => setNotifForm({ ...notifForm, type: e.target.value })} className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none" style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                  <option value="notification">Oddiy xabar</option>
                  <option value="info">Ma&apos;lumot</option>
                  <option value="success">Muvaffaqiyat</option>
                  <option value="warning">Ogohlantirish</option>
                  <option value="error">Xatolik</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={() => setShowNotifModal(false)} className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]" style={{ color: 'var(--text-secondary)', background: 'var(--bg-surface)' }}>Bekor qilish</button>
                <button onClick={handleSendNotification} disabled={isNotifSubmitting || !notifForm.title.trim()} className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-solid)] hover:brightness-110 text-white disabled:opacity-50">{isNotifSubmitting ? 'Yuborilmoqda...' : 'Yuborish'}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
