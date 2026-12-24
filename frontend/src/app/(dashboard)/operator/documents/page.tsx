'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button, LoadingSpinner } from '@/components/ui';
import { operatorApi } from '@/lib/api';
import { FileText, Check, Eye, RefreshCw, Search, User } from 'lucide-react';

interface Document {
  id: string;
  leadId: string;
  leadName: string;
  leadPhone: string;
  type: string;
  fileName: string;
  fileUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  uploadedAt: string;
}

export default function OperatorDocumentsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const fetchDocuments = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await operatorApi.getDocuments({ limit: 100 });
      const rawDocs = response.data?.data || response.data || [];
      const docs: Document[] = (Array.isArray(rawDocs) ? rawDocs : []).map(
        (doc: any) => {
          const lead = doc.lead || {};
          const leadName =
            [lead.firstName, lead.lastName].filter(Boolean).join(' ').trim() ||
            lead.fullName ||
            lead.phone ||
            'Lid';
          return {
            id: doc.id,
            leadId: doc.leadId || lead.id || '',
            leadName,
            leadPhone: lead.phone || doc.leadPhone || '',
            type: doc.documentType || doc.type || doc.name || '-',
            fileName: doc.fileName || doc.name || '-',
            fileUrl: doc.fileUrl || doc.filePath || '#',
            status: (doc.status || 'pending') as Document['status'],
            uploadedAt: doc.uploadedAt || doc.createdAt || '',
          };
        },
      );
      setDocuments(docs);
    } catch (err) {
      console.error('Error loading documents:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch =
      doc.leadName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.leadPhone.includes(searchQuery) ||
      doc.fileName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = !statusFilter || doc.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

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
            Hujjatlar
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Boshlang'ich passport va qo'shimcha hujjatlar
          </p>
        </div>
        <Button variant="outline" onClick={fetchDocuments}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Yangilash
        </Button>
      </div>
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            placeholder="Qidirish..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm"
        >
          <option value="">Barcha statuslar</option>
          <option value="pending">Kutilmoqda</option>
          <option value="approved">Tasdiqlangan</option>
          <option value="rejected">Rad etilgan</option>
        </select>
      </div>
      <div className="bg-[var(--accent-muted)] rounded-xl p-4 border border-[var(--accent-primary)]/40">
        <div className="flex items-start gap-3">
          <FileText className="h-5 w-5 text-[var(--accent-primary)] mt-0.5" />
          <div>
            <p className="text-sm font-medium text-[var(--accent-primary)]">
              Hujjatlar haqida
            </p>
            <p className="text-xs text-[var(--accent-primary)] mt-1">
              Bu yerda faqat boshlang'ich passport va kichik qo'shimcha
              hujjatlar yuklanadi. Asosiy hujjat jarayoni Admin tomonidan
              boshqariladi.
            </p>
          </div>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] overflow-hidden">
        {filteredDocuments.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <FileText className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
            <p className="text-[var(--text-muted)]">Hujjatlar topilmadi</p>
          </div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-card)]">
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Lid
                </th>
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Hujjat
                </th>
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Turi
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Status
                </th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Sana
                </th>
                <th className="text-right text-xs font-medium text-[var(--text-muted)] px-5 py-3">
                  Amallar
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {filteredDocuments.map((doc) => (
                <tr key={doc.id} className="hover:bg-[var(--bg-card)]/30">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-[var(--bg-surface)] flex items-center justify-center">
                        <User className="h-4 w-4 text-[var(--text-muted)]" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">
                          {doc.leadName}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {doc.leadPhone}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-sm text-[var(--text-primary)]">
                      {doc.fileName}
                    </p>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-sm text-[var(--text-muted)]">
                      {doc.type}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        doc.status === 'approved'
                          ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                          : doc.status === 'rejected'
                            ? 'bg-[var(--error-soft)] text-[var(--econ-negative)]'
                            : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                      }`}
                    >
                      {doc.status === 'approved'
                        ? 'Tasdiqlangan'
                        : doc.status === 'rejected'
                          ? 'Rad etilgan'
                          : 'Kutilmoqda'}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-center">
                    <span className="text-xs text-[var(--text-muted)]">
                      {new Date(doc.uploadedAt).toLocaleDateString('uz-UZ')}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition-colors"
                        aria-label="Hujjatni ko'rish"
                      >
                        <Eye className="h-4 w-4" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>
    </div>
  );
}
