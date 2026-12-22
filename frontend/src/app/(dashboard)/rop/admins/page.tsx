'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback } from 'react';
import {
  Card,
  Button,
  Badge,
  LoadingSpinner,
  Input,
  Modal,
  ConfirmModal,
} from '@/components/ui';
import { ropApi } from '@/lib/api';
import { useT } from '@/contexts/LangContext';
import { formatDate } from '@/lib/utils';
import {
  Search,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  User,
  Phone,
  Mail,
  Shield,
} from 'lucide-react';

interface Admin {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  leadsCount?: number;
}

export default function RopAdminsPage() {
  const t = useT();
  const [isLoading, setIsLoading] = useState(true);
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchAdmins = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await ropApi.getAdmins();
      setAdmins(response.data.data || response.data);
    } catch (err) {
      console.error('Adminlarni yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const handleCreate = async () => {
    setIsSubmitting(true);
    try {
      await ropApi.createAdmin(formData);
      setShowCreateModal(false);
      setFormData({ fullName: '', email: '', phone: '', password: '' });
      fetchAdmins();
    } catch (err: any) {
      console.error('Yaratishda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!selectedAdmin) return;
    setIsSubmitting(true);
    try {
      await ropApi.updateAdmin(selectedAdmin.id, {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
      });
      setShowEditModal(false);
      setSelectedAdmin(null);
      fetchAdmins();
    } catch (err: any) {
      console.error('Tahrirlashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedAdmin) return;
    try {
      await ropApi.deleteAdmin(selectedAdmin.id);
      setShowDeleteModal(false);
      setSelectedAdmin(null);
      fetchAdmins();
    } catch (err: any) {
      console.error("O'chirishda xatolik:", err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    }
  };

  const openEditModal = (admin: Admin) => {
    setSelectedAdmin(admin);
    setFormData({
      fullName: admin.fullName,
      email: admin.email,
      phone: admin.phone,
      password: '',
    });
    setShowEditModal(true);
  };

  const openDeleteModal = (admin: Admin) => {
    setSelectedAdmin(admin);
    setShowDeleteModal(true);
  };

  const filteredAdmins = admins.filter(
    (admin) =>
      admin.fullName.toLowerCase().includes(search.toLowerCase()) ||
      admin.email.toLowerCase().includes(search.toLowerCase()) ||
      admin.phone.includes(search),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('rop_admins_title')}</h1>
          <p className="text-text-muted mt-1">{t('rop_admins_subtitle')}</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={fetchAdmins}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('rop_admins_refresh')}
          </Button>
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            {t('rop_admins_add')}
          </Button>
        </div>
      </div>
      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
          <Input
            placeholder={t('rop_admins_search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </Card>
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner size="lg" />
        </div>
      ) : filteredAdmins.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-text-muted">{t('rop_admins_not_found')}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAdmins.map((admin) => (
            <Card key={admin.id} className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-warning/10 rounded-full flex items-center justify-center">
                    <Shield className="h-6 w-6 text-warning" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-text-primary">
                      {admin.fullName}
                    </h3>
                    <Badge variant={admin.isActive ? 'success' : 'error'}>
                      {admin.isActive ? t('rop_admins_status_active') : t('rop_admins_status_inactive')}
                    </Badge>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEditModal(admin)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openDeleteModal(admin)}
                  >
                    <Trash2 className="h-4 w-4 text-error" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-text-muted">
                  <Mail className="h-4 w-4" />
                  <span>{admin.email}</span>
                </div>
                <div className="flex items-center gap-2 text-text-muted">
                  <Phone className="h-4 w-4" />
                  <span>{admin.phone}</span>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-border">
                <div className="flex justify-between text-sm">
                  <span className="text-text-muted">{t('rop_admins_leads')}</span>
                  <span className="font-medium text-text-primary">
                    {admin.leadsCount || 0}
                  </span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-text-muted">{t('rop_admins_created')}</span>
                  <span className="text-text-muted">
                    {formatDate(admin.createdAt)}
                  </span>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={t('rop_admins_modal_create')}
      >
        <div className="space-y-4">
          <Input
            label={t('rop_admins_field_name')}
            value={formData.fullName}
            onChange={(e) =>
              setFormData({ ...formData, fullName: e.target.value })
            }
            placeholder={t('rop_admins_field_name_ph')}
          />
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            placeholder={t('rop_admins_field_email_ph')}
          />
          <Input
            label={t('rop_admins_field_phone')}
            value={formData.phone}
            onChange={(e) =>
              setFormData({ ...formData, phone: e.target.value })
            }
            placeholder="+998901234567"
          />
          <Input
            label={t('rop_admins_field_password')}
            type="password"
            value={formData.password}
            onChange={(e) =>
              setFormData({ ...formData, password: e.target.value })
            }
            placeholder="••••••••"
          />
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowCreateModal(false)}
            >
              {t('rop_admins_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleCreate}
              disabled={isSubmitting}
            >
              {isSubmitting ? t('rop_admins_creating') : t('rop_admins_create')}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={t('rop_admins_modal_edit')}
      >
        <div className="space-y-4">
          <Input
            label={t('rop_admins_field_name')}
            value={formData.fullName}
            onChange={(e) =>
              setFormData({ ...formData, fullName: e.target.value })
            }
          />
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
          />
          <Input
            label={t('rop_admins_field_phone')}
            value={formData.phone}
            onChange={(e) =>
              setFormData({ ...formData, phone: e.target.value })
            }
          />
          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowEditModal(false)}
            >
              {t('rop_admins_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleEdit}
              disabled={isSubmitting}
            >
              {isSubmitting ? t('rop_admins_saving') : t('rop_admins_save')}
            </Button>
          </div>
        </div>
      </Modal>
      <ConfirmModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title={t('rop_admins_modal_delete')}
        message={`${selectedAdmin?.fullName} adminini o'chirishni tasdiqlaysizmi?`}
        confirmText={t('rop_admins_delete_btn')}
        cancelText={t('rop_admins_cancel')}
        variant="danger"
      />
    </div>
  );
}
