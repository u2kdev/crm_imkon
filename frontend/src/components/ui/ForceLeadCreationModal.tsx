'use client';

import { useState, useEffect, useRef } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react';
import {
  Phone,
  User,
  Globe,
  Briefcase,
  FileText,
  AlertTriangle,
  CheckCircle,
  Loader2,
  Lock,
  Clock,
  UserPlus,
} from 'lucide-react';
import { operatorApi } from '@/lib/api';
import type { PendingLeadCreation } from '@/contexts/PhoneContext';

// Common target countries for this CRM (work abroad)
const TARGET_COUNTRIES = [
  'Janubiy Koreya',
  'Yaponiya',
  'Germaniya',
  'Polsha',
  'Chexiya',
  'Turkiya',
  'Rossiya',
  'AQSH',
  'Kanada',
  'Italiya',
  'Finlyandiya',
  'Litva',
  'Latviya',
  'Vengriya',
  'Boshqa',
];

function formatPhoneDisplay(phone: string): string {
  if (!phone) return '';
  const clean = phone.replace(/[^0-9]/g, '');
  if (clean.length === 12 && clean.startsWith('998')) {
    return `+${clean.slice(0, 3)} (${clean.slice(3, 5)}) ${clean.slice(5, 8)}-${clean.slice(8, 10)}-${clean.slice(10, 12)}`;
  }
  if (clean.length >= 9) {
    const d = clean.slice(-9);
    return `+998 (${d.slice(0, 2)}) ${d.slice(2, 5)}-${d.slice(5, 7)}-${d.slice(7, 9)}`;
  }
  return phone;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface ForceLeadCreationModalProps {
  pending: PendingLeadCreation;
  onCreated: () => void;
}

export function ForceLeadCreationModal({
  pending,
  onCreated,
}: ForceLeadCreationModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [targetCountry, setTargetCountry] = useState('');
  const [targetJob, setTargetJob] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [shake, setShake] = useState(false);
  const firstNameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Focus first field on mount
    setTimeout(() => firstNameRef.current?.focus(), 300);
  }, []);

  // Prevent closing — always open
  const handleClose = () => {
    setShake(true);
    setTimeout(() => setShake(false), 600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate required fields
    if (!firstName.trim()) {
      setError('Ism kiritish majburiy');
      firstNameRef.current?.focus();
      return;
    }
    if (!lastName.trim()) {
      setError('Familiya kiritish majburiy');
      return;
    }

    setIsSubmitting(true);

    try {
      await operatorApi.createLead({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        middleName: middleName.trim() || undefined,
        phone: pending.phone,
        targetCountry: targetCountry || undefined,
        targetJob: targetJob.trim() || undefined,
        description: description.trim() || undefined,
      });

      setSuccess(true);
      setTimeout(() => {
        onCreated();
      }, 1200);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Lead yaratishda xatolik yuz berdi';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={true} onClose={handleClose} className="relative z-[9999]">
      <DialogBackdrop className="fixed inset-0 bg-black/70 backdrop-blur-md" />

      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-3 sm:p-4">
          <DialogPanel
            className={`w-full max-w-lg transform overflow-hidden rounded-3xl shadow-2xl shadow-black/50 transition duration-300 ${
              shake ? 'animate-[headShake_0.6s_ease-in-out]' : ''
            }`}
            style={{
              background: 'var(--bg-modal)',
              border: '1px solid var(--border-primary)',
            }}
          >
            <div className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--warning)] via-[var(--warning)] to-[var(--error)]" />
              <div className="relative px-6 pt-6 pb-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[var(--warning)] to-[var(--warning)] flex items-center justify-center shadow-lg ">
                    <Lock className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <DialogTitle
                      className="text-lg font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Lead yaratish majburiy
                    </DialogTitle>
                    <p
                      className="text-xs mt-0.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      CRM da davom etish uchun leadni bazaga saqlang
                    </p>
                  </div>
                </div>
                <div
                  className="flex items-center gap-4 p-3 rounded-xl mt-2"
                  style={{
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-secondary)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[var(--econ-positive)]" />
                    <span
                      className="text-sm font-medium"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {formatPhoneDisplay(pending.phone)}
                    </span>
                  </div>
                  {pending.callDuration > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span
                        className="text-xs"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {formatDuration(pending.callDuration)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)]" />
                    <span className="text-xs font-medium text-[var(--warning)]">
                      Noma&apos;lum raqam
                    </span>
                  </div>
                </div>
              </div>
            </div>
            {success ? (
              <div className="px-6 pb-8 pt-4">
                <div className="flex flex-col items-center gap-3 py-8">
                  <div className="w-16 h-16 rounded-full bg-[var(--success-soft)] flex items-center justify-center">
                    <CheckCircle className="w-8 h-8 text-[var(--econ-positive)]" />
                  </div>
                  <p
                    className="text-lg font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Lead muvaffaqiyatli yaratildi!
                  </p>
                  <p
                    className="text-sm"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    CRM ga qaytmoqdasiz...
                  </p>
                </div>
              </div>
            ) : (
              /* Form */
              <form onSubmit={handleSubmit} className="px-6 pb-6 pt-2">
                {error && (
                  <div className="mb-4 p-3 rounded-xl bg-[var(--error-soft)] border border-[var(--error)]/40 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-[var(--econ-negative)] mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-[var(--econ-negative)]">{error}</p>
                  </div>
                )}

                <div className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        className="block text-xs font-medium mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          Ism <span className="text-[var(--econ-negative)]">*</span>
                        </span>
                      </label>
                      <input
                        ref={firstNameRef}
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Ismni kiriting"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none placeholder:opacity-40"
                        style={{
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-primary)',
                          color: 'var(--text-primary)',
                        }}
                        onFocus={(e) =>
                          (e.target.style.borderColor = 'var(--border-active)')
                        }
                        onBlur={(e) =>
                          (e.target.style.borderColor = 'var(--border-primary)')
                        }
                      />
                    </div>
                    <div>
                      <label
                        className="block text-xs font-medium mb-1.5"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3" />
                          Familiya <span className="text-[var(--econ-negative)]">*</span>
                        </span>
                      </label>
                      <input
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        placeholder="Familiyani kiriting"
                        required
                        className="w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none placeholder:opacity-40"
                        style={{
                          background: 'var(--bg-input)',
                          border: '1px solid var(--border-primary)',
                          color: 'var(--text-primary)',
                        }}
                        onFocus={(e) =>
                          (e.target.style.borderColor = 'var(--border-active)')
                        }
                        onBlur={(e) =>
                          (e.target.style.borderColor = 'var(--border-primary)')
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Otasining ismi (ixtiyoriy)
                    </label>
                    <input
                      value={middleName}
                      onChange={(e) => setMiddleName(e.target.value)}
                      placeholder="Otasining ismini kiriting"
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none placeholder:opacity-40"
                      style={{
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-primary)',
                        color: 'var(--text-primary)',
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderColor = 'var(--border-active)')
                      }
                      onBlur={(e) =>
                        (e.target.style.borderColor = 'var(--border-primary)')
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="flex items-center gap-1">
                        <Globe className="w-3 h-3" />
                        Maqsad davlat (ixtiyoriy)
                      </span>
                    </label>
                    <select
                      value={targetCountry}
                      onChange={(e) => setTargetCountry(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none appearance-none cursor-pointer"
                      style={{
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-primary)',
                        color: targetCountry
                          ? 'var(--text-primary)'
                          : 'var(--text-muted)',
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderColor = 'var(--border-active)')
                      }
                      onBlur={(e) =>
                        (e.target.style.borderColor = 'var(--border-primary)')
                      }
                    >
                      <option value="">Davlatni tanlang</option>
                      {TARGET_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="flex items-center gap-1">
                        <Briefcase className="w-3 h-3" />
                        Maqsad kasb (ixtiyoriy)
                      </span>
                    </label>
                    <input
                      value={targetJob}
                      onChange={(e) => setTargetJob(e.target.value)}
                      placeholder="Masalan: Zavod ishchisi, Quruvchi..."
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none placeholder:opacity-40"
                      style={{
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-primary)',
                        color: 'var(--text-primary)',
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderColor = 'var(--border-active)')
                      }
                      onBlur={(e) =>
                        (e.target.style.borderColor = 'var(--border-primary)')
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        Qo&apos;ng&apos;iroq haqida izoh (ixtiyoriy)
                      </span>
                    </label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Qo'ng'iroq haqida qisqacha ma'lumot..."
                      rows={2}
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none resize-none placeholder:opacity-40"
                      style={{
                        background: 'var(--bg-input)',
                        border: '1px solid var(--border-primary)',
                        color: 'var(--text-primary)',
                      }}
                      onFocus={(e) =>
                        (e.target.style.borderColor = 'var(--border-active)')
                      }
                      onBlur={(e) =>
                        (e.target.style.borderColor = 'var(--border-primary)')
                      }
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={
                    isSubmitting || !firstName.trim() || !lastName.trim()
                  }
                  className="w-full mt-5 py-3 rounded-xl font-semibold text-sm text-white transition duration-200 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    background:
                      isSubmitting || !firstName.trim() || !lastName.trim()
                        ? 'var(--text-dim)'
                        : 'linear-gradient(135deg, var(--accent-primary), var(--accent-primary))',
                    boxShadow:
                      firstName.trim() && lastName.trim() && !isSubmitting
                        ? '0 4px 14px -2px rgba(59, 130, 246, 0.4)'
                        : 'none',
                  }}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saqlanmoqda...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Lead yaratish va davom etish
                    </>
                  )}
                </button>
                <div className="mt-3 flex items-center justify-center gap-1.5">
                  <Lock className="w-3 h-3 text-[var(--warning)]" />
                  <p className="text-[11px] text-[var(--warning)]">
                    Lead bazaga qo&apos;shilmaguncha CRM bloklangan
                  </p>
                </div>
              </form>
            )}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
