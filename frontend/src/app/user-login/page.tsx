'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore, useThemeStore } from '@/store';
import { applyThemeToDocument } from '@/lib/theme';
import { Button } from '@/components/ui';
import {
  Sun,
  Moon,
  Eye,
  EyeOff,
  ArrowRight,
  User,
  Lock,
  FileCheck,
  FolderOpen,
  MessageSquare,
} from 'lucide-react';
import toast from 'react-hot-toast';

const loginSchema = z.object({
  login: z.string().min(1, 'Login kiritilishi shart'),
  password: z.string().min(1, 'Parol kiritilishi shart'),
});

type LoginFormData = z.infer<typeof loginSchema>;

function UserPanelLoginContent() {
  const [hydrated, setHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { userPanelLogin } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // Handle impersonate token from ROP
  // Uses sessionStorage (tab-scoped) so ROP admin tokens in localStorage stay intact
  useEffect(() => {
    const isImpersonate = searchParams.get('impersonate');
    const token = searchParams.get('token');
    const refreshToken = searchParams.get('refreshToken');
    const name = searchParams.get('name');

    if (isImpersonate && token && refreshToken) {
      // Store in sessionStorage only — isolated to this tab
      sessionStorage.setItem('access_token', token);
      sessionStorage.setItem('refresh_token', refreshToken);
      sessionStorage.setItem('is_impersonate', 'true');
      // Update auth store in-memory only (zustand persist skips impersonate)
      useAuthStore.setState({
        user: { id: '', role: 'user', fullName: name || 'User', email: '' },
        isAuthenticated: true,
        isLoading: false,
      });
      toast.success(`${name || 'User'} paneliga kirildi`);
      router.replace('/user');
    }
  }, [searchParams, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      await userPanelLogin(data.login, data.password);
      toast.success('Muvaffaqiyatli kirdingiz!');
      router.replace('/user');
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : "Login yoki parol noto'g'ri";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="h-screen flex overflow-hidden"
      style={{ background: 'var(--bg-primary)' }}
    >
      <div className="hidden lg:flex lg:w-1/2 xl:w-[55%] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-[var(--success)] via-[var(--success)] to-[var(--accent-primary)]">
          <div className="absolute inset-0">
            <div className="absolute top-16 left-16 w-64 h-64 bg-[var(--success-soft)] rounded-full blur-3xl animate-pulse" />
            <div className="absolute bottom-20 right-12 w-72 h-72 bg-[var(--success-soft)] rounded-full blur-3xl" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 bg-[var(--accent-muted)] rounded-full blur-3xl" />
          </div>
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M0 0h1v40H0V0zm39 0h1v40h-1V0zM0 0h40v1H0V0zm0 39h40v1H0v-1z'/%3E%3C/g%3E%3C/svg%3E")`,
            }}
          />
        </div>

        <div className="relative z-10 flex flex-col justify-between p-8 xl:p-10 text-white w-full">
          <div className="flex items-center">
            <div className="bg-white/10 backdrop-blur-md rounded-xl px-4 py-2.5 border border-white/10">
              <Image
                src="/logo.svg"
                alt="IMKON Logo"
                width={120}
                height={38}
                style={{ width: 'auto', height: 'auto' }}
                className="h-8 brightness-0 invert"
                priority
              />
            </div>
          </div>

          <div className="max-w-lg">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-white/10 backdrop-blur-sm rounded-full border border-white/10 mb-4">
              <div className="w-1.5 h-1.5 bg-[var(--success-soft)] rounded-full animate-pulse" />
              <span className="text-[11px] font-medium text-white/80 tracking-wide">
                Foydalanuvchi paneli
              </span>
            </div>

            <h1 className="text-3xl xl:text-4xl font-bold leading-[1.15] mb-4 tracking-tight">
              Shaxsiy kabinetingiz
              <span className="block bg-[var(--success)] bg-clip-text text-transparent">
                bir necha qadam narida
              </span>
            </h1>
            <p className="text-sm text-white/60 leading-relaxed mb-6 max-w-md">
              Hujjatlaringizni yuklang, jarayonni kuzating va barcha
              ma&apos;lumotlaringizni bir joydan boshqaring.
            </p>

            <div className="grid grid-cols-3 gap-2.5">
              {[
                {
                  icon: FolderOpen,
                  label: 'Hujjatlar',
                  desc: 'Yuklab boshqaring',
                },
                {
                  icon: FileCheck,
                  label: 'Jarayon',
                  desc: 'Holatni kuzating',
                },
                {
                  icon: MessageSquare,
                  label: 'Xabarlar',
                  desc: "Bog'lanish oson",
                },
              ].map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="bg-white/[0.07] backdrop-blur-sm rounded-xl p-3 border border-white/[0.08] hover:bg-white/[0.1] transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center mb-2">
                    <Icon className="h-4 w-4 text-[var(--econ-positive)]" />
                  </div>
                  <p className="font-semibold text-xs leading-tight">{label}</p>
                  <p className="text-[10px] text-white/50 mt-0.5">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-white/30 text-xs">
            &copy; {new Date().getFullYear()} IMKON. Barcha huquqlar
            himoyalangan.
          </p>
        </div>
      </div>
      <div className="w-full lg:w-1/2 xl:w-[45%] flex flex-col">
        <div className="flex justify-between items-center p-4">
          <Link
            href="/login"
            className="text-xs text-[var(--accent-primary)] hover:text-[var(--accent-primary)] font-medium transition-colors"
          >
            Xodim sifatida kirish &rarr;
          </Link>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg transition"
            style={{ color: 'var(--text-dim)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.background = 'var(--bg-hover)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--text-dim)';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            {theme === 'light' ? (
              <Moon className="h-[18px] w-[18px]" />
            ) : (
              <Sun className="h-[18px] w-[18px]" />
            )}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 sm:px-10 lg:px-14 xl:px-16">
          <div className="w-full max-w-[380px]">
            <div className="lg:hidden text-center mb-8">
              <div className="inline-flex items-center justify-center bg-[var(--success)] rounded-xl px-4 py-2.5 mb-2 shadow-lg ">
                <Image
                  src="/logo.svg"
                  alt="IMKON Logo"
                  width={90}
                  height={28}
                  style={{ width: 'auto', height: 'auto' }}
                  className="h-7 brightness-0 invert"
                  priority
                />
              </div>
            </div>
            <div className="mb-6">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[var(--success-soft)] rounded-full mb-3">
                <User className="h-3.5 w-3.5 text-[var(--econ-positive)]" />
                <span className="text-[11px] font-medium text-[var(--econ-positive)]">
                  Foydalanuvchi paneli
                </span>
              </div>
              <h2
                className="text-xl sm:text-2xl font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Xush kelibsiz
              </h2>
              <p
                className="mt-1 text-sm"
                style={{ color: 'var(--text-muted)' }}
              >
                Login va parolni kiriting
              </p>
            </div>
            <form
              method="post"
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Login
                </label>
                <div className="relative">
                  <div
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <User className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    placeholder="Loginni kiriting"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 focus:border-[var(--border-active)] transition bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-dim)] border ${
                      errors.login
                        ? 'border-[var(--error)]/40 focus:ring-[var(--error)]/40'
                        : 'border-[var(--border-primary)]'
                    }`}
                    {...register('login')}
                  />
                </div>
                {errors.login && (
                  <p className="mt-1 text-[11px] text-[var(--econ-negative)]">
                    {errors.login.message}
                  </p>
                )}
              </div>
              <div>
                <label
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Parol
                </label>
                <div className="relative">
                  <div
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    className={`w-full pl-10 pr-11 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--success)]/40 focus:border-[var(--border-active)] transition bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-dim)] border ${
                      errors.password
                        ? 'border-[var(--error)]/40 focus:ring-[var(--error)]/40'
                        : 'border-[var(--border-primary)]'
                    }`}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded transition-colors"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1 text-[11px] text-[var(--econ-negative)]">
                    {errors.password.message}
                  </p>
                )}
              </div>
              <div className="pt-1">
                <Button
                  type={hydrated ? 'submit' : 'button'}
                  disabled={!hydrated}
                  className="w-full py-2.5 bg-[var(--success)] hover:from-[var(--success)] hover:to-[var(--success)] text-white font-semibold rounded-lg shadow-lg  hover: transition duration-200 text-sm"
                  isLoading={isLoading}
                >
                  {isLoading ? 'Kuting...' : 'Kirish'}
                  {!isLoading && <ArrowRight className="w-4 h-4 ml-2" />}
                </Button>
              </div>
            </form>

            <p
              className="text-center text-[11px] mt-6"
              style={{ color: 'var(--text-dim)' }}
            >
              Login va parol sizga admin tomonidan berilgan
            </p>
            <p
              className="lg:hidden text-center text-[11px] mt-8"
              style={{ color: 'var(--text-dim)' }}
            >
              &copy; {new Date().getFullYear()} IMKON. Barcha huquqlar
              himoyalangan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UserPanelLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent-primary)]/40" /></div>}>
      <UserPanelLoginContent />
    </Suspense>
  );
}
