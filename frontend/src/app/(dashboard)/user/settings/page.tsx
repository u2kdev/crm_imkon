'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button, LoadingSpinner, Modal } from '@/components/ui';
import { userApi } from '@/lib/api';
import {
  User,
  Lock,
  Phone,
  Mail,
  Save,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Shield,
  KeyRound,
} from 'lucide-react';

interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address?: string;
  emergencyContact?: string;
  emergencyPhone?: string;
  visaStatus: string;
  targetCountry?: string;
  targetJob?: string;
}

export default function UserSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState('');

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });
  const [passwordError, setPasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const fetchProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await userApi.getProfile();
      setProfile(res.data);
    } catch (err) {
      console.error('Profile yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setIsSaving(true);
    setError('');
    setSaveSuccess(false);
    try {
      await userApi.updateProfile({
        phone: profile.phone,
        address: profile.address,
        emergencyContact: profile.emergencyContact,
        emergencyPhone: profile.emergencyPhone,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    setPasswordError('');
    setPasswordSuccess(false);
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError('Parollar mos kelmadi');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setPasswordError("Parol kamida 6 ta belgidan iborat bo'lishi kerak");
      return;
    }
    setIsChangingPassword(true);
    try {
      await userApi.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword,
      });
      setPasswordSuccess(true);
      setTimeout(() => {
        setShowPasswordModal(false);
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
        setPasswordSuccess(false);
      }, 2000);
    } catch (err: any) {
      setPasswordError(
        err.response?.data?.message || "Parolni o'zgartirishda xatolik",
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-3xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.03] to-[var(--accent-primary)]/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3 sm:gap-3.5">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40 flex-shrink-0">
              <User className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                Sozlamalar
              </h1>
              <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                Profilingizni boshqarish
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="p-4 sm:p-5 border-b border-[var(--border-primary)] flex items-center gap-3 sm:gap-4">
          <img
            src="/default-avatar.svg"
            alt="avatar"
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg flex-shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm sm:text-base font-medium text-[var(--text-primary)] truncate">
              {profile?.fullName}
            </p>
            <p className="text-xs text-[var(--text-muted)] truncate">
              {profile?.email}
            </p>
          </div>
        </div>
        <form onSubmit={handleProfileUpdate} className="p-4 sm:p-5 space-y-4">
          {saveSuccess && (
            <div className="flex items-center gap-2 p-3 bg-[var(--success-soft)] border border-[var(--success)]/40 rounded-lg">
              <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
              <span className="text-sm text-[var(--econ-positive)]">
                Profil muvaffaqiyatli yangilandi
              </span>
            </div>
          )}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-lg">
              <AlertCircle className="h-4 w-4 text-[var(--econ-negative)]" />
              <span className="text-sm text-[var(--econ-negative)]">{error}</span>
            </div>
          )}

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
              <User className="h-3.5 w-3.5" />
              To&apos;liq ism
            </label>
            <input
              type="text"
              value={profile?.fullName || ''}
              readOnly
              className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-muted)] cursor-not-allowed opacity-70"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
                <Mail className="h-3.5 w-3.5" />
                Email
              </label>
              <input
                type="email"
                value={profile?.email || ''}
                readOnly
                className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-muted)] cursor-not-allowed opacity-70"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
                <Phone className="h-3.5 w-3.5" />
                Telefon
              </label>
              <input
                type="tel"
                value={profile?.phone || ''}
                onChange={(e) =>
                  setProfile((prev) =>
                    prev ? { ...prev, phone: e.target.value } : null,
                  )
                }
                className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Manzil
            </label>
            <input
              type="text"
              value={profile?.address || ''}
              onChange={(e) =>
                setProfile((prev) =>
                  prev ? { ...prev, address: e.target.value } : null,
                )
              }
              placeholder="Manzilingizni kiriting"
              className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Favqulodda aloqa
              </label>
              <input
                type="text"
                value={profile?.emergencyContact || ''}
                onChange={(e) =>
                  setProfile((prev) =>
                    prev ? { ...prev, emergencyContact: e.target.value } : null,
                  )
                }
                placeholder="Ism familiya"
                className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
                Favqulodda telefon
              </label>
              <input
                type="tel"
                value={profile?.emergencyPhone || ''}
                onChange={(e) =>
                  setProfile((prev) =>
                    prev ? { ...prev, emergencyPhone: e.target.value } : null,
                  )
                }
                placeholder="+998 XX XXX XX XX"
                className="w-full px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-0 pt-2">
            <button
              type="button"
              onClick={() => setShowPasswordModal(true)}
              className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors order-2 sm:order-1"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Parolni o&apos;zgartirish
            </button>
            <Button
              type="submit"
              disabled={isSaving}
              className="gap-2 order-1 sm:order-2 w-full sm:w-auto"
            >
              {isSaving ? (
                'Saqlanmoqda...'
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Saqlash
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4 sm:p-5">
        <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">
          Hisob ma&apos;lumotlari
        </h3>
        <div className="space-y-2.5">
          {[
            {
              label: 'Viza holati',
              value: profile?.visaStatus || 'Kutilmoqda',
            },
            {
              label: 'Maqsad davlat',
              value: profile?.targetCountry || 'Belgilanmagan',
            },
            { label: 'Kasb', value: profile?.targetJob || 'Belgilanmagan' },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between py-2 border-b border-[var(--border-primary)] last:border-0"
            >
              <span className="text-xs text-[var(--text-muted)]">
                {item.label}
              </span>
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>
      <Modal
        isOpen={showPasswordModal}
        onClose={() => {
          setShowPasswordModal(false);
          setPasswordError('');
          setPasswordData({
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
          });
        }}
        title="Parolni o'zgartirish"
      >
        <div className="space-y-4">
          {passwordSuccess && (
            <div className="flex items-center gap-2 p-3 bg-[var(--success-soft)] border border-[var(--success)]/40 rounded-lg">
              <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
              <span className="text-sm text-[var(--econ-positive)]">
                Parol muvaffaqiyatli o&apos;zgartirildi!
              </span>
            </div>
          )}
          {passwordError && (
            <div className="flex items-center gap-2 p-3 bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-lg">
              <AlertCircle className="h-4 w-4 text-[var(--econ-negative)]" />
              <span className="text-sm text-[var(--econ-negative)]">{passwordError}</span>
            </div>
          )}

          {[
            {
              key: 'current',
              label: 'Joriy parol',
              icon: Lock,
              field: 'currentPassword' as const,
              placeholder: 'Joriy parolingiz',
            },
            {
              key: 'new',
              label: 'Yangi parol',
              icon: KeyRound,
              field: 'newPassword' as const,
              placeholder: 'Kamida 6 ta belgi',
            },
            {
              key: 'confirm',
              label: 'Parolni tasdiqlang',
              icon: Shield,
              field: 'confirmPassword' as const,
              placeholder: 'Yangi parolni qaytadan kiriting',
            },
          ].map(({ key, label, icon: Icon, field, placeholder }) => (
            <div key={key}>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] mb-1.5">
                <Icon className="h-3.5 w-3.5" />
                {label}
              </label>
              <div className="relative">
                <input
                  type={
                    showPasswords[key as keyof typeof showPasswords]
                      ? 'text'
                      : 'password'
                  }
                  value={passwordData[field]}
                  onChange={(e) =>
                    setPasswordData((prev) => ({
                      ...prev,
                      [field]: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2.5 pr-10 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-lg text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--text-dim)]"
                  placeholder={placeholder}
                />
                <button
                  type="button"
                  onClick={() =>
                    setShowPasswords((prev) => ({
                      ...prev,
                      [key]: !prev[key as keyof typeof showPasswords],
                    }))
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-dim)] hover:text-[var(--text-muted)] transition-colors"
                  aria-label="Parolni ko'rsatish"
                >
                  {showPasswords[key as keyof typeof showPasswords] ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ))}

          {passwordData.newPassword &&
            passwordData.confirmPassword &&
            passwordData.newPassword !== passwordData.confirmPassword && (
              <p className="text-[11px] text-[var(--econ-negative)]">Parollar mos kelmadi</p>
            )}

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowPasswordModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handlePasswordChange}
              disabled={
                isChangingPassword ||
                !passwordData.currentPassword ||
                !passwordData.newPassword ||
                !passwordData.confirmPassword
              }
            >
              {isChangingPassword ? "O'zgartirilmoqda..." : "O'zgartirish"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
