'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback, useRef } from 'react';
import { operatorApi } from '@/lib/api';
import { useAuthStore } from '@/store';
import { Bell, X, CheckCircle, Clock, AlertTriangle } from 'lucide-react';

interface Reminder {
  id: string;
  title: string;
  description?: string;
  reminderDate: string;
  isCompleted: boolean;
  leadId?: string;
}

/**
 * ReminderAlert — persistent red banner at top of screen
 * Shows when reminder time has arrived.
 * Re-appears every 10 minutes until completed/dismissed permanently.
 */
export function ReminderAlert() {
  const { user } = useAuthStore();
  const [dueReminders, setDueReminders] = useState<Reminder[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [completing, setCompleting] = useState<string | null>(null);
  const dismissTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  // Only show for operator role
  const isOperator = user?.role === 'operator';

  const fetchDueReminders = useCallback(async () => {
    if (!isOperator) return;
    try {
      const res = await operatorApi.getReminders();
      const all: Reminder[] = res.data || [];
      const now = new Date();
      // Filter: not completed and reminderDate <= now
      const due = all.filter(
        (r) => !r.isCompleted && new Date(r.reminderDate) <= now,
      );
      setDueReminders(due);
    } catch {
      // silent
    }
  }, [isOperator]);

  // Poll every 60 seconds
  useEffect(() => {
    if (!isOperator) return;
    fetchDueReminders();
    const interval = setInterval(fetchDueReminders, 60_000);
    return () => clearInterval(interval);
  }, [fetchDueReminders, isOperator]);

  // Complete a reminder
  const handleComplete = async (id: string) => {
    setCompleting(id);
    try {
      await operatorApi.completeReminder(id);
      setDueReminders((prev) => prev.filter((r) => r.id !== id));
      setDismissedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      // Clear any re-show timer
      const timer = dismissTimers.current.get(id);
      if (timer) {
        clearTimeout(timer);
        dismissTimers.current.delete(id);
      }
    } catch {
      toast.error("Eslatmani bajarish imkonsiz bo'ldi");
    } finally {
      setCompleting(null);
    }
  };

  // Dismiss temporarily — re-show after 10 minutes
  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => new Set(prev).add(id));

    // Clear any existing timer
    const existing = dismissTimers.current.get(id);
    if (existing) clearTimeout(existing);

    // Re-show after 10 minutes
    const timer = setTimeout(
      () => {
        setDismissedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        dismissTimers.current.delete(id);
      },
      10 * 60 * 1000,
    ); // 10 minutes

    dismissTimers.current.set(id, timer);
  };

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      dismissTimers.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  // Only show reminders that are not dismissed
  const visibleReminders = dueReminders.filter((r) => !dismissedIds.has(r.id));

  if (!isOperator || visibleReminders.length === 0) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] lg:pl-[72px]">
      {visibleReminders.map((reminder) => {
        const reminderTime = new Date(reminder.reminderDate);
        const now = new Date();
        const minutesAgo = Math.floor(
          (now.getTime() - reminderTime.getTime()) / 60000,
        );
        const timeAgoStr =
          minutesAgo < 1
            ? 'hozir'
            : minutesAgo < 60
              ? `${minutesAgo} daqiqa oldin`
              : `${Math.floor(minutesAgo / 60)} soat oldin`;

        return (
          <div
            key={reminder.id}
            className="bg-[var(--error-soft)] text-white px-4 py-3 shadow-lg animate-in slide-in-from-top duration-300"
          >
            <div className="max-w-[1600px] mx-auto flex items-center gap-3">
              <div className="flex-shrink-0 relative">
                <Bell className="w-5 h-5 animate-bounce" />
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[var(--warning-soft)] rounded-full animate-ping" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span className="font-bold text-sm">ESLATMA:</span>
                  <span className="font-semibold text-sm truncate">
                    {reminder.title}
                  </span>
                </div>
                {reminder.description && (
                  <p className="text-xs text-[var(--econ-negative)] mt-0.5 truncate">
                    {reminder.description}
                  </p>
                )}
                <div className="flex items-center gap-1 text-xs text-[var(--econ-negative)] mt-0.5">
                  <Clock className="w-3 h-3" />
                  <span>{timeAgoStr}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => handleComplete(reminder.id)}
                  disabled={completing === reminder.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 disabled:opacity-60 rounded-lg text-xs font-semibold transition backdrop-blur-sm"
                >
                  {completing === reminder.id ? (
                    <span className="w-3.5 h-3.5 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                  ) : (
                    <CheckCircle className="w-3.5 h-3.5" />
                  )}
                  Bajarildi
                </button>
                <button
                  onClick={() => handleDismiss(reminder.id)}
                  className="p-1.5 hover:bg-white/20 rounded-lg transition"
                  title="10 daqiqadan keyin yana ko'rinadi"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
