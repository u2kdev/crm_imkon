'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from '@headlessui/react';
import { Phone, UserPlus, X, PhoneOff, Clock, CheckCircle } from 'lucide-react';
import { NewLeadModal } from './NewLeadModal';

function formatPhoneDisplay(phone: string): string {
  if (!phone) return '';
  const clean = phone.replace(/[^0-9]/g, '');
  if (clean.length === 12 && clean.startsWith('998')) {
    return `+${clean.slice(0, 3)} (${clean.slice(3, 5)}) ${clean.slice(5, 8)}-${clean.slice(8, 10)}-${clean.slice(10, 12)}`;
  }
  if (clean.length >= 9) {
    const d = clean.slice(-9);
    return `+998 (${d.slice(0, 2)}) ${d.slice(2, 5)}-${d.slice(5, 7)}-${d.slice(7, 9)}`;
  }
  return phone;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

interface PostCallLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (lead: any) => void;
  phoneNumber: string;
  callDuration: number;
}

export function PostCallLeadModal({
  isOpen,
  onClose,
  onCreated,
  phoneNumber,
  callDuration,
}: PostCallLeadModalProps) {
  const [showNewLeadModal, setShowNewLeadModal] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setShowNewLeadModal(false);
    }
  }, [isOpen]);

  const handleYes = () => {
    setShowNewLeadModal(true);
  };

  const handleLeadCreated = (lead: any) => {
    setShowNewLeadModal(false);
    onCreated(lead);
    onClose();
  };

  // If NewLeadModal is open, show it instead
  if (showNewLeadModal) {
    return (
      <NewLeadModal
        isOpen={true}
        onClose={() => {
          setShowNewLeadModal(false);
          onClose();
        }}
        onCreated={handleLeadCreated}
        initialPhone={phoneNumber}
      />
    );
  }

  return (
    <Dialog open={isOpen} onClose={onClose} className="relative z-[9999]">
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity data-[closed]:opacity-0"
      />
      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-4">
          <DialogPanel
            transition
            className="w-full max-w-sm transform overflow-hidden rounded-2xl shadow-2xl shadow-black/40 transition data-[closed]:scale-95 data-[closed]:opacity-0"
            style={{
              background: 'var(--bg-modal, var(--bg-card))',
              border: '1px solid var(--border-primary)',
            }}
          >
            <div className="relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-[var(--success)] via-[var(--accent-primary)] to-[var(--accent-primary)]" />
              <div className="relative px-6 pt-5 pb-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center shadow-lg ">
                    <UserPlus className="w-5 h-5 text-white" />
                  </div>
                  <DialogTitle
                    className="text-base font-bold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    Lead qo'shasizmi?
                  </DialogTitle>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="px-6 py-4">
              <div
                className="flex items-center gap-4 p-3.5 rounded-xl mb-5"
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-secondary)',
                }}
              >
                <div className="w-10 h-10 rounded-full bg-[var(--accent-muted)] flex items-center justify-center">
                  <Phone className="w-4.5 h-4.5 text-[var(--accent-primary)]" />
                </div>
                <div className="flex-1">
                  <p
                    className="text-sm font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {formatPhoneDisplay(phoneNumber)}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5">
                    {callDuration > 0 ? (
                      <span className="flex items-center gap-1 text-xs text-[var(--econ-positive)]">
                        <CheckCircle className="w-3 h-3" />
                        {formatDuration(callDuration)} suhbat
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                        <PhoneOff className="w-3 h-3" />
                        Javob berilmadi
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <p
                className="text-sm text-center mb-5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Ushbu raqamni yangi lead sifatida bazaga qo'shmoqchimisiz?
              </p>
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-medium bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition-colors"
                >
                  Yo'q, kerak emas
                </button>
                <button
                  onClick={handleYes}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[var(--success)] to-[var(--success)] hover:from-[var(--success)] hover:to-[var(--success)] shadow-lg  transition"
                >
                  <UserPlus className="w-4 h-4" />
                  Ha, qo'shish
                </button>
              </div>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}
