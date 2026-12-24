'use client';

import toast from 'react-hot-toast';
import { useEffect, useState, useCallback } from 'react';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { operatorApi } from '@/lib/api';
import {
  DollarSign,
  Check,
  RefreshCw,
  User,
  CreditCard,
  Smartphone,
  CheckCircle2,
  Clock,
} from 'lucide-react';

interface Payment {
  id: string;
  leadId: string;
  leadName: string;
  leadPhone: string;
  amount: number;
  method: 'card' | 'telegram' | 'cash' | 'other';
  status: 'pending' | 'confirmed' | 'rejected';
  confirmedAt?: string;
  createdAt: string;
}

interface Lead {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  paymentStatus?: string;
}

export default function OperatorPaymentsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pendingLeads, setPendingLeads] = useState<Lead[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [formData, setFormData] = useState({
    amount: '',
    method: 'card' as 'card' | 'telegram' | 'cash' | 'other',
    note: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Fetch pending leads (success_by_operator without confirmed payment)
      const leadsRes = await operatorApi.getLeads({
        status: 'success_by_operator',
      });
      const leadsData = leadsRes.data?.data || leadsRes.data || [];
      setPendingLeads(
        leadsData.filter(
          (l: Lead) => !l.paymentStatus || l.paymentStatus === 'pending',
        ),
      );

      // Fetch confirmed payments from real API
      const paymentsRes = await operatorApi.getPayments({
        status: 'confirmed',
        limit: 100,
      });
      const payData = paymentsRes.data?.data || paymentsRes.data || [];
      setPayments(
        payData.map((p: any) => ({
          id: p.id || p.leadId,
          leadId: p.leadId || p.id,
          leadName: p.fullName || p.leadName || '',
          leadPhone: p.phone || p.leadPhone || '',
          amount: p.amount || 0,
          method: p.method || 'card',
          status: p.status || 'confirmed',
          confirmedAt: p.confirmedAt || p.createdAt,
          createdAt: p.createdAt,
        })),
      );
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleConfirmPayment = async () => {
    if (!selectedLead || !formData.amount) return;
    setIsSubmitting(true);
    try {
      await operatorApi.acceptPayment(selectedLead.id, {
        amount: Number(formData.amount),
        paymentMethod: formData.method,
        note: formData.note || undefined,
      });
      setShowModal(false);
      setSelectedLead(null);
      setFormData({ amount: '', method: 'card', note: '' });
      fetchData();
    } catch (err: any) {
      console.error('Error confirming payment:', err);
      toast.error(err.response?.data?.message || "To'lovni tasdiqlashda xatolik");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPaymentModal = (lead: Lead) => {
    setSelectedLead(lead);
    setShowModal(true);
  };

  const methodIcons = {
    card: CreditCard,
    telegram: Smartphone,
    cash: DollarSign,
    other: DollarSign,
  };

  const methodLabels = {
    card: 'Karta orqali',
    telegram: 'Telegram',
    cash: 'Naqd',
    other: 'Boshqa',
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const totalAmount = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            To&apos;lovlar
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            Birinchi to&apos;lovni qabul qilish
          </p>
        </div>
        <Button variant="outline" onClick={fetchData} className="min-h-[40px]">
          <RefreshCw className="h-4 w-4 mr-2" />
          Yangilash
        </Button>
      </div>

      {/* Notice */}
      <div className="rounded-2xl p-4 border border-[var(--warning)]/25 bg-[var(--warning-soft)]">
        <div className="flex items-start gap-3">
          <DollarSign className="h-5 w-5 text-[var(--warning)] mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              To&apos;lov qabul qilish
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              To&apos;lov operatorning shaxsiy kartasi, Telegram yoki boshqa usul
              orqali qabul qilinadi. Online payment gateway mavjud emas.
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-[var(--bg-card)] p-4 border border-[var(--border-card)]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Kutilmoqda
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--warning-soft)]">
              <Clock className="h-3.5 w-3.5 text-[var(--warning)]" />
            </span>
          </div>
          <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
            {pendingLeads.length}
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--bg-card)] p-4 border border-[var(--border-card)]">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Tasdiqlangan
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--success-soft)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
            </span>
          </div>
          <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
            {payments.length}
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--bg-card)] p-4 border border-[var(--border-card)] col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Jami summa
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-muted)]">
              <DollarSign className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            </span>
          </div>
          <p className="text-[24px] font-semibold leading-none tracking-[-0.02em] text-[var(--econ-positive)] tabular-nums truncate">
            {totalAmount.toLocaleString()}{' '}
            <span className="text-[12px] font-medium text-[var(--text-muted)]">so&apos;m</span>
          </p>
        </div>
      </div>

      {/* Pending payments */}
      {pendingLeads.length > 0 && (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-card)]">
            <h3 className="text-[13px] sm:text-sm font-semibold text-[var(--text-primary)]">
              To&apos;lov kutilmoqda
              <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)] tabular-nums">
                ({pendingLeads.length})
              </span>
            </h3>
          </div>
          <div className="divide-y divide-[var(--border-card)]">
            {pendingLeads.map((lead) => (
              <div
                key={lead.id}
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[var(--warning-soft)] flex items-center justify-center flex-shrink-0">
                    <User className="h-5 w-5 text-[var(--warning)]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                      {lead.fullName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {lead.phone}
                    </p>
                  </div>
                </div>
                <Button size="sm" onClick={() => openPaymentModal(lead)} className="flex-shrink-0">
                  <Check className="h-4 w-4 mr-1.5" />
                  Tasdiqlash
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmed payments — desktop table */}
      <div className="hidden md:block rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-card)]">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Tasdiqlangan to&apos;lovlar
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-card)]">
                <th className="text-left text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider px-5 py-3">
                  Lid
                </th>
                <th className="text-right text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider px-5 py-3">
                  Summa
                </th>
                <th className="text-center text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider px-5 py-3">
                  Usul
                </th>
                <th className="text-center text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider px-5 py-3">
                  Sana
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {payments.map((payment) => {
                const MethodIcon = methodIcons[payment.method];
                return (
                  <tr key={payment.id} className="hover:bg-[var(--bg-hover)] transition-colors">
                    <td className="px-5 py-3.5">
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {payment.leadName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] tabular-nums">
                          {payment.leadPhone}
                        </p>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="text-sm font-semibold text-[var(--econ-positive)] tabular-nums">
                        +{payment.amount.toLocaleString()} so&apos;m
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-[13px] text-[var(--text-secondary)]">
                        <MethodIcon className="h-4 w-4" />
                        {methodLabels[payment.method]}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="text-xs text-[var(--text-muted)]">
                        {new Date(
                          payment.confirmedAt || payment.createdAt,
                        ).toLocaleDateString('uz-UZ')}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {payments.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center">
                    <DollarSign className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-3 opacity-40" />
                    <p className="text-[13.5px] text-[var(--text-muted)]">To&apos;lovlar yo&apos;q</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmed payments — mobile cards */}
      <div className="md:hidden rounded-2xl bg-[var(--bg-card)] border border-[var(--border-card)] overflow-hidden">
        <div className="px-4 py-3.5 border-b border-[var(--border-card)]">
          <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Tasdiqlangan to&apos;lovlar
            <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)] tabular-nums">
              ({payments.length})
            </span>
          </h3>
        </div>
        {payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
              <DollarSign className="h-5 w-5" />
            </span>
            <p className="text-[13.5px] text-[var(--text-muted)]">To&apos;lovlar yo&apos;q</p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-card)]">
            {payments.map((payment) => {
              const MethodIcon = methodIcons[payment.method];
              return (
                <div key={payment.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {payment.leadName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {payment.leadPhone}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1.5 text-[11.5px] text-[var(--text-secondary)]">
                        <MethodIcon className="h-3.5 w-3.5" />
                        {methodLabels[payment.method]}
                        <span className="text-[var(--text-dim)]">·</span>
                        {new Date(payment.confirmedAt || payment.createdAt).toLocaleDateString('uz-UZ')}
                      </div>
                    </div>
                    <span className="flex-shrink-0 text-sm font-semibold text-[var(--econ-positive)] tabular-nums">
                      +{payment.amount.toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="To'lovni tasdiqlash"
      >
        <div className="space-y-4">
          {selectedLead && (
            <div className="bg-[var(--bg-surface)] rounded-xl p-4">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {selectedLead.fullName}
              </p>
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {selectedLead.phone}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Summa *
            </label>
            <input
              type="number"
              value={formData.amount}
              onChange={(e) =>
                setFormData({ ...formData, amount: e.target.value })
              }
              className="input w-full"
              placeholder="1000000"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              To&apos;lov usuli
            </label>
            <select
              value={formData.method}
              onChange={(e) =>
                setFormData({ ...formData, method: e.target.value as any })
              }
              className="input w-full"
            >
              <option value="card">Karta orqali</option>
              <option value="telegram">Telegram</option>
              <option value="cash">Naqd</option>
              <option value="other">Boshqa</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Izoh
            </label>
            <textarea
              value={formData.note}
              onChange={(e) =>
                setFormData({ ...formData, note: e.target.value })
              }
              className="input w-full resize-none"
              rows={2}
              placeholder="Qo'shimcha ma'lumot..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Bekor qilish
            </Button>
            <Button
              onClick={handleConfirmPayment}
              isLoading={isSubmitting}
              disabled={!formData.amount}
            >
              {!isSubmitting && <Check className="h-4 w-4 mr-2" />}
              Tasdiqlash
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
