'use client';

import { useEffect, useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout';
import {
  Card,
  Button,
  Badge,
  DataTable,
  Modal,
  Input,
  LoadingSpinner,
} from '@/components/ui';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/store';
import { ceoApi, ropApi, adminApi, operatorApi } from '@/lib/api';
import {
  Search,
  Eye,
  FileText,
  User,
  Phone,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  RefreshCw,
  Filter,
  ChevronLeft,
  ChevronRight,
  Send,
  MessageSquare,
  Globe,
  Briefcase,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Lead {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  status: string;
  country?: { id: string; name: string };
  job?: { id: string; name: string };
  source?: string;
  notes?: string;
  assignedOperator?: { id: string; fullName: string };
  assignedAdmin?: { id: string; fullName: string };
  createdAt: string;
  updatedAt: string;
}

interface LeadsResponse {
  data: Lead[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

const statusLabels: Record<string, string> = {
  new: 'Yangi',
  assigned_to_operator: 'Operatorga tayinlangan',
  no_answer: 'Javob bermadi',
  reprocess: 'Qayta ishlash',
  blocked: 'Bloklangan',
  success_by_operator: 'Operator muvaffaqiyatli',
  assigned_to_admin: 'Adminga tayinlangan',
  in_progress: 'Jarayonda',
  waiting_documents: 'Hujjatlar kutilmoqda',
  reject_by_admin: 'Rad etilgan',
  successfully: 'Muvaffaqiyatli',
};

const statusColors: Record<
  string,
  'success' | 'warning' | 'error' | 'default' | 'info'
> = {
  new: 'info',
  assigned_to_operator: 'warning',
  no_answer: 'warning',
  reprocess: 'warning',
  blocked: 'error',
  success_by_operator: 'success',
  assigned_to_admin: 'warning',
  in_progress: 'info',
  waiting_documents: 'warning',
  reject_by_admin: 'error',
  successfully: 'success',
};

const statusIcons: Record<string, any> = {
  new: AlertCircle,
  assigned_to_operator: User,
  no_answer: Phone,
  reprocess: RefreshCw,
  blocked: XCircle,
  success_by_operator: CheckCircle,
  assigned_to_admin: Send,
  in_progress: Clock,
  waiting_documents: FileText,
  reject_by_admin: XCircle,
  successfully: CheckCircle,
};

export default function ApplicationsPage() {
  const { user } = useAuthStore();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [viewLead, setViewLead] = useState<Lead | null>(null);
  const [statusModalLead, setStatusModalLead] = useState<Lead | null>(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [reprocessDate, setReprocessDate] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  const fetchLeads = useCallback(async () => {
    if (!user?.role) return;

    setIsLoading(true);
    setError(null);

    try {
      let response;
      const params = {
        page,
        limit,
        search: searchQuery || undefined,
        status: filterStatus || undefined,
      };

      switch (user.role) {
        case 'ceo':
          response = await ceoApi.getLeads(params);
          break;
        case 'rop':
          response = await ropApi.getLeads(params);
          break;
        case 'admin':
          response = await adminApi.getLeads(params);
          break;
        case 'operator':
          response = await operatorApi.getLeads(params);
          break;
        default:
          throw new Error("Noma'lum rol");
      }

      const data = response.data;

      if (Array.isArray(data)) {
        setLeads(data);
        setTotal(data.length);
        setTotalPages(1);
      } else if (data.data) {
        setLeads(data.data);
        setTotal(data.meta?.total || data.data.length);
        setTotalPages(data.meta?.totalPages || 1);
      } else {
        setLeads([]);
        setTotal(0);
        setTotalPages(1);
      }
    } catch (err: any) {
      console.error('Lidlarni yuklashda xatolik:', err);
      setError(
        err.response?.data?.message || "Ma'lumotlarni yuklashda xatolik",
      );
      setLeads([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, page, searchQuery, filterStatus]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, filterStatus]);

  const handleUpdateStatus = async () => {
    if (!statusModalLead || !newStatus) return;

    if (newStatus === 'reprocess' && !reprocessDate) {
      toast.error('Qayta ishlash uchun sana belgilang!');
      return;
    }

    setIsUpdating(true);
    try {
      let response;
      const dto: any = { status: newStatus, notes: statusNote || undefined };
      if (newStatus === 'reprocess' && reprocessDate) {
        dto.nextContactDate = new Date(reprocessDate).toISOString();
      }

      switch (user?.role) {
        case 'operator':
          response = await operatorApi.updateLeadStatus(
            statusModalLead.id,
            dto,
          );
          break;
        case 'admin':
          response = await adminApi.updateLeadStatus(statusModalLead.id, dto);
          break;
        default:
          throw new Error("Bu rolda statusni o'zgartirish mumkin emas");
      }

      toast.success("Status muvaffaqiyatli o'zgartirildi");
      setStatusModalLead(null);
      setNewStatus('');
      setStatusNote('');
      setReprocessDate('');
      fetchLeads();
    } catch (err: any) {
      console.error('Status yangilashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsUpdating(false);
    }
  };

  const getAvailableStatuses = (): string[] => {
    switch (user?.role) {
      case 'operator':
        return ['no_answer', 'reprocess', 'blocked', 'success_by_operator'];
      case 'admin':
        return [
          'in_progress',
          'waiting_documents',
          'reject_by_admin',
          'successfully',
        ];
      default:
        return [];
    }
  };

  const canUpdateStatus = user?.role === 'operator' || user?.role === 'admin';

  const getStatusBadge = (status: string) => {
    const Icon = statusIcons[status] || AlertCircle;
    return (
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4" />
        <Badge variant={statusColors[status] || 'default'}>
          {statusLabels[status] || status}
        </Badge>
      </div>
    );
  };

  // Filter by local search
  const filteredLeads = leads.filter((lead) => {
    const matchesSearch =
      !searchQuery ||
      lead.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lead.phone.includes(searchQuery);
    const matchesStatus = !filterStatus || lead.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const columns = [
    {
      key: 'info',
      title: 'Mijoz',
      render: (lead: Lead) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center">
            <User className="h-5 w-5 text-brand" />
          </div>
          <div>
            <p className="font-medium text-text-primary">{lead.fullName}</p>
            <p className="text-sm text-text-muted">{lead.phone}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'country',
      title: 'Mamlakat / Kasb',
      render: (lead: Lead) => (
        <div>
          {lead.country && (
            <div className="flex items-center gap-1 text-sm">
              <Globe className="h-3 w-3 text-text-muted" />
              <span>{lead.country.name}</span>
            </div>
          )}
          {lead.job && (
            <div className="flex items-center gap-1 text-sm text-text-muted">
              <Briefcase className="h-3 w-3" />
              <span>{lead.job.name}</span>
            </div>
          )}
          {!lead.country && !lead.job && (
            <span className="text-text-muted text-sm">-</span>
          )}
        </div>
      ),
    },
    {
      key: 'source',
      title: 'Manba',
      render: (lead: Lead) => (
        <span className="text-sm text-text-muted">{lead.source || '-'}</span>
      ),
    },
    {
      key: 'status',
      title: 'Holat',
      render: (lead: Lead) => getStatusBadge(lead.status),
    },
    {
      key: 'date',
      title: 'Sana',
      render: (lead: Lead) => (
        <div className="flex items-center gap-2 text-sm text-text-muted">
          <Calendar className="h-4 w-4" />
          {formatDate(lead.createdAt)}
        </div>
      ),
    },
    {
      key: 'actions',
      title: 'Amallar',
      render: (lead: Lead) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewLead(lead)}
            className="p-2 hover:bg-[var(--bg-surface)] rounded-lg transition-colors"
            title="Ko'rish"
          >
            <Eye className="h-4 w-4 text-text-muted" />
          </button>
          {canUpdateStatus && (
            <button
              onClick={() => {
                setStatusModalLead(lead);
                setNewStatus('');
                setStatusNote('');
              }}
              className="p-2 hover:bg-brand/10 rounded-lg transition-colors"
              title="Status o'zgartirish"
            >
              <RefreshCw className="h-4 w-4 text-brand" />
            </button>
          )}
        </div>
      ),
    },
  ];

  // Stats
  const stats = {
    total: total,
    new: leads.filter((l) => l.status === 'new').length,
    inProgress: leads.filter((l) =>
      [
        'assigned_to_operator',
        'success_by_operator',
        'assigned_to_admin',
        'in_progress',
        'waiting_documents',
      ].includes(l.status),
    ).length,
    completed: leads.filter((l) => l.status === 'successfully').length,
  };

  if (isLoading && leads.length === 0) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">
              Arizalar (Lidlar)
            </h1>
            <p className="text-text-muted mt-1">
              Barcha lidlarni boshqaring va kuzatib boring
            </p>
          </div>
          <Button onClick={fetchLeads} variant="outline">
            <RefreshCw
              className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`}
            />
            Yangilash
          </Button>
        </div>

        {error && (
          <Card className="p-4 bg-warning/10 border-warning">
            <p className="text-warning text-sm">{error}</p>
          </Card>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-brand" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Jami lidlar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.total}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-info/10 flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-info" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Yangi</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.new}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-warning/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-warning" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Jarayonda</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.inProgress}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Yakunlangan</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.completed}
                </p>
              </div>
            </div>
          </Card>
        </div>
        <Card className="p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <input
                type="text"
                placeholder="Ism yoki telefon raqam bo'yicha qidirish..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-background text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-text-muted" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              >
                <option value="">Barcha holatlar</option>
                {Object.entries(statusLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredLeads.length > 0 ? (
            <DataTable columns={columns} data={filteredLeads} />
          ) : (
            <div className="text-center py-12">
              <FileText className="h-12 w-12 text-text-muted mx-auto mb-4" />
              <p className="text-text-muted">Lidlar topilmadi</p>
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
              <p className="text-sm text-text-muted">Jami: {total} ta lid</p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-3 py-1 text-sm">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
        <Modal
          isOpen={!!viewLead}
          onClose={() => setViewLead(null)}
          title="Lid tafsilotlari"
          size="lg"
        >
          {viewLead && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-brand/10 flex items-center justify-center">
                    <User className="h-8 w-8 text-brand" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-text-primary">
                      {viewLead.fullName}
                    </h3>
                    <p className="text-text-muted">{viewLead.phone}</p>
                  </div>
                </div>
                {getStatusBadge(viewLead.status)}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                  <p className="text-sm text-text-muted mb-1">Email</p>
                  <p className="font-medium text-text-primary">
                    {viewLead.email || '-'}
                  </p>
                </div>
                <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                  <p className="text-sm text-text-muted mb-1">Manba</p>
                  <p className="font-medium text-text-primary">
                    {viewLead.source || '-'}
                  </p>
                </div>
                {viewLead.country && (
                  <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                    <p className="text-sm text-text-muted mb-1">Mamlakat</p>
                    <p className="font-medium text-text-primary">
                      {viewLead.country.name}
                    </p>
                  </div>
                )}
                {viewLead.job && (
                  <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                    <p className="text-sm text-text-muted mb-1">Kasb</p>
                    <p className="font-medium text-text-primary">
                      {viewLead.job.name}
                    </p>
                  </div>
                )}
              </div>

              {viewLead.notes && (
                <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                  <p className="text-sm text-text-muted mb-1">Izohlar</p>
                  <p className="text-text-primary">{viewLead.notes}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-text-muted">Yaratilgan:</span>{' '}
                  <span className="text-text-primary">
                    {formatDate(viewLead.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-text-muted">Yangilangan:</span>{' '}
                  <span className="text-text-primary">
                    {formatDate(viewLead.updatedAt)}
                  </span>
                </div>
              </div>

              {(viewLead.assignedOperator || viewLead.assignedAdmin) && (
                <div className="border-t border-border pt-4">
                  <h4 className="font-medium text-text-primary mb-3">
                    Tayinlangan xodimlar
                  </h4>
                  <div className="space-y-2">
                    {viewLead.assignedOperator && (
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-text-muted" />
                        <span className="text-text-muted">Operator:</span>
                        <span className="text-text-primary">
                          {viewLead.assignedOperator.fullName}
                        </span>
                      </div>
                    )}
                    {viewLead.assignedAdmin && (
                      <div className="flex items-center gap-2 text-sm">
                        <User className="h-4 w-4 text-text-muted" />
                        <span className="text-text-muted">Admin:</span>
                        <span className="text-text-primary">
                          {viewLead.assignedAdmin.fullName}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                {canUpdateStatus && (
                  <Button
                    onClick={() => {
                      setViewLead(null);
                      setStatusModalLead(viewLead);
                    }}
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Status o'zgartirish
                  </Button>
                )}
                <Button variant="outline" onClick={() => setViewLead(null)}>
                  Yopish
                </Button>
              </div>
            </div>
          )}
        </Modal>
        <Modal
          isOpen={!!statusModalLead}
          onClose={() => setStatusModalLead(null)}
          title="Statusni o'zgartirish"
        >
          {statusModalLead && (
            <div className="space-y-4">
              <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                <p className="font-medium text-text-primary">
                  {statusModalLead.fullName}
                </p>
                <p className="text-sm text-text-muted">
                  {statusModalLead.phone}
                </p>
                <div className="mt-2">
                  <span className="text-sm text-text-muted">Joriy holat: </span>
                  {getStatusBadge(statusModalLead.status)}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Yangi status
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                >
                  <option value="">Statusni tanlang</option>
                  {getAvailableStatuses().map((status) => (
                    <option key={status} value={status}>
                      {statusLabels[status] || status}
                    </option>
                  ))}
                </select>
              </div>

              {newStatus === 'reprocess' && (
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    Qayta ishlash sanasi <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={reprocessDate}
                    onChange={(e) => setReprocessDate(e.target.value)}
                    min={new Date().toISOString().slice(0, 16)}
                    className="w-full px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-text-primary mb-2">
                  Izoh (ixtiyoriy)
                </label>
                <textarea
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Izoh qo'shing..."
                  className="w-full px-4 py-2 border border-border rounded-lg bg-background text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand resize-none"
                  rows={3}
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setStatusModalLead(null)}
                >
                  Bekor qilish
                </Button>
                <Button
                  onClick={handleUpdateStatus}
                  disabled={
                    !newStatus ||
                    isUpdating ||
                    (newStatus === 'reprocess' && !reprocessDate)
                  }
                >
                  {isUpdating ? (
                    <>
                      <LoadingSpinner size="sm" />
                      <span className="ml-2">Saqlanmoqda...</span>
                    </>
                  ) : (
                    'Saqlash'
                  )}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </DashboardLayout>
  );
}
