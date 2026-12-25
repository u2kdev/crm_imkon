'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button, Card, Modal } from '@/components/ui';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { useToast } from '@/components/ui/Toast';
import { asteriskApi } from '@/lib/api';
import { useAuthStore } from '@/store';
import {
  Phone,
  PhoneCall,
  PhoneOff,
  Server,
  Activity,
  Settings,
  RefreshCw,
  Shield,
  Wifi,
  WifiOff,
  Play,
  Terminal,
  Upload,
  Download,
  RotateCcw,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  EyeOff,
  Copy,
  Save,
  Zap,
  Globe,
  Users,
  Radio,
} from 'lucide-react';


interface AsteriskStatus {
  connected: boolean;
  host: string;
  port: number;
  sipPort: number;
}

interface Endpoint {
  name: string;
  status: string;
  contact?: string;
  aor?: string;
}

interface TrunkFormData {
  providerIp: string;
  providerPort: number;
  asteriskIp: string;
  asteriskPort: number;
  transport: string;
  codecs: string[];
  trunkName: string;
  contextInbound: string;
}

interface ExtensionFormData {
  name: string;
  username: string;
  password: string;
  callerid: string;
  codecs: string[];
  maxContacts: number;
}


type TabKey = 'dashboard' | 'config' | 'call' | 'debug';

const TABS: { key: TabKey; label: string; icon: typeof Server }[] = [
  { key: 'dashboard', label: 'Monitoring', icon: Activity },
  { key: 'config', label: 'Konfiguratsiya', icon: Settings },
  { key: 'call', label: "Qo'ng'iroq", icon: Phone },
  { key: 'debug', label: 'Diagnostika', icon: Terminal },
];


const DEFAULT_TRUNK: TrunkFormData = {
  providerIp: '',
  providerPort: 5060,
  asteriskIp: '',
  asteriskPort: 5060,
  transport: 'udp',
  codecs: ['alaw', 'ulaw'],
  trunkName: 'uztelecom-trunk',
  contextInbound: 'from-trunk',
};

const DEFAULT_EXTENSION: ExtensionFormData = {
  name: '',
  username: '',
  password: '',
  callerid: '',
  codecs: ['alaw', 'ulaw'],
  maxContacts: 10,
};


export default function VoIPPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [isLoading, setIsLoading] = useState(true);

  // Status
  const [status, setStatus] = useState<AsteriskStatus | null>(null);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Config
  const [trunk, setTrunk] = useState<TrunkFormData>(DEFAULT_TRUNK);
  const [extensions, setExtensions] = useState<ExtensionFormData[]>([
    DEFAULT_EXTENSION,
  ]);
  const [showPassword, setShowPassword] = useState<Record<number, boolean>>({});
  const [deploying, setDeploying] = useState(false);
  const [deployingDialplan, setDeployingDialplan] = useState(false);

  // Call
  const { user } = useAuthStore();
  const [callFrom, setCallFrom] = useState(user?.sipExtension || 'operator1');
  const [callTo, setCallTo] = useState('');
  const [calling, setCalling] = useState(false);

  // Debug
  const [pjsipConf, setPjsipConf] = useState('');
  const [extConf, setExtConf] = useState('');
  const [sipLoggerOn, setSipLoggerOn] = useState(false);
  const [debugOutput, setDebugOutput] = useState('');
  const [loadingDebug, setLoadingDebug] = useState(false);

  // Confirm modal
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmAction, setConfirmAction] = useState<() => void>(() => {});
  const [confirmMessage, setConfirmMessage] = useState('');
  const fetchStatus = useCallback(async () => {
    try {
      const [statusRes, endpointsRes] = await Promise.all([
        asteriskApi.getStatus().catch(() => ({ data: null })),
        asteriskApi.getEndpoints().catch(() => ({ data: [] })),
      ]);
      setStatus(statusRes.data);
      setEndpoints(Array.isArray(endpointsRes.data) ? endpointsRes.data : []);
    } catch (err) {
      console.error('Status fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 15000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchStatus();
    setRefreshing(false);
    toast('success', 'Yangilandi');
  };


  const handleDeployConfig = async () => {
    setDeploying(true);
    try {
      await asteriskApi.deployConfig({ trunk, extensions });
      toast('success', 'PJSIP konfiguratsiya deploy qilindi!');
      await fetchStatus();
    } catch (err: any) {
      toast('error', err.response?.data?.message || 'Deploy xatoligi');
    } finally {
      setDeploying(false);
    }
  };

  const handleDeployDialplan = async () => {
    setDeployingDialplan(true);
    try {
      await asteriskApi.deployDialplan(
        trunk.trunkName,
        extensions[0]?.name || 'operator1',
      );
      toast('success', 'Dialplan deploy qilindi!');
    } catch (err: any) {
      toast('error', err.response?.data?.message || 'Deploy xatoligi');
    } finally {
      setDeployingDialplan(false);
    }
  };


  const handleCall = async () => {
    if (!callTo.trim()) {
      toast('error', 'Telefon raqamini kiriting');
      return;
    }
    setCalling(true);
    try {
      const res = await asteriskApi.originateCall(
        callFrom,
        callTo,
        trunk.trunkName,
      );
      if (res.data?.success) {
        toast('success', `Qo'ng'iroq boshlandi: ${callTo}`);
      } else {
        toast('error', res.data?.error || "Qo'ng'iroq muvaffaqiyatsiz");
      }
    } catch (err: any) {
      toast('error', err.response?.data?.message || "Qo'ng'iroq xatoligi");
    } finally {
      setCalling(false);
    }
  };


  const loadCurrentConfig = async () => {
    setLoadingDebug(true);
    try {
      const [pjsip, ext] = await Promise.all([
        asteriskApi.getPjsipConfig().catch(() => ({ data: '' })),
        asteriskApi.getExtensionsConfig().catch(() => ({ data: '' })),
      ]);
      setPjsipConf(
        typeof pjsip.data === 'string'
          ? pjsip.data
          : JSON.stringify(pjsip.data, null, 2),
      );
      setExtConf(
        typeof ext.data === 'string'
          ? ext.data
          : JSON.stringify(ext.data, null, 2),
      );
    } catch {
      toast('error', "Konfigni o'qishda xatolik");
    } finally {
      setLoadingDebug(false);
    }
  };

  const handleToggleSipLogger = async () => {
    try {
      await asteriskApi.toggleSipLogger(!sipLoggerOn);
      setSipLoggerOn(!sipLoggerOn);
      toast('success', `SIP Logger ${!sipLoggerOn ? 'yoqildi' : "o'chirildi"}`);
    } catch {
      toast('error', "SIP Logger o'zgartirishda xatolik");
    }
  };

  const handleReloadPjsip = async () => {
    try {
      await asteriskApi.reloadPjsip();
      toast('success', 'PJSIP reload qilindi');
      await fetchStatus();
    } catch {
      toast('error', 'Reload xatoligi');
    }
  };

  const handleReloadDialplan = async () => {
    try {
      await asteriskApi.reloadDialplan();
      toast('success', 'Dialplan reload qilindi');
    } catch {
      toast('error', 'Reload xatoligi');
    }
  };

  const handleQualify = async (name: string) => {
    try {
      const res = await asteriskApi.qualifyAor(name);
      toast('success', `Qualify ${name}: muvaffaqiyatli`);
      setDebugOutput(
        typeof res.data === 'string'
          ? res.data
          : JSON.stringify(res.data, null, 2),
      );
    } catch {
      toast('error', `Qualify ${name} xatoligi`);
    }
  };

  const handleRestartAsterisk = () => {
    setConfirmMessage(
      "Asterisk ni qayta yuklashni xohlaysizmi? Barcha faol qo'ng'iroqlar uziladi.",
    );
    setConfirmAction(() => async () => {
      try {
        await asteriskApi.restartAsterisk();
        toast('success', 'Asterisk qayta yuklanmoqda...');
        setTimeout(fetchStatus, 5000);
      } catch {
        toast('error', 'Restart xatoligi');
      }
    });
    setShowConfirm(true);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast('success', 'Nusxalandi!');
  };


  const addExtension = () => {
    setExtensions([
      ...extensions,
      {
        name: `ext${extensions.length + 1}`,
        username: `ext${extensions.length + 1}`,
        password: '',
        callerid: `Extension ${extensions.length + 1}`,
        codecs: ['alaw', 'ulaw'],
        maxContacts: 10,
      },
    ]);
  };

  const removeExtension = (idx: number) => {
    if (extensions.length <= 1) return;
    setExtensions(extensions.filter((_, i) => i !== idx));
  };

  const updateExtension = (
    idx: number,
    field: keyof ExtensionFormData,
    value: any,
  ) => {
    setExtensions(
      extensions.map((ext, i) =>
        i === idx ? { ...ext, [field]: value } : ext,
      ),
    );
  };


  const getStatusColor = (s: string) => {
    const lower = s.toLowerCase();
    if (
      lower.includes('in use') ||
      lower.includes('available') ||
      lower.includes('not in use')
    )
      return 'text-[var(--econ-positive)]';
    if (lower.includes('unavailable') || lower.includes('unknown'))
      return 'text-[var(--econ-negative)]';
    return 'text-[var(--warning)]';
  };

  const getStatusIcon = (s: string) => {
    const lower = s.toLowerCase();
    if (lower.includes('in use') || lower.includes('not in use'))
      return <CheckCircle2 className="w-4 h-4 text-[var(--econ-positive)]" />;
    if (lower.includes('unavailable'))
      return <XCircle className="w-4 h-4 text-[var(--econ-negative)]" />;
    return <AlertTriangle className="w-4 h-4 text-[var(--warning)]" />;
  };


  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Breadcrumb
            items={[
              { label: 'Admin', href: '/admin' },
              { label: 'VoIP / Telefon' },
            ]}
          />
          <h1
            className="text-2xl font-bold mt-2"
            style={{ color: 'var(--text-primary)' }}
          >
            <Phone className="inline-block w-7 h-7 mr-2 text-[var(--accent-primary)]" />
            VoIP Boshqaruv Paneli
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Asterisk PJSIP — SIP trunk va operator konfiguratsiyasi
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium"
            style={{
              background: status?.connected
                ? 'rgba(47,174,110,0.1)'
                : 'rgba(226,91,85,0.1)',
              border: `1px solid ${status?.connected ? 'rgba(47,174,110,0.3)' : 'rgba(226,91,85,0.3)'}`,
              color: status?.connected ? 'var(--econ-positive)' : 'var(--text-secondary)',
            }}
          >
            {status?.connected ? (
              <Wifi className="w-4 h-4" />
            ) : (
              <WifiOff className="w-4 h-4" />
            )}
            {status?.connected ? 'Ulangan' : 'Ulanmagan'}
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefresh}
            isLoading={refreshing}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Yangilash
          </Button>
        </div>
      </div>
      <div
        className="flex gap-1 p-1 rounded-xl overflow-x-auto"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-primary)',
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-[var(--accent-primary)] text-white shadow-lg '
                : 'hover:bg-[var(--bg-hover)]'
            }`}
            style={
              activeTab !== tab.key
                ? { color: 'var(--text-secondary)' }
                : undefined
            }
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="crm-card-glow">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-[var(--accent-muted)] border border-[var(--accent-primary)]/40">
                  <Server className="w-5 h-5 text-[var(--accent-primary)]" />
                </div>
                <div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Asterisk Server
                  </p>
                  <p
                    className="text-sm font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {status?.host || '—'}
                  </p>
                </div>
              </div>
            </Card>
            <Card className="crm-card-glow">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-[var(--success-soft)] border border-[var(--success)]/40">
                  <Radio className="w-5 h-5 text-[var(--econ-positive)]" />
                </div>
                <div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    AMI Port
                  </p>
                  <p
                    className="text-sm font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {status?.port || '—'}
                  </p>
                </div>
              </div>
            </Card>
            <Card className="crm-card-glow">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-[var(--accent-muted)] border border-[var(--accent-primary)]/40">
                  <Globe className="w-5 h-5 text-[var(--accent-primary)]" />
                </div>
                <div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    SIP Port
                  </p>
                  <p
                    className="text-sm font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {status?.sipPort || '—'}
                  </p>
                </div>
              </div>
            </Card>
            <Card className="crm-card-glow">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-[var(--warning-soft)] border border-[var(--warning)]/40">
                  <Users className="w-5 h-5 text-[var(--warning)]" />
                </div>
                <div>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    Endpointlar
                  </p>
                  <p
                    className="text-sm font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {endpoints.length}
                  </p>
                </div>
              </div>
            </Card>
          </div>
          <Card>
            <div className="flex items-center justify-between mb-4">
              <h2
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                PJSIP Endpointlar
              </h2>
              <Button variant="ghost" size="sm" onClick={handleRefresh} aria-label="Yangilash">
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                />
              </Button>
            </div>
            {endpoints.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr
                      style={{
                        borderBottom: '1px solid var(--border-primary)',
                      }}
                    >
                      <th
                        className="text-left py-3 px-4 font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Nomi
                      </th>
                      <th
                        className="text-left py-3 px-4 font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Holat
                      </th>
                      <th
                        className="text-right py-3 px-4 font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Amallar
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {endpoints.map((ep) => (
                      <tr
                        key={ep.name}
                        style={{
                          borderBottom: '1px solid var(--border-secondary)',
                        }}
                      >
                        <td
                          className="py-3 px-4 font-medium"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {ep.name}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 ${getStatusColor(ep.status)}`}
                          >
                            {getStatusIcon(ep.status)}
                            {ep.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleQualify(`${ep.name}-aor`)}
                          >
                            <Zap className="w-3.5 h-3.5 mr-1" />
                            Qualify
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div
                className="text-center py-12"
                style={{ color: 'var(--text-muted)' }}
              >
                <Server className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>Endpointlar topilmadi</p>
                <p className="text-xs mt-1">
                  Asterisk serverga ulanish tekshirilmoqda...
                </p>
              </div>
            )}
          </Card>
          <Card>
            <h2
              className="text-lg font-semibold mb-4"
              style={{ color: 'var(--text-primary)' }}
            >
              Tarmoq Sxemasi
            </h2>
            <div
              className="p-6 rounded-xl font-mono text-sm leading-relaxed"
              style={{
                background: 'var(--bg-input)',
                color: 'var(--text-secondary)',
              }}
            >
              <pre>{`MicroSIP (operator1)
   │  SIP UDP:5060
   ▼
Asterisk (${trunk.asteriskIp}, VLAN 200)
   │  SIP UDP:5060 (IP auth)
   ▼
SIP Provider (${trunk.providerIp})
   │
   ▼
Tashqi telefon tarmog'i (PSTN)`}</pre>
            </div>
          </Card>
        </div>
      )}
      {activeTab === 'config' && (
        <div className="space-y-6">
          <Card>
            <div className="flex items-center gap-2 mb-6">
              <Shield className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                SIP Trunk — IP Autentifikatsiya
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Provider IP
                </label>
                <input
                  type="text"
                  value={trunk.providerIp}
                  onChange={(e) =>
                    setTrunk({ ...trunk, providerIp: e.target.value })
                  }
                  className="crm-input w-full"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Provider Port
                </label>
                <input
                  type="number"
                  value={trunk.providerPort}
                  onChange={(e) =>
                    setTrunk({ ...trunk, providerPort: Number(e.target.value) })
                  }
                  className="crm-input w-full"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Asterisk IP
                </label>
                <input
                  type="text"
                  value={trunk.asteriskIp}
                  onChange={(e) =>
                    setTrunk({ ...trunk, asteriskIp: e.target.value })
                  }
                  className="crm-input w-full"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Asterisk Port
                </label>
                <input
                  type="number"
                  value={trunk.asteriskPort}
                  onChange={(e) =>
                    setTrunk({ ...trunk, asteriskPort: Number(e.target.value) })
                  }
                  className="crm-input w-full"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Trunk nomi
                </label>
                <input
                  type="text"
                  value={trunk.trunkName}
                  onChange={(e) =>
                    setTrunk({ ...trunk, trunkName: e.target.value })
                  }
                  className="crm-input w-full"
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Transport
                </label>
                <select
                  value={trunk.transport}
                  onChange={(e) =>
                    setTrunk({ ...trunk, transport: e.target.value })
                  }
                  className="crm-input w-full"
                >
                  <option value="udp">UDP</option>
                  <option value="tcp">TCP</option>
                  <option value="tls">TLS</option>
                </select>
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Kodeklar
                </label>
                <div className="flex gap-3">
                  {['alaw', 'ulaw', 'g729', 'opus'].map((codec) => (
                    <label
                      key={codec}
                      className="flex items-center gap-1.5 text-sm"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <input
                        type="checkbox"
                        checked={trunk.codecs.includes(codec)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setTrunk({
                              ...trunk,
                              codecs: [...trunk.codecs, codec],
                            });
                          } else {
                            setTrunk({
                              ...trunk,
                              codecs: trunk.codecs.filter((c) => c !== codec),
                            });
                          }
                        }}
                        className="rounded border-[var(--border-primary)]"
                      />
                      {codec}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Kiruvchi kontekst
                </label>
                <input
                  type="text"
                  value={trunk.contextInbound}
                  onChange={(e) =>
                    setTrunk({ ...trunk, contextInbound: e.target.value })
                  }
                  className="crm-input w-full"
                />
              </div>
            </div>
            <div
              className="mt-4 p-4 rounded-xl text-sm flex items-start gap-3"
              style={{
                background: 'rgba(34,196,238,0.06)',
                border: '1px solid rgba(34,196,238,0.15)',
              }}
            >
              <Shield className="w-5 h-5 text-[var(--accent-primary)] mt-0.5 shrink-0" />
              <div style={{ color: 'var(--text-secondary)' }}>
                <p className="font-medium text-[var(--accent-primary)] mb-1">
                  IP autentifikatsiya rejimi
                </p>
                <p>
                  Login/parol talab qilinmaydi. Provider sizning Asterisk IP
                  manzilini ({trunk.asteriskIp}) orqali taniydi. Asterisk esa
                  provider IP ({trunk.providerIp}) orqali kiruvchi trafikni
                  identify qiladi.
                </p>
              </div>
            </div>
          </Card>
          <Card>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[var(--econ-positive)]" />
                <h2
                  className="text-lg font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Ichki raqamlar (Extensions)
                </h2>
              </div>
              <Button variant="outline" size="sm" onClick={addExtension}>
                + Qo'shish
              </Button>
            </div>

            <div className="space-y-4">
              {extensions.map((ext, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-primary)',
                  }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className="text-sm font-medium"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      #{idx + 1} — {ext.name}
                    </span>
                    {extensions.length > 1 && (
                      <button
                        onClick={() => removeExtension(idx)}
                        className="text-xs text-[var(--econ-negative)] hover:text-[var(--econ-negative)]"
                      >
                        O'chirish
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label
                        className="block text-xs mb-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Nomi
                      </label>
                      <input
                        type="text"
                        value={ext.name}
                        onChange={(e) =>
                          updateExtension(idx, 'name', e.target.value)
                        }
                        className="crm-input w-full"
                      />
                    </div>
                    <div>
                      <label
                        className="block text-xs mb-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Username
                      </label>
                      <input
                        type="text"
                        value={ext.username}
                        onChange={(e) =>
                          updateExtension(idx, 'username', e.target.value)
                        }
                        className="crm-input w-full"
                      />
                    </div>
                    <div>
                      <label
                        className="block text-xs mb-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Parol
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword[idx] ? 'text' : 'password'}
                          value={ext.password}
                          onChange={(e) =>
                            updateExtension(idx, 'password', e.target.value)
                          }
                          className="crm-input w-full pr-10"
                        />
                        <button
                          onClick={() =>
                            setShowPassword({
                              ...showPassword,
                              [idx]: !showPassword[idx],
                            })
                          }
                          className="absolute right-3 top-1/2 -translate-y-1/2"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {showPassword[idx] ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label
                        className="block text-xs mb-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Caller ID
                      </label>
                      <input
                        type="text"
                        value={ext.callerid}
                        onChange={(e) =>
                          updateExtension(idx, 'callerid', e.target.value)
                        }
                        className="crm-input w-full"
                      />
                    </div>
                    <div>
                      <label
                        className="block text-xs mb-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Max kontaktlar
                      </label>
                      <input
                        type="number"
                        value={ext.maxContacts}
                        onChange={(e) =>
                          updateExtension(
                            idx,
                            'maxContacts',
                            Number(e.target.value),
                          )
                        }
                        className="crm-input w-full"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Phone className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                MicroSIP sozlamalari
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr
                    style={{ borderBottom: '1px solid var(--border-primary)' }}
                  >
                    <th
                      className="text-left py-2.5 px-4 font-medium"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Parametr
                    </th>
                    <th
                      className="text-left py-2.5 px-4 font-medium"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Qiymat
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Hisob nomi', extensions[0]?.name || 'operator1'],
                    ['SIP-server', `${trunk.asteriskIp}:${trunk.asteriskPort}`],
                    [
                      'Foydalanuvchi logini',
                      extensions[0]?.username || 'operator1',
                    ],
                    ['Domen', trunk.asteriskIp],
                    ['Parol', extensions[0]?.password || '***'],
                    ['Transport', trunk.transport.toUpperCase()],
                    ['Media shifrlash', "O'chirilgan"],
                  ].map(([key, val]) => (
                    <tr
                      key={key}
                      style={{
                        borderBottom: '1px solid var(--border-secondary)',
                      }}
                    >
                      <td
                        className="py-2.5 px-4"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {key}
                      </td>
                      <td
                        className="py-2.5 px-4 font-mono"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        <span className="flex items-center gap-2">
                          {val}
                          <button
                            onClick={() => copyToClipboard(val)}
                            className="opacity-50 hover:opacity-100"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="primary"
              onClick={handleDeployConfig}
              isLoading={deploying}
              leftIcon={<Upload className="w-4 h-4" />}
              className="flex-1"
            >
              PJSIP Config Deploy
            </Button>
            <Button
              variant="success"
              onClick={handleDeployDialplan}
              isLoading={deployingDialplan}
              leftIcon={<Upload className="w-4 h-4" />}
              className="flex-1"
            >
              Dialplan Deploy
            </Button>
            <Button
              variant="secondary"
              onClick={handleReloadPjsip}
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              PJSIP Reload
            </Button>
            <Button
              variant="secondary"
              onClick={handleReloadDialplan}
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              Dialplan Reload
            </Button>
          </div>
        </div>
      )}
      {activeTab === 'call' && (
        <div className="max-w-lg mx-auto space-y-6">
          <Card>
            <div className="flex items-center gap-2 mb-6">
              <PhoneCall className="w-5 h-5 text-[var(--econ-positive)]" />
              <h2
                className="text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Qo'ng'iroq qilish
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Kimdan (Extension)
                </label>
                <select
                  value={callFrom}
                  onChange={(e) => setCallFrom(e.target.value)}
                  className="crm-input w-full"
                >
                  {extensions.map((ext) => (
                    <option key={ext.name} value={ext.name}>
                      {ext.callerid} ({ext.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Telefon raqami
                </label>
                <input
                  type="tel"
                  value={callTo}
                  onChange={(e) => setCallTo(e.target.value)}
                  placeholder="998901234567"
                  className="crm-input w-full text-lg font-mono"
                  onKeyDown={(e) => e.key === 'Enter' && handleCall()}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  '1',
                  '2',
                  '3',
                  '4',
                  '5',
                  '6',
                  '7',
                  '8',
                  '9',
                  '*',
                  '0',
                  '#',
                ].map((digit) => (
                  <button
                    key={digit}
                    onClick={() => setCallTo(callTo + digit)}
                    className="py-4 rounded-xl text-xl font-semibold transition hover:scale-105 active:scale-95"
                    style={{
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-primary)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {digit}
                  </button>
                ))}
              </div>
              <div className="flex gap-3 pt-2">
                <Button
                  variant="success"
                  className="flex-1 py-4 text-lg"
                  onClick={handleCall}
                  isLoading={calling}
                  leftIcon={<PhoneCall className="w-5 h-5" />}
                  disabled={!callTo.trim()}
                >
                  Qo'ng'iroq
                </Button>
                <Button
                  variant="danger"
                  className="px-6 py-4"
                  onClick={() => setCallTo('')}
                  leftIcon={<PhoneOff className="w-5 h-5" />}
                >
                  Tozalash
                </Button>
              </div>
            </div>
            <div
              className="mt-6 p-4 rounded-xl text-sm"
              style={{
                background: 'var(--bg-input)',
                border: '1px solid var(--border-secondary)',
              }}
            >
              <p style={{ color: 'var(--text-muted)' }}>
                <span
                  className="font-medium"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Trunk:
                </span>{' '}
                {trunk.trunkName} → {trunk.providerIp}:{trunk.providerPort}
              </p>
              <p style={{ color: 'var(--text-muted)' }} className="mt-1">
                Tashqariga qo'ng'iroq uchun raqam boshiga 9 qo'shiladi
                (dialplan: _9.)
              </p>
            </div>
          </Card>
        </div>
      )}
      {activeTab === 'debug' && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadCurrentConfig}
              isLoading={loadingDebug}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Konfigni o'qish
            </Button>
            <Button
              variant={sipLoggerOn ? 'danger' : 'outline'}
              size="sm"
              onClick={handleToggleSipLogger}
              leftIcon={
                sipLoggerOn ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )
              }
            >
              SIP Logger {sipLoggerOn ? "O'chirish" : 'Yoqish'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReloadPjsip}
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              PJSIP Reload
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReloadDialplan}
              leftIcon={<RotateCcw className="w-4 h-4" />}
            >
              Dialplan Reload
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={handleRestartAsterisk}
              leftIcon={<AlertTriangle className="w-4 h-4" />}
            >
              Asterisk Restart
            </Button>
          </div>
          {pjsipConf && (
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2
                  className="text-sm font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  /etc/asterisk/pjsip.conf
                </h2>
                <button
                  onClick={() => copyToClipboard(pjsipConf)}
                  className="text-xs text-[var(--accent-primary)] hover:text-[var(--accent-primary)] flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" /> Nusxalash
                </button>
              </div>
              <pre
                className="p-4 rounded-xl text-xs overflow-x-auto max-h-96 overflow-y-auto font-mono"
                style={{
                  background: 'var(--bg-input)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-secondary)',
                }}
              >
                {pjsipConf}
              </pre>
            </Card>
          )}
          {extConf && (
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2
                  className="text-sm font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  /etc/asterisk/extensions.conf
                </h2>
                <button
                  onClick={() => copyToClipboard(extConf)}
                  className="text-xs text-[var(--accent-primary)] hover:text-[var(--accent-primary)] flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" /> Nusxalash
                </button>
              </div>
              <pre
                className="p-4 rounded-xl text-xs overflow-x-auto max-h-96 overflow-y-auto font-mono"
                style={{
                  background: 'var(--bg-input)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-secondary)',
                }}
              >
                {extConf}
              </pre>
            </Card>
          )}
          {debugOutput && (
            <Card>
              <div className="flex items-center justify-between mb-3">
                <h2
                  className="text-sm font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Debug natija
                </h2>
                <button
                  onClick={() => setDebugOutput('')}
                  className="text-xs text-[var(--econ-negative)] hover:text-[var(--econ-negative)]"
                >
                  Tozalash
                </button>
              </div>
              <pre
                className="p-4 rounded-xl text-xs overflow-x-auto max-h-64 overflow-y-auto font-mono"
                style={{
                  background: 'var(--bg-input)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-secondary)',
                }}
              >
                {debugOutput}
              </pre>
            </Card>
          )}
          <Card>
            <h2
              className="text-sm font-semibold mb-3"
              style={{ color: 'var(--text-primary)' }}
            >
              Diagnostika buyruqlari (SSH orqali)
            </h2>
            <div className="space-y-2">
              {[
                'sudo asterisk -rx "pjsip show endpoints"',
                'sudo asterisk -rx "pjsip show aor uztelecom-aor"',
                'sudo asterisk -rx "pjsip show endpoint uztelecom-trunk"',
                'sudo asterisk -rx "pjsip show endpoint operator1"',
                'sudo asterisk -rx "pjsip qualify uztelecom-aor"',
                'sudo asterisk -rx "pjsip set logger on"',
                'sudo tail -f /var/log/asterisk/full',
              ].map((cmd) => (
                <div
                  key={cmd}
                  className="flex items-center justify-between p-2.5 rounded-lg group cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-secondary)',
                  }}
                  onClick={() => copyToClipboard(cmd)}
                >
                  <code
                    className="text-xs font-mono"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {cmd}
                  </code>
                  <Copy
                    className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}
                  />
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2
              className="text-sm font-semibold mb-3"
              style={{ color: 'var(--text-primary)' }}
            >
              Firewall buyruqlari
            </h2>
            <div className="space-y-2">
              {[
                'sudo ufw allow 5060/udp comment "SIP"',
                'sudo ufw allow 10000:20000/udp comment "RTP"',
                'sudo ufw reload',
              ].map((cmd) => (
                <div
                  key={cmd}
                  className="flex items-center justify-between p-2.5 rounded-lg group cursor-pointer"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-secondary)',
                  }}
                  onClick={() => copyToClipboard(cmd)}
                >
                  <code
                    className="text-xs font-mono"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {cmd}
                  </code>
                  <Copy
                    className="w-3.5 h-3.5 opacity-0 group-hover:opacity-60 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}
                  />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
      {showConfirm && (
        <Modal
          isOpen={showConfirm}
          onClose={() => setShowConfirm(false)}
          title="Tasdiqlash"
        >
          <p
            className="text-sm mb-6"
            style={{ color: 'var(--text-secondary)' }}
          >
            {confirmMessage}
          </p>
          <div className="flex gap-3 justify-end">
            <Button variant="secondary" onClick={() => setShowConfirm(false)}>
              Bekor qilish
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                confirmAction();
                setShowConfirm(false);
              }}
            >
              Tasdiqlash
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
