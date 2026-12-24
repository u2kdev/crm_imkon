'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ceoApi, getFileUrl } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  ArrowLeft, Users, TrendingUp, Target, CheckCircle, XCircle,
  Clock, Send, Mail, Phone, Shield, DollarSign, Calendar,
  Activity, BarChart3, PieChart as PieChartIcon, MessageSquare,
  Loader2, User, Headphones, Crown, Zap, Briefcase, RefreshCw,
  ChevronRight, FileText, Settings, Eye, Hash,
} from 'lucide-react';
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';

/* в”Ђв”Ђ Config в”Ђв”Ђ */
const ROLE_CONFIG: Record<string, { label: string; accent: string; icon: any; desc: string }> = {
  ceo:      { label: 'CEO',      accent: 'var(--econ-negative)', icon: Crown,      desc: 'Bosh direktor' },
  rop:      { label: 'ROP',      accent: 'var(--accent-primary)', icon: Shield,     desc: "Savdo bo'limi rahbari" },
  admin:    { label: 'Admin',    accent: 'var(--econ-positive)', icon: Settings,   desc: 'Hujjatlar boshqaruvi' },
  operator: { label: 'Operator', accent: 'var(--text-muted)', icon: Headphones, desc: 'Mijozlar bilan ishlash' },
};

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  new:                   { label: 'Yangi',              color: 'var(--accent-primary)' },
  assigned_to_operator:  { label: 'Operatorga',         color: 'var(--text-secondary)' },
  no_answer:             { label: "Javob yo'q",         color: 'var(--text-muted)' },
  reprocess:             { label: 'Qayta ishlash',      color: 'var(--text-secondary)' },
  blocked:               { label: 'Bloklangan',         color: 'var(--text-secondary)' },
  success_by_operator:   { label: 'Operator tasdiqladi', color: 'var(--accent-primary-hover)' },
  assigned_to_admin:     { label: 'Adminga',            color: 'var(--accent-primary)' },
  assigned_to_rop:       { label: 'ROPga',              color: 'var(--accent-solid)' },
  in_progress:           { label: 'Jarayonda',          color: 'var(--accent-solid)' },
  waiting_documents:     { label: 'Hujjat kutilmoqda',  color: 'var(--text-muted)' },
  reject_by_admin:       { label: 'Admin rad etdi',     color: 'var(--econ-negative)' },
  successfully:          { label: 'Muvaffaqiyatli',     color: 'var(--econ-positive)' },
  cancelled:             { label: 'Bekor qilingan',     color: '#98A2AB' },
};

const ACTION_LABELS: Record<string, string> = {
  create: 'Yaratdi', update: 'Tahrirladi', delete: "O'chirdi",
  status_change: "Statusni o'zgartirdi", assign: 'Tayinladi',
  login: 'Tizimga kirdi', logout: 'Tizimdan chiqdi',
};

const tipStyle = {
  borderRadius: '10px', border: '1px solid var(--border-primary)',
  background: 'var(--bg-card)', fontSize: '11px', color: 'var(--text-primary)',
  boxShadow: '0 4px 20px rgba(0,0,0,0.15)', padding: '8px 12px',
};

/* в”Ђв”Ђ Avatar в”Ђв”Ђ */
function Avatar({ src, name, size = 40, className = '' }: { src?: string | null; name: string; size?: number; className?: string }) {
  const [err, setErr] = useState(false);
  const url = src ? getFileUrl(src) : null;
  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

  if (url && !err) {
    return (
      <img src={url} alt={name} className={`rounded-xl object-cover flex-shrink-0 ${className}`}
        style={{ width: size, height: size }} onError={() => setErr(true)} loading="lazy" />
    );
  }
  return (
    <div className={`rounded-xl flex-shrink-0 flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-muted)] font-bold ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.35 }}>
      {initials}
    </div>
  );
}

/* в”Ђв”Ђ Stat в”Ђв”Ђ */
function Stat({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)]">
      <p className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] font-medium mb-1">{label}</p>
      <p className="text-2xl font-bold tracking-tight" style={{ color: accent || 'var(--text-primary)' }}>{value}</p>
      {sub && <p className="text-[10px] text-[var(--text-dim)] mt-0.5">{sub}</p>}
    </div>
  );
}

/* в”Ђв”Ђ Section в”Ђв”Ђ */
function Section({ title, children, className = '' }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] ${className}`}>
      {title && <div className="px-5 pt-4 pb-2"><h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3></div>}
      <div className="px-5 pb-5">{children}</div>
    </div>
  );
}

/* в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ
   MAIN PAGE
   в•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђв•ђ */
export default function EmployeeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const id = params.id as string;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async (silent = false) => {
    try {
      if (silent) setRefreshing(true); else setLoading(true);
      const res = await ceoApi.getEmployeeStats(id);
      setData(res.data);
    } catch { toast('error', "Ma'lumotlarni yuklashda xatolik"); }
    finally { setLoading(false); setRefreshing(false); }
  }, [id]);

  useEffect(() => { if (id) fetchData(); }, [id, fetchData]);

  const handleSend = async () => {
    if (!msgTitle.trim() || !msgBody.trim()) return toast('error', 'Sarlavha va xabar matnini kiriting');
    try {
      setSending(true);
      await ceoApi.sendMessageToEmployee(id, { title: msgTitle.trim(), message: msgBody.trim() });
      toast('success', 'Xabar yuborildi!');
      setMsgTitle(''); setMsgBody('');
    } catch { toast('error', 'Xabar yuborishda xatolik'); }
    finally { setSending(false); }
  };

  /* в”Ђв”Ђ Loading в”Ђв”Ђ */
  if (loading) return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center gap-3">
        <Skeleton className="w-9 h-9 rounded-xl" />
        <Skeleton className="h-5 w-40" />
      </div>
      <Skeleton className="h-44 rounded-xl" />
      <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
        {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );

  /* в”Ђв”Ђ Not found в”Ђв”Ђ */
  if (!data) return (
    <div className="flex flex-col items-center justify-center py-24 gap-3 animate-fade-in">
      <div className="w-16 h-16 rounded-full bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-center">
        <User className="h-7 w-7 text-[var(--text-dim)]" />
      </div>
      <p className="text-sm font-medium text-[var(--text-muted)]">Xodim topilmadi</p>
      <button onClick={() => router.back()} className="text-xs text-[var(--accent)] hover:underline flex items-center gap-1">
        <ArrowLeft className="w-3 h-3" /> Orqaga
      </button>
    </div>
  );

  const { employee, stats, leadsByStatus, monthlyChart, recentLeads, recentActivity } = data;
  const name = employee.fullName || `${employee.firstName} ${employee.lastName}`.trim();
  const role = employee.role || 'operator';
  const rc = ROLE_CONFIG[role] || ROLE_CONFIG.operator;
  const RoleIcon = rc.icon;
  const days = employee.createdAt ? Math.floor((Date.now() - new Date(employee.createdAt).getTime()) / 86400000) : 0;
  const conv = stats?.conversionRate || 0;

  /* Chart data */
  const pieData = Object.entries(leadsByStatus || {}).filter(([, v]) => (v as number) > 0)
    .map(([k, v]) => ({ name: STATUS_MAP[k]?.label || k, value: v as number, color: STATUS_MAP[k]?.color || 'var(--text-secondary)' }));
  const areaData = (monthlyChart || []).map((m: any) => ({
    name: m.month?.split('-')[1] ? `${m.month.split('-')[1]}-oy` : m.month,
    total: m.total, success: m.successful,
  }));

  /* Activity formatting */
  const formatActivity = (act: any) => {
    if (act.details && typeof act.details === 'object') {
      const d = act.details;
      if (d.message) return d.message;
      if (d.leadName) return `${ACTION_LABELS[act.action] || act.action}: ${d.leadName}`;
      if (d.oldStatus && d.newStatus) return `Status: ${STATUS_MAP[d.oldStatus]?.label || d.oldStatus} в†’ ${STATUS_MAP[d.newStatus]?.label || d.newStatus}`;
      if (d.targetName) return `${ACTION_LABELS[act.action] || act.action}: ${d.targetName}`;
    }
    if (typeof act.details === 'string' && act.details) return act.details;
    return ACTION_LABELS[act.action] || act.action || 'Faoliyat';
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* в”Ђв”Ђ Header в”Ђв”Ђ */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button onClick={() => router.back()}
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">Xodim profili</h1>
        </div>
        <button onClick={() => fetchData(true)} disabled={refreshing}
          className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* в”Ђв”Ђ Profile Card в”Ђв”Ђ */}
      <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] overflow-hidden">
        <div className="h-16 sm:h-20 relative" style={{ background: `linear-gradient(135deg, ${rc.accent}22, ${rc.accent}08)` }}>
          <div className="absolute top-3 right-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold"
              style={{ background: `${rc.accent}15`, color: rc.accent }}>
              <RoleIcon className="w-3 h-3" /> {rc.label}
            </span>
          </div>
        </div>
        <div className="px-5 pb-5">
          <div className="-mt-8 sm:-mt-10 flex items-end gap-4 mb-4">
            <Avatar src={employee.avatar} name={name} size={64}
              className="sm:hidden ring-[3px] ring-[var(--bg-card)]" />
            <Avatar src={employee.avatar} name={name} size={80}
              className="hidden sm:flex ring-[3px] ring-[var(--bg-card)]" />
            <div className="flex-1 min-w-0 pb-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] leading-tight">{name}</h2>
                <span className={`w-2 h-2 rounded-full ${employee.isActive ? 'bg-[var(--success-soft)]' : 'bg-[var(--bg-elevated)]'}`} />
              </div>
              <p className="text-xs text-[var(--text-dim)] mt-0.5">{rc.desc}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-2.5 text-[12px]">
            {[
              { icon: Mail, label: employee.email || '—', color: 'text-[var(--accent-primary)]' },
              { icon: Phone, label: employee.phone || '—', color: 'text-[var(--econ-positive)]' },
              { icon: DollarSign, label: employee.salary ? `${Number(employee.salary).toLocaleString()} so'm` : '—', color: 'text-[var(--warning)]' },
              { icon: Calendar, label: employee.createdAt ? new Date(employee.createdAt).toLocaleDateString('uz-UZ') : '—', color: 'text-[var(--accent-primary)]' },
              { icon: Clock, label: `${days} kun`, color: 'text-[var(--accent-primary)]' },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-2 text-[var(--text-muted)] truncate">
                <item.icon className={`w-3.5 h-3.5 ${item.color} flex-shrink-0`} />
                <span className="truncate">{item.label}</span>
              </div>
            ))}
            {employee.supervisor && (
              <div className="flex items-center gap-2 text-[var(--text-muted)] truncate">
                <Shield className="w-3.5 h-3.5 text-[var(--accent-primary)] flex-shrink-0" />
                <span className="truncate">{employee.supervisor.firstName} {employee.supervisor.lastName}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* в”Ђв”Ђ Stats Grid в”Ђв”Ђ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <Stat label="Jami" value={stats?.totalLeads || 0} />
        <Stat label="Oylik" value={stats?.monthlyLeads || 0} accent="var(--accent-primary)" />
        <Stat label="Muvaffaqiyatli" value={stats?.successfulLeads || 0} accent="var(--econ-positive)" />
        <Stat label="Rad etilgan" value={stats?.rejectedLeads || 0} accent="var(--econ-negative)" />
        <Stat label="Jarayonda" value={stats?.inProgressLeads || 0} accent="var(--text-muted)" />
        <Stat label="Konversiya" value={`${conv}%`} accent={conv >= 50 ? 'var(--econ-positive)' : conv >= 25 ? 'var(--text-muted)' : 'var(--econ-negative)'}
          sub={conv >= 50 ? 'Yaxshi' : conv >= 25 ? "O'rtacha" : 'Past'} />
      </div>

      {/* в”Ђв”Ђ ROP: Team в”Ђв”Ђ */}
      {role === 'rop' && employee.subordinates?.length > 0 && (
        <Section title={`Jamoa — ${employee.subordinates.length} ta operator`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-1">
            {employee.subordinates.map((sub: any) => (
              <div key={sub.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                onClick={() => router.push(`/ceo/employees/${sub.id}`)}>
                <div className="w-8 h-8 rounded-lg bg-[var(--warning-soft)] flex items-center justify-center flex-shrink-0">
                  <Headphones className="w-3.5 h-3.5 text-[var(--warning)]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)] truncate">{sub.firstName} {sub.lastName}</p>
                  <p className="text-[10px] text-[var(--text-dim)]">Operator</p>
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-dim)]" />
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* в”Ђв”Ђ Admin: Workflow в”Ђв”Ђ */}
      {role === 'admin' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { key: 'waiting_documents', label: 'Hujjat kutilmoqda', color: 'var(--text-muted)' },
            { key: 'in_progress', label: 'Jarayonda', color: 'var(--accent-primary)' },
            { key: 'successfully', label: 'Muvaffaqiyatli', color: 'var(--econ-positive)' },
            { key: 'reject_by_admin', label: 'Rad etilgan', color: 'var(--econ-negative)' },
          ].map(item => (
            <div key={item.key} className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] text-center">
              <p className="text-2xl font-bold" style={{ color: item.color }}>
                {(leadsByStatus || {})[item.key] || 0}
              </p>
              <p className="text-[10px] text-[var(--text-dim)] mt-1 font-medium">{item.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* в”Ђв”Ђ Charts Row в”Ђв”Ђ */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
        {/* Area Chart */}
        <Section title="Oylik dinamika" className="lg:col-span-3">
          {areaData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={areaData}>
                <defs>
                  <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gSuccess" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--econ-positive)" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="var(--econ-positive)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" opacity={0.3} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-dim)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-dim)' }} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
                <Tooltip contentStyle={tipStyle} />
                <Area type="monotone" dataKey="total" name="Jami" stroke="var(--accent-primary)" fill="url(#gTotal)" strokeWidth={2} dot={false} />
                <Area type="monotone" dataKey="success" name="Muvaffaqiyatli" stroke="var(--econ-positive)" fill="url(#gSuccess)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-52 flex flex-col items-center justify-center text-[var(--text-dim)]">
              <BarChart3 className="w-8 h-8 opacity-15 mb-2" />
              <p className="text-xs">{"Ma'lumot yo'q"}</p>
            </div>
          )}
        </Section>

        {/* Pie Chart */}
        <Section title="Status taqsimoti" className="lg:col-span-2">
          {pieData.length > 0 ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-36 h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                      innerRadius={32} outerRadius={58} paddingAngle={2} stroke="none">
                      {pieData.map((e: any, i: number) => <Cell key={i} fill={e.color} />)}
                    </Pie>
                    <Tooltip contentStyle={tipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-0.5">
                {pieData.map((d: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-[11px] px-1.5 py-1 rounded-md hover:bg-[var(--bg-hover)] transition-colors">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="truncate text-[var(--text-muted)]">{d.name}</span>
                    </div>
                    <span className="font-semibold tabular-nums text-[var(--text-primary)] ml-2">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-52 flex flex-col items-center justify-center text-[var(--text-dim)]">
              <PieChartIcon className="w-8 h-8 opacity-15 mb-2" />
              <p className="text-xs">{"Ma'lumot yo'q"}</p>
            </div>
          )}
        </Section>
      </div>

      {/* в”Ђв”Ђ Bottom Row: Leads + Activity + Message в”Ђв”Ђ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">

        {/* Recent Leads */}
        <Section title="So'nggi lidlar">
          <div className="space-y-1 max-h-[340px] overflow-y-auto">
            {recentLeads && recentLeads.length > 0 ? recentLeads.map((lead: any) => {
              const s = STATUS_MAP[lead.status] || { label: lead.status, color: 'var(--text-secondary)' };
              return (
                <div key={lead.id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0"
                    style={{ backgroundColor: s.color }}>
                    {(lead.fullName || '?').split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">{lead.fullName || 'Noaniq'}</p>
                    <p className="text-[10px] text-[var(--text-dim)]">{lead.phone}</p>
                  </div>
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-md flex-shrink-0"
                    style={{ color: s.color, backgroundColor: `${s.color}12` }}>{s.label}</span>
                </div>
              );
            }) : (
              <div className="text-center py-10 text-[var(--text-dim)]">
                <Target className="w-6 h-6 mx-auto mb-1.5 opacity-15" />
                <p className="text-[11px]">Lidlar topilmadi</p>
              </div>
            )}
          </div>
        </Section>

        {/* Activity / History */}
        <Section title="Faoliyat tarixi">
          <div className="space-y-0.5 max-h-[340px] overflow-y-auto">
            {recentActivity && recentActivity.length > 0 ? recentActivity.map((act: any, i: number) => {
              const isLogin = act.action === 'login' || act.action === 'logout';
              const isStatusChange = act.action === 'status_change';
              const iconColor = isLogin ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]' : isStatusChange ? 'text-[var(--warning)] bg-[var(--warning-soft)]' : 'text-[var(--econ-positive)] bg-[var(--success-soft)]';
              const IconComp = isLogin ? User : isStatusChange ? RefreshCw : Activity;
              return (
                <div key={act.id || i} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-[var(--bg-hover)] transition-colors">
                  <div className={`w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0 ${iconColor}`}>
                    <IconComp className="w-3 h-3" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-medium text-[var(--text-primary)] leading-snug">{formatActivity(act)}</p>
                    <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                      {new Date(act.createdAt).toLocaleDateString('uz-UZ')} {new Date(act.createdAt).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              );
            }) : (
              <div className="text-center py-10 text-[var(--text-dim)]">
                <Activity className="w-6 h-6 mx-auto mb-1.5 opacity-15" />
                <p className="text-[11px]">Faoliyat mavjud emas</p>
              </div>
            )}
          </div>
        </Section>

        {/* Quick Message */}
        <Section title="Xabar yuborish">
          <div className="space-y-3 mt-1">
            <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[var(--bg-secondary)]">
              <Avatar src={employee.avatar} name={name} size={32} />
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text-primary)] truncate">{name}</p>
                <p className="text-[10px] text-[var(--text-dim)]">{rc.label}</p>
              </div>
            </div>
            <input type="text" placeholder="Sarlavha" value={msgTitle} onChange={e => setMsgTitle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent)] transition-colors" />
            <textarea placeholder="Xabar matni..." value={msgBody} onChange={e => setMsgBody(e.target.value)} rows={3}
              className="w-full px-3 py-2.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:border-[var(--accent)] transition-colors resize-none" />
            <button onClick={handleSend} disabled={sending || !msgTitle.trim() || !msgBody.trim()}
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              style={{ backgroundColor: rc.accent }}>
              {sending ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Yuborilmoqda...</>
                : <><Send className="h-3.5 w-3.5" /> Yuborish</>}
            </button>
          </div>
        </Section>
      </div>
    </div>
  );
}
