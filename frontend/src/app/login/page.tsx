'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore, useThemeStore } from '@/store';
import { getRoleHomePath } from '@/lib/role-routes';
import { applyThemeToDocument } from '@/lib/theme';
import { Button, Input } from '@/components/ui';
import {
  Sun,
  Moon,
  Eye,
  EyeOff,
  Shield,
  ArrowRight,
  Phone,
  Lock,
  BarChart3,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';

// Login: email yoki telefon raqam (istalgan format, masalan +998 90 123 45 67)
const identifierSchema = z
  .string()
  .trim()
  .min(3, "Kamida 3 ta belgi kiriting")
  .max(255)
  .refine(
    (value) =>
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ||
      value.replace(/\D/g, '').length >= 9,
    "Email yoki to'liq telefon raqam kiriting",
  );

const loginSchema = z.object({
  login: identifierSchema,
  password: z
    .string()
    .min(6, "Parol kamida 6 ta belgidan iborat bo'lishi kerak"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const [hydrated, setHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const { login } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const router = useRouter();

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  // Inside Telegram Mini App: hand off to the initData auto-login flow.
  useEffect(() => {
    const tg = (
      window as unknown as {
        Telegram?: { WebApp?: { initData?: string } };
      }
    ).Telegram?.WebApp;
    if (tg?.initData) {
      router.replace('/tg');
    }
  }, [router]);

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      await login(data.login, data.password);
      // Remember me: if unchecked, move tokens to sessionStorage
      if (!rememberMe) {
        const at = localStorage.getItem('access_token');
        const rt = localStorage.getItem('refresh_token');
        if (at) sessionStorage.setItem('access_token', at);
        if (rt) sessionStorage.setItem('refresh_token', rt);
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
      }
      toast.success('Muvaffaqiyatli kirdingiz!');
      const { user } = useAuthStore.getState();
      router.replace(getRoleHomePath(user?.role, '/login'));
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
        <div className="absolute inset-0 bg-[var(--accent-primary)]">
          <div className="absolute inset-0">
            <div className="absolute top-16 left-16 w-64 h-64 bg-[var(--accent-muted)] rounded-full blur-3xl animate-pulse" />
            <div className="absolute bottom-20 right-12 w-72 h-72 bg-[var(--accent-muted)] rounded-full blur-3xl" />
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
                Tizim faol ishlayapti
              </span>
            </div>

            <h1 className="text-3xl xl:text-4xl font-bold leading-[1.15] mb-4 tracking-tight">
              Ishonchli va samarali
              <span className="block bg-[var(--accent-primary)] bg-clip-text text-transparent">
                boshqaruv platformasi
              </span>
            </h1>
            <p className="text-sm text-white/60 leading-relaxed mb-6 max-w-md">
              IMKON tizimi orqali barcha jarayonlarni bir joydan boshqaring.
              Lidlarni kuzating, xodimlarni nazorat qiling.
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                {
                  icon: Shield,
                  label: 'Xavfsiz tizim',
                  desc: 'Ishonchli himoya',
                },
                {
                  icon: BarChart3,
                  label: 'Real-time',
                  desc: 'Jonli analitika',
                },
                { icon: Users, label: 'Jamoa', desc: 'Markaziy nazorat' },
              ].map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="bg-white/[0.07] backdrop-blur-sm rounded-xl p-3 border border-white/[0.08] hover:bg-white/[0.1] transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center mb-2">
                    <Icon className="h-4 w-4 text-[var(--accent-primary)]" />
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
        <div className="flex justify-end p-4">
          <button
            onClick={toggleTheme}
            aria-label={theme === 'light' ? "Qorong'i rejim" : "Yorug' rejim"}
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
              <div className="inline-flex items-center justify-center bg-[var(--accent-primary)] rounded-xl px-4 py-2.5 mb-2 shadow-lg ">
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
                Davom etish uchun hisobingizga kiring
              </p>
            </div>
            <form
              method="post"
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-medium mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Email yoki telefon
                </label>
                <div className="relative">
                  <div
                    className="absolute left-3.5 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--text-dim)' }}
                  >
                    <Phone className="h-4 w-4" />
                  </div>
                  <input
                    type="text"
                    id="login-identifier"
                    autoComplete="username"
                    placeholder="email@imkon.uz yoki +998 90 123 45 67"
                    className={`w-full pl-10 pr-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--border-active)] transition bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-dim)] border ${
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
                  htmlFor="login-password"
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
                    id="login-password"
                    placeholder="••••••••"
                    className={`w-full pl-10 pr-11 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--border-active)] transition bg-[var(--bg-input)] text-[var(--text-primary)] placeholder-[var(--text-dim)] border ${
                      errors.password
                        ? 'border-[var(--error)]/40 focus:ring-[var(--error)]/40'
                        : 'border-[var(--border-primary)]'
                    }`}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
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
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40 focus:ring-offset-0 transition-colors border-[var(--border-primary)]"
                  />
                  <span
                    className="text-xs transition-colors"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Eslab qolish
                  </span>
                </label>
                <a
                  href="#"
                  className="text-xs text-[var(--accent-primary)] hover:text-[var(--accent-primary)] font-medium transition-colors"
                >
                  Parolni unutdingizmi?
                </a>
              </div>
              <div className="pt-1">
                <Button
                  type={hydrated ? 'submit' : 'button'}
                  disabled={!hydrated}
                  className="w-full py-2.5 bg-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] text-white font-semibold rounded-lg shadow-lg  hover: transition duration-200 text-sm"
                  isLoading={isLoading}
                >
                  {isLoading ? 'Kuting...' : 'Kirish'}
                  {!isLoading && <ArrowRight className="w-4 h-4 ml-2" />}
                </Button>
              </div>
            </form>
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
