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
import { Sun, Moon, Eye, EyeOff, Shield, ArrowRight, Phone, Lock } from 'lucide-react';
import toast from 'react-hot-toast';

const identifierSchema = z
  .string()
  .trim()
  .min(3, 'Kamida 3 ta belgi kiriting')
  .max(255)
  .refine(
    (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || value.replace(/\D/g, '').length >= 9,
    'Email yoki toliq telefon raqam kiriting',
  );

const loginSchema = z.object({
  login: identifierSchema,
  password: z.string().min(6, 'Password min 6 chars'),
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

  const { register, handleSubmit, formState: { errors} } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    const tg = (window as unknown as { Telegram?: { WebApp?: { initData?: string } } }).Telegram?.WebApp;
    if (tg?.initData) {
      router.replace('/tg');
    }
  }, [router]);

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      await login(data.login, data.password);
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
      const errorMessage = error instanceof Error ? error.message : "Login yoki parol noto'g'ri";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <main>
        <div>
          <Link href="/user-login" className="switchLink">
            <User /> Mijozlar paneli
          </Link>
          <button onClick={toggleTheme} aria-label={theme === 'light' ? "Qorong'i rejim" : "Yorug' rejim"} className="themeToggle">
            {theme === 'light' ? <Moon /> : <Sun />}
          </button>
        </div>

        <div>
          <div className="panel">
            <div className="mobileBrand">
              <span className="brandMark">I</span>
              <span className="brandName">IMKON</span>
              <span className="brandTier">CRM</span>
            </div>

            <div className="formHead">
              <span className="eyebrow">Xodimlar kirishi</span>
              <h2 className="title">Xush kelibsiz</h2>
              <p className="subtitle">Davom etish uchun hisobingizga kiring</p>
            </div>

            <form method="post" onSubmit={handleSubmit(onSubmit)} className="form">
              <div className="field">
                <label htmlFor="login-identifier" className="label">
                  Email yoki telefon
                </label>
                <div className="control">
                  <Phone className="controlIcon" strokeWidth={1.8} />
                  <input
                    type="text"
                    id="login-identifier"
                    autoComplete="username"
                    placeholder="email@imkon.uz yoki telefon"
                    className={errors.login ? 'input inputError' : 'input'}
                    aria-invalid={errors.login ? 'true' : 'false'}
                    {...register('login')}
                  />
                </div>
                {errors.login && <p className="error" role="alert">{errors.login.message}</p>}
              </div>

              <div className="field">
                <div className="labelRow">
                  <label htmlFor="login-password" className="label">Parol</label>
                </div>
                <div className="control">
                  <Lock className="controlIcon" strokeWidth={1.8} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="login-password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    className={errors.password ? 'input inputPass inputError' : 'input inputPass'}
                    aria-invalid={errors.password ? 'true' : 'false'}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                  >
                    {showPassword ? <EyeOff strokeWidth={1.8} /> : <Eye strokeWidth={1.8} />}
                  </button>
                </div>
                {errors.password && <p className="error" role="alert">{errors.password.message}</p>}
              </div>

              <div className="rememberRow">
                <label className="remember">
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                  <span>Eslab qolish</span>
                </label>
                <a href="#" className="forgot">Parolni unutdingizmi?</a>
              </div>

              <Button
                type={hydrated ? 'submit' : 'button'}
                disabled={!hydrated}
                className="submit"
                isLoading={isLoading}
                rightIcon={!isLoading ? <ArrowRight className="h-4 w-4" /> : undefined}
              >
                {isLoading ? 'Kuting...' : 'Kirish'}
              </Button>
            </form>

            <p className="hint">Hisobingiz yo''qmi? Admin bilan bog''laning</p>
          </div>
        </div>

        <p className="paneFootnote">
          &copy; {new Date().getFullYear()} IMKON. Barcha huquqlar himoyalangan.
        </p>
      </main>
    </div>
  );
}