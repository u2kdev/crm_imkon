'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, Modal, ConfirmModal } from '@/components/ui';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { CardGridSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api';
import { validators, validateField } from '@/lib/validators';
import {
  Briefcase,
  Plus,
  Edit2,
  Trash2,
  Search,
  RefreshCw,
  Check,
  X,
  DollarSign,
  ChevronDown,
  ChevronUp,
  Tag,
  Loader2,
} from 'lucide-react';
import { FlagIcon } from '@/components/ui/FlagIcon';

interface JobType {
  id: string;
  title: string;
  isActive: boolean;
  sortOrder: number;
}

interface Job {
  id: string;
  title: string;
  description?: string;
  requirements?: string;
  salaryFrom?: number;
  salaryTo?: number;
  currency?: string;
  countryId?: string;
  country?: { name: string; code?: string; flagUrl?: string };
  isActive: boolean;
  sortOrder?: number;
  createdAt: string;
}

interface Country {
  id: string;
  name: string;
  code?: string;
  flagUrl?: string;
}

type FormErrors = Record<string, string | null>;

export default function AdminJobsPage() {
  const { success, error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    salaryFrom: '',
    salaryTo: '',
    currency: 'USD',
    requirements: '',
    countryId: '',
    isActive: true,
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Delete confirm
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingJob, setDeletingJob] = useState<Job | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Job Types state
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [jobTypes, setJobTypes] = useState<Record<string, JobType[]>>({});
  const [jobTypeLoading, setJobTypeLoading] = useState<string | null>(null);
  const [newJobTypeTitle, setNewJobTypeTitle] = useState('');
  const [addingJobType, setAddingJobType] = useState(false);
  const [editingJobType, setEditingJobType] = useState<JobType | null>(null);
  const [editJobTypeTitle, setEditJobTypeTitle] = useState('');

  const fetchJobTypes = useCallback(async (jobId: string) => {
    setJobTypeLoading(jobId);
    try {
      const res = await adminApi.getJobTypes(jobId);
      setJobTypes((prev) => ({ ...prev, [jobId]: res.data || [] }));
    } catch {
      toastError('Ish turlarini yuklashda xatolik');
    } finally {
      setJobTypeLoading(null);
    }
  }, []);

  const toggleJobTypes = useCallback(
    (jobId: string) => {
      if (expandedJobId === jobId) {
        setExpandedJobId(null);
      } else {
        setExpandedJobId(jobId);
        if (!jobTypes[jobId]) {
          fetchJobTypes(jobId);
        }
      }
      setNewJobTypeTitle('');
      setEditingJobType(null);
    },
    [expandedJobId, jobTypes, fetchJobTypes],
  );

  const handleAddJobType = async (jobId: string) => {
    if (!newJobTypeTitle.trim()) return;
    setAddingJobType(true);
    try {
      await adminApi.createJobType(jobId, { title: newJobTypeTitle.trim() });
      setNewJobTypeTitle('');
      success("Ish turi qo'shildi");
      fetchJobTypes(jobId);
    } catch (err: any) {
      toastError(err?.response?.data?.message || "Ish turi qo'shishda xatolik");
    } finally {
      setAddingJobType(false);
    }
  };

  const handleUpdateJobType = async (jt: JobType) => {
    if (!editJobTypeTitle.trim()) return;
    try {
      await adminApi.updateJobType(jt.id, { title: editJobTypeTitle.trim() });
      setEditingJobType(null);
      success('Ish turi yangilandi');
      if (expandedJobId) fetchJobTypes(expandedJobId);
    } catch (err: any) {
      toastError(err?.response?.data?.message || 'Yangilashda xatolik');
    }
  };

  const handleToggleJobType = async (jt: JobType) => {
    try {
      await adminApi.updateJobType(jt.id, { isActive: !jt.isActive });
      success(
        `${jt.title} ${!jt.isActive ? 'faollashtirildi' : 'nofaol qilindi'}`,
      );
      if (expandedJobId) fetchJobTypes(expandedJobId);
    } catch {
      toastError("Status o'zgartirishda xatolik");
    }
  };

  const handleDeleteJobType = async (jt: JobType) => {
    try {
      await adminApi.deleteJobType(jt.id);
      success("Ish turi o'chirildi");
      if (expandedJobId) fetchJobTypes(expandedJobId);
    } catch (err: any) {
      toastError(err?.response?.data?.message || "O'chirishda xatolik");
    }
  };

  const fetchData = useCallback(async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    else setIsLoading(true);
    try {
      const [jobsRes, countriesRes] = await Promise.all([
        adminApi.getJobs(),
        adminApi.getCountries(),
      ]);
      setJobs(jobsRes.data || []);
      setCountries(countriesRes.data || []);
    } catch {
      toastError("Ma'lumotlarni yuklashda xatolik yuz berdi");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const validateForm = (): boolean => {
    const errors: FormErrors = {};
    errors.title = validateField(formData.title, [
      validators.required('Ish nomi'),
    ]);

    // Salary range validation
    const from = Number(formData.salaryFrom);
    const to = Number(formData.salaryTo);
    if (formData.salaryFrom && isNaN(from)) {
      errors.salaryFrom = 'Faqat raqam kiritish mumkin';
    }
    if (formData.salaryTo && isNaN(to)) {
      errors.salaryTo = 'Faqat raqam kiritish mumkin';
    }
    if (
      formData.salaryFrom &&
      formData.salaryTo &&
      !isNaN(from) &&
      !isNaN(to) &&
      from > to
    ) {
      errors.salaryFrom = "Minimal maosh maksimaldan katta bo'lmasligi kerak";
    }

    setFormErrors(errors);
    return !Object.values(errors).some(Boolean);
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;
    setIsSubmitting(true);
    try {
      if (editingJob) {
        await adminApi.updateJob(editingJob.id, formData);
        success('Ish turi muvaffaqiyatli yangilandi');
      } else {
        await adminApi.createJob(formData);
        success('Ish turi muvaffaqiyatli yaratildi');
      }
      setShowModal(false);
      setEditingJob(null);
      setFormData({
        title: '',
        description: '',
        salaryFrom: '',
        salaryTo: '',
        currency: 'USD',
        requirements: '',
        countryId: '',
        isActive: true,
      });
      setFormErrors({});
      fetchData();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message || 'Ish turi saqlashda xatolik yuz berdi',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (job: Job) => {
    setEditingJob(job);
    setFormData({
      title: job.title,
      description: job.description || '',
      salaryFrom: job.salaryFrom?.toString() || '',
      salaryTo: job.salaryTo?.toString() || '',
      currency: job.currency || 'USD',
      requirements: job.requirements || '',
      countryId: job.countryId || '',
      isActive: job.isActive,
    });
    setFormErrors({});
    setShowModal(true);
  };

  const openDelete = (job: Job) => {
    setDeletingJob(job);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!deletingJob) return;
    setIsDeleting(true);
    try {
      await adminApi.deleteJob(deletingJob.id);
      setShowDeleteModal(false);
      setDeletingJob(null);
      success("Ish turi muvaffaqiyatli o'chirildi");
      fetchData();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message ||
          "Ish turi o'chirishda xatolik yuz berdi",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleActive = async (job: Job) => {
    try {
      await adminApi.updateJob(job.id, { isActive: !job.isActive });
      success(
        `${job.title} ${!job.isActive ? 'faollashtirildi' : 'nofaol qilindi'}`,
      );
      fetchData();
    } catch {
      toastError("Status o'zgartirishda xatolik yuz berdi");
    }
  };

  const filteredJobs = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          j.country?.name.toLowerCase().includes(searchQuery.toLowerCase()),
      ),
    [jobs, searchQuery],
  );

  const FieldError = ({ error }: { error?: string | null }) =>
    error ? <p className="mt-1 text-xs text-[var(--econ-negative)]">{error}</p> : null;

  const inputClass = (hasError?: string | null) =>
    `w-full px-3 py-2 bg-[var(--bg-surface)] border rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 transition-colors ${
      hasError
        ? 'border-[var(--error)]/40 focus:ring-[var(--error)]/40'
        : 'border-[var(--border-primary)] focus:ring-[var(--warning)]/40'
    }`;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Breadcrumb
          items={[{ label: 'Admin', href: '/admin' }, { label: 'Ish turlari' }]}
        />
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--warning-soft)] flex items-center justify-center">
            <Briefcase className="h-5 w-5 text-[var(--warning)]" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              Ish turlari
            </h1>
            <p className="text-[var(--text-muted)] text-sm">
              Ish turlari yuklanmoqda...
            </p>
          </div>
        </div>
        <CardGridSkeleton count={6} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'Ish turlari' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--warning)]/[0.04] to-[var(--warning)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--warning)]/[0.03] to-[var(--warning)]/[0.01]" />

        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--warning)] to-[var(--warning)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--warning)]/40">
                <Briefcase className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Ish turlari
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  {jobs.length} ta ish turi,{' '}
                  {jobs.filter((j) => j.isActive).length} ta faol
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchData(true)}
                disabled={isRefreshing}
                className="text-[var(--text-secondary)] h-8 text-xs border-[var(--border-primary)]"
                aria-label="Yangilash"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setEditingJob(null);
                  setFormData({
                    title: '',
                    description: '',
                    salaryFrom: '',
                    salaryTo: '',
                    currency: 'USD',
                    requirements: '',
                    countryId: '',
                    isActive: true,
                  });
                  setFormErrors({});
                  setShowModal(true);
                }}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Yangi ish turi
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
            placeholder="Ish nomi yoki davlat bo'yicha qidirish..."
            className="w-full pl-10 pr-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40 text-sm"
            aria-label="Ish turlarini qidirish"
          />
        </div>
      </div>
      {filteredJobs.length === 0 ? (
        <div className="crm-card py-12 text-center">
          <div className="w-14 h-14 rounded-xl bg-white/[0.04] flex items-center justify-center mx-auto mb-3">
            <Briefcase className="h-7 w-7 text-[var(--text-dim)]" />
          </div>
          <p className="font-medium text-[var(--text-primary)]">
            Ish turlari topilmadi
          </p>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Yangi ish turi qo&apos;shing yoki qidiruvni o&apos;zgartiring
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredJobs.map((job) => (
            <div
              key={job.id}
              className="crm-card overflow-hidden hover:border-[var(--warning)]/40 transition-colors"
            >
              <div className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--warning-soft)] flex items-center justify-center">
                      <Briefcase className="h-5 w-5 text-[var(--warning)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-[var(--text-primary)] text-sm truncate">
                        {job.title}
                      </h3>
                      {job.country && (
                        <div className="flex items-center gap-1.5 mt-1">
                          <FlagIcon code={job.country.code} size={14} />
                          <span className="text-xs text-[var(--text-muted)]">
                            {job.country.name}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleActive(job)}
                    className={`p-1.5 rounded-lg transition-colors ${job.isActive ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-white/[0.04] text-[var(--text-dim)]'}`}
                    aria-label={
                      job.isActive ? 'Nofaol qilish' : 'Faollashtirish'
                    }
                  >
                    {job.isActive ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <X className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {job.description && (
                  <p className="text-sm text-[var(--text-muted)] line-clamp-2 mb-3 p-2.5 rounded-lg bg-[var(--bg-surface)]">
                    {job.description}
                  </p>
                )}

                <div className="flex items-center gap-3 text-sm">
                  {(job.salaryFrom || job.salaryTo) && (
                    <div className="flex items-center gap-1.5 text-[var(--econ-positive)]">
                      <DollarSign className="h-4 w-4" />
                      <span className="font-medium">
                        {job.salaryFrom && job.salaryTo
                          ? `${job.salaryFrom} - ${job.salaryTo}`
                          : job.salaryFrom
                            ? `${job.salaryFrom}+`
                            : `${job.salaryTo}`}
                        {job.currency ? ` ${job.currency}` : ''}
                      </span>
                    </div>
                  )}
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${job.isActive ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-white/[0.04] text-[var(--text-dim)]'}`}
                  >
                    {job.isActive ? 'Faol' : 'Nofaol'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 px-4 py-3 bg-[var(--bg-surface)] border-t border-[var(--border-secondary)]">
                <button
                  onClick={() => toggleJobTypes(job.id)}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg crm-card text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/40 hover:text-[var(--accent-primary)] transition-colors text-sm ${expandedJobId === job.id ? 'border-[var(--accent-primary)]/40 text-[var(--accent-primary)]' : ''}`}
                  aria-label="Ish turlari"
                >
                  <Tag className="h-3.5 w-3.5" />
                  Turlari
                  {jobTypes[job.id]?.length ? (
                    <span className="ml-1 text-[10px] bg-[var(--accent-muted)] text-[var(--accent-primary)] px-1.5 py-0.5 rounded-full font-medium">
                      {jobTypes[job.id].length}
                    </span>
                  ) : null}
                  {expandedJobId === job.id ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
                <button
                  onClick={() => handleEdit(job)}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg crm-card text-[var(--text-secondary)] hover:border-[var(--warning)]/40 hover:text-[var(--warning)] transition-colors text-sm"
                  aria-label={`${job.title} tahrirlash`}
                >
                  <Edit2 className="h-4 w-4" />
                  Tahrirlash
                </button>
                <button
                  onClick={() => openDelete(job)}
                  className="p-2 rounded-lg crm-card text-[var(--text-dim)] hover:border-[var(--error)]/40 hover:text-[var(--econ-negative)] transition-colors"
                  aria-label={`${job.title} o'chirish`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {/* Ish turlari (JobType) expandable panel */}
              {expandedJobId === job.id && (
                <div className="px-4 py-3 border-t border-[var(--border-secondary)] bg-[var(--bg-surface)]/50">
                  {jobTypeLoading === job.id ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-primary)]" />
                    </div>
                  ) : (
                    <>
                      {/* Existing job types */}
                      <div className="flex flex-wrap gap-2 mb-3">
                        {(jobTypes[job.id] || []).map((jt) => (
                          <div key={jt.id} className="group relative">
                            {editingJobType?.id === jt.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editJobTypeTitle}
                                  onChange={(e) =>
                                    setEditJobTypeTitle(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter')
                                      handleUpdateJobType(jt);
                                    if (e.key === 'Escape')
                                      setEditingJobType(null);
                                  }}
                                  className="px-2 py-1 text-xs bg-[var(--bg-surface)] border border-[var(--accent-primary)]/40 rounded-md text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40 w-28"
                                  autoFocus
                                />
                                <button
                                  onClick={() => handleUpdateJobType(jt)}
                                  className="p-1 rounded text-[var(--econ-positive)] hover:bg-[var(--success-soft)]"
                                >
                                  <Check className="h-3 w-3" />
                                </button>
                                <button
                                  onClick={() => setEditingJobType(null)}
                                  className="p-1 rounded text-[var(--text-dim)] hover:bg-white/5"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                                  jt.isActive
                                    ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] hover:bg-[var(--accent-muted)]'
                                    : 'bg-white/[0.04] text-[var(--text-dim)] hover:bg-white/[0.08]'
                                }`}
                                onClick={() => {
                                  setEditingJobType(jt);
                                  setEditJobTypeTitle(jt.title);
                                }}
                              >
                                {jt.title}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleJobType(jt);
                                  }}
                                  className={`ml-0.5 p-0.5 rounded-full transition-colors ${jt.isActive ? 'hover:bg-[var(--accent-muted)]' : 'hover:bg-white/10'}`}
                                  title={
                                    jt.isActive
                                      ? 'Nofaol qilish'
                                      : 'Faollashtirish'
                                  }
                                >
                                  {jt.isActive ? (
                                    <Check className="h-2.5 w-2.5" />
                                  ) : (
                                    <X className="h-2.5 w-2.5" />
                                  )}
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteJobType(jt);
                                  }}
                                  className="ml-0.5 p-0.5 rounded-full hover:bg-[var(--error-soft)] hover:text-[var(--econ-negative)] transition-colors"
                                  title="O'chirish"
                                >
                                  <X className="h-2.5 w-2.5" />
                                </button>
                              </span>
                            )}
                          </div>
                        ))}
                        {(jobTypes[job.id] || []).length === 0 && (
                          <p className="text-xs text-[var(--text-dim)]">
                            Hali ish turlari qo&apos;shilmagan
                          </p>
                        )}
                      </div>

                      {/* Add new job type */}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newJobTypeTitle}
                          onChange={(e) => setNewJobTypeTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAddJobType(job.id);
                          }}
                          placeholder="Yangi ish turi nomi..."
                          className="flex-1 px-3 py-1.5 text-xs bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                        />
                        <button
                          onClick={() => handleAddJobType(job.id)}
                          disabled={addingJobType || !newJobTypeTitle.trim()}
                          className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {addingJobType ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                          Qo&apos;shish
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingJob(null);
        }}
        title={editingJob ? 'Ish turini tahrirlash' : 'Yangi ish turi'}
      >
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-xl bg-[var(--warning-soft)] flex items-center justify-center">
              <Briefcase className="h-7 w-7 text-[var(--warning)]" />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Ish nomi *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (formErrors.title)
                  setFormErrors({ ...formErrors, title: null });
              }}
              placeholder="Paketchi"
              className={inputClass(formErrors.title)}
              aria-invalid={!!formErrors.title}
            />
            <FieldError error={formErrors.title} />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Tavsif
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="Ish haqida qisqacha ma'lumot..."
              rows={2}
              className={`${inputClass()} resize-none`}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Maosh (dan)
              </label>
              <input
                type="number"
                value={formData.salaryFrom}
                onChange={(e) => {
                  setFormData({ ...formData, salaryFrom: e.target.value });
                  if (formErrors.salaryFrom)
                    setFormErrors({ ...formErrors, salaryFrom: null });
                }}
                placeholder="1000"
                className={inputClass(formErrors.salaryFrom)}
                aria-invalid={!!formErrors.salaryFrom}
              />
              <FieldError error={formErrors.salaryFrom} />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Maosh (gacha)
              </label>
              <input
                type="number"
                value={formData.salaryTo}
                onChange={(e) => {
                  setFormData({ ...formData, salaryTo: e.target.value });
                  if (formErrors.salaryTo)
                    setFormErrors({ ...formErrors, salaryTo: null });
                }}
                placeholder="2000"
                className={inputClass(formErrors.salaryTo)}
                aria-invalid={!!formErrors.salaryTo}
              />
              <FieldError error={formErrors.salaryTo} />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Valyuta
              </label>
              <select
                value={formData.currency}
                onChange={(e) =>
                  setFormData({ ...formData, currency: e.target.value })
                }
                className={inputClass()}
              >
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="RUB">RUB</option>
                <option value="UZS">UZS</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Davlat
            </label>
            <select
              value={formData.countryId}
              onChange={(e) =>
                setFormData({ ...formData, countryId: e.target.value })
              }
              className={inputClass()}
            >
              <option value="">Tanlang</option>
              {countries.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Talablar
            </label>
            <textarea
              value={formData.requirements}
              onChange={(e) =>
                setFormData({ ...formData, requirements: e.target.value })
              }
              placeholder="Ish uchun talablar..."
              rows={3}
              className={`${inputClass()} resize-none`}
            />
          </div>

          <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg">
            <div>
              <p className="font-medium text-[var(--text-primary)] text-sm">
                Faol holati
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Bu ish turi tizimda ko&apos;rinsinmi?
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

          <div className="flex gap-2 pt-3 border-t border-[var(--border-secondary)]">
            <Button
              variant="outline"
              className="flex-1 text-[var(--text-secondary)]"
              onClick={() => {
                setShowModal(false);
                setEditingJob(null);
              }}
            >
              Bekor
            </Button>
            <Button
              className="flex-1 bg-[var(--warning-soft)] hover:bg-[var(--warning-soft)] text-white"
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
        title="Ish turini o'chirish"
        message={`${deletingJob?.title || ''} ish turini o'chirishni tasdiqlaysizmi? Bu amalni qaytarib bo'lmaydi.`}
        confirmText="O'chirish"
        cancelText="Bekor qilish"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
