'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuthStore, useThemeStore } from '@/store';
import { getRoleHomePath } from '@/lib/role-routes';
import { applyThemeToDocument } from '@/lib/theme';
import { Button } from '@/components/ui';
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
  Wifi,
  User,
} from 'lucide-react';
import toast from 'react-hot-toast';
import s from '../auth.module.css';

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
    <div className={s.root}>
      {/* ---------- Platinum showcase (desktop) ---------- */}
      <aside className={s.scene} aria-hidden="true">
        <div className={s.sceneHalo} />
        <div className={s.sceneGrid} />
        <div className={s.sceneContent}>
          <div className={s.brand}>
            <span className={s.brandMark}>I</span>
            <span className={s.brandName}>IMKON</span>
            <span className={s.brandTier}>CRM · Platinum</span>
          </div>

          <div className={s.sceneMain}>
            <span className={s.statusChip}>
              <span className={s.statusDot} />
              Tizim faol ishlayapti
            </span>
            <h1 className={s.headline}>
              Ishonchli va samarali
              <span className={s.headlineMetal}>boshqaruv platformasi</span>
            </h1>
            <p className={s.lead}>
              IMKON tizimi orqali barcha jarayonlarni bir joydan boshqaring.
              Lidlarni kuzating, xodimlarni nazorat qiling.
            </p>

            <div className={s.showcase}>
              <div className={s.card}>
                <span className={s.sheen} />
                <div className={s.cardTop}>
                  <span className={s.cardBrand}>IMKON</span>
                  <span className={s.cardTier}>Platinum</span>
                </div>
                <div className={s.cardMid}>
                  <span className={s.chip} />
                  <Wifi className={s.contactless} strokeWidth={1.8} />
                </div>
                <div className={s.cardBottom}>
                  <span className={s.cardNumber}>•••• •••• •••• 2026</span>
                  <span className={s.cardHolder}>CRM · 2026</span>
                </div>
              </div>

              <ul className={s.features}>
                <li>
                  <Shield />
                  <div>
                    <strong>Xavfsiz tizim</strong>
                    <span>Ishonchli himoya</span>
                  </div>
                </li>
                <li>
                  <BarChart3 />
                  <div>
                    <strong>Real-time</strong>
                    <span>Jonli analitika</span>
                  </div>
                </li>
                <li>
                  <Users />
                  <div>
                    <strong>Jamoa</strong>
                    <span>Markaziy nazorat</span>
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
          <Link href="/user-login" className={s.switchLink}>
            <User />
            Mijozlar paneli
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
              <span className={s.brandTier}>CRM · Platinum</span>
            </div>

            <div className={s.formHead}>
              <span className={s.eyebrow}>Xodimlar kirishi</span>
              <h2 className={s.title}>Xush kelibsiz</h2>
              <p className={s.subtitle}>
                Davom etish uchun hisobingizga kiring
              </p>
            </div>

            <form method="post" onSubmit={handleSubmit(onSubmit)} className={s.form}>
              <div className={s.field}>
                <label htmlFor="login-identifier" className={s.label}>
                  Email yoki telefon
                </label>
                <div className={s.control}>
                  <Phone className={s.controlIcon} strokeWidth={1.8} />
                  <input
                    type="text"
                    id="login-identifier"
                    autoComplete="username"
                    placeholder="email@imkon.uz yoki telefon"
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
                <div className={s.labelRow}>
                  <label htmlFor="login-password" className={s.label}>
                    Parol
                  </label>
                </div>
                <div className={s.control}>
                  <Lock className={s.controlIcon} strokeWidth={1.8} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="login-password"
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

              <div className={s.rememberRow}>
                <label className={s.remember}>
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Eslab qolish</span>
                </label>
                <a href="#" className={s.forgot}>
                  Parolni unutdingizmi?
                </a>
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
              Hisobingiz yo&apos;qmi? Admin bilan bog&apos;laning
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
