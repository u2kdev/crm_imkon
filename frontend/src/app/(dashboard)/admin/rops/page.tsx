'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Modal, ConfirmModal } from '@/components/ui';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { TableSkeleton } from '@/components/ui/Skeleton';
import TelegramInviteButton from '@/components/telegram/TelegramInviteButton';
import { useToast } from '@/components/ui/Toast';
import { adminApi } from '@/lib/api';
import { validators, validateField, formatPhone } from '@/lib/validators';
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Eye,
  Trash2,
  Edit,
  Crown,
  Mail,
  Phone,
  Calendar,
  Shield,
  XCircle,
  CheckCircle2,
} from 'lucide-react';

interface ROP {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  telegramLinked?: boolean;
  createdAt: string;
}

type FormErrors = Record<string, string | null>;

export default function AdminROPsPage() {
  const { success, error: toastError } = useToast();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [rops, setRops] = useState<ROP[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    sipExtension: '',
  });
  const [createErrors, setCreateErrors] = useState<FormErrors>({});

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRop, setEditingRop] = useState<ROP | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    isActive: true,
    sipExtension: '',
  });
  const [editErrors, setEditErrors] = useState<FormErrors>({});

  const [showViewModal, setShowViewModal] = useState(false);
  const [viewingRop, setViewingRop] = useState<ROP | null>(null);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingRop, setDeletingRop] = useState<ROP | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchROPs = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await adminApi.getRops();
      const users = response.data.data || response.data || [];
      const ropUsers: ROP[] = users.map((u: any) => ({
        id: u.id,
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        fullName:
          `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.fullName || '',
        email: u.email || '',
        phone: u.phone || '',
        isActive: u.isActive ?? true,
        telegramLinked: Boolean(u.telegramLinked),
        createdAt: u.createdAt,
      }));
      setRops(ropUsers);
    } catch {
      toastError('ROPlarni yuklashda xatolik yuz berdi');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchROPs();
  }, [fetchROPs]);

  // ── Create validation ──
  const validateCreateForm = (): boolean => {
    const errors: FormErrors = {};
    errors.firstName = validateField(createForm.firstName, [
      validators.required('Ism'),
    ]);
    errors.email = validateField(createForm.email, [
      validators.required('Email'),
      validators.email(),
    ]);
    errors.password = validateField(createForm.password, [
      validators.required('Parol'),
      validators.password(),
    ]);
    if (createForm.phone) {
      errors.phone = validateField(createForm.phone, [validators.phone()]);
    }
    setCreateErrors(errors);
    return !Object.values(errors).some(Boolean);
  };

  const handleCreate = async () => {
    if (!validateCreateForm()) return;
    setIsSubmitting(true);
    try {
      await adminApi.createRop({
        firstName: createForm.firstName,
        lastName: createForm.lastName,
        email: createForm.email,
        phone: createForm.phone.replace(/[\s()-]/g, ''),
        password: createForm.password,
        sipExtension: createForm.sipExtension || undefined,
      });
      setShowCreateModal(false);
      setCreateForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        password: '',
        sipExtension: '',
      });
      setCreateErrors({});
      success('ROP muvaffaqiyatli yaratildi');
      fetchROPs();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message || 'ROP yaratishda xatolik yuz berdi',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEdit = (rop: ROP) => {
    setEditingRop(rop);
    setEditForm({
      firstName: rop.firstName,
      lastName: rop.lastName,
      phone: rop.phone,
      isActive: rop.isActive,
      sipExtension: (rop as any).sipExtension || '',
    });
    setEditErrors({});
    setShowEditModal(true);
  };

  const validateEditForm = (): boolean => {
    const errors: FormErrors = {};
    errors.firstName = validateField(editForm.firstName, [
      validators.required('Ism'),
    ]);
    if (editForm.phone) {
      errors.phone = validateField(editForm.phone, [validators.phone()]);
    }
    setEditErrors(errors);
    return !Object.values(errors).some(Boolean);
  };

  const handleUpdate = async () => {
    if (!editingRop || !validateEditForm()) return;
    setIsSubmitting(true);
    try {
      await adminApi.updateRop(editingRop.id, {
        ...editForm,
        phone: editForm.phone.replace(/[\s()-]/g, ''),
      });
      setShowEditModal(false);
      setEditingRop(null);
      setEditErrors({});
      success('ROP muvaffaqiyatli yangilandi');
      fetchROPs();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message || 'ROP yangilashda xatolik yuz berdi',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDelete = (rop: ROP) => {
    setDeletingRop(rop);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!deletingRop) return;
    setIsDeleting(true);
    try {
      await adminApi.deleteRop(deletingRop.id);
      setShowDeleteModal(false);
      setDeletingRop(null);
      success("ROP muvaffaqiyatli o'chirildi");
      fetchROPs();
    } catch (err: any) {
      toastError(
        err?.response?.data?.message || "ROP o'chirishda xatolik yuz berdi",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const openView = (rop: ROP) => {
    setViewingRop(rop);
    setShowViewModal(true);
  };

  const filteredRops = rops.filter(
    (rop) =>
      rop.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rop.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rop.phone.includes(searchQuery),
  );

  const FieldError = ({ error }: { error?: string | null }) =>
    error ? <p className="mt-1 text-xs text-[var(--econ-negative)]">{error}</p> : null;

  const inputClass = (hasError?: string | null) =>
    `w-full px-3 py-2 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 transition-colors ${
      hasError
        ? 'border-[var(--error)]/40 focus:ring-[var(--error)]/40'
        : 'border-[var(--border-primary)] focus:ring-[var(--accent-primary)]/40'
    }`;

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Breadcrumb
          items={[{ label: 'Admin', href: '/admin' }, { label: 'ROPlar' }]}
        />
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
            <Crown className="h-5 w-5 text-[var(--accent-primary)]" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">
              ROPlar
            </h1>
            <p className="text-[var(--text-muted)] text-sm">
              Regional Operator Provayder boshqaruvi
            </p>
          </div>
        </div>
        <TableSkeleton rows={5} columns={5} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'ROPlar' }]}
      />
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
                <Crown className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  ROPlar
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Regional Operator Provayder boshqaruvi
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={fetchROPs}
                className="text-[var(--text-secondary)] h-8 text-xs border-[var(--border-primary)]"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Yangilash
              </Button>
              <Button
                onClick={() => {
                  setCreateForm({
                    firstName: '',
                    lastName: '',
                    email: '',
                    phone: '',
                    password: '',
                    sipExtension: '',
                  });
                  setCreateErrors({});
                  setShowCreateModal(true);
                }}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs"
              >
                <UserPlus className="h-3.5 w-3.5 mr-1.5" /> Yangi ROP
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="crm-card p-4">
          <p className="text-[var(--text-muted)] text-sm">Jami ROPlar</p>
          <p className="text-2xl font-semibold text-[var(--text-primary)] mt-1">
            {rops.length}
          </p>
        </div>
        <div className="crm-card p-4">
          <p className="text-[var(--text-muted)] text-sm">Faol</p>
          <p className="text-2xl font-semibold text-[var(--econ-positive)] mt-1">
            {rops.filter((r) => r.isActive).length}
          </p>
        </div>
        <div className="crm-card p-4">
          <p className="text-[var(--text-muted)] text-sm">Nofaol</p>
          <p className="text-2xl font-semibold text-[var(--econ-negative)] mt-1">
            {rops.filter((r) => !r.isActive).length}
          </p>
        </div>
      </div>
      <div className="crm-card p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Ism, email yoki telefon bo'yicha qidirish..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 text-sm"
            aria-label="ROPlarni qidirish"
          />
        </div>
      </div>
      <div className="crm-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full" role="table">
            <thead>
              <tr className="border-b border-[var(--border-secondary)] bg-[var(--bg-surface)]">
                <th className="text-left text-xs font-medium text-[var(--text-muted)] uppercase px-4 py-3">
                  ROP
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] uppercase px-4 py-3">
                  Kontakt
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] uppercase px-4 py-3">
                  Status
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] uppercase px-4 py-3">
                  Sana
                </th>
                <th className="text-right text-xs font-medium text-[var(--text-muted)] uppercase px-4 py-3">
                  Amallar
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04]">
              {filteredRops.map((rop) => (
                <tr
                  key={rop.id}
                  className="hover:bg-white/[0.03] transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src="/default-avatar.svg"
                        alt="avatar"
                        className="w-10 h-10 rounded-lg"
                      />
                      <div>
                        <p className="font-medium text-[var(--text-primary)] text-sm">
                          {rop.fullName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {rop.email}
                        </p>
                        {rop.telegramLinked && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-[var(--econ-positive-soft)] text-[var(--econ-positive)]">
                            <span className="h-1 w-1 rounded-full bg-current" />
                            Telegram ulangan
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-sm text-[var(--text-secondary)]">
                      {rop.phone || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${rop.isActive ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${rop.isActive ? 'bg-[var(--success-soft)]' : 'bg-[var(--bg-elevated)]'}`}
                      />
                      {rop.isActive ? 'Faol' : 'Nofaol'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-xs text-[var(--text-muted)]">
                      {rop.createdAt
                        ? new Date(rop.createdAt).toLocaleDateString('uz-UZ')
                        : '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <TelegramInviteButton
                        userId={rop.id}
                        employeeName={rop.fullName}
                        telegramLinked={rop.telegramLinked}
                        className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition-colors"
                      />
                      <button
                        onClick={() => router.push(`/admin/rops/${rop.id}`)}
                        className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition-colors"
                        aria-label={`${rop.fullName} - ko'rish`}
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => openEdit(rop)}
                        className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--warning)] hover:bg-[var(--warning-soft)] transition-colors"
                        aria-label={`${rop.fullName} - tahrirlash`}
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => openDelete(rop)}
                        className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors"
                        aria-label={`${rop.fullName} - o'chirish`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredRops.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <div className="w-14 h-14 rounded-xl bg-white/[0.04] flex items-center justify-center mx-auto mb-3">
                      <Users className="h-7 w-7 text-[var(--text-dim)]" />
                    </div>
                    <p className="font-medium text-[var(--text-primary)]">
                      ROPlar topilmadi
                    </p>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                      Yangi ROP qo&apos;shing yoki qidiruvni o&apos;zgartiring
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Yangi ROP yaratish"
      >
        <div className="space-y-4">
          <div className="flex justify-center">
            <img
              src="/default-avatar.svg"
              alt="avatar"
              className="w-16 h-16 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Ism *
              </label>
              <input
                type="text"
                value={createForm.firstName}
                onChange={(e) => {
                  setCreateForm({ ...createForm, firstName: e.target.value });
                  if (createErrors.firstName)
                    setCreateErrors({ ...createErrors, firstName: null });
                }}
                className={inputClass(createErrors.firstName)}
                placeholder="Ism"
                aria-invalid={!!createErrors.firstName}
              />
              <FieldError error={createErrors.firstName} />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Familiya
              </label>
              <input
                type="text"
                value={createForm.lastName}
                onChange={(e) =>
                  setCreateForm({ ...createForm, lastName: e.target.value })
                }
                className={inputClass()}
                placeholder="Familiya"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Email *
            </label>
            <input
              type="email"
              value={createForm.email}
              onChange={(e) => {
                setCreateForm({ ...createForm, email: e.target.value });
                if (createErrors.email)
                  setCreateErrors({ ...createErrors, email: null });
              }}
              className={inputClass(createErrors.email)}
              placeholder="email@example.com"
              aria-invalid={!!createErrors.email}
            />
            <FieldError error={createErrors.email} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Telefon
            </label>
            <input
              type="text"
              value={createForm.phone}
              onChange={(e) => {
                setCreateForm({
                  ...createForm,
                  phone: formatPhone(e.target.value),
                });
                if (createErrors.phone)
                  setCreateErrors({ ...createErrors, phone: null });
              }}
              className={inputClass(createErrors.phone)}
              placeholder="+998 90 123 45 67"
              aria-invalid={!!createErrors.phone}
            />
            <FieldError error={createErrors.phone} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              SIP Extension
            </label>
            <input
              type="text"
              value={createForm.sipExtension}
              onChange={(e) =>
                setCreateForm({ ...createForm, sipExtension: e.target.value })
              }
              className={inputClass()}
              placeholder="masalan: operator1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Parol *
            </label>
            <input
              type="password"
              value={createForm.password}
              onChange={(e) => {
                setCreateForm({ ...createForm, password: e.target.value });
                if (createErrors.password)
                  setCreateErrors({ ...createErrors, password: null });
              }}
              className={inputClass(createErrors.password)}
              placeholder="Kamida 8 belgi, 1 katta harf, 1 raqam"
              aria-invalid={!!createErrors.password}
            />
            <FieldError error={createErrors.password} />
            {createForm.password && (
              <div className="mt-2 flex gap-1">
                {[
                  { ok: createForm.password.length >= 8, label: '8+ belgi' },
                  {
                    ok: /[A-Z]/.test(createForm.password),
                    label: 'Katta harf',
                  },
                  { ok: /[0-9]/.test(createForm.password), label: 'Raqam' },
                ].map((rule) => (
                  <span
                    key={rule.label}
                    className={`text-[10px] px-1.5 py-0.5 rounded ${rule.ok ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-white/[0.04] text-[var(--text-dim)]'}`}
                  >
                    {rule.ok ? '✓' : '✗'} {rule.label}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-secondary)]">
            <Button
              variant="outline"
              onClick={() => setShowCreateModal(false)}
              className="text-[var(--text-secondary)]"
            >
              Bekor qilish
            </Button>
            <Button
              onClick={handleCreate}
              disabled={isSubmitting}
              className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
            >
              {isSubmitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4 mr-2" />
              )}
              Yaratish
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="ROP tahrirlash"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Ism *
              </label>
              <input
                type="text"
                value={editForm.firstName}
                onChange={(e) => {
                  setEditForm({ ...editForm, firstName: e.target.value });
                  if (editErrors.firstName)
                    setEditErrors({ ...editErrors, firstName: null });
                }}
                className={inputClass(editErrors.firstName)}
                aria-invalid={!!editErrors.firstName}
              />
              <FieldError error={editErrors.firstName} />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
                Familiya
              </label>
              <input
                type="text"
                value={editForm.lastName}
                onChange={(e) =>
                  setEditForm({ ...editForm, lastName: e.target.value })
                }
                className={inputClass()}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Telefon
            </label>
            <input
              type="text"
              value={editForm.phone}
              onChange={(e) => {
                setEditForm({
                  ...editForm,
                  phone: formatPhone(e.target.value),
                });
                if (editErrors.phone)
                  setEditErrors({ ...editErrors, phone: null });
              }}
              className={inputClass(editErrors.phone)}
              aria-invalid={!!editErrors.phone}
            />
            <FieldError error={editErrors.phone} />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              SIP Extension
            </label>
            <input
              type="text"
              value={editForm.sipExtension}
              onChange={(e) =>
                setEditForm({ ...editForm, sipExtension: e.target.value })
              }
              className={inputClass()}
              placeholder="masalan: operator1"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Status
            </label>
            <div className="flex items-center gap-3 mt-1">
              <button
                onClick={() => setEditForm({ ...editForm, isActive: true })}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${editForm.isActive ? 'border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'border-[var(--border-primary)] text-[var(--text-muted)]'}`}
                aria-pressed={editForm.isActive}
              >
                <CheckCircle2 className="h-4 w-4" /> Faol
              </button>
              <button
                onClick={() => setEditForm({ ...editForm, isActive: false })}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors ${!editForm.isActive ? 'border-[var(--error)]/40 bg-[var(--error-soft)] text-[var(--econ-negative)]' : 'border-[var(--border-primary)] text-[var(--text-muted)]'}`}
                aria-pressed={!editForm.isActive}
              >
                <XCircle className="h-4 w-4" /> Nofaol
              </button>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-secondary)]">
            <Button
              variant="outline"
              onClick={() => setShowEditModal(false)}
              className="text-[var(--text-secondary)]"
            >
              Bekor qilish
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={isSubmitting}
              className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
            >
              {isSubmitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Edit className="h-4 w-4 mr-2" />
              )}
              Saqlash
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showViewModal}
        onClose={() => setShowViewModal(false)}
        title="ROP ma'lumotlari"
      >
        {viewingRop && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <img
                src="/default-avatar.svg"
                alt="avatar"
                className="w-16 h-16 rounded-xl"
              />
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">
                  {viewingRop.fullName}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${viewingRop.isActive ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-white/[0.04] text-[var(--text-muted)]'}`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${viewingRop.isActive ? 'bg-[var(--success-soft)]' : 'bg-[var(--bg-elevated)]'}`}
                  />
                  {viewingRop.isActive ? 'Faol' : 'Nofaol'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3">
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Mail className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Email</p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {viewingRop.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Phone className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Telefon</p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {viewingRop.phone || '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Calendar className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Yaratilgan sana
                  </p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {viewingRop.createdAt
                      ? new Date(viewingRop.createdAt).toLocaleDateString(
                          'uz-UZ',
                        )
                      : '-'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-[var(--bg-surface)] rounded-lg">
                <Shield className="h-4 w-4 text-[var(--text-dim)]" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Rol</p>
                  <p className="text-sm font-medium text-[var(--accent-primary)]">
                    Regional Operator Provayder
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-secondary)]">
              <Button
                variant="outline"
                onClick={() => setShowViewModal(false)}
                className="text-[var(--text-secondary)]"
              >
                Yopish
              </Button>
              <Button
                onClick={() => {
                  setShowViewModal(false);
                  openEdit(viewingRop);
                }}
                className="bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] text-white"
              >
                <Edit className="h-4 w-4 mr-2" /> Tahrirlash
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="ROPni o'chirish"
        message={`${deletingRop?.fullName || ''} ROPni o'chirishni tasdiqlaysizmi? Bu amalni qaytarib bo'lmaydi.`}
        confirmText="O'chirish"
        cancelText="Bekor qilish"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
