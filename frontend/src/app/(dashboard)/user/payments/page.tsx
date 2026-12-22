'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback } from 'react';
import { LoadingSpinner, Button, Modal } from '@/components/ui';
import { userApi } from '@/lib/api';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  Receipt,
  Copy,
  RefreshCw,
  AlertCircle,
  Smartphone,
} from 'lucide-react';

interface Payment {
  id: string;
  amount: number;
  status: 'pending' | 'completed' | 'failed';
  method: string;
  description: string;
  createdAt: string;
  paidAt?: string;
  transactionId?: string;
}

interface PaymentSummary {
  totalAmount: number;
  totalPaid: number;
  totalPending: number;
  remainingAmount: number;
}

const statusConfig = {
  pending: { label: 'Kutilmoqda', color: 'text-amber-500', icon: Clock },
  completed: {
    label: "To'langan",
    color: 'text-emerald-500',
    icon: CheckCircle2,
  },
  failed: { label: 'Muvaffaqiyatsiz', color: 'text-red-500', icon: XCircle },
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('uz-UZ').format(amount) + " so'm";

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('uz-UZ', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default function UserPaymentsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [summary, setSummary] = useState<PaymentSummary>({
    totalAmount: 0,
    totalPaid: 0,
    totalPending: 0,
    remainingAmount: 0,
  });
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<
    'payme' | 'click' | null
  >(null);
  const [payAmount, setPayAmount] = useState('');
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [paymentsRes, summaryRes] = await Promise.all([
        userApi.getPayments().catch(() => ({ data: [] })),
        userApi.getPaymentSummary().catch(() => ({
          data: {
            totalAmount: 0,
            totalPaid: 0,
            totalPending: 0,
            remainingAmount: 0,
          },
        })),
      ]);
      setPayments(Array.isArray(paymentsRes.data) ? paymentsRes.data : []);
      setSummary(
        summaryRes.data || {
          totalAmount: 0,
          totalPaid: 0,
          totalPending: 0,
          remainingAmount: 0,
        },
      );
    } catch (err) {
      console.error('Payments yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCopyTransactionId = (txnId: string) => {
    navigator.clipboard.writeText(txnId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handlePay = () => {
    if (!selectedMethod || !payAmount) return;
    toast(
      `${selectedMethod === 'payme' ? 'Payme' : 'Click'} orqali ${formatCurrency(Number(payAmount))} to'lov amalga oshiriladi.`,
    );
    setShowPayModal(false);
    setSelectedMethod(null);
    setPayAmount('');
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-5xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-emerald-500/[0.04] to-teal-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-teal-500/[0.03] to-emerald-500/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-500/10 flex-shrink-0">
                <CreditCard className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  To&apos;lovlar
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium truncate">
                  To&apos;lovlar tarixi va yangi to&apos;lov
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={fetchData}
                className="p-2 rounded-lg border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <Button
                onClick={() => setShowPayModal(true)}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs gap-1.5 sm:gap-2 px-2.5 sm:px-3"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">To&apos;lov qilish</span>
                <span className="sm:hidden">To&apos;lash</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          {
            label: "To'langan",
            value: summary.totalPaid,
            color: 'text-emerald-500',
          },
          {
            label: 'Kutilmoqda',
            value: summary.totalPending,
            color: 'text-amber-500',
          },
          {
            label: 'Qoldiq',
            value: summary.remainingAmount,
            color: 'text-[var(--text-primary)]',
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-3 sm:p-4"
          >
            <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              {stat.label}
            </span>
            <p
              className={`text-base sm:text-xl font-semibold ${stat.color} mt-1 truncate`}
            >
              {formatCurrency(stat.value)}
            </p>
          </div>
        ))}
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-3 sm:p-4">
        <p className="text-xs text-[var(--text-muted)] mb-2.5 sm:mb-3">
          Qabul qilinadigan to&apos;lov usullari
        </p>
        <div className="flex gap-2 sm:gap-3">
          {[
            { name: 'Payme', color: 'text-[#22C4EE]' },
            { name: 'Click', color: 'text-[#55D4F6]' },
          ].map((m) => (
            <div
              key={m.name}
              className="flex items-center gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 bg-[var(--bg-surface)] rounded-lg border border-[var(--border-primary)]"
            >
              <Smartphone className={`h-4 w-4 ${m.color}`} />
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {m.name}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-[var(--border-primary)]">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            To&apos;lovlar tarixi
          </h3>
        </div>
        {payments.length === 0 ? (
          <div className="p-8 sm:p-12 text-center">
            <Receipt className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-3" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              To&apos;lovlar yo&apos;q
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Hali to&apos;lov amalga oshirilmagan
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-primary)]">
            {payments.map((payment) => {
              const status =
                statusConfig[payment.status] || statusConfig.pending;
              const StatusIcon = status.icon;
              return (
                <div
                  key={payment.id}
                  className="px-3 py-3 sm:px-5 sm:py-4 hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
                  onClick={() => {
                    setSelectedPayment(payment);
                    setShowReceiptModal(true);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
                        <CreditCard className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--text-muted)]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {payment.description}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] sm:text-[11px] text-[var(--text-dim)] truncate">
                            {formatDate(payment.createdAt)}
                          </span>
                          <span className="text-[10px] sm:text-[11px] text-[var(--text-dim)] capitalize hidden sm:inline">
                            {payment.method}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                        {formatCurrency(payment.amount)}
                      </p>
                      <span
                        className={`flex items-center gap-1 text-xs font-medium ${status.color} justify-end mt-0.5`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {status.label}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-3 sm:p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-4 w-4 text-[var(--text-muted)] mt-0.5 flex-shrink-0" />
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            To&apos;lovlar Payme yoki Click orqali amalga oshiriladi.
            To&apos;lov muammosi bo&apos;lsa, operatoringiz bilan
            bog&apos;laning.
          </p>
        </div>
      </div>
      <Modal
        isOpen={showPayModal}
        onClose={() => {
          setShowPayModal(false);
          setSelectedMethod(null);
          setPayAmount('');
        }}
        title="To'lov qilish"
      >
        <div className="space-y-5">
          <div>
            <label className="text-xs font-medium text-[var(--text-muted)] mb-2 block">
              To&apos;lov usulini tanlang
            </label>
            <div className="grid grid-cols-2 gap-3">
              {(['payme', 'click'] as const).map((method) => (
                <button
                  key={method}
                  onClick={() => setSelectedMethod(method)}
                  className={`p-3 rounded-lg border text-center transition-colors ${
                    selectedMethod === method
                      ? 'border-[var(--text-primary)] bg-[var(--bg-surface)]'
                      : 'border-[var(--border-primary)] hover:border-[var(--text-dim)]'
                  }`}
                >
                  <Smartphone className="h-5 w-5 mx-auto mb-1 text-[var(--text-muted)]" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {method === 'payme' ? 'Payme' : 'Click'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[var(--text-muted)] mb-2 block">
              Summa
            </label>
            <input
              type="number"
              placeholder="Summa kiriting"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowPayModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handlePay}
              disabled={!selectedMethod || !payAmount}
            >
              To&apos;lash
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showReceiptModal}
        onClose={() => setShowReceiptModal(false)}
        title="To'lov tafsilotlari"
      >
        {selectedPayment && (
          <div className="space-y-4">
            <div className="space-y-3">
              {[
                { label: 'Tavsif', value: selectedPayment.description },
                {
                  label: 'Summa',
                  value: formatCurrency(selectedPayment.amount),
                },
                { label: 'Usul', value: selectedPayment.method?.toUpperCase() },
                { label: 'Sana', value: formatDate(selectedPayment.createdAt) },
                ...(selectedPayment.paidAt
                  ? [
                      {
                        label: "To'langan",
                        value: formatDate(selectedPayment.paidAt),
                      },
                    ]
                  : []),
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between py-2 border-b border-[var(--border-primary)] last:border-0"
                >
                  <span className="text-xs text-[var(--text-muted)]">
                    {row.label}
                  </span>
                  <span className="text-sm font-medium text-[var(--text-primary)]">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>

            {selectedPayment.transactionId && (
              <div className="flex items-center justify-between p-3 bg-[var(--bg-surface)] rounded-lg">
                <div>
                  <p className="text-[10px] text-[var(--text-muted)] uppercase">
                    Tranzaksiya ID
                  </p>
                  <p className="text-xs font-mono text-[var(--text-primary)] mt-0.5">
                    {selectedPayment.transactionId}
                  </p>
                </div>
                <button
                  onClick={() =>
                    handleCopyTransactionId(selectedPayment.transactionId!)
                  }
                  className="p-1.5 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                  aria-label="Tranzaksiya ID nusxalash"
                >
                  {copiedId ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            )}

            <Button
              variant="outline"
              className="w-full"
              onClick={() => setShowReceiptModal(false)}
            >
              Yopish
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
