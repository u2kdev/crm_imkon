'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { publicApi } from '@/lib/api';
import { flagUrlFromCountry } from '@/lib/flag-utils';
import { formatPhoneNumber, formatDateInput } from './_lib/formatters';
import MiniCalendar from './_components/MiniCalendar';
import RejectionModal from './_components/RejectionModal';
const step1Schema = z.object({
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
  countryId: z.string().min(1, 'Davlatni tanlang'),
});

const step2Schema = z.object({
  jobId: z.string().min(1, 'Ish turini tanlang'),
});

const step3Schema = z.object({
  answers: z.record(z.any()).optional(),
  criminalRecord: z.string().min(1, 'Bu savolga javob bering'),
  agreeTerms: z
    .boolean()
    .refine((val) => val === true, 'Shartlarni qabul qiling'),
});

type Step1Data = z.infer<typeof step1Schema>;
type Step2Data = z.infer<typeof step2Schema>;
type Step3Data = z.infer<typeof step3Schema>;
const getJobIcon = (title: string) => {
  const t = title.toLowerCase();
  if (
    t.includes('qurilish') ||
    t.includes('stroitel') ||
    t.includes('builder') ||
    t.includes('construction')
  )
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21"
        />
      </svg>
    );
  if (
    t.includes('oshpaz') ||
    t.includes('cook') ||
    t.includes('chef') ||
    t.includes('kitchen')
  )
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 8.25v-1.5m0 1.5c-1.355 0-2.697.056-4.024.166C6.845 8.51 6 9.473 6 10.608v2.513m6-4.87c1.355 0 2.697.055 4.024.165C17.155 8.51 18 9.473 18 10.608v2.513m-3-4.87v-1.5m-6 1.5v-1.5m12 9.75l-1.5.75a3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0 3.354 3.354 0 00-3 0 3.354 3.354 0 01-3 0L3 16.5m15-3.38a48.474 48.474 0 00-6-.37c-2.032 0-4.034.125-6 .37m12 0c.39.049.777.102 1.163.16 1.07.16 1.837 1.094 1.837 2.175v5.17c0 .62-.504 1.124-1.125 1.124H4.125A1.125 1.125 0 013 20.625v-5.17c0-1.08.768-2.014 1.837-2.174A47.78 47.78 0 016 13.12"
        />
      </svg>
    );
  if (t.includes('haydovchi') || t.includes('driver') || t.includes('voditel'))
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8.25 18.75a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h6m-9 0H3.375a1.125 1.125 0 01-1.125-1.125V14.25m17.25 4.5a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m3 0h1.125c.621 0 1.129-.504 1.09-1.124a17.902 17.902 0 00-3.213-9.193 2.056 2.056 0 00-1.58-.86H14.25M16.5 18.75h-2.25m0-11.177v-.958c0-.568-.422-1.048-.987-1.106a48.554 48.554 0 00-10.026 0 1.106 1.106 0 00-.987 1.106v7.635m12-6.677v6.677m0 4.5v-4.5m0 0h-12"
        />
      </svg>
    );
  if (
    t.includes('payvand') ||
    t.includes('svarshik') ||
    t.includes('welder') ||
    t.includes('svarka')
  )
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 18a3.75 3.75 0 00.495-7.467 5.99 5.99 0 00-1.925 3.546 5.974 5.974 0 01-2.133-1A3.75 3.75 0 0012 18z"
        />
      </svg>
    );
  if (t.includes('elektrik') || t.includes('electric'))
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
        />
      </svg>
    );
  if (
    t.includes('hamshira') ||
    t.includes('nurse') ||
    t.includes('tibbiy') ||
    t.includes('medical')
  )
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
        />
      </svg>
    );
  if (
    t.includes('zavod') ||
    t.includes('fabrika') ||
    t.includes('factory') ||
    t.includes('ishlab')
  )
    return (
      <svg
        className="w-7 h-7"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21"
        />
      </svg>
    );
  return (
    <svg
      className="w-7 h-7"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0"
      />
    </svg>
  );
};

// Flag fallback component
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
        className={`bg-[#EFFBFF] flex items-center justify-center ${className}`}
      >
        <svg
          className="w-5 h-5 text-[var(--accent-solid)]/40"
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
  { num: 2, label: 'Ish' },
  { num: 3, label: 'Anketa' },
];
function PageHeader({ step }: { step: number }) {
  return (
    <div className="bg-white border-b border-[#E7EBEE] sticky top-0 z-10">
      <div className="max-w-md mx-auto px-4 pt-6 pb-4">
        <div className="flex justify-center mb-5">
          <img src="/logo.svg" alt="Logo" className="h-12 w-auto opacity-90" />
        </div>
        <div className="flex items-center justify-between">
          {stepLabels.map((s, i) => (
            <div key={s.num} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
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
                  className={`text-[10px] mt-1.5 font-medium ${step >= s.num ? 'text-[var(--accent-solid)]' : 'text-[#98A2AB]'}`}
                >
                  {s.label}
                </span>
              </div>
              {i < stepLabels.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 rounded-full transition-colors ${step > s.num ? 'bg-[var(--accent-solid)]' : 'bg-[#E7EBEE]'}`}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
function ErrorBanner({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div className="bg-[var(--error-soft)] border border-[var(--error)]/40 rounded-xl p-4 mb-4 animate-fade-in">
      <div className="flex items-start gap-3">
        <svg
          className="w-5 h-5 text-[var(--econ-negative)] flex-shrink-0 mt-0.5"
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
        <p className="flex-1 text-sm text-[var(--econ-negative)]">{message}</p>
        <button
          onClick={onDismiss}
          aria-label="Yopish"
          className="text-[var(--econ-negative)] hover:text-[var(--econ-negative)] transition-colors"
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
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
export default function GlobalApplyPage() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [showDateCalendar, setShowDateCalendar] = useState(false);
  const [showJobModal, setShowJobModal] = useState(false);
  const [showRejection, setShowRejection] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [jobsLoading, setJobsLoading] = useState(false);
  const [questionnairesLoading, setQuestionnairesLoading] = useState(false);
  const [selectedJobTypeIds, setSelectedJobTypeIds] = useState<string[]>([]);

  const [countries, setCountries] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [questionnaires, setQuestionnaires] = useState<any[]>([]);
  const [formData, setFormData] = useState<any>({});

  const form1 = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      firstName: '',
      lastName: '',
      birthDate: '',
      phone: '',
      countryId: '',
    },
  });

  const form2 = useForm<Step2Data>({
    resolver: zodResolver(step2Schema),
    defaultValues: { jobId: '' },
  });

  const form3 = useForm<Step3Data>({
    resolver: zodResolver(step3Schema),
    defaultValues: { answers: {}, criminalRecord: '', agreeTerms: false },
  });

  // Lock body scroll for modals
  useEffect(() => {
    const anyOpen = showCountryModal || showJobModal;
    document.body.style.overflow = anyOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [showCountryModal, showJobModal]);

  // Load countries
  useEffect(() => {
    const loadCountries = async () => {
      try {
        const data = await publicApi.getFormConfig();
        setCountries(data.countries || []);
      } catch (error) {
        console.error('Error loading countries:', error);
        setPageError("Ma'lumotlarni yuklashda xatolik yuz berdi");
      } finally {
        setPageLoading(false);
      }
    };
    loadCountries();
  }, []);

  // Load jobs when country changes
  const selectedCountryId = form1.watch('countryId');
  useEffect(() => {
    const loadJobs = async () => {
      if (!selectedCountryId) {
        setJobs([]);
        return;
      }
      setJobsLoading(true);
      try {
        const response = await publicApi.getJobsByCountry(selectedCountryId);
        setJobs(response || []);
      } catch (error) {
        console.error('Error loading jobs:', error);
        setJobs([]);
      } finally {
        setJobsLoading(false);
      }
    };
    loadJobs();
  }, [selectedCountryId]);

  // Load questionnaires when job is selected
  const selectedJobId = form2.watch('jobId');
  useEffect(() => {
    const loadQuestionnaires = async () => {
      if (!selectedJobId) {
        setQuestionnaires([]);
        return;
      }
      setQuestionnairesLoading(true);
      try {
        const response = await publicApi.getQuestionnaires(selectedJobId);
        setQuestionnaires(response || []);
      } catch (error) {
        console.error('Error loading questionnaires:', error);
        setQuestionnaires([]);
      } finally {
        setQuestionnairesLoading(false);
      }
    };
    loadQuestionnaires();
  }, [selectedJobId]);

  const onStep1 = (data: Step1Data) => {
    setFormData((prev: any) => ({ ...prev, ...data }));
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onStep2 = (data: Step2Data) => {
    setFormData((prev: any) => ({ ...prev, ...data, selectedJobTypeIds }));
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onStep3 = async (data: Step3Data) => {
    if (data.criminalRecord === 'ha') {
      setShowRejection(true);
      return;
    }
    setSubmitError(null);
    setLoading(true);
    try {
      const [dd, mm, yyyy] = formData.birthDate.split('.');
      const birthDate = `${yyyy}-${mm}-${dd}`;
      await publicApi.submitLead({
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: '+998' + formData.phone.replace(/\s/g, ''),
        birthDate,
        targetCountryId: formData.countryId,
        targetJobId: formData.jobId,
        questionnaireAnswers: data.answers || {},
        selectedJobTypeIds: formData.selectedJobTypeIds?.length
          ? formData.selectedJobTypeIds
          : undefined,
      });
      setSubmitted(true);
    } catch (error: any) {
      console.error('Submit error:', error);
      setSubmitError(
        error?.response?.data?.message ||
          "Xatolik yuz berdi. Iltimos qayta urinib ko'ring.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleJobClick = (job: any) => {
    setSelectedJob(job);
    setShowJobModal(true);
  };
  const handleSelectJob = () => {
    if (selectedJob) {
      const jobId = String(selectedJob.id);
      form2.setValue('jobId', jobId);
      setShowJobModal(false);
      setSelectedJobTypeIds([]);
      onStep2({ jobId });
    }
  };
  const handleCountrySelect = (country: any) => {
    form1.setValue('countryId', String(country.id), { shouldValidate: true });
    setShowCountryModal(false);
    setCountrySearch('');
  };
  const handleCalendarSelect = (d: number, m: number, y: number) => {
    const dateStr = `${String(d).padStart(2, '0')}.${String(m).padStart(2, '0')}.${y}`;
    form1.setValue('birthDate', dateStr, { shouldValidate: true });
    setShowDateCalendar(false);
  };
  const getParsedDate = () => {
    const val = form1.getValues('birthDate');
    const match = val?.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (match)
      return {
        day: parseInt(match[1]),
        month: parseInt(match[2]),
        year: parseInt(match[3]),
      };
    return undefined;
  };

  const filteredCountries = useMemo(
    () =>
      countries.filter((c) =>
        c.name.toLowerCase().includes(countrySearch.toLowerCase()),
      ),
    [countries, countrySearch],
  );
  const selectedCountryData = useMemo(
    () => countries.find((c) => String(c.id) === selectedCountryId),
    [countries, selectedCountryId],
  );
  if (pageLoading) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white via-[#F2FBFE] to-[#EFFBFF] flex flex-col items-center justify-center">
        <img
          src="/logo.svg"
          alt="Logo"
          className="h-14 w-auto opacity-90 mb-6"
        />
        <div className="w-6 h-6 border-2 border-[var(--accent-solid)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (pageError) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white via-[#F2FBFE] to-[#EFFBFF] flex flex-col items-center justify-center px-6">
        <img
          src="/logo.svg"
          alt="Logo"
          className="h-14 w-auto opacity-90 mb-8"
        />
        <div className="max-w-sm w-full text-center">
          <div className="w-14 h-14 mx-auto mb-4 bg-[var(--error-soft)] rounded-full flex items-center justify-center">
            <svg
              className="w-7 h-7 text-[var(--econ-negative)]"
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
          </div>
          <h2 className="text-lg font-semibold text-[#0C1014] mb-1">
            {pageError}
          </h2>
          <p className="text-[#6B7681] text-sm mb-6">
            Internet aloqangizni tekshiring va qayta urinib ko&apos;ring.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="w-full py-4 bg-[var(--accent-solid)] text-white font-semibold rounded-xl hover:bg-[#09627E] transition-colors"
          >
            Qayta urinish
          </button>
        </div>
      </div>
    );
  }
  if (submitted) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white via-[#F2FBFE] to-[#EFFBFF] flex flex-col">
        <div className="pt-8 pb-4 px-6">
          <div className="max-w-md mx-auto flex flex-col items-center">
            <img
              src="/logo.svg"
              alt="Logo"
              className="h-14 w-auto opacity-90"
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
        <PageHeader step={1} />
        <main className="flex-1 px-4 pb-8 overflow-y-auto">
          <div className="max-w-md mx-auto animate-fade-in">
            <div className="mt-5 bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-6 hover:shadow-xl transition-shadow">
              <form
                onSubmit={form1.handleSubmit(onStep1)}
                className="space-y-5"
              >
                <div>
                  <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                    <span className="flex items-center gap-2">
                      <svg
                        className="w-4 h-4 text-[var(--accent-solid)]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Ism
                    </span>
                  </label>
                  <input
                    {...form1.register('firstName')}
                    placeholder="Ismingizni kiriting"
                    autoComplete="given-name"
                    className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]"
                  />
                  {form1.formState.errors.firstName && (
                    <p className="text-[var(--econ-negative)] text-xs mt-1">
                      {form1.formState.errors.firstName.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                    <span className="flex items-center gap-2">
                      <svg
                        className="w-4 h-4 text-[var(--accent-solid)]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                      Familiya
                    </span>
                  </label>
                  <input
                    {...form1.register('lastName')}
                    placeholder="Familiyangizni kiriting"
                    autoComplete="family-name"
                    className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]"
                  />
                  {form1.formState.errors.lastName && (
                    <p className="text-[var(--econ-negative)] text-xs mt-1">
                      {form1.formState.errors.lastName.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                    <span className="flex items-center gap-2">
                      <svg
                        className="w-4 h-4 text-[var(--accent-solid)]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      Tug&apos;ilgan sana
                    </span>
                  </label>
                  <div className="relative flex items-center">
                    <input
                      value={form1.watch('birthDate')}
                      onChange={(e) =>
                        form1.setValue(
                          'birthDate',
                          formatDateInput(e.target.value),
                          { shouldValidate: true },
                        )
                      }
                      placeholder="KK.OO.YYYY"
                      inputMode="numeric"
                      maxLength={10}
                      className="w-full px-4 py-3 pr-14 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowDateCalendar(true)}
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
                  {form1.formState.errors.birthDate && (
                    <p className="text-[var(--econ-negative)] text-xs mt-1">
                      {form1.formState.errors.birthDate.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#3F4A54] mb-2">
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
                  <div className="flex items-center px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus-within:border-[var(--accent-solid)] focus-within:ring-2 focus-within:ring-[var(--accent-solid)]/10 transition-[border-color,box-shadow] overflow-hidden">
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
                      value={formatPhoneNumber(form1.watch('phone') || '')}
                      onChange={(e) =>
                        form1.setValue(
                          'phone',
                          formatPhoneNumber(e.target.value),
                          { shouldValidate: true },
                        )
                      }
                      maxLength={12}
                      className="flex-1 min-w-0 bg-transparent outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] tracking-wide"
                    />
                  </div>
                  {form1.formState.errors.phone && (
                    <p className="text-[var(--econ-negative)] text-xs mt-1">
                      {form1.formState.errors.phone.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                    <span className="flex items-center gap-2">
                      <svg
                        className="w-4 h-4 text-[var(--accent-solid)]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Qaysi davlatga borishni xohlaysiz?
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCountryModal(true)}
                    className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] hover:border-[var(--accent-solid)] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none transition-[border-color,box-shadow] flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      {selectedCountryData ? (
                        <>
                          <FlagImage
                            src={flagUrlFromCountry(
                              selectedCountryData.flagUrl,
                              selectedCountryData.code,
                              40,
                            )}
                            alt={selectedCountryData.name}
                            className="w-10 h-7 rounded-lg object-cover shadow-sm border border-black/10"
                          />
                          <span className="text-[#0C1014] font-medium">
                            {selectedCountryData.name}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="w-10 h-7 bg-gradient-to-br from-[#E7EBEE] to-[#C8D0D7] rounded-lg flex items-center justify-center">
                            <svg
                              className="w-5 h-5 text-[#98A2AB]"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2}
                              viewBox="0 0 24 24"
                            >
                              <path d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <span className="text-[#98A2AB]">
                            Davlatni tanlang
                          </span>
                        </>
                      )}
                    </div>
                    <svg
                      className="w-5 h-5 text-[#98A2AB]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </button>
                  {form1.formState.errors.countryId && (
                    <p className="text-[var(--econ-negative)] text-xs mt-1">
                      {form1.formState.errors.countryId.message}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full py-4 bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-[var(--accent-solid)]/25 active:scale-[0.98] transition mt-6 flex items-center justify-center gap-2"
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
              </form>
            </div>
          </div>
        </main>
        {showCountryModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <div
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => {
                setShowCountryModal(false);
                setCountrySearch('');
              }}
            />
            <div className="relative w-full max-w-md mx-4 mb-0 sm:mb-0 bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[85vh] flex flex-col animate-slide-up">
              <div className="p-5 border-b border-[#E7EBEE]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-[#0C1014]">
                    Davlat tanlang
                  </h3>
                  <button
                    onClick={() => {
                      setShowCountryModal(false);
                      setCountrySearch('');
                    }}
                    aria-label="Yopish"
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-[#F3F5F6] hover:bg-[#E7EBEE] transition-colors"
                  >
                    <svg
                      className="w-5 h-5 text-[#6B7681]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                <div className="relative">
                  <svg
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#98A2AB]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                  <input
                    type="text"
                    placeholder="Davlat nomini qidiring..."
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB]"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3">
                {filteredCountries.length > 0 ? (
                  <div className="space-y-1">
                    {filteredCountries.map((country) => (
                      <button
                        key={country.id}
                        onClick={() => handleCountrySelect(country)}
                        className={`w-full flex items-center gap-4 p-3 rounded-xl transition-colors ${
                          String(country.id) === form1.watch('countryId')
                            ? 'bg-[var(--accent-solid)]/10 border-2 border-[var(--accent-solid)]'
                            : 'hover:bg-[#F3F5F6] border-2 border-transparent'
                        }`}
                      >
                        <FlagImage
                          src={flagUrlFromCountry(
                            country.flagUrl,
                            country.code,
                            80,
                          )}
                          alt={country.name}
                          className="w-12 h-8 rounded-lg object-cover shadow-sm border border-black/10"
                        />
                        <div className="flex-1 text-left">
                          <p className="font-semibold text-[#0C1014]">
                            {country.name}
                          </p>
                        </div>
                        {String(country.id) === form1.watch('countryId') && (
                          <div className="w-6 h-6 bg-[var(--accent-solid)] rounded-full flex items-center justify-center">
                            <svg
                              className="w-4 h-4 text-white"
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
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 bg-[#F3F5F6] rounded-full flex items-center justify-center">
                      <svg
                        className="w-8 h-8 text-[#98A2AB]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <p className="text-[#6B7681]">Davlat topilmadi</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {showDateCalendar && (
          <MiniCalendar
            selectedDate={getParsedDate()}
            onSelect={handleCalendarSelect}
            onClose={() => setShowDateCalendar(false)}
          />
        )}
      </div>
    );
  }
  if (step === 2) {
    const currentJobId = form2.watch('jobId');
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col">
        <PageHeader step={2} />
        <main className="flex-1 px-4 pb-8 overflow-y-auto">
          <div className="max-w-md mx-auto animate-fade-in">
            {selectedCountryId && (
              <div className="flex items-center justify-center gap-2 mt-6 mb-5">
                <div className="inline-flex items-center gap-2 px-5 py-2.5 bg-white rounded-full border border-[#E7EBEE] shadow-sm">
                  <svg
                    className="w-4 h-4 text-[var(--accent-solid)]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span className="text-sm font-semibold text-[#0C1014]">
                    {countries.find((c) => String(c.id) === selectedCountryId)
                      ?.name || 'Tanlangan davlat'}
                  </span>
                </div>
              </div>
            )}

            {jobsLoading ? (
              <div className="mb-5">
                <div className="h-5 w-32 bg-[#E7EBEE] rounded-lg animate-pulse mb-4" />
                <div className="grid grid-cols-2 gap-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="bg-white rounded-2xl border border-[#E7EBEE] p-5"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-[#E7EBEE] animate-pulse mb-4" />
                      <div className="h-4 w-full bg-[#E7EBEE] rounded-lg animate-pulse mb-2" />
                      <div className="h-3 w-2/3 bg-[#E7EBEE] rounded-lg animate-pulse" />
                    </div>
                  ))}
                </div>
              </div>
            ) : jobs.length > 0 ? (
              <div className="mb-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-[#0C1014]">
                    Kasbni tanlang
                  </h3>
                  <span className="text-xs text-[#98A2AB] bg-[#F3F5F6] px-2.5 py-1 rounded-full">
                    {jobs.length} ta ish
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {jobs.map((job) => {
                    const isSelected = currentJobId === String(job.id);
                    return (
                      <button
                        key={job.id}
                        type="button"
                        onClick={() => handleJobClick(job)}
                        className={`group relative text-left rounded-2xl border-2 transition duration-200 active:scale-[0.97] ${
                          isSelected
                            ? 'border-[var(--accent-solid)] bg-gradient-to-br from-[#EFFBFF] to-[#D6F5FD] shadow-lg shadow-[var(--accent-solid)]/15 ring-1 ring-[var(--accent-solid)]/20'
                            : 'border-[#E7EBEE] bg-white hover:border-[var(--accent-solid)]/40 hover:shadow-md'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute -top-1.5 -right-1.5 w-6 h-6 bg-[var(--accent-solid)] rounded-full flex items-center justify-center shadow-md z-10">
                            <svg
                              className="w-3.5 h-3.5 text-white"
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
                          </div>
                        )}
                        <div className="p-4">
                          <div
                            className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3.5 transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent-solid)] text-white shadow-lg shadow-[var(--accent-solid)]/30'
                                : 'bg-gradient-to-br from-[#EFFBFF] to-[#D6F5FD] text-[var(--accent-solid)] group-hover:from-[#D6F5FD] group-hover:to-[#D6F5FD]'
                            }`}
                          >
                            {getJobIcon(job.title)}
                          </div>
                          <h4
                            className={`font-bold text-sm leading-tight mb-1.5 line-clamp-2 transition-colors ${
                              isSelected ? 'text-[var(--accent-solid)]' : 'text-[#0C1014]'
                            }`}
                          >
                            {job.title}
                          </h4>
                          {job.description && (
                            <p className="text-[11px] text-[#98A2AB] line-clamp-2 leading-relaxed">
                              {job.description}
                            </p>
                          )}
                          {job.description && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                handleJobClick(job);
                              }}
                              className={`mt-3 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                                isSelected
                                  ? 'text-[var(--accent-solid)]'
                                  : 'text-[#98A2AB] group-hover:text-[var(--accent-solid)]'
                              }`}
                            >
                              <svg
                                className="w-3.5 h-3.5"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2}
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                              Batafsil
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-8 text-center mb-5">
                <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-[#F3F5F6] to-[#E7EBEE] rounded-full flex items-center justify-center">
                  <svg
                    className="w-8 h-8 text-[#98A2AB]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0"
                    />
                  </svg>
                </div>
                <p className="text-[#6B7681] font-medium">
                  Bu davlatda hozircha ish mavjud emas
                </p>
                <p className="text-xs text-[#98A2AB] mt-1">
                  Boshqa davlatni tanlab ko&apos;ring
                </p>
              </div>
            )}

            {/* Job Types selection — checkboxes */}
            {currentJobId &&
              (() => {
                const currentJob = jobs.find(
                  (j) => String(j.id) === currentJobId,
                );
                const jobTypesList = currentJob?.jobTypes || [];
                if (jobTypesList.length === 0) return null;
                return (
                  <div className="mb-5 bg-white rounded-2xl border border-[#E7EBEE] p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-bold text-[#0C1014]">
                        Kasb yo&apos;nalishini tanlang
                      </h4>
                      <span className="text-[10px] text-[#98A2AB] bg-[#F3F5F6] px-2 py-0.5 rounded-full">
                        max 2 ta
                      </span>
                    </div>
                    <div className="space-y-2">
                      {jobTypesList.map((jt: any) => {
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
                                  setSelectedJobTypeIds((prev) => [
                                    ...prev,
                                    jt.id,
                                  ]);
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
                );
              })()}

            {currentJobId && (
              <div className="bg-white rounded-xl px-4 py-3 mb-5 border border-[#E7EBEE]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[#EFFBFF] rounded-lg flex items-center justify-center text-[var(--accent-solid)] flex-shrink-0">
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
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] text-[#98A2AB] font-medium">
                      Tanlangan ish
                    </p>
                    <p className="font-semibold text-sm text-[#0C1014] truncate">
                      {jobs.find((j) => String(j.id) === currentJobId)?.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const job = jobs.find(
                        (j) => String(j.id) === currentJobId,
                      );
                      if (job) handleJobClick(job);
                    }}
                    className="text-[11px] text-[var(--accent-solid)] font-medium hover:underline flex-shrink-0"
                  >
                    O&apos;zgartirish
                  </button>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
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
                onClick={form2.handleSubmit(onStep2)}
                disabled={!currentJobId}
                className={`flex-1 py-4 font-semibold rounded-xl transition active:scale-[0.98] flex items-center justify-center gap-2 ${currentJobId ? 'bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white hover:shadow-lg hover:shadow-[var(--accent-solid)]/25' : 'bg-[#E7EBEE] text-[#98A2AB] cursor-not-allowed'}`}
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
          </div>
        </main>
        {showJobModal && selectedJob && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <div
              className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
              onClick={() => setShowJobModal(false)}
            />
            <div className="relative bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl max-h-[80vh] overflow-hidden animate-slide-up shadow-2xl">
              <div className="flex justify-center pt-3 pb-1 sm:hidden">
                <div className="w-10 h-1 bg-[#E7EBEE] rounded-full" />
              </div>
              <div className="px-6 pt-4 pb-5">
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 bg-[#F2FBFE] rounded-xl flex items-center justify-center text-[var(--accent-solid)]">
                      {getJobIcon(selectedJob.title)}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-[#0C1014] leading-tight">
                        {selectedJob.title}
                      </h3>
                      <p className="text-xs text-[#98A2AB] mt-0.5">
                        {countries.find(
                          (c) => String(c.id) === selectedCountryId,
                        )?.name || ''}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowJobModal(false)}
                    aria-label="Yopish"
                    className="w-8 h-8 rounded-full bg-[#F3F5F6] flex items-center justify-center hover:bg-[#E7EBEE] transition-colors flex-shrink-0"
                  >
                    <svg
                      className="w-4 h-4 text-[#98A2AB]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
                <div className="h-px bg-[#F3F5F6]" />
              </div>
              <div className="px-6 pb-4 overflow-y-auto max-h-[45vh]">
                {/* Salary */}
                {(selectedJob.salaryFrom || selectedJob.salaryTo) && (
                  <div className="mb-4 p-3 bg-[#EFFBFF] rounded-xl border border-[#A3E8FB]">
                    <div className="flex items-center gap-2 mb-1">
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
                          d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span className="text-xs font-semibold text-[var(--accent-solid)]">
                        Maosh
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[var(--accent-solid)]">
                      {selectedJob.salaryFrom && selectedJob.salaryTo
                        ? `${Number(selectedJob.salaryFrom).toLocaleString()} – ${Number(selectedJob.salaryTo).toLocaleString()} ${selectedJob.currency || 'USD'}`
                        : selectedJob.salaryFrom
                          ? `${Number(selectedJob.salaryFrom).toLocaleString()}+ ${selectedJob.currency || 'USD'}`
                          : `${Number(selectedJob.salaryTo).toLocaleString()} gacha ${selectedJob.currency || 'USD'}`}
                    </p>
                  </div>
                )}

                {/* Description */}
                {selectedJob.description ? (
                  <div className="mb-4">
                    <p className="text-xs font-semibold text-[#6B7681] mb-1.5">
                      Tavsif
                    </p>
                    <p className="text-[13px] text-[#6B7681] leading-relaxed whitespace-pre-line">
                      {selectedJob.description}
                    </p>
                  </div>
                ) : null}

                {/* Requirements */}
                {selectedJob.requirements ? (
                  <div className="mb-4">
                    <p className="text-xs font-semibold text-[#6B7681] mb-1.5">
                      Talablar
                    </p>
                    <p className="text-[13px] text-[#6B7681] leading-relaxed whitespace-pre-line">
                      {selectedJob.requirements}
                    </p>
                  </div>
                ) : null}

                {!selectedJob.description &&
                  !selectedJob.requirements &&
                  !selectedJob.salaryFrom &&
                  !selectedJob.salaryTo && (
                    <div className="text-center py-6">
                      <div className="w-12 h-12 mx-auto mb-3 bg-[#F9FAFB] rounded-full flex items-center justify-center">
                        <svg
                          className="w-6 h-6 text-[#C8D0D7]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
                          />
                        </svg>
                      </div>
                      <p className="text-sm text-[#98A2AB]">
                        Tavsif hali qo&apos;shilmagan
                      </p>
                    </div>
                  )}
              </div>
              <div className="px-6 pb-6 pt-3">
                <button
                  onClick={handleSelectJob}
                  className="w-full py-3.5 bg-[var(--accent-solid)] text-white font-semibold rounded-xl hover:bg-[#09627E] transition-colors active:scale-[0.98] flex items-center justify-center gap-2 text-[15px]"
                >
                  Ushbu ishni tanlash
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
  if (step === 3) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-white to-[#F8FAFB] flex flex-col">
        <PageHeader step={3} />
        <main className="flex-1 px-4 pb-8 overflow-y-auto">
          <div className="max-w-md mx-auto animate-fade-in">
            <div className="mt-6 mb-5">
              <div className="bg-white rounded-xl px-4 py-3 border border-[#E7EBEE]">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[#EFFBFF] rounded-lg flex items-center justify-center text-[var(--accent-solid)] flex-shrink-0">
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
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] text-[#98A2AB] font-medium">
                      Tanlangan ish
                    </p>
                    <p className="font-semibold text-sm text-[#0C1014] truncate">
                      {jobs.find((j) => String(j.id) === formData.jobId)
                        ?.title || 'Tanlangan ish'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-lg shadow-black/5 border border-[#E7EBEE]/50 p-6 hover:shadow-xl transition-shadow">
              <form
                onSubmit={form3.handleSubmit(onStep3)}
                className="space-y-5"
              >
                <div className="p-4 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE]">
                  <label className="block text-sm font-medium text-[#3F4A54] mb-3">
                    Sudlanganmisiz? <span className="text-[var(--econ-negative)]">*</span>
                  </label>
                  <div className="flex gap-3">
                    <label
                      className={`flex-1 flex items-center justify-center py-3 rounded-xl border-2 cursor-pointer transition-colors font-medium ${
                        form3.watch('criminalRecord') === 'yoq'
                          ? 'border-[var(--accent-solid)] bg-[#EFFBFF] text-[var(--accent-solid)]'
                          : 'border-[#E7EBEE] bg-white text-[#3F4A54] hover:border-[var(--accent-solid)]/40'
                      }`}
                    >
                      <input
                        type="radio"
                        {...form3.register('criminalRecord')}
                        value="yoq"
                        className="sr-only"
                      />
                      Yo&apos;q
                    </label>
                    <label
                      className={`flex-1 flex items-center justify-center py-3 rounded-xl border-2 cursor-pointer transition-colors font-medium ${
                        form3.watch('criminalRecord') === 'ha'
                          ? 'border-[var(--accent-solid)] bg-[#EFFBFF] text-[var(--accent-solid)]'
                          : 'border-[#E7EBEE] bg-white text-[#3F4A54] hover:border-[var(--accent-solid)]/40'
                      }`}
                    >
                      <input
                        type="radio"
                        {...form3.register('criminalRecord')}
                        value="ha"
                        className="sr-only"
                      />
                      Ha
                    </label>
                  </div>
                  {form3.formState.errors.criminalRecord && (
                    <p className="text-[var(--econ-negative)] text-xs mt-2">
                      {form3.formState.errors.criminalRecord.message}
                    </p>
                  )}
                </div>
                {questionnairesLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="space-y-2">
                        <div className="h-4 w-3/4 bg-[#E7EBEE] rounded animate-pulse" />
                        <div className="h-12 w-full bg-[#E7EBEE] rounded-xl animate-pulse" />
                      </div>
                    ))}
                  </div>
                ) : questionnaires.length > 0 ? (
                  questionnaires.map((q, index) => (
                    <div key={q.id} className="space-y-2">
                      <label className="block text-sm font-medium text-[#3F4A54]">
                        <span className="flex items-start gap-2">
                          <span className="w-5 h-5 bg-[#EFFBFF] rounded text-[var(--accent-solid)] flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
                            {index + 1}
                          </span>
                          <span>
                            {q.question}
                            {q.isRequired && (
                              <span className="text-[var(--econ-negative)] ml-1">*</span>
                            )}
                          </span>
                        </span>
                      </label>

                      {(q.fieldType === 'text' || q.fieldType === 'number') && (
                        <input
                          type={q.fieldType === 'number' ? 'number' : 'text'}
                          {...form3.register(`answers.${q.id}`)}
                          placeholder="Javobingizni kiriting..."
                          className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow]"
                        />
                      )}

                      {q.fieldType === 'select' && (
                        <div className="relative">
                          <select
                            {...form3.register(`answers.${q.id}`)}
                            className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] transition-[border-color,box-shadow] appearance-none cursor-pointer"
                          >
                            <option value="">Tanlang...</option>
                            {(q.options || []).map((opt: string, i: number) => (
                              <option key={i} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
                            <svg
                              className="w-5 h-5 text-[#98A2AB]"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2}
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19 9l-7 7-7-7"
                              />
                            </svg>
                          </div>
                        </div>
                      )}

                      {q.fieldType === 'multiselect' && (
                        <div className="space-y-2">
                          {(q.options || []).map((opt: string, i: number) => {
                            const currentVal =
                              form3.watch(`answers.${q.id}`) || [];
                            const arr = Array.isArray(currentVal)
                              ? currentVal
                              : [];
                            const isChecked = arr.includes(opt);
                            return (
                              <label
                                key={i}
                                className={`flex items-center gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition-colors ${
                                  isChecked
                                    ? 'bg-[#EFFBFF] border-[var(--accent-solid)] shadow-sm'
                                    : 'bg-[#F9FAFB] border-[#E7EBEE] hover:border-[var(--accent-solid)]/50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  value={opt}
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const currentAnswers =
                                      form3.getValues(`answers.${q.id}`) || [];
                                    const a = Array.isArray(currentAnswers)
                                      ? currentAnswers
                                      : [];
                                    if (e.target.checked)
                                      form3.setValue(`answers.${q.id}`, [
                                        ...a,
                                        opt,
                                      ]);
                                    else
                                      form3.setValue(
                                        `answers.${q.id}`,
                                        a.filter((v: string) => v !== opt),
                                      );
                                  }}
                                  className="w-5 h-5 text-[var(--accent-solid)] border-[#C8D0D7] rounded focus:ring-[var(--accent-solid)]"
                                />
                                <span className="text-[#3F4A54] text-sm">
                                  {opt}
                                </span>
                              </label>
                            );
                          })}
                          {(() => {
                            const val = form3.watch(`answers.${q.id}`);
                            const count = Array.isArray(val) ? val.length : 0;
                            return count > 0 ? (
                              <p className="text-xs text-[var(--accent-solid)] font-medium pl-1">
                                {count} ta tanlangan
                              </p>
                            ) : null;
                          })()}
                        </div>
                      )}

                      {q.fieldType === 'date' && (
                        <input
                          type="date"
                          {...form3.register(`answers.${q.id}`)}
                          className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] transition-[border-color,box-shadow]"
                        />
                      )}

                      {q.fieldType === 'file' && (
                        <input
                          type="file"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file)
                              form3.setValue(`answers.${q.id}`, file.name);
                          }}
                          className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] transition-[border-color,box-shadow] file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[var(--accent-solid)] file:text-white file:font-medium file:cursor-pointer"
                        />
                      )}

                      {(!q.fieldType ||
                        ![
                          'text',
                          'number',
                          'select',
                          'multiselect',
                          'date',
                          'file',
                        ].includes(q.fieldType)) && (
                        <textarea
                          {...form3.register(`answers.${q.id}`)}
                          placeholder="Javobingizni kiriting..."
                          rows={3}
                          className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow] resize-none"
                        />
                      )}
                    </div>
                  ))
                ) : (
                  <div className="space-y-4">
                    <div className="text-center py-4">
                      <div className="w-14 h-14 mx-auto mb-3 bg-[#EFFBFF] rounded-full flex items-center justify-center">
                        <svg
                          className="w-7 h-7 text-[var(--accent-solid)]"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.5}
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                          />
                        </svg>
                      </div>
                      <p className="text-[#6B7681] text-sm">
                        Bu ish uchun maxsus savollar yo&apos;q
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#3F4A54] mb-2">
                        <span className="flex items-center gap-2">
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
                              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                          </svg>
                          Qo&apos;shimcha ma&apos;lumot (ixtiyoriy)
                        </span>
                      </label>
                      <textarea
                        {...form3.register('answers.additionalInfo')}
                        placeholder="O'zingiz haqingizda qo'shimcha ma'lumot yozing..."
                        rows={4}
                        className="w-full px-4 py-3 bg-[#F9FAFB] rounded-xl border border-[#E7EBEE] focus:border-[var(--accent-solid)] focus:ring-2 focus:ring-[var(--accent-solid)]/10 outline-none text-base text-[#0C1014] placeholder:text-[#98A2AB] transition-[border-color,box-shadow] resize-none"
                      />
                    </div>
                  </div>
                )}
                <div className="pt-4 border-t border-[#E7EBEE]">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <div className="pt-0.5">
                      <input
                        type="checkbox"
                        {...form3.register('agreeTerms')}
                        className="w-5 h-5 text-[var(--accent-solid)] border-[#C8D0D7] rounded focus:ring-[var(--accent-solid)]"
                      />
                    </div>
                    <span className="text-sm text-[#6B7681]">
                      Men{' '}
                      <a href="#" className="text-[var(--accent-solid)] underline">
                        foydalanish shartlari
                      </a>{' '}
                      va{' '}
                      <a href="#" className="text-[var(--accent-solid)] underline">
                        maxfiylik siyosati
                      </a>{' '}
                      bilan tanishdim va roziman
                    </span>
                  </label>
                  {form3.formState.errors.agreeTerms && (
                    <p className="text-[var(--econ-negative)] text-xs mt-1">
                      {form3.formState.errors.agreeTerms.message}
                    </p>
                  )}
                </div>
                {submitError && (
                  <ErrorBanner
                    message={submitError}
                    onDismiss={() => setSubmitError(null)}
                  />
                )}
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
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
                    className="flex-1 py-4 bg-gradient-to-r from-[var(--accent-solid)] to-[var(--accent-primary)] text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-[var(--accent-solid)]/25 transition active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <svg
                          className="w-5 h-5 animate-spin"
                          fill="none"
                          viewBox="0 0 24 24"
                        >
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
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
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </main>

        {showRejection && (
          <RejectionModal
            onClose={() => {
              setShowRejection(false);
              form3.setValue('criminalRecord', '');
            }}
          />
        )}
      </div>
    );
  }

  return null;
}
