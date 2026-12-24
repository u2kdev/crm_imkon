'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Button,
  LoadingSpinner,
  Input,
  Modal,
  ConfirmModal,
} from '@/components/ui';
import { ropApi } from '@/lib/api';
import { useT } from '@/contexts/LangContext';
import { formatDate } from '@/lib/utils';
import {
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Bell,
  Calendar,
  Clock,
  Check,
  CheckCircle,
} from 'lucide-react';

interface Reminder {
  id: string;
  title: string;
  description?: string;
  remindAt: string;
  isCompleted: boolean;
  createdAt: string;
}

export default function RopRemindersPage() {
  const t = useT();
  const [isLoading, setIsLoading] = useState(true);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedReminder, setSelectedReminder] = useState<Reminder | null>(
    null,
  );
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    remindAt: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchReminders = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await ropApi.getReminders();
      setReminders(response.data.data || response.data);
    } catch (err) {
      console.error('Eslatmalarni yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders]);

  const handleCreate = async () => {
    setIsSubmitting(true);
    try {
      await ropApi.createReminder({
        title: formData.title,
        description: formData.description,
        reminderDate: new Date(formData.remindAt).toISOString(),
      });
      setShowCreateModal(false);
      setFormData({ title: '', description: '', remindAt: '' });
      fetchReminders();
    } catch (err: any) {
      console.error('Yaratishda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedReminder) return;
    setIsSubmitting(true);
    try {
      await ropApi.updateReminder(selectedReminder.id, {
        title: formData.title,
        description: formData.description,
        reminderDate: new Date(formData.remindAt).toISOString(),
      });
      setShowEditModal(false);
      setSelectedReminder(null);
      fetchReminders();
    } catch (err: any) {
      console.error('Tahrirlashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedReminder) return;
    try {
      await ropApi.deleteReminder(selectedReminder.id);
      setShowDeleteModal(false);
      setSelectedReminder(null);
      fetchReminders();
    } catch (err: any) {
      console.error("O'chirishda xatolik:", err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    }
  };

  const toggleComplete = async (reminder: Reminder) => {
    try {
      await ropApi.updateReminder(reminder.id, {
        isCompleted: !reminder.isCompleted,
      });
      fetchReminders();
    } catch (err) {
      console.error('Xatolik:', err);
    }
  };

  const openEditModal = (reminder: Reminder) => {
    setSelectedReminder(reminder);
    setFormData({
      title: reminder.title,
      description: reminder.description || '',
      remindAt: reminder.remindAt.slice(0, 16),
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (reminder: Reminder) => {
    setSelectedReminder(reminder);
    setShowDeleteModal(true);
  };

  const pendingReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.isCompleted)
        .sort((a, b) => new Date(a.remindAt).getTime() - new Date(b.remindAt).getTime()),
    [reminders],
  );
  const completedReminders = useMemo(
    () => reminders.filter((r) => r.isCompleted),
    [reminders],
  );

  const isOverdue = (r: Reminder) =>
    !r.isCompleted && new Date(r.remindAt).getTime() < Date.now();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            {t('rop_remind_title')}
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            {t('rop_remind_subtitle')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchReminders} className="min-h-[40px]">
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('rop_remind_refresh')}
          </Button>
          <Button onClick={() => setShowCreateModal(true)} className="min-h-[40px]">
            <Plus className="h-4 w-4 mr-2" />
            {t('rop_remind_add')}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Pending */}
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
              <Clock className="h-4.5 w-4.5 text-[var(--warning)]" />
              {t('rop_remind_pending')}
              <span className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
                ({pendingReminders.length})
              </span>
            </h2>
            {pendingReminders.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] flex flex-col items-center justify-center px-6 py-12 text-center">
                <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                  <Bell className="h-5 w-5" />
                </span>
                <p className="text-[13.5px] font-medium text-[var(--text-secondary)]">
                  {t('rop_remind_empty')}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] divide-y divide-[var(--border-card)] overflow-hidden">
                {pendingReminders.map((reminder) => (
                  <div
                    key={reminder.id}
                    className="flex items-start gap-3 px-4 py-3.5 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <button
                      onClick={() => toggleComplete(reminder)}
                      aria-label="Bajarildi deb belgilash"
                      className="mt-0.5 h-[22px] w-[22px] flex-shrink-0 rounded-full border-2 border-[var(--text-dim)] transition-colors hover:border-[var(--accent-primary)] active:bg-[var(--accent-muted)]"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[14px] font-medium text-[var(--text-primary)] break-words">
                        {reminder.title}
                      </h3>
                      {reminder.description && (
                        <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5 break-words">
                          {reminder.description}
                        </p>
                      )}
                      <div
                        className={`flex items-center gap-1.5 mt-1.5 text-[11.5px] ${
                          isOverdue(reminder)
                            ? 'text-[var(--error)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        <span className="tabular-nums">{formatDate(reminder.remindAt)}</span>
                        {isOverdue(reminder) && (
                          <span className="ml-1 px-1.5 py-px rounded bg-[var(--error-soft)] text-[10px] font-semibold">
                            kechikkan
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-0.5 flex-shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(reminder)}
                        aria-label="Tahrirlash"
                        className="px-2"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDeleteModal(reminder)}
                        aria-label="O'chirish"
                        className="px-2"
                      >
                        <Trash2 className="h-4 w-4 text-[var(--error)]" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Completed */}
          {completedReminders.length > 0 && (
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                <CheckCircle className="h-4.5 w-4.5 text-[var(--success)]" />
                {t('rop_remind_completed')}
                <span className="text-xs font-normal text-[var(--text-muted)] tabular-nums">
                  ({completedReminders.length})
                </span>
              </h2>
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] divide-y divide-[var(--border-card)] overflow-hidden">
                {completedReminders.map((reminder) => (
                  <div
                    key={reminder.id}
                    className="flex items-start gap-3 px-4 py-3.5 opacity-70"
                  >
                    <button
                      onClick={() => toggleComplete(reminder)}
                      aria-label="Bajarilmagan deb belgilash"
                      className="mt-0.5 h-[22px] w-[22px] flex-shrink-0 rounded-full bg-[var(--success)] flex items-center justify-center transition-transform active:scale-90"
                    >
                      <Check className="h-3 w-3 text-white" strokeWidth={3} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-[14px] font-medium text-[var(--text-muted)] line-through break-words">
                        {reminder.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1.5 text-[11.5px] text-[var(--text-dim)]">
                        <Calendar className="h-3 w-3" />
                        <span className="tabular-nums">{formatDate(reminder.remindAt)}</span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDeleteModal(reminder)}
                      aria-label="O'chirish"
                      className="px-2 flex-shrink-0"
                    >
                      <Trash2 className="h-4 w-4 text-[var(--error)]" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={t('rop_remind_modal_create')}
      >
        <div className="space-y-4">
          <Input
            label={t('rop_remind_field_title')}
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            placeholder={t('rop_remind_field_title_ph')}
          />
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              {t('rop_remind_field_desc')}
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder={t('rop_remind_field_desc_ph')}
              className="input w-full resize-none"
              rows={3}
            />
          </div>
          <Input
            label={t('rop_remind_field_time')}
            type="datetime-local"
            value={formData.remindAt}
            onChange={(e) =>
              setFormData({ ...formData, remindAt: e.target.value })
            }
          />
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setShowCreateModal(false)}
            >
              {t('rop_remind_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleCreate}
              isLoading={isSubmitting}
              disabled={!formData.title || !formData.remindAt}
            >
              {isSubmitting ? t('rop_remind_saving') : t('rop_remind_create')}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={t('rop_remind_modal_edit')}
      >
        <div className="space-y-4">
          <Input
            label={t('rop_remind_field_title')}
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
          />
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              {t('rop_remind_field_desc')}
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="input w-full resize-none"
              rows={3}
            />
          </div>
          <Input
            label={t('rop_remind_field_time')}
            type="datetime-local"
            value={formData.remindAt}
            onChange={(e) =>
              setFormData({ ...formData, remindAt: e.target.value })
            }
          />
          <div className="flex gap-3 pt-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setShowEditModal(false)}
            >
              {t('rop_remind_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleEdit}
              isLoading={isSubmitting}
            >
              {isSubmitting ? t('rop_remind_saving') : t('rop_remind_save')}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title={t('rop_remind_modal_delete')}
        message={t('rop_remind_delete_confirm')}
        confirmText={t('rop_remind_delete_btn')}
        cancelText={t('rop_remind_cancel')}
        variant="danger"
      />
    </div>
  );
}
