'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { ropApi } from '@/lib/api';
import { getCountryIso } from '@/lib/flag-utils';
import {
  Briefcase,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Search,
  ExternalLink,
  DollarSign,
  ToggleLeft,
  ToggleRight,
  Eye,
  EyeOff,
  Calendar,
  Globe,
  ChevronDown,
  Check,
} from 'lucide-react';

import { FlagIcon } from '@/components/ui/FlagIcon';

function FlagImg({
  name,
  code,
  size = 16,
}: {
  name?: string;
  code?: string;
  size?: number;
}) {
  const iso = getCountryIso(name, code);
  if (!iso)
    return (
      <Globe
        className="text-[var(--text-dim)]"
        style={{ width: size, height: size }}
      />
    );
  return <FlagIcon code={iso} size={size} />;
}
interface Vacancy {
  id: string;
  title: string;
  description?: string;
  countryId: string;
  country?: { id: string; name: string; code?: string; flagUrl?: string };
  jobId: string;
  job?: { id: string; title: string };
  salaryFrom?: number;
  salaryTo?: number;
  currency?: string;
  requirements?: string;
  requiredDocuments?: string[];
  isActive: boolean;
  expiresAt?: string;
  createdAt: string;
  links?: {
    id: string;
    code: string;
    totalViews: number;
    totalSubmissions: number;
    isActive: boolean;
  }[];
}

interface Country {
  id: string;
  name: string;
  code?: string;
  flagUrl?: string;
  isActive?: boolean;
}

interface Job {
  id: string;
  title: string;
  countryId: string;
  description?: string;
  isActive?: boolean;
}
const formatMoney = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const formatDate = (d: string) => {
  try {
    return new Date(d).toLocaleDateString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return d;
  }
};

const getSalaryText = (v: Vacancy) => {
  if (!v.salaryFrom && !v.salaryTo) return null;
  const cur = v.currency || '$';
  if (v.salaryFrom && v.salaryTo)
    return `${cur}${formatMoney(v.salaryFrom)} – ${formatMoney(v.salaryTo)}`;
  if (v.salaryFrom) return `${cur}${formatMoney(v.salaryFrom)}+`;
  return `${cur}${formatMoney(v.salaryTo!)}`;
};

export default function VacanciesPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [vacancies, setVacancies] = useState<Vacancy[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterStatus, setFilterStatus] = useState<
    'all' | 'active' | 'inactive'
  >('all');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState<Vacancy | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    countryId: '',
    jobId: '',
    salaryFrom: '',
    salaryTo: '',
    currency: '$',
    requirements: '',
    isActive: true,
    expiresAt: '',
  });

  // Delete confirm
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Country dropdown
  const [countryDropOpen, setCountryDropOpen] = useState(false);
  const countryDropRef = useRef<HTMLDivElement>(null);

  // Form country dropdown
  const [formCountryDropOpen, setFormCountryDropOpen] = useState(false);
  const formCountryDropRef = useRef<HTMLDivElement>(null);

  // Form job dropdown
  const [formJobDropOpen, setFormJobDropOpen] = useState(false);
  const formJobDropRef = useRef<HTMLDivElement>(null);

  // Close country/job dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        countryDropRef.current &&
        !countryDropRef.current.contains(e.target as Node)
      ) {
        setCountryDropOpen(false);
      }
      if (
        formCountryDropRef.current &&
        !formCountryDropRef.current.contains(e.target as Node)
      ) {
        setFormCountryDropOpen(false);
      }
      if (
        formJobDropRef.current &&
        !formJobDropRef.current.contains(e.target as Node)
      ) {
        setFormJobDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [vacRes, countriesRes, jobsRes] = await Promise.all([
        ropApi.getVacancies(),
        ropApi.getCountries().catch(() => ({ data: [] })),
        ropApi.getJobs().catch(() => ({ data: [] })),
      ]);
      const vacs: Vacancy[] = Array.isArray(vacRes.data) ? vacRes.data : [];
      setVacancies(vacs);

      // ropApi.getCountries bo'sh kelsa, vakansiyalardan davlatlarni olish
      const rawCtrs = countriesRes.data?.data || countriesRes.data;
      let ctrs: Country[] = Array.isArray(rawCtrs) ? rawCtrs : [];
      if (!ctrs.length && vacs.length) {
        const seen = new Set<string>();
        ctrs = vacs
          .filter(
            (v) =>
              v.country && !seen.has(v.country.id) && seen.add(v.country.id),
          )
          .map((v) => ({
            id: v.country!.id,
            name: v.country!.name,
            code: v.country!.code,
            flagUrl: v.country!.flagUrl,
          }));
      }
      setCountries(ctrs);
      const rawJobs = jobsRes.data?.data || jobsRes.data;
      setAllJobs(Array.isArray(rawJobs) ? rawJobs : []);
    } catch (err) {
      console.error('Error loading vacancies:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const jobsForCountry = formData.countryId
    ? allJobs.filter((j) => j.countryId === formData.countryId)
    : allJobs;

  const openCreateModal = () => {
    setEditingVacancy(null);
    setFormData({
      title: '',
      description: '',
      countryId: '',
      jobId: '',
      salaryFrom: '',
      salaryTo: '',
      currency: '$',
      requirements: '',
      isActive: true,
      expiresAt: '',
    });
    setShowModal(true);
  };

  const openEditModal = (v: Vacancy) => {
    setEditingVacancy(v);
    setFormData({
      title: v.title,
      description: v.description || '',
      countryId: v.countryId || v.country?.id || '',
      jobId: v.jobId || v.job?.id || '',
      salaryFrom: v.salaryFrom ? String(v.salaryFrom) : '',
      salaryTo: v.salaryTo ? String(v.salaryTo) : '',
      currency: v.currency || '$',
      requirements: v.requirements || '',
      isActive: v.isActive,
      expiresAt: v.expiresAt ? v.expiresAt.split('T')[0] : '',
    });
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!formData.title.trim() || !formData.countryId) return;
    setIsSubmitting(true);
    try {
      const payload: any = {
        title: formData.title.trim(),
        description: formData.description.trim() || undefined,
        countryId: formData.countryId,
        jobId: formData.jobId || undefined,
        salaryFrom: formData.salaryFrom
          ? Number(formData.salaryFrom)
          : undefined,
        salaryTo: formData.salaryTo ? Number(formData.salaryTo) : undefined,
        currency: formData.currency || undefined,
        requirements: formData.requirements.trim() || undefined,
        expiresAt: formData.expiresAt || undefined,
      };

      if (editingVacancy) {
        payload.isActive = formData.isActive;
        await ropApi.updateVacancy(editingVacancy.id, payload);
      } else {
        await ropApi.createVacancy(payload);
      }
      setShowModal(false);
      fetchData();
    } catch (err) {
      console.error('Error saving vacancy:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggle = async (v: Vacancy) => {
    try {
      await ropApi.updateVacancy(v.id, { isActive: !v.isActive });
      setVacancies((prev) =>
        prev.map((item) =>
          item.id === v.id ? { ...item, isActive: !item.isActive } : item,
        ),
      );
    } catch (err) {
      console.error('Error toggling vacancy:', err);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await ropApi.deleteVacancy(deleteId);
      setDeleteId(null);
      fetchData();
    } catch (err) {
      console.error('Error deleting vacancy:', err);
    }
  };

  const filtered = vacancies.filter((v) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      v.title.toLowerCase().includes(q) ||
      v.country?.name?.toLowerCase().includes(q) ||
      v.job?.title?.toLowerCase().includes(q);
    const matchCountry =
      !filterCountry ||
      v.countryId === filterCountry ||
      v.country?.id === filterCountry;
    const matchStatus =
      filterStatus === 'all' ||
      (filterStatus === 'active' && v.isActive) ||
      (filterStatus === 'inactive' && !v.isActive);
    return matchSearch && matchCountry && matchStatus;
  });

  const totalActive = vacancies.filter((v) => v.isActive).length;
  const totalInactive = vacancies.length - totalActive;
  const totalLinks = vacancies.reduce((s, v) => s + (v.links?.length || 0), 0);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Vakansiyalar
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Vakansiyalarni boshqarish va Apply sahifasiga ulash
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4 mr-2" />
          Yangi vakansiya
        </Button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: 'Jami',
            value: vacancies.length,
            color: 'text-[var(--accent-primary)]',
            bg: 'bg-[var(--accent-muted)]',
            icon: Briefcase,
          },
          {
            label: 'Faol',
            value: totalActive,
            color: 'text-[var(--econ-positive)]',
            bg: 'bg-[var(--success-soft)]',
            icon: Eye,
          },
          {
            label: 'Nofaol',
            value: totalInactive,
            color: 'text-[var(--econ-negative)]',
            bg: 'bg-[var(--error-soft)]',
            icon: EyeOff,
          },
          {
            label: 'Linklar',
            value: totalLinks,
            color: 'text-[var(--accent-primary)]',
            bg: 'bg-[var(--accent-muted)]',
            icon: ExternalLink,
          },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-[var(--bg-card)] rounded-xl p-4 border border-[var(--border-primary)]"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-dim)]">{s.label}</p>
                <p className={`text-2xl font-bold mt-1 ${s.color}`}>
                  {s.value}
                </p>
              </div>
              <div
                className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center`}
              >
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Vakansiya, davlat yoki ish nomi bo'yicha qidiring..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-transparent"
          />
        </div>
        <div className="relative" ref={countryDropRef}>
          <button
            onClick={() => setCountryDropOpen((p) => !p)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm min-w-[180px] justify-between"
            title="Davlat filtri"
          >
            <span className="flex items-center gap-2 text-[var(--text-primary)]">
              {filterCountry ? (
                <>
                  <FlagImg
                    name={countries.find((c) => c.id === filterCountry)?.name}
                    code={countries.find((c) => c.id === filterCountry)?.code}
                    size={16}
                  />
                  {countries.find((c) => c.id === filterCountry)?.name}
                </>
              ) : (
                <>
                  <Globe className="h-4 w-4 text-[var(--text-dim)]" />
                  Barcha davlatlar
                </>
              )}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--text-dim)] transition-transform ${countryDropOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {countryDropOpen && (
            <div className="absolute top-full mt-1 left-0 w-[220px] bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-[9999] max-h-[280px] overflow-y-auto py-1">
              <button
                onClick={() => {
                  setFilterCountry('');
                  setCountryDropOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${
                  !filterCountry
                    ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                <Globe className="h-4 w-4 text-[var(--text-dim)]" />
                Barcha davlatlar
                {!filterCountry && (
                  <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                )}
              </button>
              {countries.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setFilterCountry(c.id);
                    setCountryDropOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${
                    filterCountry === c.id
                      ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  <FlagImg name={c.name} code={c.code} size={16} />
                  {c.name}
                  {filterCountry === c.id && (
                    <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <select
          value={filterStatus}
          onChange={(e) =>
            setFilterStatus(e.target.value as 'all' | 'active' | 'inactive')
          }
          className="px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm min-w-[130px]"
          title="Status filtri"
        >
          <option value="all">Barchasi</option>
          <option value="active">Faol</option>
          <option value="inactive">Nofaol</option>
        </select>
      </div>
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((v) => {
            const salary = getSalaryText(v);
            const linkCount = v.links?.length || 0;
            const totalViews =
              v.links?.reduce((s, l) => s + (l.totalViews || 0), 0) || 0;
            const totalSubs =
              v.links?.reduce((s, l) => s + (l.totalSubmissions || 0), 0) || 0;

            return (
              <div
                key={v.id}
                className={`bg-[var(--bg-card)] rounded-xl border transition ${
                  v.isActive
                    ? 'border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 hover:shadow-lg hover:'
                    : 'border-[var(--border-primary)] opacity-60'
                }`}
              >
                <div className="p-5 pb-3">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg flex-shrink-0 flex items-center justify-center ${
                          v.isActive
                            ? 'bg-[var(--accent-muted)]'
                            : 'bg-[var(--bg-surface)]'
                        }`}
                      >
                        <Briefcase
                          className={`h-5 w-5 ${v.isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-dim)]'}`}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {v.title}
                        </h3>
                        {v.job && (
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            {v.job.title}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleToggle(v)}
                      className="flex-shrink-0 ml-2"
                      title={v.isActive ? 'Nofaol qilish' : 'Faol qilish'}
                    >
                      {v.isActive ? (
                        <ToggleRight className="h-7 w-7 text-[var(--econ-positive)]" />
                      ) : (
                        <ToggleLeft className="h-7 w-7 text-[var(--text-dim)]" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] mb-2">
                    {v.country && (
                      <span className="flex items-center gap-1.5">
                        <FlagImg
                          name={v.country.name}
                          code={v.country.code}
                          size={16}
                        />
                        {v.country.name}
                      </span>
                    )}
                    {salary && (
                      <span className="flex items-center gap-1 text-[var(--econ-positive)] font-medium">
                        <DollarSign className="h-3 w-3" />
                        {salary}
                      </span>
                    )}
                  </div>
                  {v.description && (
                    <p className="text-xs text-[var(--text-dim)] line-clamp-2 mb-2">
                      {v.description}
                    </p>
                  )}
                  {v.requirements && (
                    <p className="text-xs text-[var(--text-dim)] line-clamp-1 mb-2">
                      <span className="text-[var(--text-muted)]">
                        Talablar:
                      </span>{' '}
                      {v.requirements}
                    </p>
                  )}
                  {v.expiresAt && (
                    <div className="flex items-center gap-1 text-[11px] text-[var(--warning)] mb-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(v.expiresAt)} gacha
                    </div>
                  )}
                </div>
                <div className="px-5 py-3 border-t border-[var(--border-primary)] flex items-center justify-between">
                  <div className="flex items-center gap-3 text-[11px] text-[var(--text-dim)]">
                    <span
                      className="flex items-center gap-1"
                      title="Linklar soni"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {linkCount}
                    </span>
                    <span title="Ko'rishlar">{totalViews} ko'rish</span>
                    <span className="text-[var(--econ-positive)]" title="Arizalar">
                      {totalSubs} ariza
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/rop/links?vacancyId=${v.id}`}
                      className="p-1.5 rounded text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition"
                      title="Link yaratish"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      onClick={() => openEditModal(v)}
                      className="p-1.5 rounded text-[var(--text-dim)] hover:text-[var(--warning)] hover:bg-[var(--warning-soft)] transition"
                      title="Tahrirlash"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteId(v.id)}
                      className="p-1.5 rounded text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition"
                      title="O'chirish"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] py-16 text-center">
          <Briefcase className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
          <p className="text-[var(--text-muted)] font-medium">
            Vakansiyalar topilmadi
          </p>
          <p className="text-xs text-[var(--text-dim)] mt-1">
            {vacancies.length === 0
              ? 'Yangi vakansiya yaratish uchun "Yangi vakansiya" tugmasini bosing'
              : "Filtrlarni o'zgartirib ko'ring"}
          </p>
        </div>
      )}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={
          editingVacancy ? 'Vakansiyani tahrirlash' : 'Yangi vakansiya yaratish'
        }
      >
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Vakansiya nomi *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
              placeholder="masalan: Quruvchi - Germaniya"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Davlat *
              </label>
              <div className="relative" ref={formCountryDropRef}>
                <button
                  type="button"
                  onClick={() => setFormCountryDropOpen((p) => !p)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm"
                  title="Davlat tanlash"
                >
                  <span className="flex items-center gap-2 text-[var(--text-primary)]">
                    {formData.countryId ? (
                      <>
                        <FlagImg
                          name={
                            countries.find((c) => c.id === formData.countryId)
                              ?.name
                          }
                          code={
                            countries.find((c) => c.id === formData.countryId)
                              ?.code
                          }
                          size={16}
                        />
                        {
                          countries.find((c) => c.id === formData.countryId)
                            ?.name
                        }
                      </>
                    ) : (
                      <span className="text-[var(--text-dim)]">Tanlang</span>
                    )}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[var(--text-dim)] transition-transform ${formCountryDropOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {formCountryDropOpen && (
                  <div className="absolute top-full mt-1 left-0 w-full bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-[9999] max-h-[200px] overflow-y-auto py-1">
                    {countries
                      .filter((c) => c.isActive !== false)
                      .map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setFormData({
                              ...formData,
                              countryId: c.id,
                              jobId: '',
                            });
                            setFormCountryDropOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${
                            formData.countryId === c.id
                              ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <FlagImg name={c.name} code={c.code} size={16} />
                          {c.name}
                          {formData.countryId === c.id && (
                            <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                          )}
                        </button>
                      ))}
                    {countries.filter((c) => c.isActive !== false).length ===
                      0 && (
                      <p className="px-3 py-2 text-xs text-[var(--text-dim)]">
                        Davlatlar topilmadi
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Ish turi *
              </label>
              <div className="relative" ref={formJobDropRef}>
                <button
                  type="button"
                  onClick={() =>
                    formData.countryId && setFormJobDropOpen((p) => !p)
                  }
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm ${!formData.countryId ? 'opacity-50 cursor-not-allowed' : ''}`}
                  title="Ish turi tanlash"
                  disabled={!formData.countryId}
                >
                  <span
                    className={`text-${formData.jobId ? '[var(--text-primary)]' : '[var(--text-dim)]'}`}
                  >
                    {formData.jobId
                      ? jobsForCountry.find((j) => j.id === formData.jobId)
                          ?.title || 'Tanlang'
                      : formData.countryId
                        ? 'Tanlang'
                        : 'Avval davlat tanlang'}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[var(--text-dim)] transition-transform ${formJobDropOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {formJobDropOpen && (
                  <div className="absolute top-full mt-1 left-0 w-full bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-[9999] max-h-[200px] overflow-y-auto py-1">
                    {jobsForCountry
                      .filter((j) => j.isActive !== false)
                      .map((j) => (
                        <button
                          key={j.id}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, jobId: j.id });
                            setFormJobDropOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-[var(--bg-surface)] transition text-left ${
                            formData.jobId === j.id
                              ? 'text-[var(--accent-primary)] bg-[var(--accent-muted)]'
                              : 'text-[var(--text-primary)]'
                          }`}
                        >
                          {j.title}
                          {formData.jobId === j.id && (
                            <Check className="h-3.5 w-3.5 ml-auto text-[var(--accent-primary)]" />
                          )}
                        </button>
                      ))}
                    {jobsForCountry.filter((j) => j.isActive !== false)
                      .length === 0 && (
                      <p className="px-3 py-2 text-xs text-[var(--text-dim)]">
                        Ish turlari topilmadi
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Maosh
            </label>
            <div className="grid grid-cols-[60px_1fr_10px_1fr] gap-2 items-center">
              <select
                value={formData.currency}
                onChange={(e) =>
                  setFormData({ ...formData, currency: e.target.value })
                }
                className="px-2 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                title="Valyuta"
              >
                <option value="$">$</option>
                <option value="€">€</option>
                <option value="£">£</option>
                <option value="¥">¥</option>
                <option value="so'm">UZS</option>
              </select>
              <input
                type="number"
                value={formData.salaryFrom}
                onChange={(e) =>
                  setFormData({ ...formData, salaryFrom: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                placeholder="dan"
              />
              <span className="text-[var(--text-dim)] text-center">–</span>
              <input
                type="number"
                value={formData.salaryTo}
                onChange={(e) =>
                  setFormData({ ...formData, salaryTo: e.target.value })
                }
                className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                placeholder="gacha"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Talablar
            </label>
            <textarea
              value={formData.requirements}
              onChange={(e) =>
                setFormData({ ...formData, requirements: e.target.value })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm resize-none"
              rows={3}
              placeholder="Tajriba, til bilimi, yoshga doir talablar..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Tavsif
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm resize-none"
              rows={3}
              placeholder="Qo'shimcha ma'lumot, ish sharoitlari..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Amal qilish muddati
            </label>
            <input
              type="date"
              value={formData.expiresAt}
              onChange={(e) =>
                setFormData({ ...formData, expiresAt: e.target.value })
              }
              className="w-full px-3 py-2.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
              title="Amal qilish muddati"
            />
          </div>
          <label className="flex items-center gap-3 cursor-pointer py-1">
            <input
              type="checkbox"
              checked={formData.isActive}
              onChange={(e) =>
                setFormData({ ...formData, isActive: e.target.checked })
              }
              className="rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40 w-4 h-4"
            />
            <div>
              <span className="text-sm text-[var(--text-primary)] font-medium">
                Faol
              </span>
              <p className="text-[11px] text-[var(--text-dim)]">
                Faol vakansiyalar Apply sahifasida ko'rinadi
              </p>
            </div>
          </label>
          <div className="flex justify-end gap-3 pt-3 border-t border-[var(--border-primary)]">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Bekor qilish
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                isSubmitting || !formData.title.trim() || !formData.countryId
              }
            >
              {isSubmitting && (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingVacancy ? 'Saqlash' : 'Yaratish'}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Vakansiyani o'chirish"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Haqiqatan ham bu vakansiyani o'chirmoqchimisiz? Bu amalni qaytarib
            bo'lmaydi.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Bekor qilish
            </Button>
            <button
              onClick={handleDelete}
              className="px-4 py-2 rounded-lg bg-[var(--error-soft)] hover:bg-[var(--error-soft)] text-white text-sm font-medium transition"
            >
              O'chirish
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
