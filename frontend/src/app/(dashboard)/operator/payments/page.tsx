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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            To'lovlar
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Birinchi to'lovni qabul qilish
          </p>
        </div>
        <Button variant="outline" onClick={fetchData}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Yangilash
        </Button>
      </div>
      <div className="bg-amber-500/10 rounded-xl p-4 border border-amber-500/20">
        <div className="flex items-start gap-3">
          <DollarSign className="h-5 w-5 text-amber-400 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-amber-300">
              To'lov qabul qilish
            </p>
            <p className="text-xs text-amber-400 mt-1">
              To'lov operatorning shaxsiy kartasi, Telegram yoki boshqa usul
              orqali qabul qilinadi. Online payment gateway mavjud emas.
            </p>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Kutilmoqda
            </span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">
            {pendingLeads.length}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Tasdiqlangan
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">
            {payments.length}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Jami summa
            </span>
            <DollarSign className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">
            {payments
              .reduce((sum, p) => sum + Number(p.amount || 0), 0)
              .toLocaleString()}{' '}
            so'm
          </p>
        </div>
      </div>
      {pendingLeads.length > 0 && (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
          <div className="px-5 py-4 border-b border-[var(--border-primary)]">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              To'lov kutilmoqda
            </h3>
          </div>
          <div className="divide-y divide-[var(--border-primary)]">
            {pendingLeads.map((lead) => (
              <div
                key={lead.id}
                className="px-5 py-4 flex items-center justify-between hover:bg-[var(--bg-card)]/30"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-500/15 flex items-center justify-center">
                    <User className="h-5 w-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {lead.fullName}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {lead.phone}
                    </p>
                  </div>
                </div>
                <Button size="sm" onClick={() => openPaymentModal(lead)}>
                  <Check className="h-4 w-4 mr-2" />
                  To'lov tasdiqlash
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="px-5 py-4 border-b border-[var(--border-primary)]">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            Tasdiqlangan to'lovlar
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-primary)]">
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Lid
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Summa
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Usul
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Sana
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {payments.map((payment) => {
                const MethodIcon = methodIcons[payment.method];
                return (
                  <tr key={payment.id} className="hover:bg-[var(--bg-card)]/30">
                    <td className="px-5 py-4">
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {payment.leadName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {payment.leadPhone}
                        </p>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className="text-sm font-medium text-emerald-400">
                        {payment.amount.toLocaleString()} so'm
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center">
                      <div className="flex items-center justify-center gap-1 text-sm text-[var(--text-muted)]">
                        <MethodIcon className="h-4 w-4" />
                        {methodLabels[payment.method]}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-center">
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
                    <DollarSign className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
                    <p className="text-[var(--text-muted)]">To'lovlar yo'q</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="To'lovni tasdiqlash"
      >
        <div className="space-y-4">
          {selectedLead && (
            <div className="bg-[var(--bg-surface)] rounded-lg p-4">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {selectedLead.fullName}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {selectedLead.phone}
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              Summa *
            </label>
            <input
              type="number"
              value={formData.amount}
              onChange={(e) =>
                setFormData({ ...formData, amount: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]"
              placeholder="1000000"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              To'lov usuli
            </label>
            <select
              value={formData.method}
              onChange={(e) =>
                setFormData({ ...formData, method: e.target.value as any })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]"
            >
              <option value="card">Karta orqali</option>
              <option value="telegram">Telegram</option>
              <option value="cash">Naqd</option>
              <option value="other">Boshqa</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              Izoh
            </label>
            <textarea
              value={formData.note}
              onChange={(e) =>
                setFormData({ ...formData, note: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]"
              rows={2}
              placeholder="Qo'shimcha ma'lumot..."
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Bekor qilish
            </Button>
            <Button
              onClick={handleConfirmPayment}
              disabled={isSubmitting || !formData.amount}
            >
              {isSubmitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Tasdiqlash
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
