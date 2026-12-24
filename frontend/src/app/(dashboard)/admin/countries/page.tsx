'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, Modal, ConfirmModal } from '@/components/ui';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api';
import { validators, validateField } from '@/lib/validators';
import {
  Globe,
  Plus,
  Edit2,
  Trash2,
  Search,
  RefreshCw,
  Check,
  X,
  Flag,
} from 'lucide-react';

interface Country {
  id: string;
  name: string;
  code: string;
  flagUrl?: string;
  isActive: boolean;
  sortOrder?: number;
  createdAt: string;
}

// 3-harfli (alpha-3) → 2-harfli (alpha-2) mapping bayroqlar uchun
const ALPHA3_TO_ALPHA2: Record<string, string> = {
  AFG: 'af',
  ALB: 'al',
  DZA: 'dz',
  AND: 'ad',
  AGO: 'ao',
  ARG: 'ar',
  ARM: 'am',
  AUS: 'au',
  AUT: 'at',
  AZE: 'az',
  BHR: 'bh',
  BGD: 'bd',
  BLR: 'by',
  BEL: 'be',
  BIH: 'ba',
  BRA: 'br',
  BGR: 'bg',
  CAN: 'ca',
  CHL: 'cl',
  CHN: 'cn',
  COL: 'co',
  HRV: 'hr',
  CUB: 'cu',
  CYP: 'cy',
  CZE: 'cz',
  DNK: 'dk',
  EGY: 'eg',
  EST: 'ee',
  FIN: 'fi',
  FRA: 'fr',
  GEO: 'ge',
  DEU: 'de',
  GRC: 'gr',
  HUN: 'hu',
  ISL: 'is',
  IND: 'in',
  IDN: 'id',
  IRN: 'ir',
  IRQ: 'iq',
  IRL: 'ie',
  ISR: 'il',
  ITA: 'it',
  JPN: 'jp',
  JOR: 'jo',
  KAZ: 'kz',
  KEN: 'ke',
  KWT: 'kw',
  KGZ: 'kg',
  LVA: 'lv',
  LBN: 'lb',
  LBY: 'ly',
  LTU: 'lt',
  LUX: 'lu',
  MYS: 'my',
  MLT: 'mt',
  MEX: 'mx',
  MDA: 'md',
  MNG: 'mn',
  MNE: 'me',
  MAR: 'ma',
  NLD: 'nl',
  NZL: 'nz',
  NGA: 'ng',
  MKD: 'mk',
  NOR: 'no',
  OMN: 'om',
  PAK: 'pk',
  PAN: 'pa',
  PRY: 'py',
  PER: 'pe',
  PHL: 'ph',
  POL: 'pl',
  PRT: 'pt',
  QAT: 'qa',
  ROU: 'ro',
  RUS: 'ru',
  SAU: 'sa',
  SRB: 'rs',
  SGP: 'sg',
  SVK: 'sk',
  SVN: 'si',
  ZAF: 'za',
  KOR: 'kr',
  ESP: 'es',
  LKA: 'lk',
  SWE: 'se',
  CHE: 'ch',
  SYR: 'sy',
  TWN: 'tw',
  TJK: 'tj',
  THA: 'th',
  TUR: 'tr',
  TKM: 'tm',
  UKR: 'ua',
  ARE: 'ae',
  GBR: 'gb',
  USA: 'us',
  UZB: 'uz',
  VNM: 'vn',
  YEM: 'ye',
  ENG: 'gb',
  GER: 'de',
  SUI: 'ch',
  NED: 'nl',
  CRO: 'hr',
  SLO: 'si',
  BUL: 'bg',
  RUM: 'ro',
  LAT: 'lv',
  LIT: 'lt',
  SWI: 'ch',
  TRR: 'tr',
  BAA: 'ae', // Birlashgan Arab Amirliklari (UAE) — local Uzbek abbreviation
};

/** Davlat kodi (2 yoki 3 harfli) → flagcdn 2 harfli kod */
const getFlag2Code = (code: string): string => {
  const upper = code.toUpperCase();
  if (upper.length === 2) return upper.toLowerCase();
  return ALPHA3_TO_ALPHA2[upper] || upper.slice(0, 2).toLowerCase();
};

/** Davlat kodi asosida flagcdn URL generatsiya (DB ga yozish uchun) */
const autoFlagUrl = (code: string): string =>
  `/proxy/flags/w80/${getFlag2Code(code)}.png`;

type FormErrors = Record<string, string | null>;

export default function AdminCountriesPage() {
  const { success, error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [countries, setCountries] = useState<Country[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCountry, setEditingCountry] = useState<Country | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    flagUrl: '',
    isActive: true,
    sortOrder: 0,
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Delete confirm
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingCountry, setDeletingCountry] = useState<Country | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchCountries = useCallback(async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    try {
      const response = await adminApi.getCountries();
      setCountries(response.data || []);
    } catch {
      toastError('Davlatlarni yuklashda xatolik yuz berdi');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchCountries();
  }, [fetchCountries]);

  const validateForm = (): boolean => {
    const errors: FormErrors = {};
    errors.name = validateField(formData.name, [
      validators.required('Davlat nomi'),
    ]);
    errors.code = validateField(formData.code, [
      validators.required('Davlat kodi'),
      validators.countryCode(),
    ]);
    setFormErrors(errors);
    return !Object.values(errors).some(Boolean);
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      // Bayroq URL bo'sh bo'lsa avtomatik generatsiya
      const payload = {
        ...formData,
        flagUrl: formData.flagUrl.trim() || autoFlagUrl(formData.code),
      };
      if (editingCountry) {
        await adminApi.updateCountry(editingCountry.id, payload);
        success('Davlat muvaffaqiyatli yangilandi');
      } else {
        await adminApi.createCountry(payload);
        success('Davlat muvaffaqiyatli yaratildi');
      }
      setShowModal(false);
      setEditingCountry(null);
      setFormData({
        name: '',
        code: '',
        flagUrl: '',
        isActive: true,
        sortOrder: 0,
      });
      setFormErrors({});
      fetchCountries();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message || 'Davlat saqlashda xatolik yuz berdi',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (country: Country) => {
    setEditingCountry(country);
    setFormData({
      name: country.name,
      code: country.code,
      flagUrl: country.flagUrl || '',
      isActive: country.isActive,
      sortOrder: country.sortOrder || 0,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const openDelete = (country: Country) => {
    setDeletingCountry(country);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!deletingCountry) return;
    setIsDeleting(true);
    try {
      await adminApi.deleteCountry(deletingCountry.id);
      setShowDeleteModal(false);
      setDeletingCountry(null);
      success("Davlat muvaffaqiyatli o'chirildi");
      fetchCountries();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message || "Davlat o'chirishda xatolik yuz berdi",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleActive = async (country: Country) => {
    try {
      await adminApi.updateCountry(country.id, { isActive: !country.isActive });
      success(
        `${country.name} ${!country.isActive ? 'faollashtirildi' : 'nofaol qilindi'}`,
      );
      fetchCountries();
    } catch {
      toastError("Status o'zgartirishda xatolik yuz berdi");
    }
  };

  const filteredCountries = useMemo(
    () =>
      countries.filter(
        (c) =>
          c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          c.code.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [countries, searchQuery],
  );

  const FieldError = ({ error }: { error?: string | null }) =>
    error ? <p className="mt-1 text-xs text-[var(--econ-negative)]">{error}</p> : null;

  const inputClass = (hasError?: string | null) =>
    `w-full px-3 py-2 bg-[var(--bg-surface)] border rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 transition-colors ${
      hasError
        ? 'border-[var(--error)]/40 focus:ring-[var(--error)]/40'
        : 'border-[var(--border-primary)] focus:ring-[var(--accent-primary)]/40'
    }`;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Breadcrumb
          items={[{ label: 'Admin', href: '/admin' }, { label: 'Davlatlar' }]}
        />
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
            <Globe className="h-5 w-5 text-[var(--accent-primary)]" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Davlatlar
            </h1>
            <p className="text-[var(--text-muted)] text-sm">
              Davlatlar yuklanmoqda...
            </p>
          </div>
        </div>
        <CardGridSkeleton count={8} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'Davlatlar' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--success)]/[0.04] to-[var(--success)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--success)]/[0.03] to-[var(--success)]/[0.01]" />

        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--success)]/40">
                <Globe className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Davlatlar
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  {countries.length} ta davlat,{' '}
                  {countries.filter((c) => c.isActive).length} ta faol
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchCountries(true)}
                disabled={isRefreshing}
                className="text-[var(--text-secondary)]"
                aria-label="Yangilash"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditingCountry(null);
                  setFormData({
                    name: '',
                    code: '',
                    flagUrl: '',
                    isActive: true,
                    sortOrder: 0,
                  });
                  setFormErrors({});
                  setShowModal(true);
                }}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs"
              >
                <Plus className="h-4 w-4 mr-2" />
                Yangi davlat
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="crm-card p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Davlat nomi yoki kod bo'yicha qidirish..."
            className="w-full pl-10 pr-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 text-sm"
            aria-label="Davlatlarni qidirish"
          />
        </div>
      </div>
      {filteredCountries.length === 0 ? (
        <div className="crm-card py-12 text-center">
          <div className="w-14 h-14 rounded-xl bg-white/[0.04] flex items-center justify-center mx-auto mb-3">
            <Globe className="h-7 w-7 text-[var(--text-dim)]" />
          </div>
          <p className="font-medium text-[var(--text-primary)]">
            Davlatlar topilmadi
          </p>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Yangi davlat qo&apos;shing yoki qidiruvni o&apos;zgartiring
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filteredCountries.map((country) => (
            <div
              key={country.id}
              className="crm-card p-4 hover:border-[var(--success)]/40 transition-colors"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-9 rounded-lg overflow-hidden border border-[var(--border-primary)] flex items-center justify-center bg-white/[0.04]">
                    <FlagIcon
                      code={getFlag2Code(country.code)}
                      size={48}
                      className="!w-full !h-full object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="font-medium text-[var(--text-primary)] text-sm">
                      {country.name}
                    </h3>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      {country.code}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => handleToggleActive(country)}
                  className={`p-1.5 rounded-lg transition-colors ${country.isActive ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-white/[0.04] text-[var(--text-dim)]'}`}
                  aria-label={
                    country.isActive ? 'Nofaol qilish' : 'Faollashtirish'
                  }
                >
                  {country.isActive ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <X className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 text-sm text-[var(--text-muted)] mb-3 p-2.5 rounded-lg bg-[var(--bg-surface)]">
                <Flag className="h-4 w-4 text-[var(--accent-primary)]" />
                <span
                  className={`font-medium text-sm ${country.isActive ? 'text-[var(--econ-positive)]' : 'text-[var(--text-dim)]'}`}
                >
                  {country.isActive ? 'Faol' : 'Nofaol'}
                </span>
                {country.sortOrder ? (
                  <span className="text-xs ml-auto">
                    Tartib: {country.sortOrder}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-primary)]">
                <button
                  onClick={() => handleEdit(country)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--success-soft)] hover:text-[var(--econ-positive)] transition-colors text-sm"
                  aria-label={`${country.name} tahrirlash`}
                >
                  <Edit2 className="h-4 w-4" />
                  Tahrirlash
                </button>
                <button
                  onClick={() => openDelete(country)}
                  className="p-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-dim)] hover:bg-[var(--error-soft)] hover:text-[var(--econ-negative)] transition-colors"
                  aria-label={`${country.name} o'chirish`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingCountry(null);
        }}
        title={editingCountry ? 'Davlatni tahrirlash' : 'Yangi davlat'}
      >
        <div className="space-y-4">
          <div className="flex justify-center">
            {formData.flagUrl ? (
              <div className="w-24 h-16 rounded-xl overflow-hidden border border-[var(--border-primary)]">
                <img
                  src={formData.flagUrl}
                  alt="Bayroq"
                  className="w-full h-full object-cover"
                />
              </div>
            ) : formData.code && formData.code.length >= 2 ? (
              <div className="w-24 h-16 rounded-xl overflow-hidden border border-[var(--border-primary)] flex items-center justify-center bg-white/[0.04]">
                <FlagIcon code={getFlag2Code(formData.code)} size={40} />
              </div>
            ) : (
              <div className="w-16 h-16 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center text-3xl">
                🏳️
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Davlat nomi *
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => {
                setFormData({ ...formData, name: e.target.value });
                if (formErrors.name)
                  setFormErrors({ ...formErrors, name: null });
              }}
              placeholder="Germaniya"
              className={inputClass(formErrors.name)}
              aria-invalid={!!formErrors.name}
            />
            <FieldError error={formErrors.name} />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Davlat kodi *
            </label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => {
                setFormData({
                  ...formData,
                  code: e.target.value.toUpperCase(),
                });
                if (formErrors.code)
                  setFormErrors({ ...formErrors, code: null });
              }}
              placeholder="DE"
              maxLength={3}
              className={`${inputClass(formErrors.code)} font-mono`}
              aria-invalid={!!formErrors.code}
            />
            <FieldError error={formErrors.code} />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Bayroq rasmi (URL)
            </label>
            <input
              type="text"
              value={formData.flagUrl}
              onChange={(e) =>
                setFormData({ ...formData, flagUrl: e.target.value })
              }
              placeholder="https://example.com/flag.png"
              className={inputClass()}
            />
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Bo&apos;sh qoldirsangiz davlat kodi asosida avtomatik bayroq
              ko&apos;rinadi
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Tartib raqami
            </label>
            <input
              type="number"
              value={formData.sortOrder}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  sortOrder: parseInt(e.target.value) || 0,
                })
              }
              placeholder="0"
              className={inputClass()}
            />
          </div>

          <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg">
            <div>
              <p className="font-medium text-[var(--text-primary)] text-sm">
                Faol holati
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Bu davlat tizimda ko&apos;rinsinmi?
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setFormData({ ...formData, isActive: !formData.isActive })
              }
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${formData.isActive ? 'bg-[var(--success-soft)]' : 'bg-[var(--bg-surface)]'}`}
              role="switch"
              aria-checked={formData.isActive}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${formData.isActive ? 'translate-x-6' : 'translate-x-1'}`}
              />
            </button>
          </div>

          <div className="flex gap-2 pt-3 border-t border-[var(--border-primary)]">
            <Button
              variant="outline"
              className="flex-1 text-[var(--text-secondary)]"
              onClick={() => {
                setShowModal(false);
                setEditingCountry(null);
              }}
            >
              Bekor
            </Button>
            <Button
              className="flex-1 bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
              onClick={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="Davlatni o'chirish"
        message={`${deletingCountry?.name || ''} davlatni o'chirishni tasdiqlaysizmi? Bu amalni qaytarib bo'lmaydi.`}
        confirmText="O'chirish"
        cancelText="Bekor qilish"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
