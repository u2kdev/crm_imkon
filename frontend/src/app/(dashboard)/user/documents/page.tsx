'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { userApi, getFileUrl } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import {
  FileText,
  Upload,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  X,
  Image as ImageIcon,
  File,
  RefreshCw,
  FileDown,
  Eye,
  Search,
  FileCheck,
  ArrowDownToLine,
  CornerDownRight,
} from 'lucide-react';

interface Document {
  id: string;
  title: string;
  documentType: string;
  status: 'pending' | 'approved' | 'rejected';
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  rejectionReason?: string;
  isTemplate: boolean;
  uploadedBy: string;
  createdAt: string;
  updatedAt?: string;
}

interface RequiredDocument {
  id: string;
  name: string;
  description?: string;
  isRequired: boolean;
  isUploaded: boolean;
  documentId?: string;
  templateFileUrl?: string;
  templateFileName?: string;
  templateFileSize?: number;
}

interface TemplateDocument {
  id: string;
  title: string;
  documentType: string;
  fileUrl: string;
  fileName: string;
  fileSize?: number;
  createdAt: string;
}

const statusConfig = {
  pending: { label: 'Tekshirilmoqda', color: 'text-[var(--warning)]', icon: Clock },
  approved: {
    label: 'Tasdiqlangan',
    color: 'text-[var(--econ-positive)]',
    icon: CheckCircle2,
  },
  rejected: { label: 'Rad etilgan', color: 'text-[var(--econ-negative)]', icon: XCircle },
};

export default function UserDocumentsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [requiredDocs, setRequiredDocs] = useState<RequiredDocument[]>([]);
  const [templates, setTemplates] = useState<TemplateDocument[]>([]);
  const [activeTab, setActiveTab] = useState<
    'required' | 'my-docs' | 'templates'
  >('required');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [selectedRequiredDoc, setSelectedRequiredDoc] =
    useState<RequiredDocument | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showPreview, setShowPreview] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<
    Document | TemplateDocument | null
  >(null);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [docsRes, requiredRes, templatesRes] = await Promise.all([
        userApi.getDocuments().catch(() => ({ data: { data: [] } })),
        userApi.getRequiredDocuments().catch(() => ({ data: [] })),
        userApi.getTemplateDocuments().catch(() => ({ data: [] })),
      ]);
      const docsData = docsRes.data?.data || docsRes.data || [];
      setDocuments(Array.isArray(docsData) ? docsData : []);
      setRequiredDocs(Array.isArray(requiredRes.data) ? requiredRes.data : []);
      setTemplates(Array.isArray(templatesRes.data) ? templatesRes.data : []);
    } catch (err) {
      console.error('Data yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        setUploadError('Fayl hajmi 10MB dan oshmasligi kerak');
        return;
      }
      setSelectedFile(file);
      setUploadError('');
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !selectedRequiredDoc) return;
    setIsUploading(true);
    setUploadError('');
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('documentType', selectedRequiredDoc.name);
      formData.append('title', selectedRequiredDoc.name);

      const interval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 15, 90));
      }, 200);

      await userApi.uploadDocument(formData);
      clearInterval(interval);
      setUploadProgress(100);

      setTimeout(() => {
        setShowUploadModal(false);
        setSelectedFile(null);
        setSelectedRequiredDoc(null);
        setUploadProgress(0);
        fetchData();
      }, 500);
    } catch (err: any) {
      console.error('Upload xatolik:', err);
      setUploadError(
        err.response?.data?.message || 'Yuklashda xatolik yuz berdi',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const openUploadModal = (reqDoc: RequiredDocument) => {
    setSelectedRequiredDoc(reqDoc);
    setSelectedFile(null);
    setUploadError('');
    setUploadProgress(0);
    setShowUploadModal(true);
  };

  const openPreview = (doc: Document | TemplateDocument) => {
    setPreviewDoc(doc);
    setShowPreview(true);
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const getFileTypeIcon = (fileName?: string, mimeType?: string) => {
    const ext = fileName?.split('.').pop()?.toLowerCase();
    if (
      mimeType?.startsWith('image/') ||
      ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext || '')
    ) {
      return <ImageIcon className="h-4 w-4" />;
    }
    if (ext === 'pdf') return <FileText className="h-4 w-4" />;
    return <File className="h-4 w-4" />;
  };

  const filteredDocs = documents.filter((d) => {
    if (statusFilter !== 'all' && d.status !== statusFilter) return false;
    if (
      searchQuery &&
      !d.title.toLowerCase().includes(searchQuery.toLowerCase())
    )
      return false;
    return true;
  });

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const pendingCount = documents.filter((d) => d.status === 'pending').length;
  const approvedCount = documents.filter((d) => d.status === 'approved').length;
  const rejectedCount = documents.filter((d) => d.status === 'rejected').length;

  const tabs = [
    {
      key: 'required' as const,
      label: 'Kerakli hujjatlar',
      count: requiredDocs.filter((d) => !d.isUploaded).length,
    },
    {
      key: 'my-docs' as const,
      label: 'Mening hujjatlarim',
      count: documents.length,
    },
    { key: 'templates' as const, label: 'Namunalar', count: templates.length },
  ];

  return (
    <div className="space-y-3 max-w-5xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--warning)]/[0.04] to-[var(--warning)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--warning)]/[0.03] to-[var(--warning)]/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[var(--warning)] to-[var(--warning)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--warning)]/40 flex-shrink-0">
                <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Hujjatlarim
                </h1>
                <p className="text-[10px] sm:text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Hujjatlarni yuklash va nazorat qilish
                </p>
              </div>
            </div>
            <button
              onClick={fetchData}
              className="p-2 rounded-lg border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Yangilash"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        {[
          {
            label: 'Jami',
            value: documents.length,
            color: 'text-[var(--text-primary)]',
          },
          { label: 'Kutilmoqda', value: pendingCount, color: 'text-[var(--warning)]' },
          {
            label: 'Tasdiqlangan',
            value: approvedCount,
            color: 'text-[var(--econ-positive)]',
          },
          { label: 'Rad etilgan', value: rejectedCount, color: 'text-[var(--econ-negative)]' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-2.5 sm:p-3.5"
          >
            <span className="text-[9px] sm:text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wider block truncate">
              {stat.label}
            </span>
            <p
              className={`text-lg sm:text-xl font-semibold ${stat.color} mt-1`}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="flex border-b border-[var(--border-primary)] overflow-x-auto scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-shrink-0 flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-3 text-xs sm:text-sm font-medium transition relative whitespace-nowrap ${
                activeTab === tab.key
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full ${
                    activeTab === tab.key
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-dim)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
              {activeTab === tab.key && (
                <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-[var(--text-primary)] rounded-full" />
              )}
            </button>
          ))}
        </div>

        <div className="p-3 sm:p-5">
          {activeTab === 'required' && (
            <div className="space-y-3">
              {requiredDocs.length === 0 ? (
                <div className="text-center py-12">
                  <FileCheck className="h-10 w-10 text-[var(--econ-positive)] mx-auto mb-3" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Barcha hujjatlar yuklangan
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-[var(--text-muted)] mb-3">
                    {requiredDocs.filter((d) => !d.isUploaded).length} ta hujjat
                    yuklash kerak
                  </p>
                  {requiredDocs.map((reqDoc) => (
                    <div
                      key={reqDoc.id}
                      className={`p-3 sm:p-4 rounded-lg border transition ${
                        reqDoc.isUploaded
                          ? 'border-[var(--border-primary)] bg-[var(--bg-surface)]'
                          : 'border-dashed border-[var(--text-dim)] hover:border-[var(--text-muted)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                              reqDoc.isUploaded
                                ? 'bg-[var(--success-soft)]'
                                : 'bg-[var(--bg-surface)]'
                            }`}
                          >
                            {reqDoc.isUploaded ? (
                              <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
                            ) : (
                              <Upload className="h-4 w-4 text-[var(--text-muted)]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <p className="text-[13px] sm:text-sm font-medium text-[var(--text-primary)] truncate">
                                {reqDoc.name}
                              </p>
                              {reqDoc.isRequired ? (
                                <span className="text-[9px] font-bold text-[var(--econ-negative)] uppercase">
                                  Majburiy
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold text-[var(--text-dim)] uppercase">
                                  Ixtiyoriy
                                </span>
                              )}
                            </div>
                            {reqDoc.description && (
                              <p className="text-[11px] sm:text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                                {reqDoc.description}
                              </p>
                            )}
                            {reqDoc.templateFileUrl && (
                              <a
                                href={getFileUrl(reqDoc.templateFileUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                download
                                className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-[var(--accent-primary)] hover:text-[var(--accent-primary)] transition-colors"
                              >
                                <ArrowDownToLine className="h-3 w-3" />
                                Namunani yuklab olish
                              </a>
                            )}
                          </div>
                        </div>
                        {reqDoc.isUploaded ? (
                          <span className="text-xs font-medium text-[var(--econ-positive)]">
                            Yuklangan
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => openUploadModal(reqDoc)}
                          >
                            Yuklash
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
          {activeTab === 'my-docs' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    placeholder="Qidirish..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
                  />
                </div>
                <div className="flex gap-1 bg-[var(--bg-surface)] rounded-lg p-0.5 border border-[var(--border-primary)] overflow-x-auto scrollbar-hide">
                  {[
                    { key: 'all', label: 'Barchasi' },
                    { key: 'pending', label: 'Kutilmoqda' },
                    { key: 'approved', label: 'Tasdiqlangan' },
                    { key: 'rejected', label: 'Rad etilgan' },
                  ].map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setStatusFilter(f.key)}
                      className={`px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition whitespace-nowrap flex-shrink-0 ${
                        statusFilter === f.key
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDocs.length === 0 ? (
                <div className="text-center py-12">
                  <FileText className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-3" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Hujjatlar topilmadi
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {searchQuery || statusFilter !== 'all'
                      ? "Filtrni o'zgartiring"
                      : 'Hali hujjatlar yuklanmagan'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredDocs.map((doc) => {
                    const status =
                      statusConfig[doc.status] || statusConfig.pending;
                    const StatusIcon = status.icon;
                    return (
                      <div
                        key={doc.id}
                        className="p-3 sm:p-4 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-card)] transition-colors"
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[var(--bg-card)] flex items-center justify-center flex-shrink-0 text-[var(--text-muted)]">
                            {getFileTypeIcon(doc.fileName, doc.mimeType)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {doc.title}
                            </p>
                            <div className="flex items-center gap-3 mt-0.5">
                              <span className="text-[11px] text-[var(--text-dim)]">
                                {formatDate(doc.createdAt)}
                              </span>
                              {doc.fileSize && (
                                <span className="text-[11px] text-[var(--text-dim)]">
                                  {formatFileSize(doc.fileSize)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex items-center gap-1 text-xs font-medium ${status.color}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">
                                {status.label}
                              </span>
                            </span>
                            {doc.fileUrl && (
                              <div className="flex gap-0.5 sm:gap-1 ml-1 sm:ml-2">
                                <button
                                  onClick={() => openPreview(doc)}
                                  className="p-1.5 rounded-md text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                                  title="Ko'rish"
                                  aria-label="Ko'rish"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <a
                                  href={getFileUrl(doc.fileUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                  className="p-1.5 rounded-md text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                                  title="Yuklab olish"
                                  aria-label="Yuklab olish"
                                >
                                  <Download className="h-4 w-4" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                        {doc.status === 'rejected' && doc.rejectionReason && (
                          <div className="mt-3 p-2.5 bg-[var(--error-soft)] rounded-lg border border-[var(--error)]/40">
                            <div className="flex items-start gap-2">
                              <CornerDownRight className="h-3 w-3 text-[var(--econ-negative)] mt-0.5 flex-shrink-0" />
                              <p className="text-xs text-[var(--econ-negative)]">
                                {doc.rejectionReason}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {activeTab === 'templates' && (
            <div className="space-y-3">
              {templates.length === 0 ? (
                <div className="text-center py-12">
                  <FileDown className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-3" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    Namuna hujjatlar yo&apos;q
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    Admin namuna hujjatlarni yuklaganda shu yerda ko&apos;rinadi
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs text-[var(--text-muted)] mb-3">
                    Admin tomonidan yuklangan namuna hujjatlar. Ularni yuklab
                    oling va shu ko&apos;rinishda to&apos;ldiring.
                  </p>
                  <div className="grid gap-2 sm:gap-3 grid-cols-1 sm:grid-cols-2">
                    {templates.map((tmpl) => (
                      <div
                        key={tmpl.id}
                        className="p-3 sm:p-4 bg-[var(--bg-surface)] rounded-lg border border-[var(--border-primary)] hover:bg-[var(--bg-card)] transition-colors"
                      >
                        <div className="flex items-start gap-2.5 sm:gap-3">
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[var(--bg-card)] flex items-center justify-center flex-shrink-0">
                            <FileDown className="h-4 w-4 text-[var(--text-muted)]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {tmpl.title}
                            </p>
                            <p className="text-[11px] text-[var(--text-dim)] mt-0.5">
                              {tmpl.documentType}
                              {tmpl.fileSize
                                ? ` / ${formatFileSize(tmpl.fileSize)}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-2 mt-3">
                          <button
                            onClick={() => openPreview(tmpl)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-primary)] text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Ko&apos;rish
                          </button>
                          <a
                            href={getFileUrl(tmpl.fileUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            download
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors"
                          >
                            <ArrowDownToLine className="h-3.5 w-3.5" />
                            Yuklab olish
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <Modal
        isOpen={showUploadModal}
        onClose={() => {
          setShowUploadModal(false);
          setSelectedFile(null);
          setSelectedRequiredDoc(null);
        }}
        title="Hujjat yuklash"
      >
        <div className="space-y-5">
          {selectedRequiredDoc && (
            <div className="p-3 bg-[var(--bg-surface)] rounded-lg border border-[var(--border-primary)]">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {selectedRequiredDoc.name}
              </p>
              {selectedRequiredDoc.description && (
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {selectedRequiredDoc.description}
                </p>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileChange}
            accept="image/*,.pdf,.doc,.docx"
            className="hidden"
          />

          {selectedFile ? (
            <div className="p-4 border border-[var(--border-primary)] bg-[var(--bg-surface)] rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
                  <div>
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate max-w-[140px] sm:max-w-[200px]">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedFile(null)}
                  className="p-1 rounded text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
                  aria-label="Faylni olib tashlash"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {isUploading && uploadProgress > 0 && (
                <div className="mt-3">
                  <div className="h-1 bg-[var(--bg-card)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--success-soft)] rounded-full transition-[width] duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-6 sm:p-8 border border-dashed border-[var(--border-primary)] rounded-lg hover:border-[var(--text-dim)] transition-colors text-center"
            >
              <Upload className="h-6 w-6 text-[var(--text-muted)] mx-auto mb-2" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Fayl tanlash
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Rasm, PDF yoki Word (max 10MB)
              </p>
            </button>
          )}

          {uploadError && (
            <div className="p-3 bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-lg flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-[var(--econ-negative)] flex-shrink-0" />
              <span className="text-sm text-[var(--econ-negative)]">{uploadError}</span>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setShowUploadModal(false);
                setSelectedFile(null);
              }}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleUpload}
              disabled={isUploading || !selectedFile}
            >
              {isUploading ? 'Yuklanmoqda...' : 'Yuklash'}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showPreview}
        onClose={() => setShowPreview(false)}
        title="Hujjat ko'rish"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="p-3 bg-[var(--bg-surface)] rounded-lg">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {previewDoc.title}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {previewDoc.documentType}
              </p>
            </div>
            <div className="rounded-lg overflow-hidden border border-[var(--border-primary)] bg-[var(--bg-surface)]">
              {previewDoc.fileUrl &&
              (previewDoc.fileName?.match(/\.(jpg|jpeg|png|gif|webp)$/i) ||
                ('mimeType' in previewDoc &&
                  (previewDoc as Document).mimeType?.startsWith('image/'))) ? (
                <img
                  src={getFileUrl(previewDoc.fileUrl)}
                  alt={previewDoc.title}
                  className="w-full h-auto max-h-[60vh] object-contain"
                />
              ) : previewDoc.fileUrl &&
                previewDoc.fileName?.match(/\.pdf$/i) ? (
                <iframe
                  src={getFileUrl(previewDoc.fileUrl)}
                  className="w-full h-[60vh]"
                  title={previewDoc.title}
                />
              ) : (
                <div className="p-12 text-center">
                  <File className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
                  <p className="text-sm text-[var(--text-muted)]">
                    Bu fayl turini oldindan ko&apos;rib bo&apos;lmaydi
                  </p>
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowPreview(false)}
              >
                Yopish
              </Button>
              {previewDoc.fileUrl && (
                <a
                  href={getFileUrl(previewDoc.fileUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="flex-1"
                >
                  <Button className="w-full gap-2">
                    <Download className="h-4 w-4" />
                    Yuklab olish
                  </Button>
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
