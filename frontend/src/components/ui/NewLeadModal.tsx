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
  Users,
  Globe,
  Briefcase,
  FileText,
  CheckCircle,
  Loader2,
  UserPlus,
  X,
  Mail,
  Calendar,
} from 'lucide-react';
import { operatorApi } from '@/lib/api';

interface CountryItem {
  id: string;
  name: string;
  code: string;
  flagUrl?: string;
}

interface NewLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (lead: any) => void;
  /** Pre-fill phone number (e.g. from dialer) */
  initialPhone?: string;
}

export function NewLeadModal({
  isOpen,
  onClose,
  onCreated,
  initialPhone,
}: NewLeadModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [phone, setPhone] = useState(initialPhone || '');
  const [email, setEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [targetCountry, setTargetCountry] = useState('');
  const [targetJob, setTargetJob] = useState('');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [countries, setCountries] = useState<CountryItem[]>([]);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const firstNameRef = useRef<HTMLInputElement>(null);

  // Fetch admin-created countries
  useEffect(() => {
    if (isOpen && countries.length === 0) {
      setCountriesLoading(true);
      operatorApi.getCountries()
        .then((res) => {
          const data = res.data?.data || res.data || [];
          setCountries(Array.isArray(data) ? data : []);
        })
        .catch(() => {
          setCountries([]);
        })
        .finally(() => setCountriesLoading(false));
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setFirstName('');
      setLastName('');
      setMiddleName('');
      setPhone(initialPhone || '');
      setEmail('');
      setBirthDate('');
      setTargetCountry('');
      setTargetJob('');
      setSource('');
      setDescription('');
      setError(null);
      setSuccess(false);
      setTimeout(() => firstNameRef.current?.focus(), 200);
    }
  }, [isOpen, initialPhone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!firstName.trim()) {
      setError('Ism kiritish majburiy');
      firstNameRef.current?.focus();
      return;
    }
    if (!lastName.trim()) {
      setError('Familiya kiritish majburiy');
      return;
    }
    if (!phone.trim()) {
      setError('Telefon raqam kiritish majburiy');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await operatorApi.createLead({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        middleName: middleName.trim() || undefined,
        phone: phone.trim(),
        email: email.trim() || undefined,
        birthDate: birthDate || undefined,
        targetCountry: targetCountry || undefined,
        targetJob: targetJob.trim() || undefined,
        source: source.trim() || undefined,
        description: description.trim() || undefined,
      });
      setSuccess(true);
      setTimeout(() => {
        onCreated(res.data?.lead || res.data);
        onClose();
      }, 800);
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

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm transition duration-200 outline-none bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:border-[var(--accent-primary)]/40 focus:ring-2 focus:ring-[var(--accent-primary)]/40';

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-[9999]">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity data-[closed]:opacity-0"
      />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel
            transition
            className="w-full max-w-lg transform overflow-hidden rounded-2xl shadow-2xl shadow-black/40 transition data-[closed]:scale-95 data-[closed]:opacity-0"
            style={{
              background: 'var(--bg-modal, var(--bg-card))',
              border: '1px solid var(--border-primary)',
            }}
          >
            {/* Success overlay */}
            {success && (
              <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-modal)] rounded-2xl">
                <div className="w-16 h-16 rounded-full bg-[var(--success-soft)] flex items-center justify-center mb-3 animate-[bounceIn_0.5s_ease-out]">
                  <CheckCircle className="w-8 h-8 text-[var(--econ-positive)]" />
                </div>
                <p className="text-lg font-semibold text-[var(--econ-positive)]">
                  Lead muvaffaqiyatli yaratildi!
                </p>
              </div>
            )}

            {/* Header */}
            <div className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--accent-primary)] via-[var(--accent-primary)] to-[var(--accent-primary)]" />
              <div className="relative px-6 pt-5 pb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg ">
                    <UserPlus className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <DialogTitle
                      className="text-base font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      Yangi lead qo'shish
                    </DialogTitle>
                    <p
                      className="text-xs mt-0.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Yangi mijoz ma'lumotlarini kiriting
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="px-6 pb-6 pt-2">
              {error && (
                <div className="mb-4 p-3 rounded-xl bg-[var(--error-soft)] border border-[var(--error)]/40 text-[var(--econ-negative)] text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 mb-3">
                {/* First name */}
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                    <User className="w-3 h-3" />
                    Ism <span className="text-[var(--econ-negative)]">*</span>
                  </label>
                  <input
                    ref={firstNameRef}
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Ism"
                    className={inputClass}
                    required
                  />
                </div>
                {/* Last name */}
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                    <User className="w-3 h-3" />
                    Familiya <span className="text-[var(--econ-negative)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Familiya"
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              {/* Middle name */}
              <div className="mb-3">
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                  <User className="w-3 h-3" />
                  Otasining ismi
                </label>
                <input
                  type="text"
                  value={middleName}
                  onChange={(e) => setMiddleName(e.target.value)}
                  placeholder="Otasining ismi (ixtiyoriy)"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                {/* Phone */}
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                    <Phone className="w-3 h-3" />
                    Telefon <span className="text-[var(--econ-negative)]">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className={inputClass}
                    required
                  />
                </div>
                {/* Birth date */}
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" />
                    Tug'ilgan sana
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3">
                {/* Country */}
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                    <Globe className="w-3 h-3" />
                    Maqsad davlat
                  </label>
                  <select
                    value={targetCountry}
                    onChange={(e) => setTargetCountry(e.target.value)}
                    className={inputClass}
                    disabled={countriesLoading}
                  >
                    <option value="">{countriesLoading ? 'Yuklanmoqda...' : 'Tanlang...'}</option>
                    {countries.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                {/* Job */}
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                    <Briefcase className="w-3 h-3" />
                    Kasb / Ish
                  </label>
                  <input
                    type="text"
                    value={targetJob}
                    onChange={(e) => setTargetJob(e.target.value)}
                    placeholder="Kasb (ixtiyoriy)"
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Email */}
              <div className="mb-3">
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                  <Mail className="w-3 h-3" />
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com (ixtiyoriy)"
                  className={inputClass}
                />
              </div>

              {/* Manba - kim tomonidan keldi */}
              <div className="mb-3">
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                  <Users className="w-3 h-3" />
                  Manba (kim tomonidan)
                </label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="Masalan: Telegram, Instagram, do'st tavsiyasi..."
                  className={inputClass}
                />
              </div>

              {/* Description */}
              <div className="mb-5">
                <label className="text-xs font-medium text-[var(--text-secondary)] mb-1 flex items-center gap-1.5">
                  <FileText className="w-3 h-3" />
                  Izoh
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qo'shimcha ma'lumot (ixtiyoriy)"
                  rows={2}
                  className={inputClass + ' resize-none'}
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || success}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] disabled:opacity-50 disabled:cursor-not-allowed shadow-lg  transition"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saqlanmoqda...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Lead yaratish
                    </>
                  )}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
