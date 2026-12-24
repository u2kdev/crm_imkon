'use client';

import { useEffect } from 'react';

interface RejectionModalProps {
  onClose: () => void;
}

export default function RejectionModal({ onClose }: RejectionModalProps) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 max-w-sm w-full bg-white rounded-2xl shadow-xl p-6 text-center animate-scale-in">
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
              d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
            />
          </svg>
        </div>
        <h3 className="text-lg font-semibold text-[#0C1014] mb-2">
          Ariza qabul qilinmadi
        </h3>
        <p className="text-sm text-[#6B7681] leading-relaxed mb-6">
          Afsuski, sudlanganlik yozuvi mavjud bo&apos;lgan shaxslar uchun ariza
          qabul qilish imkoniyati yo&apos;q.
        </p>
        <button
          onClick={onClose}
          className="w-full py-3.5 bg-[var(--accent-solid)] text-white text-sm font-semibold rounded-xl active:scale-[0.98] transition-transform"
        >
          Tushundim
        </button>
      </div>
    </div>
  );
}
