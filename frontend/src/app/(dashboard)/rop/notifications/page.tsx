'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { useT } from '@/contexts/LangContext';
import { ropApi } from '@/lib/api';
import {
  Bell,
  Plus,
  Send,
  User,
  Users,
  Calendar,
  RefreshCw,
  Check,
  Trash2,
} from 'lucide-react';

interface Notification {
  id: string;
  title: string;
  message: string;
  recipientType: 'all' | 'operator' | 'specific';
  recipientId?: string;
  recipientName?: string;
  isRead: boolean;
  createdAt: string;
}

interface Operator {
  id: string;
  fullName: string;
}

export default function NotificationsPage() {
  const t = useT();
  const confirm = useConfirm();
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    recipientType: 'all' as 'all' | 'operator' | 'specific',
    recipientId: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [notifRes, operatorsRes] = await Promise.all([
        ropApi.getNotifications().catch(() => ({ data: [] })),
        ropApi.getOperators(),
      ]);
      const raw = notifRes.data;
      setNotifications(
        Array.isArray(raw) ? raw : raw?.notifications || raw?.data || [],
      );
      setOperators(operatorsRes.data || []);
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSend = async () => {
    if (!formData.title || !formData.message) return;
    setIsSubmitting(true);
    try {
      await ropApi.sendNotification(formData);
      setShowModal(false);
      setFormData({
        title: '',
        message: '',
        recipientType: 'all',
        recipientId: '',
      });
      fetchData();
    } catch (err) {
      console.error('Error sending:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteNotification = async (id: string) => {
    const ok = await confirm({
      title: "Bildirishnomani o'chirish",
      message: "O'chirmoqchimisiz?",
      confirmText: "O'chirish",
    });
    if (!ok) return;
    setNotifications(notifications.filter((n) => n.id !== id));
  };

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
            {t('rop_notif_title')}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {t('rop_notif_subtitle')}
          </p>
        </div>
        <Button onClick={() => setShowModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          {t('rop_notif_add')}
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => {
            setFormData({ ...formData, recipientType: 'all' });
            setShowModal(true);
          }}
          className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center">
              <Users className="h-5 w-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {t('rop_notif_broadcast')}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t('rop_notif_broadcast_sub')}
              </p>
            </div>
          </div>
        </button>

        <button
          onClick={() => {
            setFormData({ ...formData, recipientType: 'operator' });
            setShowModal(true);
          }}
          className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)] hover:border-[var(--success)]/40 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--success-soft)] flex items-center justify-center">
              <User className="h-5 w-5 text-[var(--econ-positive)]" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {t('rop_notif_single')}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t('rop_notif_single_sub')}
              </p>
            </div>
          </div>
        </button>

        <button
          onClick={() => {
            setFormData({
              title: 'Eslatma',
              message: "Kunlik maqsadga erishish uchun faol bo'ling!",
              recipientType: 'all',
              recipientId: '',
            });
            setShowModal(true);
          }}
          className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)] hover:border-[var(--warning)]/40 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--warning-soft)] flex items-center justify-center">
              <Bell className="h-5 w-5 text-[var(--warning)]" />
            </div>
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {t('rop_notif_reminder')}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {t('rop_notif_reminder_sub')}
              </p>
            </div>
          </div>
        </button>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="px-5 py-4 border-b border-[var(--border-primary)] flex items-center justify-between">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            {t('rop_notif_sent')}
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            aria-label={t('rop_leads_refresh')}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>

        <div className="divide-y divide-[var(--border-primary)]">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className="px-5 py-4 hover:bg-[var(--bg-card)]/30 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      notif.recipientType === 'all'
                        ? 'bg-[var(--accent-muted)]'
                        : 'bg-[var(--success-soft)]'
                    }`}
                  >
                    {notif.recipientType === 'all' ? (
                      <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                    ) : (
                      <User className="h-4 w-4 text-[var(--econ-positive)]" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {notif.title}
                    </p>
                    <p className="text-sm text-[var(--text-muted)] mt-1">
                      {notif.message}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(notif.createdAt).toLocaleString('uz-UZ')}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">
                        {notif.recipientType === 'all'
                          ? 'Barcha operatorlar'
                          : notif.recipientName}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => deleteNotification(notif.id)}
                  className="p-1.5 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {notifications.length === 0 && (
            <div className="py-12 text-center">
              <Bell className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
              <p className="text-[var(--text-muted)]">{t('rop_notif_empty')}</p>
            </div>
          )}
        </div>
      </div>
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={t('rop_notif_modal_title')}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              {t('rop_notif_field_recipient')}
            </label>
            <select
              value={formData.recipientType}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  recipientType: e.target.value as any,
                  recipientId: '',
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] [&>option]:bg-white [&>option]:text-[var(--text-secondary)]"
            >
              <option value="all">{t('rop_notif_recipient_all')}</option>
              <option value="operator">{t('rop_notif_recipient_one')}</option>
            </select>
          </div>

          {formData.recipientType === 'operator' && (
            <div>
              <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
                {t('rop_notif_field_operator')}
              </label>
              <select
                value={formData.recipientId}
                onChange={(e) =>
                  setFormData({ ...formData, recipientId: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] [&>option]:bg-white [&>option]:text-[var(--text-secondary)]"
              >
                <option value="">{t('rop_vac_select')}</option>
                {operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              {t('rop_notif_field_title')} *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]"
              placeholder={t('rop_notif_field_title_ph')}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              {t('rop_notif_field_msg')} *
            </label>
            <textarea
              value={formData.message}
              onChange={(e) =>
                setFormData({ ...formData, message: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]"
              rows={4}
              placeholder={t('rop_notif_field_msg_ph')}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              {t('rop_notif_cancel')}
            </Button>
            <Button
              onClick={handleSend}
              disabled={isSubmitting || !formData.title || !formData.message}
            >
              {isSubmitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              {t('rop_notif_send_btn')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
