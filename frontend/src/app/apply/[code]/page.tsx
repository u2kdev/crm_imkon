'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { publicApi } from '@/lib/api';
import { getFlag2Code } from '@/lib/flag-utils';
import Link from 'next/link';
import { formatPhoneNumber, formatDateInput } from '../_lib/formatters';
import MiniCalendar from '../_components/MiniCalendar';
import RejectionModal from '../_components/RejectionModal';

// Global link (ism/familiya bor, ish tanlash Step 2 da)
const globalFormSchema = z.object({
  firstName: z.string().min(2, "Ism kamida 2 ta harfdan iborat bo'lishi kerak"),
  lastName: z
    .string()
    .min(2, "Familiya kamida 2 ta harfdan iborat bo'lishi kerak"),
  birthDate: z
    .string()
    .min(1, "Tug'ilgan sanani kiriting")
    .refine((val) => {
      if (!val) return false;
      const match = val.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      if (!match) return false;
      const [, dd, mm, yyyy] = match;
      const d = parseInt(dd),
        m = parseInt(mm),
        y = parseInt(yyyy);
      if (m < 1 || m > 12 || y < 1950 || y > new Date().getFullYear() - 14)
        return false;
      const daysInMonth = new Date(y, m, 0).getDate();
      if (d < 1 || d > daysInMonth) return false;
      return true;
    }, 'Sana formati: KK.OO.YYYY'),
  phone: z
    .string()
    .min(1, "Telefon raqam noto'g'ri")
    .refine(
      (val) => val.replace(/\s/g, '').length === 9,
      "Telefon raqam 9 ta raqamdan iborat bo'lishi kerak",
    ),

  agreeTerms: z
    .boolean()
    .refine((val) => val === true, 'Shartlarni qabul qiling'),
});

const formSchema = z.object({
  firstName: z.string().min(2, "Ism kamida 2 ta harfdan iborat bo'lishi kerak"),
  lastName: z
    .string()
    .min(2, "Familiya kamida 2 ta harfdan iborat bo'lishi kerak"),
  birthDate: z
    .string()
    .min(1, "Tug'ilgan sanani kiriting")
    .refine((val) => {
      if (!val) return false;
      const match = val.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
      if (!match) return false;
      const [, dd, mm, yyyy] = match;
      const d = parseInt(dd),
        m = parseInt(mm),
        y = parseInt(yyyy);
      if (m < 1 || m > 12 || y < 1950 || y > new Date().getFullYear() - 14)
        return false;
      const daysInMonth = new Date(y, m, 0).getDate();
      if (d < 1 || d > daysInMonth) return false;
      return true;
    }, 'Sana formati: KK.OO.YYYY'),
  phone: z
    .string()
    .min(1, "Telefon raqam noto'g'ri")
    .refine(
      (val) => val.replace(/\s/g, '').length === 9,
      "Telefon raqam 9 ta raqamdan iborat bo'lishi kerak",
    ),
  agreeTerms: z
    .boolean()
    .refine((val) => val === true, 'Shartlarni qabul qiling'),
});

type GlobalFormData = z.infer<typeof globalFormSchema>;
type FormData = z.infer<typeof formSchema>;

const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  germaniya: 'de',
  polsha: 'pl',
  chekhiya: 'cz',
  chexiya: 'cz',
  finlandiya: 'fi',
  italiya: 'it',
  fransiya: 'fr',
  ispaniya: 'es',
  portugal: 'pt',
  niderlandiya: 'nl',
  gollandiya: 'nl',
  belgiya: 'be',
  avstriya: 'at',
  shvetsiya: 'se',
  norvegiya: 'no',
  daniya: 'dk',
  vengriya: 'hu',
  rumuniya: 'ro',
  ruminiya: 'ro',
  romania: 'ro',
  bolgariya: 'bg',
  xorvatiya: 'hr',
  sloveniya: 'si',
  slovakiya: 'sk',
  litva: 'lt',
  latviya: 'lv',
  estoniya: 'ee',
  turkiya: 'tr',
  yaponiya: 'jp',
  janubiy_koreya: 'kr',
  koreya: 'kr',
  angliya: 'gb',
  buyuk_britaniya: 'gb',
  kanada: 'ca',
  avstraliya: 'au',
  rossiya: 'ru',
  gretsiya: 'gr',
  irlandiya: 'ie',
  maltiya: 'mt',
  malta: 'mt',
  kipr: 'cy',
  luxemburg: 'lu',
  shveytsariya: 'ch',
};

const getFlagUrl = (countryName: string, countryCode?: string) => {
  // Agar backend dan country code kelsa (2 yoki 3 harfli) — alpha-2 ga normalizatsiya qilamiz.
  if (countryCode) {
    return `/proxy/flags/w40/${getFlag2Code(countryCode)}.png`;
  }
  if (!countryName) return '';
  const lower = countryName.toLowerCase();
  const code = COUNTRY_NAME_TO_CODE[lower] || lower.slice(0, 2);
  return `/proxy/flags/w40/${code}.png`;
};

function FlagImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <div
        className={`bg-[#EFFBFF] flex items-center justify-center rounded ${className}`}
      >
        <svg
          className="w-4 h-4 text-[var(--accent-solid)]/40"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          viewBox="0 0 24 24"
        >
          <path d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

const stepLabels = [
  { num: 1, label: "Ma'lumot" },
  { num: 2, label: "So'rovnoma" },
];

function PageHeader({ step, vacancy }: { step: number; vacancy?: any }) {
  return (
    <div className="bg-white border-b border-[#E7EBEE] sticky top-0 z-10">
      <div className="max-w-md mx-auto px-4 pt-5 pb-3">
        {/* Logo — /apply bilan bir xil */}
        <div className="flex justify-center mb-4">
          <img src="/logo.svg" alt="Logo" className="h-12 w-auto opacity-90" />
        </div>

        {/* Davlat nomi + bayroq — logo ostida, markazda */}
        {vacancy?.country && (
          <div className="flex justify-center mb-4">
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-[#EFFBFF] to-[#F2FBFE] px-4 py-2 rounded-full border border-[var(--accent-solid)]/10 shadow-sm">
              <FlagImage
                src={getFlagUrl(vacancy.country, vacancy.countryCode)}
                alt={vacancy.country}
                className="w-6 h-4 rounded-sm object-cover shadow-sm"
              />
              <span className="text-sm font-semibold text-[var(--accent-solid)]">
                {vacancy.country}
              </span>
            </div>
          </div>
        )}

        {/* Step indicator */}
        <div className="flex items-center justify-between">
          {stepLabels.map((s, i) => (
            <div key={s.num} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition duration-300 ${
                    step >= s.num
                      ? 'bg-[var(--accent-solid)] text-white shadow-md shadow-[var(--accent-solid)]/30'
                      : 'bg-[#F3F5F6] text-[#98A2AB]'
                  }`}
                >
                  {step > s.num ? (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  ) : (
                    s.num
                  )}
                </div>
                <span
                  className={`text-[10px] mt-1.5 font-medium transition-colors ${step >= s.num ? 'text-[var(--accent-solid)]' : 'text-[#98A2AB]'}`}
                >
                  {s.label}
                </span>
              </div>
              {i < stepLabels.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 rounded-full transition-colors duration-500 ${step > s.num ? 'bg-[var(--accent-solid)]' : 'bg-[#E7EBEE]'}`}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function VacancyApplyPage() {
  const params = useParams();
  const code = params.code as string;

  const [step, setStep] = useState(1);
  const [pageLoading, setPageLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [vacancyData, setVacancyData] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [showCalendar, setShowCalendar] = useState(false);
  const [showRejection, setShowRejection] = useState(false);
  const [criminalRecord, setCriminalRecord] = useState<string>('');
  const [platformMismatch, setPlatformMismatch] = useState<string | null>(null);
  const [selectedJobTypeIds, setSelectedJobTypeIds] = useState<string[]>([]);
  const [adminAnswers, setAdminAnswers] = useState<Record<string, any>>({});
  const [selectedJobId, setSelectedJobId] = useState('');
  const [selectedJobError, setSelectedJobError] = useState('');

  // Platform aniqlash — User-Agent asosida
  const detectUserPlatform = (): string | null => {
    if (typeof window === 'undefined') return null;
    const ua = navigator.userAgent.toLowerCase();
    // Telegram in-app browser
    if (
      ua.includes('telegram') ||
      ua.includes('tgweb') ||
      ua.includes('tdesktop')
    )
      return 'telegram';
    // Instagram in-app browser
    if (ua.includes('instagram')) return 'instagram';
    // Facebook in-app browser
    if (ua.includes('fban') || ua.includes('fbav') || ua.includes('fb_iab'))
      return 'facebook';
    // WhatsApp in-app browser
    if (ua.includes('whatsapp')) return 'whatsapp';
    return null; // oddiy brauzer
  };

  const PLATFORM_LABELS: Record<string, string> = {
    telegram: 'Telegram',
    instagram: 'Instagram',
    facebook: 'Facebook',
    whatsapp: 'WhatsApp',
  };
  // Global link uchun
  const isGlobal = !!vacancyData?.vacancy?.isGlobal;
  const availableJobs: {
    id: string;
    title: string;
    jobTypes?: { id: string; title: string }[];
  }[] = vacancyData?.availableJobs || [];

  // Ish turlari: aniq kasb bo'lsa — to'g'ridan-to'g'ri, global bo'lsa — tanlangan kasbdan
  const jobTypes: { id: string; title: string }[] = isGlobal
    ? availableJobs.find((j) => j.id === selectedJobId)?.jobTypes || []
    : vacancyData?.jobTypes || [];
  const [globalAdminQuestionnaires, setGlobalAdminQuestionnaires] = useState<
    any[]
  >([]);
  const adminQuestionnaires: any[] = isGlobal
    ? globalAdminQuestionnaires
    : vacancyData?.adminQuestionnaires || [];

  // Global linkda kasb tanlanganda sorovnomalarni yuklash
  useEffect(() => {
    if (!isGlobal || !selectedJobId) {
      setGlobalAdminQuestionnaires([]);
      return;
    }
    const loadQuestionnaires = async () => {
      try {
        const data = await publicApi.getQuestionnaires(selectedJobId);
        setGlobalAdminQuestionnaires(data || []);
      } catch {
        setGlobalAdminQuestionnaires([]);
      }
    };
    loadQuestionnaires();
  }, [isGlobal, selectedJobId]);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      birthDate: '',
      phone: '',
      agreeTerms: false,
    },
  });

  const globalForm = useForm<GlobalFormData>({
    resolver: zodResolver(globalFormSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      birthDate: '',
      phone: '',
      agreeTerms: false,
    },
  });

  useEffect(() => {
    const loadVacancy = async () => {
      try {
        const data = await publicApi.getVacancyLinkConfig(code);
        setVacancyData(data);
        setQuestions(data.questions || []);

        // Platform tekshiruvi o'chirildi — barcha brauzerdan ochish mumkin
      } catch (err: any) {
        console.error('Error loading vacancy:', err);
        setPageError(
          err?.response?.data?.message ||
            "Havola topilmadi yoki muddati o'tgan",
        );
      } finally {
        setPageLoading(false);
      }
    };
    if (code) loadVacancy();
  }, [code]);

  const getParsedDate = useCallback(() => {
    const val = form.getValues('birthDate');
    const match = val?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (match)
      return {
        day: parseInt(match[1]),
        month: parseInt(match[2]),
        year: parseInt(match[3]),
      };
    return undefined;
  }, [form]);

  const handleCalendarSelect = (d: number, m: number, y: number) => {
    const dateStr = `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
    form.setValue('birthDate', dateStr, { shouldValidate: true });
    setShowCalendar(false);
  };

  const handleCalendarSelectGlobal = (d: number, m: number, y: number) => {
    const dateStr = `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
    globalForm.setValue('birthDate', dateStr, { shouldValidate: true });
    setShowCalendar(false);
  };

  const goToStep2 = async () => {
    const valid = await form.trigger([
      'firstName',
      'lastName',
      'birthDate',
      'phone',
    ]);
    if (!valid) return;
    const agreeValid = await form.trigger('agreeTerms');
    if (!agreeValid) return;
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goToStep2Global = async () => {
    const valid = await globalForm.trigger([
      'firstName',
      'lastName',
      'birthDate',
      'phone',
      'agreeTerms',
    ]);
    if (!valid) return;
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSubmitGlobal = async () => {
    if (availableJobs.length > 0 && !selectedJobId) {
      setSelectedJobError('Ish turini tanlang');
      return;
    }
    setSelectedJobError('');
    if (criminalRecord === 'ha') {
      setShowRejection(true);
      return;
    }
    if (!criminalRecord) {
      setSubmitError('Sudlanganlik savoliga javob bering');
      return;
    }
    setSubmitError(null);
    setLoading(true);
    try {
      const gData = globalForm.getValues();
      const [dd, mm, yyyy] = gData.birthDate.split('.');
      const birthDate = `${yyyy}-${mm}-${dd}`;
      await publicApi.submitVacancyLink(code, {
        phone: '+998' + gData.phone.replace(/\s/g, ''),
        firstName: gData.firstName,
        lastName: gData.lastName,
        birthDate,
        selectedJobId,
        selectedJobTypeIds:
          selectedJobTypeIds.length > 0 ? selectedJobTypeIds : undefined,
        questionnaireAnswers:
          Object.keys(answers).length > 0 ||
          Object.keys(adminAnswers).length > 0
            ? { ...answers, ...adminAnswers }
            : undefined,
      });
      setSubmitted(true);
    } catch (err: any) {
      console.error('Submit error:', err);
      setSubmitError(
        err?.response?.data?.message ||
          "Xatolik yuz berdi. Iltimos qayta urinib ko'ring.",
      );
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: FormData) => {
    if (criminalRecord === 'ha') {
      setShowRejection(true);
      return;
    }
    if (!criminalRecord) {
      setSubmitError('Sudlanganlik savoliga javob bering');
      return;
    }
    setSubmitError(null);
    setLoading(true);
    try {
      const [dd, mm, yyyy] = data.birthDate.split('.');
      const birthDate = `${yyyy}-${mm}-${dd}`;
      await publicApi.submitVacancyLink(code, {
        firstName: data.firstName,
        lastName: data.lastName,
        phone: '+998' + data.phone.replace(/\s/g, ''),
        birthDate,
        selectedJobTypeIds:
          selectedJobTypeIds.length > 0 ? selectedJobTypeIds : undefined,
        questionnaireAnswers:
          Object.keys(answers).length > 0 ||
          Object.keys(adminAnswers).length > 0
            ? { ...answers, ...adminAnswers }
            : undefined,
      });
      setSubmitted(true);
    } catch (err: any) {
      console.error('Submit error:', err);
      setSubmitError(
        err?.response?.data?.message ||
          "Xatolik yuz berdi. Iltimos qayta urinib ko'ring.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (pageLoading) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col items-center justify-center">
        <img
          src="/logo.svg"
          alt="Logo"
          className="h-14 w-auto opacity-90 mb-6"
        />
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 bg-[var(--accent-solid)] rounded-full animate-bounce [animation-delay:0ms]" />
          <div className="w-2 h-2 bg-[var(--accent-solid)] rounded-full animate-bounce [animation-delay:150ms]" />
          <div className="w-2 h-2 bg-[var(--accent-solid)] rounded-full animate-bounce [animation-delay:300ms]" />
        </div>
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col items-center justify-center px-6">
        <img
          src="/logo.svg"
          alt="Logo"
          className="h-14 w-auto opacity-90 mb-8"
        />
        <div className="max-w-sm w-full text-center">
          <div className="w-16 h-16 mx-auto mb-5 bg-[var(--error-soft)] rounded-2xl flex items-center justify-center">
            <svg
              className="w-8 h-8 text-[var(--econ-negative)]"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
              />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#0C1014] mb-2">{pageError}</h2>
          <p className="text-[#98A2AB] text-sm mb-8 leading-relaxed">
            Havola noto&apos;g&apos;ri yoki muddati o&apos;tgan bo&apos;lishi
            mumkin.
          </p>
          <Link
            href="/apply"
            className="inline-block w-full py-4 bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white font-semibold rounded-xl text-center hover:shadow-lg hover:shadow-[var(--accent-solid)]/25 transition active:scale-[0.98]"
          >
            Asosiy formaga o&apos;tish
          </Link>
        </div>
      </div>
    );
  }

  if (platformMismatch) {
    const platformIcons: Record<string, string> = {
      Telegram: 'вњ€пёЏ',
      Instagram: 'рџ“ё',
      Facebook: 'рџ“',
      WhatsApp: 'рџ’¬',
    };
    const platformColors: Record<string, string> = {
      Telegram: '#5A80A0',
      Instagram: 'var(--accent-solid)',
      Facebook: 'var(--accent-primary)',
      WhatsApp: 'var(--accent-solid)',
    };
    const icon = platformIcons[platformMismatch] || 'рџ”—';
    const color = platformColors[platformMismatch] || '#6B7681';

    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col items-center justify-center px-6">
        <img
          src="/logo.svg"
          alt="Logo"
          className="h-14 w-auto opacity-90 mb-8"
        />
        <div className="max-w-sm w-full text-center">
          <div
            className="w-20 h-20 mx-auto mb-5 rounded-2xl flex items-center justify-center text-4xl"
            style={{ backgroundColor: `${color}15` }}
          >
            {icon}
          </div>
          <h2 className="text-xl font-bold text-[#0C1014] mb-3">
            Bu link faqat {platformMismatch} uchun
          </h2>
          <p className="text-[#6B7681] text-sm mb-6 leading-relaxed">
            Ushbu havola faqat{' '}
            <strong style={{ color }}>{platformMismatch}</strong> ilovasi orqali
            ochilishi kerak. Iltimos, havolani {platformMismatch} ilovasida
            oching.
          </p>
          <div
            className="rounded-xl p-4 mb-6 text-left text-sm"
            style={{
              backgroundColor: `${color}10`,
              border: `1px solid ${color}25`,
            }}
          >
            <p className="font-semibold mb-2" style={{ color }}>
              рџ“‹ Qanday ochish kerak:
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-[#46525E]">
              <li>{platformMismatch} ilovasini oching</li>
              <li>Ushbu havolani {platformMismatch} da yuboring yoki oching</li>
              <li>Ariza formasi ochiladi</li>
            </ol>
          </div>
          <Link
            href="/apply"
            className="inline-flex items-center gap-2 text-sm font-medium text-[var(--accent-solid)] hover:text-[var(--accent-solid)]/80 transition"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10 19l-7-7m0 0l7-7m-7 7h18"
              />
            </svg>
            Asosiy formaga o&apos;tish
          </Link>
        </div>
      </div>
    );
  }

  const vacancy = vacancyData?.vacancy;

  if (submitted) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col">
        <div className="pt-8 pb-4 px-6">
          <div className="flex justify-center">
            <img
              src="/logo.svg"
              alt="Logo"
              className="h-12 w-auto opacity-90"
            />
          </div>
        </div>
        <main className="flex-1 flex items-center justify-center px-6 pb-16">
          <div className="max-w-sm w-full text-center animate-fade-in">
            <div className="relative mb-8">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-32 h-32 rounded-full border-4 border-[var(--accent-solid)]/10 animate-success-ring" />
              </div>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-28 h-28 rounded-full border-2 border-[var(--accent-solid)]/20" />
              </div>
              <div className="relative w-24 h-24 mx-auto bg-gradient-to-br from-[var(--accent-solid)] via-[var(--accent-primary)] to-[var(--accent-solid)] rounded-full flex items-center justify-center shadow-2xl shadow-[var(--accent-solid)]/40">
                <svg
                  className="w-11 h-11 text-white drop-shadow-sm"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={3.5}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                    className="animate-success-check"
                  />
                </svg>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-[#0C1014] mb-2">
              Arizangiz qabul qilindi!
            </h2>
            <p className="text-[#6B7681] text-base leading-relaxed mb-10">
              Tez orada mutaxassisimiz siz bilan bog&apos;lanadi va barcha
              savollaringizga javob beradi.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-4 bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white font-semibold rounded-2xl hover:shadow-xl hover:shadow-[var(--accent-solid)]/30 transition-shadow active:scale-[0.98]"
            >
              Yangi ariza yuborish
            </button>
          </div>
        </main>
        <p className="text-center text-[10px] text-[#C8D0D7] pb-4">
          Imkon Xususiy Bandlik Agentligi &copy; {new Date().getFullYear()}
        </p>
        <div className="h-1.5 bg-gradient-to-r from-[var(--accent-solid)] via-[var(--accent-primary)] to-[var(--accent-solid)]" />
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col">
        <PageHeader step={1} vacancy={vacancy} />
        <main className="flex-1 px-4 pb-8 overflow-y-auto">
          <div className="max-w-md mx-auto animate-fade-in">
            {isGlobal ? (
              <div className="mt-4 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-5">
                <form className="space-y-4">
                  {/* Ism */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0" />
                        </svg>
                        Ism
                      </span>
                    </label>
                    <input
                      {...globalForm.register('firstName')}
                      autoComplete="given-name"
                      placeholder="Ismingizni kiriting"
                      className={`w-full px-4 py-2.5 bg-[#F9FAFB] rounded-xl border ${
                        globalForm.formState.errors.firstName
                          ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                          : 'border-[#E7EBEE]'
                      } focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]`}
                    />
                    {globalForm.formState.errors.firstName && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {globalForm.formState.errors.firstName.message}
                      </p>
                    )}
                  </div>

                  {/* Familiya */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0" />
                        </svg>
                        Familiya
                      </span>
                    </label>
                    <input
                      {...globalForm.register('lastName')}
                      autoComplete="family-name"
                      placeholder="Familiyangizni kiriting"
                      className={`w-full px-4 py-2.5 bg-[#F9FAFB] rounded-xl border ${
                        globalForm.formState.errors.lastName
                          ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                          : 'border-[#E7EBEE]'
                      } focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]`}
                    />
                    {globalForm.formState.errors.lastName && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {globalForm.formState.errors.lastName.message}
                      </p>
                    )}
                  </div>

                  {/* Tug'ilgan sana */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                        </svg>
                        Tug&apos;ilgan sana
                      </span>
                    </label>
                    <div className="relative flex items-center">
                      <input
                        value={globalForm.watch('birthDate') || ''}
                        onChange={(e) => {
                          const formatted = formatDateInput(e.target.value);
                          globalForm.setValue('birthDate', formatted, {
                            shouldValidate: true,
                          });
                        }}
                        placeholder="KK.OO.YYYY"
                        inputMode="numeric"
                        maxLength={10}
                        className={`w-full px-4 py-2.5 pr-14 bg-[#F9FAFB] rounded-xl border ${
                          globalForm.formState.errors.birthDate
                            ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                            : 'border-[#E7EBEE]'
                        } focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCalendar(true)}
                        aria-label="Kalendardan tanlash"
                        className="absolute right-2 w-10 h-10 bg-gradient-to-br from-[var(--accent-solid)] to-[#09627E] rounded-xl flex items-center justify-center hover:shadow-md transition-shadow"
                      >
                        <svg
                          className="w-5 h-5 text-white"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </button>
                    </div>
                    {globalForm.formState.errors.birthDate && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {globalForm.formState.errors.birthDate.message}
                      </p>
                    )}
                  </div>

                  {/* Telefon */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        Telefon raqam
                      </span>
                    </label>
                    <div
                      className={`flex items-center px-4 py-2.5 bg-[#F9FAFB] rounded-xl border ${
                        globalForm.formState.errors.phone
                          ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                          : 'border-[#E7EBEE]'
                      } focus-within:border-[var(--accent-solid)] focus-within:ring-2 focus-within:ring-[var(--accent-solid)]/10 transition-[border-color,box-shadow] overflow-hidden`}
                    >
                      <img
                        src="/proxy/flags/w40/uz.png"
                        alt="UZ"
                        className="w-6 h-4 rounded object-cover mr-2 flex-shrink-0"
                      />
                      <span className="text-[#0C1014] font-medium mr-2 flex-shrink-0 text-sm">
                        +998
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="90 123 45 67"
                        autoComplete="tel"
                        value={formatPhoneNumber(
                          globalForm.watch('phone') || '',
                        )}
                        onChange={(e) =>
                          globalForm.setValue(
                            'phone',
                            formatPhoneNumber(e.target.value),
                            { shouldValidate: true },
                          )
                        }
                        maxLength={12}
                        className="flex-1 min-w-0 bg-transparent outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] tracking-wide"
                      />
                    </div>
                    {globalForm.formState.errors.phone && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {globalForm.formState.errors.phone.message}
                      </p>
                    )}
                  </div>
                </form>
              </div>
            ) : (
              <div className="mt-4 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-5">
                <form className="space-y-4">
                  {/* Ism */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0" />
                        </svg>
                        Ism
                      </span>
                    </label>
                    <input
                      {...form.register('firstName')}
                      autoComplete="given-name"
                      placeholder="Ismingizni kiriting"
                      className={`w-full px-4 py-2.5 bg-[#F9FAFB] rounded-xl border ${
                        form.formState.errors.firstName
                          ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                          : 'border-[#E7EBEE]'
                      } focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]`}
                    />
                    {form.formState.errors.firstName && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {form.formState.errors.firstName.message}
                      </p>
                    )}
                  </div>

                  {/* Familiya */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0" />
                        </svg>
                        Familiya
                      </span>
                    </label>
                    <input
                      {...form.register('lastName')}
                      autoComplete="family-name"
                      placeholder="Familiyangizni kiriting"
                      className={`w-full px-4 py-2.5 bg-[#F9FAFB] rounded-xl border ${
                        form.formState.errors.lastName
                          ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                          : 'border-[#E7EBEE]'
                      } focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]`}
                    />
                    {form.formState.errors.lastName && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {form.formState.errors.lastName.message}
                      </p>
                    )}
                  </div>

                  {/* Tug'ilgan sana */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                        </svg>
                        Tug&apos;ilgan sana
                      </span>
                    </label>
                    <div className="relative flex items-center">
                      <input
                        value={form.watch('birthDate') || ''}
                        onChange={(e) => {
                          const formatted = formatDateInput(e.target.value);
                          form.setValue('birthDate', formatted, {
                            shouldValidate: true,
                          });
                        }}
                        placeholder="KK.OO.YYYY"
                        inputMode="numeric"
                        maxLength={10}
                        className={`w-full px-4 py-2.5 pr-14 bg-[#F9FAFB] rounded-xl border ${
                          form.formState.errors.birthDate
                            ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                            : 'border-[#E7EBEE]'
                        } focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCalendar(true)}
                        aria-label="Kalendardan tanlash"
                        className="absolute right-2 w-10 h-10 bg-gradient-to-br from-[var(--accent-solid)] to-[#09627E] rounded-xl flex items-center justify-center hover:shadow-md transition-shadow"
                      >
                        <svg
                          className="w-5 h-5 text-white"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </button>
                    </div>
                    {form.formState.errors.birthDate && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {form.formState.errors.birthDate.message}
                      </p>
                    )}
                  </div>

                  {/* Telefon */}
                  <div>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-1.5">
                      <span className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          viewBox="0 0 24 24"
                        >
                          <path d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        Telefon raqam
                      </span>
                    </label>
                    <div
                      className={`flex items-center px-4 py-2.5 bg-[#F9FAFB] rounded-xl border ${
                        form.formState.errors.phone
                          ? 'border-[var(--error)]/40 bg-[var(--error-soft)]'
                          : 'border-[#E7EBEE]'
                      } focus-within:border-[var(--accent-solid)] focus-within:ring-2 focus-within:ring-[var(--accent-solid)]/10 transition-[border-color,box-shadow] overflow-hidden`}
                    >
                      <img
                        src="/proxy/flags/w40/uz.png"
                        alt="UZ"
                        className="w-6 h-4 rounded object-cover mr-2 flex-shrink-0"
                      />
                      <span className="text-[#0C1014] font-medium mr-2 flex-shrink-0 text-sm">
                        +998
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        placeholder="90 123 45 67"
                        autoComplete="tel"
                        value={formatPhoneNumber(form.watch('phone') || '')}
                        onChange={(e) =>
                          form.setValue(
                            'phone',
                            formatPhoneNumber(e.target.value),
                            { shouldValidate: true },
                          )
                        }
                        maxLength={12}
                        className="flex-1 min-w-0 bg-transparent outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] tracking-wide"
                      />
                    </div>
                    {form.formState.errors.phone && (
                      <p className="text-[var(--econ-negative)] text-xs mt-1">
                        {form.formState.errors.phone.message}
                      </p>
                    )}
                  </div>
                </form>
              </div>
            )}

            {/* Terms */}
            <label className="mt-3 flex items-start gap-3 p-3.5 bg-white rounded-2xl shadow-sm border border-[#E7EBEE]/50 cursor-pointer group">
              <input
                type="checkbox"
                {...(isGlobal
                  ? globalForm.register('agreeTerms')
                  : form.register('agreeTerms'))}
                className="mt-0.5 w-5 h-5 rounded-md border-[#C8D0D7] text-[var(--accent-solid)] focus:ring-[var(--accent-solid)] focus:ring-offset-0 cursor-pointer accent-[var(--accent-solid)]"
              />
              <span className="text-sm text-[#6B7681] group-hover:text-[#3F4A54] transition-colors leading-relaxed">
                Men shaxsiy ma&apos;lumotlarimni qayta ishlashga rozilik
                bildiraman
              </span>
            </label>
            {isGlobal && globalForm.formState.errors.agreeTerms && (
              <p className="text-xs text-[var(--econ-negative)] mt-1 ml-1">
                {globalForm.formState.errors.agreeTerms.message}
              </p>
            )}
            {!isGlobal && form.formState.errors.agreeTerms && (
              <p className="text-xs text-[var(--econ-negative)] mt-1 ml-1">
                {form.formState.errors.agreeTerms.message}
              </p>
            )}

            {/* Next Button */}
            <button
              type="button"
              onClick={isGlobal ? goToStep2Global : goToStep2}
              className="mt-4 w-full py-3.5 bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white font-semibold rounded-2xl hover:shadow-lg hover:shadow-[var(--accent-solid)]/25 transition active:scale-[0.98] flex items-center justify-center gap-2 text-[15px]"
            >
              Davom etish
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
            </button>
          </div>
        </main>

        {/* Footer */}
        <p className="text-center text-[10px] text-[#C8D0D7] pb-4">
          Imkon Xususiy Bandlik Agentligi &copy; {new Date().getFullYear()}
        </p>
        <div className="h-1.5 bg-gradient-to-r from-[var(--accent-solid)] via-[var(--accent-primary)] to-[var(--accent-solid)]" />

        {/* Calendar Modal */}
        {showCalendar && (
          <MiniCalendar
            onSelect={
              isGlobal ? handleCalendarSelectGlobal : handleCalendarSelect
            }
            onClose={() => setShowCalendar(false)}
            selectedDate={
              isGlobal
                ? (() => {
                    const val = globalForm.getValues('birthDate');
                    const match = val?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
                    if (match)
                      return {
                        day: parseInt(match[1]),
                        month: parseInt(match[2]),
                        year: parseInt(match[3]),
                      };
                    return undefined;
                  })()
                : getParsedDate() || undefined
            }
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col">
      <PageHeader step={2} vacancy={vacancy} />
      <main className="flex-1 px-4 pb-8 overflow-y-auto">
        <form
          onSubmit={
            isGlobal
              ? (e) => {
                  e.preventDefault();
                  onSubmitGlobal();
                }
              : form.handleSubmit(onSubmit)
          }
          className="max-w-md mx-auto animate-fade-in"
        >
          {/* Ish turi tanlash - faqat Global link uchun */}
          {isGlobal && (
            <div className="mt-5 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-[#F2FBFE] rounded-lg flex items-center justify-center">
                  <svg
                    className="w-4 h-4 text-[var(--accent-solid)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0M12 12.75h.008v.008H12v-.008z"
                    />
                  </svg>
                </div>
                <h3 className="text-sm font-semibold text-[#3F4A54]">
                  Kasbni tanlang
                </h3>
              </div>
              <div className="space-y-2">
                {availableJobs.length > 0 ? (
                  availableJobs.map((job) => (
                    <label
                      key={job.id}
                      className={`flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition ${
                        selectedJobId === job.id
                          ? 'border-[var(--accent-solid)] bg-[#F2FBFE]'
                          : 'border-[#E7EBEE] bg-[#F9FAFB] hover:border-[var(--accent-solid)]/40'
                      }`}
                    >
                      <input
                        type="radio"
                        value={job.id}
                        checked={selectedJobId === job.id}
                        onChange={() => {
                          setSelectedJobId(job.id);
                          setSelectedJobError('');
                          setSelectedJobTypeIds([]);
                          setAdminAnswers({});
                        }}
                        className="accent-[var(--accent-solid)] w-4 h-4 flex-shrink-0"
                      />
                      <span
                        className={`text-sm font-medium ${selectedJobId === job.id ? 'text-[var(--accent-solid)]' : 'text-[#3F4A54]'}`}
                      >
                        {job.title}
                      </span>
                    </label>
                  ))
                ) : (
                  <div className="p-3.5 rounded-xl border border-[#E7EBEE] bg-[#F9FAFB] text-center">
                    <p className="text-sm text-[#6B7681]">
                      Hozircha ish turlari mavjud emas
                    </p>
                  </div>
                )}
              </div>
              {selectedJobError && (
                <p className="text-[var(--econ-negative)] text-xs mt-2">{selectedJobError}</p>
              )}
            </div>
          )}

          {/* Ish turlari (JobType) — checkboxes */}
          {jobTypes.length > 0 && (
            <div className="mt-5 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-[#F2FBFE] rounded-lg flex items-center justify-center">
                    <svg
                      className="w-4 h-4 text-[var(--accent-solid)]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 6h.008v.008H6V6z"
                      />
                    </svg>
                  </div>
                  <h3 className="text-sm font-semibold text-[#3F4A54]">
                    Kasb yo&apos;nalishini tanlang
                  </h3>
                </div>
                <span className="text-[10px] text-[#98A2AB] bg-[#F3F5F6] px-2 py-0.5 rounded-full">
                  max 2 ta
                </span>
              </div>
              <div className="space-y-2">
                {jobTypes.map((jt: any) => {
                  const isChecked = selectedJobTypeIds.includes(jt.id);
                  const isDisabled =
                    !isChecked && selectedJobTypeIds.length >= 2;
                  return (
                    <label
                      key={jt.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition duration-200 ${
                        isChecked
                          ? 'border-[var(--accent-solid)] bg-[#F2FBFE]'
                          : isDisabled
                            ? 'border-[#E7EBEE] bg-[#F9FAFB] opacity-50 cursor-not-allowed'
                            : 'border-[#E7EBEE] bg-[#F9FAFB] hover:border-[var(--accent-solid)]/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={isDisabled}
                        onChange={() => {
                          if (isChecked) {
                            setSelectedJobTypeIds((prev) =>
                              prev.filter((id) => id !== jt.id),
                            );
                          } else if (selectedJobTypeIds.length < 2) {
                            setSelectedJobTypeIds((prev) => [...prev, jt.id]);
                          }
                        }}
                        className="accent-[var(--accent-solid)] w-4 h-4 flex-shrink-0 rounded"
                      />
                      <span
                        className={`text-sm font-medium ${
                          isChecked ? 'text-[var(--accent-solid)]' : 'text-[#3F4A54]'
                        }`}
                      >
                        {jt.title}
                      </span>
                    </label>
                  );
                })}
              </div>
              {selectedJobTypeIds.length > 0 && (
                <p className="text-[10px] text-[#98A2AB] mt-2">
                  {selectedJobTypeIds.length}/2 tanlandi
                </p>
              )}
            </div>
          )}

          {/* Admin sorovnomalari (Questionnaire - kasbga bog'langan) */}
          {adminQuestionnaires.length > 0 && (
            <div className="mt-5 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-[#EFFBFF] rounded-lg flex items-center justify-center">
                  <svg
                    className="w-4 h-4 text-[var(--accent-solid)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z"
                    />
                  </svg>
                </div>
                <h3 className="text-sm font-semibold text-[#3F4A54]">
                  Qo&apos;shimcha savollar
                </h3>
              </div>
              <div className="space-y-4">
                {adminQuestionnaires.map((q: any) => (
                  <div key={q.id}>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                      {q.question}{' '}
                      {q.isRequired && <span className="text-[var(--econ-negative)]">*</span>}
                    </label>

                    {q.fieldType === 'text' && (
                      <input
                        value={adminAnswers[q.id] || ''}
                        onChange={(e) =>
                          setAdminAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder={q.question}
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] placeholder:text-[#98A2AB] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      />
                    )}

                    {q.fieldType === 'number' && (
                      <input
                        type="number"
                        inputMode="numeric"
                        value={adminAnswers[q.id] || ''}
                        onChange={(e) =>
                          setAdminAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder={q.question}
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] placeholder:text-[#98A2AB] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      />
                    )}

                    {q.fieldType === 'select' && (
                      <select
                        value={adminAnswers[q.id] || ''}
                        onChange={(e) =>
                          setAdminAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      >
                        <option value="">Tanlang...</option>
                        {(q.options || []).map((o: string) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    )}

                    {q.fieldType === 'multiselect' && (
                      <div className="space-y-2">
                        {(q.options || []).map((o: string) => {
                          const isChecked = (adminAnswers[q.id] || []).includes(
                            o,
                          );
                          return (
                            <label
                              key={o}
                              className={`flex items-center gap-3 py-2.5 px-3.5 rounded-xl border cursor-pointer transition ${
                                isChecked
                                  ? 'border-[var(--accent-solid)] bg-[#EFFBFF]'
                                  : 'border-[#E7EBEE] bg-[#F9FAFB] hover:bg-[#F3F5F6]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const cur = adminAnswers[q.id] || [];
                                  setAdminAnswers((p) => ({
                                    ...p,
                                    [q.id]: e.target.checked
                                      ? [...cur, o]
                                      : cur.filter((x: string) => x !== o),
                                  }));
                                }}
                                className="w-4 h-4 rounded border-[#C8D0D7] text-[var(--accent-solid)] focus:ring-[var(--accent-solid)] accent-[var(--accent-solid)]"
                              />
                              <span
                                className={`text-sm ${isChecked ? 'text-[var(--accent-solid)] font-medium' : 'text-[#3F4A54]'}`}
                              >
                                {o}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {q.fieldType === 'date' && (
                      <input
                        type="date"
                        value={adminAnswers[q.id] || ''}
                        onChange={(e) =>
                          setAdminAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      />
                    )}

                    {![
                      'text',
                      'number',
                      'select',
                      'multiselect',
                      'date',
                    ].includes(q.fieldType) && (
                      <textarea
                        value={adminAnswers[q.id] || ''}
                        onChange={(e) =>
                          setAdminAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder={q.question}
                        rows={3}
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] placeholder:text-[#98A2AB] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow] resize-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Criminal Record */}
          <div className="mt-5 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-6">
            <div className="mb-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 bg-[#EEF1F4] rounded-lg flex items-center justify-center">
                  <svg
                    className="w-4 h-4 text-[#6B7681]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
                    />
                  </svg>
                </div>
                <h3 className="text-sm font-semibold text-[#3F4A54]">
                  Sudlanganmisiz?
                </h3>
              </div>
              <div className="flex gap-3">
                <label
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl border-2 cursor-pointer transition font-semibold text-sm ${
                    criminalRecord === 'yoq'
                      ? 'border-[var(--accent-solid)] bg-[#EFFBFF] text-[var(--accent-solid)] shadow-sm'
                      : 'border-[#E7EBEE] bg-[#F9FAFB] text-[#6B7681] hover:border-[var(--accent-solid)]/30'
                  }`}
                >
                  <input
                    type="radio"
                    name="criminalRecord"
                    value="yoq"
                    checked={criminalRecord === 'yoq'}
                    onChange={(e) => setCriminalRecord(e.target.value)}
                    className="sr-only"
                  />
                  {criminalRecord === 'yoq' && (
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.5}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                  Yo&apos;q
                </label>
                <label
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl border-2 cursor-pointer transition font-semibold text-sm ${
                    criminalRecord === 'ha'
                      ? 'border-[var(--error)]/40 bg-[var(--error-soft)] text-[var(--econ-negative)] shadow-sm'
                      : 'border-[#E7EBEE] bg-[#F9FAFB] text-[#6B7681] hover:border-[var(--error)]/40'
                  }`}
                >
                  <input
                    type="radio"
                    name="criminalRecord"
                    value="ha"
                    checked={criminalRecord === 'ha'}
                    onChange={(e) => setCriminalRecord(e.target.value)}
                    className="sr-only"
                  />
                  Ha
                </label>
              </div>
            </div>

            {/* Dynamic Questions */}
            {questions.length > 0 && (
              <div className="space-y-5 pt-5 border-t border-[#F3F5F6]">
                {questions.map((q: any) => (
                  <div key={q.id}>
                    <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                      {q.question}{' '}
                      {q.isRequired && <span className="text-[var(--econ-negative)]">*</span>}
                    </label>

                    {q.fieldType === 'text' && (
                      <input
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder={q.question}
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] placeholder:text-[#98A2AB] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      />
                    )}

                    {q.fieldType === 'number' && (
                      <input
                        type="number"
                        inputMode="numeric"
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder={q.question}
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] placeholder:text-[#98A2AB] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      />
                    )}

                    {q.fieldType === 'select' && (
                      <select
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      >
                        <option value="">Tanlang...</option>
                        {(q.options || []).map((o: string) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    )}

                    {q.fieldType === 'multiselect' && (
                      <div className="space-y-2">
                        {(q.options || []).map((o: string) => {
                          const isChecked = (answers[q.id] || []).includes(o);
                          return (
                            <label
                              key={o}
                              className={`flex items-center gap-3 py-2.5 px-3.5 rounded-xl border cursor-pointer transition ${
                                isChecked
                                  ? 'border-[var(--accent-solid)] bg-[#EFFBFF]'
                                  : 'border-[#E7EBEE] bg-[#F9FAFB] hover:bg-[#F3F5F6]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const cur = answers[q.id] || [];
                                  setAnswers((p) => ({
                                    ...p,
                                    [q.id]: e.target.checked
                                      ? [...cur, o]
                                      : cur.filter((x: string) => x !== o),
                                  }));
                                }}
                                className="w-4 h-4 rounded border-[#C8D0D7] text-[var(--accent-solid)] focus:ring-[var(--accent-solid)] accent-[var(--accent-solid)]"
                              />
                              <span
                                className={`text-sm ${isChecked ? 'text-[var(--accent-solid)] font-medium' : 'text-[#3F4A54]'}`}
                              >
                                {o}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {q.fieldType === 'date' && (
                      <input
                        type="date"
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow]"
                      />
                    )}

                    {q.fieldType === 'file' && (
                      <input
                        type="file"
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.files?.[0]?.name || '',
                          }))
                        }
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-sm text-[#0C1014] file:mr-3 file:py-1.5 file:px-4 file:rounded-lg file:border-0 file:bg-[var(--accent-solid)]/10 file:text-[var(--accent-solid)] file:font-medium file:text-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10"
                      />
                    )}

                    {![
                      'text',
                      'number',
                      'select',
                      'multiselect',
                      'date',
                      'file',
                    ].includes(q.fieldType) && (
                      <textarea
                        value={answers[q.id] || ''}
                        onChange={(e) =>
                          setAnswers((p) => ({
                            ...p,
                            [q.id]: e.target.value,
                          }))
                        }
                        placeholder={q.question}
                        rows={3}
                        className="w-full py-3 px-4 border border-[#E7EBEE] bg-[#F9FAFB] rounded-xl text-base text-[#0C1014] placeholder:text-[#98A2AB] focus:outline-none focus:ring-2 focus:ring-[var(--accent-solid)]/10 focus:border-[var(--accent-solid)] transition-[border-color,box-shadow] resize-none"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Submit error */}
          {submitError && (
            <div className="mt-4 flex items-center gap-2.5 p-3.5 bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-xl text-sm text-[var(--econ-negative)]">
              <svg
                className="w-4 h-4 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                />
              </svg>
              {submitError}
            </div>
          )}

          {/* Buttons */}
          <div className="flex gap-3 mt-5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex-1 py-4 bg-white text-[#3F4A54] font-semibold rounded-xl border border-[#E7EBEE] hover:bg-[#F9FAFB] transition active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M11 17l-5-5m0 0l5-5m-5 5h12"
                />
              </svg>
              Orqaga
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-[2] py-4 bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-[var(--accent-solid)]/25 transition active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 text-[15px]"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Yuborilmoqda...
                </>
              ) : (
                <>
                  Yuborish
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
                    />
                  </svg>
                </>
              )}
            </button>
          </div>
        </form>
      </main>

      {/* Footer */}
      <p className="text-center text-[10px] text-[#C8D0D7] pb-4">
        Imkon Xususiy Bandlik Agentligi &copy; {new Date().getFullYear()}
      </p>
      <div className="h-1.5 bg-gradient-to-r from-[var(--accent-solid)] via-[var(--accent-primary)] to-[var(--accent-solid)]" />

      {/* Modals */}
      {showRejection && (
        <RejectionModal
          onClose={() => {
            setShowRejection(false);
            setCriminalRecord('');
          }}
        />
      )}
    </div>
  );
}
