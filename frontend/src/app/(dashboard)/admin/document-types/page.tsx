'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { adminApi, getFileUrl } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import {
  FolderOpen,
  Plus,
  Pencil,
  Trash2,
  Upload,
  FileDown,
  Eye,
  X,
  CheckCircle2,
  XCircle,
  GripVertical,
  RefreshCw,
  Download,
  File,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

interface DocumentType {
  id: string;
  name: string;
  description?: string;
  isRequired: boolean;
  isActive: boolean;
  position: number;
  templateFileUrl?: string;
  templateFileName?: string;
  templateFileSize?: number;
  createdAt: string;
  updatedAt?: string;
}

export default function AdminDocumentTypesPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [docTypes, setDocTypes] = useState<DocumentType[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingType, setEditingType] = useState<DocumentType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form state
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formIsRequired, setFormIsRequired] = useState(true);
  const [formFile, setFormFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(
    null,
  );

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminApi.getDocumentTypes();
      setDocTypes(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Xatolik:', err);
      toast.error("Ma'lumotlarni yuklashda xatolik");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreateModal = () => {
    setEditingType(null);
    setFormName('');
    setFormDesc('');
    setFormIsRequired(true);
    setFormFile(null);
    setShowModal(true);
  };

  const openEditModal = (dt: DocumentType) => {
    setEditingType(dt);
    setFormName(dt.name);
    setFormDesc(dt.description || '');
    setFormIsRequired(dt.isRequired);
    setFormFile(null);
    setShowModal(true);
  };

  const handleSubmit = async () => {
    if (!formName.trim()) {
      toast.error('Hujjat turi nomini kiriting');
      return;
    }
    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('name', formName.trim());
      formData.append('description', formDesc.trim());
      formData.append('isRequired', String(formIsRequired));
      if (formFile) {
        formData.append('file', formFile);
      }

      if (editingType) {
        await adminApi.updateDocumentType(editingType.id, formData);
        toast.success('Hujjat turi yangilandi');
      } else {
        await adminApi.createDocumentType(formData);
        toast.success('Hujjat turi yaratildi');
      }

      setShowModal(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.deleteDocumentType(id);
      toast.success("Hujjat turi o'chirildi");
      setShowDeleteConfirm(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "O'chirishda xatolik");
    }
  };

  const toggleActive = async (dt: DocumentType) => {
    try {
      const formData = new FormData();
      formData.append('isActive', String(!dt.isActive));
      await adminApi.updateDocumentType(dt.id, formData);
      toast.success(
        dt.isActive ? "Hujjat turi o'chirildi" : 'Hujjat turi faollashtirildi',
      );
      fetchData();
    } catch (err) {
      toast.error('Xatolik yuz berdi');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      await adminApi.removeDocumentTypeTemplate(id);
      toast.success("Namuna fayl o'chirildi");
      fetchData();
    } catch (err) {
      toast.error("O'chirishda xatolik");
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-5xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02]" />
        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40">
                <FolderOpen className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Kerakli hujjat turlari
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  User panelda ko&apos;rinadigan hujjat turlarini boshqarish
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchData}
                className="p-2 rounded-lg border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
              <Button onClick={openCreateModal} className="gap-2">
                <Plus className="h-4 w-4" />
                Yangi tur
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-4 w-4 text-[var(--accent-primary)] mt-0.5 flex-shrink-0" />
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            Bu yerda qo&apos;shilgan hujjat turlari foydalanuvchilar panelidagi
            &quot;Kerakli hujjatlar&quot; bo&apos;limida ko&apos;rinadi. Har bir
            turga namuna fayl biriktirish mumkin — foydalanuvchi uni yuklab
            olib, shu ko&apos;rinishda to&apos;ldiradi.
          </p>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] overflow-hidden">
        {docTypes.length === 0 ? (
          <div className="text-center py-16">
            <FolderOpen className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Hujjat turlari yo&apos;q
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              &quot;Yangi tur&quot; tugmasini bosib birinchi hujjat turini
              yarating
            </p>
            <Button onClick={openCreateModal} className="mt-4 gap-2">
              <Plus className="h-4 w-4" />
              Yangi tur yaratish
            </Button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-primary)]">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-5 py-3 bg-[var(--bg-surface)] text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
              <span>Hujjat turi</span>
              <span className="w-20 text-center">Majburiy</span>
              <span className="w-20 text-center">Holat</span>
              <span className="w-28 text-center">Amallar</span>
            </div>

            {docTypes.map((dt) => (
              <div
                key={dt.id}
                className={`grid grid-cols-[1fr_auto_auto_auto] gap-4 px-5 py-4 items-center transition-colors hover:bg-[var(--bg-surface)] ${
                  !dt.isActive ? 'opacity-50' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                    {dt.name}
                  </p>
                  {dt.description && (
                    <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                      {dt.description}
                    </p>
                  )}
                  {dt.templateFileUrl && (
                    <div className="flex items-center gap-2 mt-1.5">
                      <File className="h-3 w-3 text-[var(--accent-primary)]" />
                      <span className="text-[11px] text-[var(--accent-primary)] truncate max-w-[200px]">
                        {dt.templateFileName}
                      </span>
                      <span className="text-[10px] text-[var(--text-dim)]">
                        {formatFileSize(dt.templateFileSize)}
                      </span>
                      <a
                        href={getFileUrl(dt.templateFileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition-colors"
                        aria-label="Shablonni yuklab olish"
                      >
                        <Download className="h-3 w-3" />
                      </a>
                      <button
                        onClick={() => handleDeleteTemplate(dt.id)}
                        className="text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
                        aria-label="Shablonni o'chirish"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="w-20 flex justify-center">
                  {dt.isRequired ? (
                    <span className="flex items-center gap-1 text-xs text-[var(--econ-positive)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ha
                    </span>
                  ) : (
                    <span className="text-xs text-[var(--text-dim)]">
                      Yo&apos;q
                    </span>
                  )}
                </div>
                <div className="w-20 flex justify-center">
                  <button
                    onClick={() => toggleActive(dt)}
                    className={`px-2 py-1 rounded text-[10px] font-semibold transition-colors ${
                      dt.isActive
                        ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] hover:bg-[var(--success-soft)]'
                        : 'bg-[var(--error-soft)] text-[var(--econ-negative)] hover:bg-[var(--error-soft)]'
                    }`}
                  >
                    {dt.isActive ? 'Faol' : "O'chiq"}
                  </button>
                </div>
                <div className="w-28 flex justify-center gap-1">
                  <button
                    onClick={() => openEditModal(dt)}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
                    title="Tahrirlash"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setShowDeleteConfirm(dt.id)}
                    className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors"
                    title="O'chirish"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingType ? 'Hujjat turini tahrirlash' : 'Yangi hujjat turi'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Hujjat turi nomi *
            </label>
            <input
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Masalan: Pasport"
              className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Tavsif
            </label>
            <textarea
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
              placeholder="Qisqacha tavsif..."
              rows={2}
              className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)] resize-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formIsRequired}
                onChange={(e) => setFormIsRequired(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40"
              />
              <span className="text-sm text-[var(--text-secondary)]">
                Majburiy hujjat
              </span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Namuna fayl (ixtiyoriy)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setFormFile(e.target.files?.[0] || null)}
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
              className="hidden"
            />
            {formFile ? (
              <div className="p-3 border border-[var(--border-primary)] bg-[var(--bg-surface)] rounded-lg flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <File className="h-4 w-4 text-[var(--accent-primary)] flex-shrink-0" />
                  <span className="text-sm text-[var(--text-primary)] truncate">
                    {formFile.name}
                  </span>
                </div>
                <button
                  onClick={() => setFormFile(null)}
                  className="p-1 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full p-4 border border-dashed border-[var(--border-primary)] rounded-lg hover:border-[var(--text-dim)] transition-colors text-center"
              >
                <Upload className="h-5 w-5 text-[var(--text-muted)] mx-auto mb-1" />
                <p className="text-xs text-[var(--text-muted)]">
                  Namuna faylni biriktirish
                </p>
              </button>
            )}
            {editingType?.templateFileUrl && !formFile && (
              <div className="mt-2 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <File className="h-3 w-3 text-[var(--accent-primary)]" />
                <span>Mavjud: {editingType.templateFileName}</span>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting
                ? 'Saqlanmoqda...'
                : editingType
                  ? 'Yangilash'
                  : 'Yaratish'}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={!!showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(null)}
        title="O'chirishni tasdiqlang"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Bu hujjat turini o&apos;chirishni xohlaysizmi? Bu amalni qaytarib
            bo&apos;lmaydi.
          </p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowDeleteConfirm(null)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1 bg-[var(--error-soft)] hover:bg-[var(--error-soft)]"
              onClick={() =>
                showDeleteConfirm && handleDelete(showDeleteConfirm)
              }
            >
              O&apos;chirish
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
