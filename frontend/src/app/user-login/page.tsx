'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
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
  Wifi,
} from 'lucide-react';
import toast from 'react-hot-toast';
import s from '../auth.module.css';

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
    <div className={s.root}>
      {/* ---------- Platinum showcase (desktop) ---------- */}
      <aside className={s.scene} aria-hidden="true">
        <div className={s.sceneHalo} />
        <div className={s.sceneGrid} />
        <div className={s.sceneContent}>
          <div className={s.brand}>
            <span className={s.brandMark}>I</span>
            <span className={s.brandName}>IMKON</span>
            <span className={s.brandTier}>Client Panel</span>
          </div>

          <div className={s.sceneMain}>
            <span className={s.statusChip}>
              <span className={s.statusDot} />
              Foydalanuvchi paneli
            </span>
            <h1 className={s.headline}>
              Shaxsiy kabinetingiz
              <span className={s.headlineMetal}>bir necha qadam narida</span>
            </h1>
            <p className={s.lead}>
              Hujjatlaringizni yuklang, jarayonni kuzating va barcha
              ma&apos;lumotlaringizni bir joydan boshqaring.
            </p>

            <div className={s.showcase}>
              <div className={s.card}>
                <span className={s.sheen} />
                <div className={s.cardTop}>
                  <span className={s.cardBrand}>IMKON</span>
                  <span className={s.cardTier}>Client</span>
                </div>
                <div className={s.cardMid}>
                  <span className={s.chip} />
                  <Wifi className={s.contactless} strokeWidth={1.8} />
                </div>
                <div className={s.cardBottom}>
                  <span className={s.cardNumber}>•••• •••• •••• 2026</span>
                  <span className={s.cardHolder}>Shaxsiy kabinet</span>
                </div>
              </div>

              <ul className={s.features}>
                <li>
                  <FolderOpen />
                  <div>
                    <strong>Hujjatlar</strong>
                    <span>Yuklab boshqaring</span>
                  </div>
                </li>
                <li>
                  <FileCheck />
                  <div>
                    <strong>Jarayon</strong>
                    <span>Holatni kuzating</span>
                  </div>
                </li>
                <li>
                  <MessageSquare />
                  <div>
                    <strong>Xabarlar</strong>
                    <span>Bog&apos;lanish oson</span>
                  </div>
                </li>
              </ul>
            </div>
          </div>

          <p className={s.footnote}>
            &copy; {new Date().getFullYear()} IMKON. Barcha huquqlar
            himoyalangan.
          </p>
        </div>
      </aside>

      {/* ---------- Sign-in pane ---------- */}
      <main className={s.pane}>
        <div className={s.paneTop}>
          <Link href="/login" className={s.switchLink}>
            <ArrowRight className="rotate-180" />
            Xodim sifatida kirish
          </Link>
          <button
            onClick={toggleTheme}
            aria-label={theme === 'light' ? "Qorong'i rejim" : "Yorug' rejim"}
            className={s.themeToggle}
          >
            {theme === 'light' ? <Moon /> : <Sun />}
          </button>
        </div>

        <div className={s.paneCenter}>
          <div className={s.panel}>
            <div className={s.mobileBrand}>
              <span className={s.brandMark}>I</span>
              <span className={s.brandName}>IMKON</span>
              <span className={s.brandTier}>Client Panel</span>
            </div>

            <div className={s.formHead}>
              <span className={`${s.eyebrow} ${s.eyebrowClient}`}>
                Foydalanuvchi paneli
              </span>
              <h2 className={s.title}>Xush kelibsiz</h2>
              <p className={s.subtitle}>Login va parolni kiriting</p>
            </div>

            <form method="post" onSubmit={handleSubmit(onSubmit)} className={s.form}>
              <div className={s.field}>
                <label htmlFor="user-login-identifier" className={s.label}>
                  Login
                </label>
                <div className={s.control}>
                  <User className={s.controlIcon} strokeWidth={1.8} />
                  <input
                    type="text"
                    id="user-login-identifier"
                    autoComplete="username"
                    placeholder="Loginni kiriting"
                    className={`${s.input} ${errors.login ? s.inputError : ''}`}
                    aria-invalid={errors.login ? 'true' : 'false'}
                    {...register('login')}
                  />
                </div>
                {errors.login && (
                  <p className={s.error} role="alert">
                    {errors.login.message}
                  </p>
                )}
              </div>

              <div className={s.field}>
                <label htmlFor="user-login-password" className={s.label}>
                  Parol
                </label>
                <div className={s.control}>
                  <Lock className={s.controlIcon} strokeWidth={1.8} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="user-login-password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className={`${s.input} ${s.inputPass} ${errors.password ? s.inputError : ''}`}
                    aria-invalid={errors.password ? 'true' : 'false'}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                    className={s.reveal}
                  >
                    {showPassword ? (
                      <EyeOff strokeWidth={1.8} />
                    ) : (
                      <Eye strokeWidth={1.8} />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className={s.error} role="alert">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <Button
                type={hydrated ? 'submit' : 'button'}
                disabled={!hydrated}
                className={s.submit}
                isLoading={isLoading}
                rightIcon={!isLoading ? <ArrowRight className="h-4 w-4" /> : undefined}
              >
                {isLoading ? 'Kuting...' : 'Kirish'}
              </Button>
            </form>

            <p className={s.hint}>
              Login va parol sizga admin tomonidan berilgan
            </p>
          </div>
        </div>

        <p className={s.paneFootnote}>
          &copy; {new Date().getFullYear()} IMKON. Barcha huquqlar himoyalangan.
        </p>
      </main>
    </div>
  );
}

export default function UserPanelLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-[var(--accent-primary)]/40" />
        </div>
      }
    >
      <UserPanelLoginContent />
    </Suspense>
  );
}
