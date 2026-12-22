'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback } from 'react';
import {
  Card,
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

  const pendingReminders = reminders.filter((r) => !r.isCompleted);
  const completedReminders = reminders.filter((r) => r.isCompleted);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('rop_remind_title')}</h1>
          <p className="text-text-muted mt-1">{t('rop_remind_subtitle')}</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchReminders}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('rop_remind_refresh')}
          </Button>
          <Button onClick={() => setShowCreateModal(true)}>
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
          <div>
            <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-warning" />
              {t('rop_remind_pending')} ({pendingReminders.length})
            </h2>
            {pendingReminders.length === 0 ? (
              <Card className="p-6 text-center text-text-muted">
                {t('rop_remind_empty')}
              </Card>
            ) : (
              <div className="space-y-3">
                {pendingReminders.map((reminder) => (
                  <Card key={reminder.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleComplete(reminder)}
                          className="mt-1 w-5 h-5 rounded-full border-2 border-brand hover:bg-brand/10 transition-colors"
                        />
                        <div>
                          <h3 className="font-medium text-text-primary">
                            {reminder.title}
                          </h3>
                          {reminder.description && (
                            <p className="text-sm text-text-muted mt-1">
                              {reminder.description}
                            </p>
                          )}
                          <div className="flex items-center gap-2 mt-2 text-xs text-text-muted">
                            <Calendar className="h-3 w-3" />
                            <span>{formatDate(reminder.remindAt)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(reminder)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDeleteModal(reminder)}
                        >
                          <Trash2 className="h-4 w-4 text-error" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
          {completedReminders.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-success" />
                {t('rop_remind_completed')} ({completedReminders.length})
              </h2>
              <div className="space-y-3">
                {completedReminders.map((reminder) => (
                  <Card key={reminder.id} className="p-4 opacity-60">
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleComplete(reminder)}
                          className="mt-1 w-5 h-5 rounded-full bg-success flex items-center justify-center"
                        >
                          <CheckCircle className="h-3 w-3 text-white" />
                        </button>
                        <div>
                          <h3 className="font-medium text-text-primary line-through">
                            {reminder.title}
                          </h3>
                          <div className="flex items-center gap-2 mt-2 text-xs text-text-muted">
                            <Calendar className="h-3 w-3" />
                            <span>{formatDate(reminder.remindAt)}</span>
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openDeleteModal(reminder)}
                      >
                        <Trash2 className="h-4 w-4 text-error" />
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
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
            <label className="block text-sm font-medium text-text-primary mb-2">
              {t('rop_remind_field_desc')}
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder={t('rop_remind_field_desc_ph')}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-brand/20 focus:border-brand outline-none transition resize-none"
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
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowCreateModal(false)}
            >
              {t('rop_remind_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleCreate}
              disabled={isSubmitting || !formData.title || !formData.remindAt}
            >
              {isSubmitting ? t('rop_remind_saving') : t('rop_remind_create')}
            </Button>
          </div>
        </div>
      </Modal>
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
            <label className="block text-sm font-medium text-text-primary mb-2">
              {t('rop_remind_field_desc')}
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-4 py-3 bg-background border border-border rounded-xl focus:ring-2 focus:ring-brand/20 focus:border-brand outline-none transition resize-none"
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
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowEditModal(false)}
            >
              {t('rop_remind_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleEdit}
              disabled={isSubmitting}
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
