'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, Modal, ConfirmModal } from '@/components/ui';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api';
import {
  ClipboardList,
  Plus,
  Edit2,
  Trash2,
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Type,
  Upload,
  CalendarDays,
  ChevronDown,
  ListChecks,
  Hash,
  Briefcase,
} from 'lucide-react';

interface Job {
  id: string;
  title: string;
  countryId?: string;
  country?: { name: string; code?: string };
  isActive: boolean;
}

interface Questionnaire {
  id: string;
  jobId: string;
  job?: Job;
  question: string;
  fieldType: string;
  options?: string[];
  data?: Record<string, unknown>;
  isRequired: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FormErrors {
  jobId?: string;
  question?: string;
  optionsText?: string;
}

const fieldTypes = [
  {
    value: 'text',
    label: 'Matn',
    icon: Type,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    value: 'select',
    label: 'Tanlash (bitta)',
    icon: ChevronDown,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    value: 'multiselect',
    label: "Tanlash (ko'p)",
    icon: ListChecks,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    value: 'number',
    label: 'Raqam',
    icon: Hash,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  {
    value: 'file',
    label: 'Fayl yuklash',
    icon: Upload,
    color: 'text-[var(--econ-positive)]',
    bg: 'bg-[var(--success-soft)]',
  },
  {
    value: 'date',
    label: 'Sana',
    icon: CalendarDays,
    color: 'text-[var(--warning)]',
    bg: 'bg-[var(--warning-soft)]',
  },
] as const;

const breadcrumbItems = [
  { label: 'Admin', href: '/admin' },
  { label: 'Anketa savollari' },
];

function QuestionnaireSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <div>
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-60 mt-1" />
          </div>
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-10 w-28 rounded-lg" />
          <Skeleton className="h-10 w-32 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-14 rounded-xl" />
      {[0, 1].map((g) => (
        <div key={g} className="crm-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border-primary)]">
            <Skeleton className="h-10 w-48" />
          </div>
          {[0, 1, 2].map((r) => (
            <div key={r} className="px-6 py-4 flex items-center gap-4">
              <Skeleton className="w-8 h-8 rounded-lg" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-6 w-24 rounded-lg" />
              <Skeleton className="h-6 w-16 rounded-lg" />
              <Skeleton className="h-5 w-5 rounded-full" />
              <div className="flex gap-1.5">
                <Skeleton className="w-8 h-8 rounded-lg" />
                <Skeleton className="w-8 h-8 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function validateQuestionForm(
  formData: {
    jobId: string;
    question: string;
    fieldType: string;
    optionsText: string;
  },
  isEditing: boolean,
): FormErrors {
  const errors: FormErrors = {};
  if (!isEditing && !formData.jobId) {
    errors.jobId = 'Vakansiyani tanlang';
  }
  if (!formData.question.trim()) {
    errors.question = 'Savol matnini kiriting';
  } else if (formData.question.trim().length < 3) {
    errors.question = "Savol kamida 3 ta belgidan iborat bo'lishi kerak";
  }
  const needsOptions =
    formData.fieldType === 'select' || formData.fieldType === 'multiselect';
  if (needsOptions) {
    const opts = formData.optionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (opts.length < 2) {
      errors.optionsText =
        'Kamida 2 ta variant kiriting (vergul bilan ajrating)';
    }
  }
  return errors;
}

export default function AdminQuestionnairesPage() {
  const { success, error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filterJobId, setFilterJobId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Questionnaire | null>(null);
  const [formData, setFormData] = useState({
    jobId: '',
    question: '',
    fieldType: 'text',
    optionsText: '',
    isRequired: false,
    isActive: true,
    sortOrder: 0,
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    question: string;
  } | null>(null);

  const fetchData = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setIsRefreshing(true);
      else setIsLoading(true);
      try {
        const [qRes, jRes] = await Promise.all([
          adminApi.getQuestionnaires(),
          adminApi.getJobs(),
        ]);
        const rawQ = qRes.data;
        setQuestionnaires(Array.isArray(rawQ) ? rawQ : rawQ?.data || []);
        const rawJ = jRes.data;
        setJobs(Array.isArray(rawJ) ? rawJ : rawJ?.data || []);
        if (showRefresh) success("Ma'lumotlar yangilandi");
      } catch (err) {
        console.error('Data yuklashda xatolik:', err);
        toastError("Ma'lumotlarni yuklashda xatolik yuz berdi");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [success, toastError],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const resetForm = useCallback(() => {
    setFormData({
      jobId: '',
      question: '',
      fieldType: 'text',
      optionsText: '',
      isRequired: false,
      isActive: true,
      sortOrder: 0,
    });
    setFormErrors({});
  }, []);

  const openCreateModal = useCallback(
    (presetJobId?: string) => {
      setEditingItem(null);
      resetForm();
      if (presetJobId) {
        setFormData((prev) => ({ ...prev, jobId: presetJobId }));
      }
      setShowModal(true);
    },
    [resetForm],
  );

  const handleSubmit = useCallback(async () => {
    const errors = validateQuestionForm(formData, !!editingItem);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const hasOptions =
        formData.fieldType === 'select' || formData.fieldType === 'multiselect';
      const options = hasOptions
        ? formData.optionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

      if (editingItem) {
        await adminApi.updateQuestionnaire(editingItem.id, {
          question: formData.question,
          fieldType: formData.fieldType,
          ...(options !== undefined && { options }),
          isRequired: formData.isRequired,
          isActive: formData.isActive,
          sortOrder: formData.sortOrder,
        });
        success('Savol muvaffaqiyatli yangilandi');
      } else {
        await adminApi.createQuestionnaire({
          jobId: formData.jobId,
          question: formData.question,
          fieldType: formData.fieldType,
          ...(options !== undefined && { options }),
          isRequired: formData.isRequired,
          isActive: formData.isActive,
          sortOrder: formData.sortOrder,
        });
        success("Yangi savol muvaffaqiyatli qo'shildi");
      }
      setShowModal(false);
      setEditingItem(null);
      resetForm();
      fetchData();
    } catch (err) {
      console.error('Saqlashda xatolik:', err);
      toastError('Savolni saqlashda xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  }, [formData, editingItem, resetForm, fetchData, success, toastError]);

  const handleEdit = useCallback((item: Questionnaire) => {
    setEditingItem(item);
    setFormErrors({});
    setFormData({
      jobId: item.jobId,
      question: item.question,
      fieldType: item.fieldType,
      optionsText: item.options?.join(', ') || '',
      isRequired: item.isRequired,
      isActive: item.isActive,
      sortOrder: item.sortOrder,
    });
    setShowModal(true);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await adminApi.deleteQuestionnaire(deleteTarget.id);
      success("Savol muvaffaqiyatli o'chirildi");
      fetchData();
    } catch (err) {
      console.error("O'chirishda xatolik:", err);
      toastError("Savolni o'chirishda xatolik yuz berdi");
    } finally {
      setDeleteTarget(null);
    }
  }, [deleteTarget, fetchData, success, toastError]);

  const getFieldTypeInfo = useCallback((type: string) => {
    return fieldTypes.find((t) => t.value === type) || fieldTypes[0];
  }, []);

  const filtered = useMemo(() => {
    return questionnaires.filter((q) => {
      const matchesJob = !filterJobId || q.jobId === filterJobId;
      const matchesSearch =
        !searchQuery ||
        q.question.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesJob && matchesSearch;
    });
  }, [questionnaires, filterJobId, searchQuery]);

  const grouped = useMemo(() => {
    const map: Record<string, { job?: Job; items: Questionnaire[] }> = {};
    filtered.forEach((q) => {
      if (!map[q.jobId]) {
        map[q.jobId] = { job: q.job, items: [] };
      }
      map[q.jobId].items.push(q);
    });
    return map;
  }, [filtered]);

  const stats = useMemo(
    () => ({
      total: questionnaires.length,
      active: questionnaires.filter((q) => q.isActive).length,
      jobCount: new Set(questionnaires.map((q) => q.jobId)).size,
    }),
    [questionnaires],
  );

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Breadcrumb items={breadcrumbItems} />
        <QuestionnaireSkeleton />
      </div>
    );
  }

  const hasOptionsField =
    formData.fieldType === 'select' || formData.fieldType === 'multiselect';

  return (
    <div className="space-y-3">
      <Breadcrumb items={breadcrumbItems} />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.03] to-[var(--accent-primary)]/[0.01]" />

        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40">
                <ClipboardList className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Anketa savollari
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Vakansiyalar uchun anketa savollarini boshqaring
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => fetchData(true)}
                disabled={isRefreshing}
                className="text-[var(--text-secondary)] h-8 text-xs border-[var(--border-primary)]"
                aria-label="Ma'lumotlarni yangilash"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`}
                />
                Yangilash
              </Button>
              <Button
                onClick={() => openCreateModal(filterJobId || undefined)}
                className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] h-8 text-xs"
                aria-label="Yangi savol qo'shish"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Yangi savol
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div
        className="grid grid-cols-3 gap-3"
        role="list"
        aria-label="Statistika"
      >
        {[
          {
            label: 'Jami savollar',
            value: stats.total,
            color: 'text-[var(--accent-primary)]',
          },
          { label: 'Faol', value: stats.active, color: 'text-[var(--econ-positive)]' },
          {
            label: 'Ishlar soni',
            value: stats.jobCount,
            color: 'text-[var(--warning)]',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="crm-card rounded-xl p-4"
            role="listitem"
          >
            <p className="text-[var(--text-muted)] text-sm">{stat.label}</p>
            <p className={`text-2xl font-semibold ${stat.color} mt-1`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>
      <div className="crm-card rounded-xl p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Savol bo'yicha qidirish..."
              aria-label="Savollarni qidirish"
              className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] placeholder-[var(--text-dim)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-transparent"
            />
          </div>
          <div className="relative sm:w-72">
            <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
            <select
              value={filterJobId}
              onChange={(e) => setFilterJobId(e.target.value)}
              aria-label="Vakansiya bo'yicha filter"
              className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-transparent appearance-none"
            >
              <option value="">Barcha ishlar</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                  {job.country ? ` (${job.country.name})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {filtered.length === 0 ? (
        <div className="crm-card rounded-2xl p-16 text-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-600 mx-auto mb-6 flex items-center justify-center">
            <ClipboardList className="h-10 w-10 text-[var(--text-dim)]" />
          </div>
          <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">
            Savollar topilmadi
          </h3>
          <p className="text-[var(--text-muted)] max-w-md mx-auto mb-6">
            {searchQuery || filterJobId
              ? "Filtr bo'yicha natija yo'q"
              : "Hozircha anketa savollari yo'q. Vakansiya uchun savollar qo'shing."}
          </p>
          {!searchQuery && !filterJobId && (
            <Button
              onClick={() => openCreateModal()}
              className="bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] text-white rounded-xl"
            >
              <Plus className="h-4 w-4 mr-2" />
              Birinchi savol qo&#39;shish
            </Button>
          )}
        </div>
      ) : (
        <div
          className="space-y-6"
          role="list"
          aria-label="Vakansiya bo'yicha savollar"
        >
          {Object.entries(grouped).map(([jobId, group]) => (
            <div
              key={jobId}
              className="crm-card rounded-2xl overflow-hidden"
              role="listitem"
            >
              <div className="px-6 py-4 bg-[var(--bg-surface)] border-b border-[var(--border-primary)] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
                    <Briefcase className="h-5 w-5 text-[var(--accent-primary)]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--text-primary)]">
                      {group.job?.title || "Noma'lum vakansiya"}
                    </h3>
                    {group.job?.country && (
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {group.job.country.code && (
                          <img
                            src={`/proxy/flags/w20/${group.job.country.code.toLowerCase()}.png`}
                            alt={group.job.country.name}
                            className="w-4 h-3 rounded object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display =
                                'none';
                            }}
                          />
                        )}
                        <span className="text-sm text-[var(--text-muted)]">
                          {group.job.country.name}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-[var(--text-muted)]">
                    {group.items.length} ta savol
                  </span>
                  <Button
                    variant="outline"
                    onClick={() => openCreateModal(jobId)}
                    className="text-[var(--accent-primary)] border-[var(--accent-primary)]/40 hover:bg-[var(--accent-muted)] h-9 px-3"
                    aria-label={`${group.job?.title || 'Vakansiya'} uchun savol qo'shish`}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Savol
                  </Button>
                </div>
              </div>
              <div className="divide-y divide-[var(--border-primary)]">
                {group.items
                  .sort((a, b) => a.sortOrder - b.sortOrder)
                  .map((q, idx) => {
                    const typeInfo = getFieldTypeInfo(q.fieldType);
                    const TypeIcon = typeInfo.icon;
                    return (
                      <div
                        key={q.id}
                        className="px-6 py-4 flex items-center gap-4 hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[var(--bg-hover)] flex items-center justify-center text-sm font-semibold text-[var(--text-muted)] flex-shrink-0">
                          {q.sortOrder || idx + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-[var(--text-primary)] truncate">
                            {q.question}
                          </p>
                          {q.options && q.options.length > 0 && (
                            <p className="text-xs text-[var(--text-dim)] mt-0.5 truncate">
                              Variantlar: {q.options.join(', ')}
                            </p>
                          )}
                        </div>
                        <span
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ${typeInfo.bg} ${typeInfo.color} flex-shrink-0`}
                        >
                          <TypeIcon className="h-3 w-3" />
                          {typeInfo.label}
                        </span>
                        <div className="flex-shrink-0">
                          {q.isRequired ? (
                            <span className="flex items-center gap-1 text-xs font-medium text-[var(--econ-negative)] bg-[var(--error-soft)] px-2 py-1 rounded-lg">
                              <CheckCircle2 className="h-3 w-3" />
                              Majburiy
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2 py-1 rounded-lg">
                              Ixtiyoriy
                            </span>
                          )}
                        </div>
                        <div
                          className="flex-shrink-0"
                          title={q.isActive ? 'Faol' : 'Nofaol'}
                          aria-label={q.isActive ? 'Faol' : 'Nofaol'}
                        >
                          {q.isActive ? (
                            <CheckCircle2 className="h-5 w-5 text-[var(--econ-positive)]" />
                          ) : (
                            <XCircle className="h-5 w-5 text-[var(--text-dim)]" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => handleEdit(q)}
                            className="w-8 h-8 rounded-lg bg-[var(--bg-hover)] text-[var(--text-muted)] flex items-center justify-center hover:bg-[var(--accent-muted)] hover:text-[var(--accent-primary)] transition-colors"
                            aria-label={`"${q.question}" savolini tahrirlash`}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteTarget({
                                id: q.id,
                                question: q.question,
                              })
                            }
                            className="w-8 h-8 rounded-lg bg-[var(--bg-hover)] text-[var(--text-muted)] flex items-center justify-center hover:bg-[var(--error-soft)] hover:text-[var(--econ-negative)] transition-colors"
                            aria-label={`"${q.question}" savolini o'chirish`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Savolni o'chirish"
        message={`"${deleteTarget?.question || ''}" savolini o'chirishni tasdiqlaysizmi? Bu amalni qaytarib bo'lmaydi.`}
        confirmText="O'chirish"
        variant="danger"
      />
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingItem(null);
          setFormErrors({});
        }}
        title={editingItem ? 'Savolni tahrirlash' : "Yangi savol qo'shish"}
        size="lg"
      >
        <div className="space-y-5">
          <div>
            <label
              htmlFor="q-jobId"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
            >
              Ish/Vakansiya *
            </label>
            <select
              id="q-jobId"
              value={formData.jobId}
              onChange={(e) => {
                setFormData({ ...formData, jobId: e.target.value });
                if (formErrors.jobId)
                  setFormErrors((prev) => ({ ...prev, jobId: undefined }));
              }}
              disabled={!!editingItem}
              aria-required="true"
              aria-invalid={!!formErrors.jobId}
              className={`w-full px-4 py-3 bg-[var(--bg-surface)] border rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 disabled:opacity-50 ${
                formErrors.jobId
                  ? 'border-[var(--error)]/40'
                  : 'border-[var(--border-primary)]'
              }`}
            >
              <option value="">Vakansiyani tanlang</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title}
                  {job.country ? ` (${job.country.name})` : ''}
                </option>
              ))}
            </select>
            {formErrors.jobId && (
              <p className="text-xs text-[var(--econ-negative)] mt-1">{formErrors.jobId}</p>
            )}
            {editingItem && (
              <p className="text-xs text-[var(--text-dim)] mt-1">
                Tahrirlashda vakansiyani o&#39;zgartirib bo&#39;lmaydi
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor="q-question"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
            >
              Savol matni *
            </label>
            <input
              id="q-question"
              type="text"
              value={formData.question}
              onChange={(e) => {
                setFormData({ ...formData, question: e.target.value });
                if (formErrors.question)
                  setFormErrors((prev) => ({ ...prev, question: undefined }));
              }}
              placeholder="Masalan: Ish tajribangiz bormi?"
              aria-required="true"
              aria-invalid={!!formErrors.question}
              className={`w-full px-4 py-3 bg-[var(--bg-surface)] border rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 ${
                formErrors.question
                  ? 'border-[var(--error)]/40'
                  : 'border-[var(--border-primary)]'
              }`}
            />
            {formErrors.question && (
              <p className="text-xs text-[var(--econ-negative)] mt-1">
                {formErrors.question}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="q-fieldType"
                className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
              >
                Javob turi
              </label>
              <select
                id="q-fieldType"
                value={formData.fieldType}
                onChange={(e) => {
                  const newType = e.target.value;
                  const hasOpts =
                    newType === 'select' || newType === 'multiselect';
                  setFormData({
                    ...formData,
                    fieldType: newType,
                    optionsText: hasOpts ? formData.optionsText : '',
                  });
                }}
                className="w-full px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40"
              >
                {fieldTypes.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="q-sortOrder"
                className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
              >
                Tartib raqami
              </label>
              <input
                id="q-sortOrder"
                type="number"
                value={formData.sortOrder}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    sortOrder: parseInt(e.target.value) || 0,
                  })
                }
                min={0}
                className="w-full px-4 py-3 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40"
              />
            </div>
          </div>
          {hasOptionsField && (
            <div>
              <label
                htmlFor="q-options"
                className="block text-sm font-medium text-[var(--text-secondary)] mb-2"
              >
                Variantlar (vergul bilan ajrating) *
              </label>
              <input
                id="q-options"
                type="text"
                value={formData.optionsText}
                onChange={(e) => {
                  setFormData({ ...formData, optionsText: e.target.value });
                  if (formErrors.optionsText)
                    setFormErrors((prev) => ({
                      ...prev,
                      optionsText: undefined,
                    }));
                }}
                placeholder="Variant 1, Variant 2, Variant 3..."
                aria-required="true"
                aria-invalid={!!formErrors.optionsText}
                className={`w-full px-4 py-3 bg-[var(--bg-surface)] border rounded-xl text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 ${
                  formErrors.optionsText
                    ? 'border-[var(--error)]/40'
                    : 'border-[var(--border-primary)]'
                }`}
              />
              {formErrors.optionsText && (
                <p className="text-xs text-[var(--econ-negative)] mt-1">
                  {formErrors.optionsText}
                </p>
              )}
              {formData.optionsText && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {formData.optionsText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((opt, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 bg-[var(--accent-muted)] text-[var(--accent-primary)] rounded text-xs"
                      >
                        {opt}
                      </span>
                    ))}
                </div>
              )}
            </div>
          )}
          <div className="flex gap-4">
            <label
              htmlFor="q-isRequired"
              className="flex items-center gap-3 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)] cursor-pointer flex-1"
            >
              <input
                id="q-isRequired"
                type="checkbox"
                checked={formData.isRequired}
                onChange={(e) =>
                  setFormData({ ...formData, isRequired: e.target.checked })
                }
                className="w-5 h-5 rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40"
              />
              <div>
                <p className="font-medium text-[var(--text-primary)] text-sm">
                  Majburiy
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Javob berish shart
                </p>
              </div>
            </label>
            <label
              htmlFor="q-isActive"
              className="flex items-center gap-3 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)] cursor-pointer flex-1"
            >
              <input
                id="q-isActive"
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) =>
                  setFormData({ ...formData, isActive: e.target.checked })
                }
                className="w-5 h-5 rounded border-[var(--border-primary)] text-[var(--econ-positive)] focus:ring-[var(--success)]/40"
              />
              <div>
                <p className="font-medium text-[var(--text-primary)] text-sm">
                  Faol
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Anketada ko&#39;rinadi
                </p>
              </div>
            </label>
          </div>
          <div className="flex gap-3 pt-4 border-t border-[var(--border-primary)]">
            <Button
              variant="outline"
              className="flex-1 border-[var(--border-primary)] hover:bg-[var(--bg-hover)]"
              onClick={() => {
                setShowModal(false);
                setEditingItem(null);
                setFormErrors({});
              }}
            >
              Bekor qilish
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex-1 bg-[var(--accent-muted)] text-white hover:bg-[var(--accent-muted)] shadow-lg "
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Saqlanmoqda...
                </span>
              ) : editingItem ? (
                'Saqlash'
              ) : (
                "Qo'shish"
              )}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
