'use client';

import { useState, useEffect, useRef } from 'react';
import { MONTH_NAMES, WEEKDAYS } from '../_lib/formatters';

interface MiniCalendarProps {
  onSelect: (d: number, m: number, y: number) => void;
  onClose: () => void;
  selectedDate?: { day: number; month: number; year: number };
}

export default function MiniCalendar({
  onSelect,
  onClose,
  selectedDate,
}: MiniCalendarProps) {
  const currentYear = new Date().getFullYear();
  const maxYear = currentYear - 14;
  const minYear = 1950;

  const [viewMonth, setViewMonth] = useState(selectedDate?.month ?? 1);
  const [viewYear, setViewYear] = useState(selectedDate?.year ?? 1995);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);
  const yearListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    if (showYearPicker && yearListRef.current) {
      const idx = viewYear - minYear;
      yearListRef.current.scrollTop = Math.max(0, idx * 44 - 88);
    }
  }, [showYearPicker, viewYear]);

  const getDaysInMonth = (m: number, y: number) => new Date(y, m, 0).getDate();
  const getFirstDayOfWeek = (m: number, y: number) => {
    const d = new Date(y, m - 1, 1).getDay();
    return d === 0 ? 6 : d - 1;
  };

  const daysInMonth = getDaysInMonth(viewMonth, viewYear);
  const firstDay = getFirstDayOfWeek(viewMonth, viewYear);

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => Math.max(minYear, y - 1));
    } else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => Math.min(maxYear, y + 1));
    } else setViewMonth((m) => m + 1);
  };

  const isSelected = (day: number) =>
    selectedDate &&
    selectedDate.day === day &&
    selectedDate.month === viewMonth &&
    selectedDate.year === viewYear;

  const years = Array.from(
    { length: maxYear - minYear + 1 },
    (_, i) => minYear + i,
  );

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      onClick={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
      <div className="relative z-10 w-full max-w-[340px] mx-4 mb-4 sm:mb-0 bg-white rounded-2xl shadow-2xl overflow-hidden animate-slide-up">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#E7EBEE]">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Oldingi oy"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#F3F5F6] active:bg-[#E7EBEE] transition-colors"
          >
            <svg
              className="w-4 h-4 text-[#3F4A54]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 19.5L8.25 12l7.5-7.5"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setShowYearPicker(!showYearPicker)}
            className="text-sm font-semibold text-[#0C1014] hover:text-[var(--accent-solid)] transition-colors px-2 py-1 rounded-lg hover:bg-[#F2FBFE]"
          >
            {MONTH_NAMES[viewMonth - 1]} {viewYear}
          </button>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Keyingi oy"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-[#F3F5F6] active:bg-[#E7EBEE] transition-colors"
          >
            <svg
              className="w-4 h-4 text-[#3F4A54]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.25 4.5l7.5 7.5-7.5 7.5"
              />
            </svg>
          </button>
        </div>

        {showYearPicker ? (
          <div
            ref={yearListRef}
            className="h-[280px] overflow-y-auto p-3 grid grid-cols-4 gap-1.5 content-start"
          >
            {years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => {
                  setViewYear(y);
                  setShowYearPicker(false);
                }}
                className={`py-2.5 rounded-lg text-xs font-medium transition-colors ${
                  y === viewYear
                    ? 'bg-[var(--accent-solid)] text-white shadow-sm'
                    : 'text-[#3F4A54] hover:bg-[#F2FBFE] active:bg-[#D6F5FD]'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        ) : (
          <div className="p-3">
            <div className="grid grid-cols-7 mb-1">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[10px] font-semibold text-[#98A2AB] uppercase py-1"
                >
                  {wd}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-0.5">
              {Array.from({ length: firstDay }).map((_, i) => (
                <div key={`e-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => i + 1).map(
                (day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => onSelect(day, viewMonth, viewYear)}
                    className={`h-10 w-10 mx-auto rounded-lg text-xs font-medium transition-colors ${
                      isSelected(day)
                        ? 'bg-[var(--accent-solid)] text-white shadow-sm'
                        : 'text-[#3F4A54] hover:bg-[#F2FBFE] active:bg-[#D6F5FD]'
                    }`}
                  >
                    {day}
                  </button>
                ),
              )}
            </div>
          </div>
        )}

        <div className="px-4 pb-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 text-xs font-medium text-[#6B7681] hover:text-[#0C1014] bg-[#F9FAFB] hover:bg-[#F3F5F6] rounded-xl transition-colors border border-[#E7EBEE]"
          >
            Yopish
          </button>
        </div>
      </div>
    </div>
  );
}
