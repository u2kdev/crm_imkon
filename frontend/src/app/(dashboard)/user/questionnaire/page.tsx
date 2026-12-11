'use client';

import { useEffect, useState, useCallback } from 'react';
import { userApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import {
  ClipboardList,
  Check,
  AlertCircle,
  ChevronRight,
  Calendar,
  Save,
  CheckCircle,
  Clock,
  ArrowLeft,
  Loader2,
} from 'lucide-react';

interface Question {
  id: string;
  text: string;
  type: 'text' | 'number' | 'select' | 'checkbox' | 'date';
  options?: string[];
  required: boolean;
  answer?: string | boolean;
}

interface Questionnaire {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
  status: 'pending' | 'completed' | 'expired';
  dueDate?: string;
  completedAt?: string;
}

export default function UserQuestionnairePage() {
  const [isLoading, setIsLoading] = useState(true);
  const [questionnaires, setQuestionnaires] = useState<Questionnaire[]>([]);
  const [activeQuestionnaire, setActiveQuestionnaire] =
    useState<Questionnaire | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchQuestionnaires = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await userApi.getQuestionnaires();
      setQuestionnaires(res.data || []);
    } catch (err) {
      console.error('Questionnaires yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQuestionnaires();
  }, [fetchQuestionnaires]);

  const openQuestionnaire = (q: Questionnaire) => {
    setActiveQuestionnaire(q);
    const existingAnswers: Record<string, string | boolean> = {};
    q.questions.forEach((question) => {
      if (question.answer !== undefined) {
        existingAnswers[question.id] = question.answer;
      }
    });
    setAnswers(existingAnswers);
    setError('');
  };

  const handleSubmit = async () => {
    if (!activeQuestionnaire) return;

    const missingRequired = activeQuestionnaire.questions.filter(
      (q) => q.required && !answers[q.id] && answers[q.id] !== false,
    );

    if (missingRequired.length > 0) {
      setError(`${missingRequired.length} ta majburiy savol javobsiz qoldi`);
      return;
    }

    setIsSaving(true);
    setError('');

    try {
      await userApi.submitQuestionnaire(activeQuestionnaire.id, {
        answers: Object.entries(answers).map(([questionId, answer]) => ({
          questionId,
          answer,
        })),
      });
      setActiveQuestionnaire(null);
      setAnswers({});
      fetchQuestionnaires();
    } catch (err: any) {
      console.error('Submit xatolik:', err);
      setError(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSaving(false);
    }
  };

  const pendingCount = questionnaires.filter(
    (q) => q.status === 'pending',
  ).length;
  const completedCount = questionnaires.filter(
    (q) => q.status === 'completed',
  ).length;

  const statusLabel = (s: string) =>
    s === 'completed'
      ? 'Bajarilgan'
      : s === 'expired'
        ? "Muddati o'tgan"
        : 'Kutilmoqda';

  const statusColor = (s: string) =>
    s === 'completed' ? '#22c55e' : s === 'expired' ? '#ef4444' : '#f59e0b';

  const renderQuestion = (question: Question, index: number) => {
    const value = answers[question.id];

    return (
      <div
        key={question.id}
        style={{
          padding: '12px',
          background: 'var(--bg-surface)',
          borderRadius: 10,
          border: '1px solid var(--border-primary)',
        }}
      >
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: 'var(--text-primary)',
              color: 'var(--bg-card)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 13,
              fontWeight: 600,
              flexShrink: 0,
            }}
          >
            {index + 1}
          </span>
          <div style={{ flex: 1 }}>
            <p
              style={{
                fontWeight: 500,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {question.text}
              {question.required && (
                <span style={{ color: '#ef4444', marginLeft: 4 }}>*</span>
              )}
            </p>

            <div style={{ marginTop: 12 }}>
              {(question.type === 'text' || question.type === 'number') && (
                <input
                  type={question.type}
                  value={(value as string) || ''}
                  onChange={(e) =>
                    setAnswers({ ...answers, [question.id]: e.target.value })
                  }
                  placeholder={
                    question.type === 'number'
                      ? 'Raqam kiriting'
                      : 'Javobingizni yozing'
                  }
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--border-primary)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
              )}

              {question.type === 'date' && (
                <input
                  type="date"
                  value={(value as string) || ''}
                  onChange={(e) =>
                    setAnswers({ ...answers, [question.id]: e.target.value })
                  }
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--border-primary)',
                    background: 'var(--bg-card)',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    outline: 'none',
                  }}
                />
              )}

              {question.type === 'select' && question.options && (
                <div
                  style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                >
                  {question.options.map((option) => {
                    const selected = value === option;
                    return (
                      <button
                        key={option}
                        onClick={() =>
                          setAnswers({ ...answers, [question.id]: option })
                        }
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: 8,
                          border: `1.5px solid ${selected ? 'var(--text-primary)' : 'var(--border-primary)'}`,
                          background: selected
                            ? 'var(--bg-surface)'
                            : 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          textAlign: 'left',
                          cursor: 'pointer',
                          fontWeight: selected ? 500 : 400,
                          fontSize: 14,
                          transition: 'all .15s',
                        }}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              )}

              {question.type === 'checkbox' && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      border: `1.5px solid ${value ? 'var(--text-primary)' : 'var(--border-primary)'}`,
                      background: value ? 'var(--text-primary)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all .15s',
                    }}
                  >
                    {value && <Check size={14} color="var(--bg-card)" />}
                  </span>
                  <input
                    type="checkbox"
                    checked={!!value}
                    onChange={(e) =>
                      setAnswers({
                        ...answers,
                        [question.id]: e.target.checked,
                      })
                    }
                    style={{ display: 'none' }}
                  />
                  <span style={{ color: 'var(--text-primary)', fontSize: 14 }}>
                    Ha
                  </span>
                </label>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };
  if (isLoading) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 300,
          color: 'var(--text-muted)',
        }}
      >
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    );
  }

  if (activeQuestionnaire) {
    const totalQ = activeQuestionnaire.questions.length;
    const answeredQ = activeQuestionnaire.questions.filter(
      (q) => answers[q.id] !== undefined && answers[q.id] !== '',
    ).length;

    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '0 2px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 20,
          }}
        >
          <button
            onClick={() => {
              setActiveQuestionnaire(null);
              setAnswers({});
            }}
            aria-label="Ortga qaytish"
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              border: '1px solid var(--border-primary)',
              background: 'var(--bg-card)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'var(--text-muted)',
            }}
          >
            <ArrowLeft size={18} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2
              style={{
                fontSize: 16,
                fontWeight: 600,
                color: 'var(--text-primary)',
                margin: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {activeQuestionnaire.title}
            </h2>
            {activeQuestionnaire.description && (
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-muted)',
                  margin: '4px 0 0',
                }}
              >
                {activeQuestionnaire.description}
              </p>
            )}
          </div>
        </div>
        <div
          style={{
            padding: '12px 14px',
            background: 'var(--bg-card)',
            borderRadius: 10,
            border: '1px solid var(--border-primary)',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span
            style={{
              fontSize: 13,
              color: 'var(--text-muted)',
              whiteSpace: 'nowrap',
            }}
          >
            {answeredQ}/{totalQ} javob
          </span>
          <div
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              background: 'var(--border-primary)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${totalQ > 0 ? (answeredQ / totalQ) * 100 : 0}%`,
                background: 'var(--text-primary)',
                borderRadius: 3,
                transition: 'width .3s',
              }}
            />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {activeQuestionnaire.questions.map((question, index) =>
            renderQuestion(question, index),
          )}
        </div>
        {error && (
          <div
            style={{
              marginTop: 16,
              padding: '10px 14px',
              borderRadius: 8,
              border: '1px solid rgba(239,68,68,.3)',
              background: 'rgba(239,68,68,.06)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              color: '#ef4444',
              fontSize: 13,
            }}
          >
            <AlertCircle size={16} />
            {error}
          </div>
        )}
        <div
          style={{
            display: 'flex',
            gap: 10,
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid var(--border-primary)',
          }}
        >
          <button
            onClick={() => {
              setActiveQuestionnaire(null);
              setAnswers({});
            }}
            style={{
              flex: 1,
              padding: '11px 0',
              borderRadius: 8,
              border: '1px solid var(--border-primary)',
              background: 'var(--bg-card)',
              color: 'var(--text-muted)',
              fontWeight: 500,
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            Bekor qilish
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSaving}
            style={{
              flex: 1,
              padding: '11px 0',
              borderRadius: 8,
              border: 'none',
              background: 'var(--text-primary)',
              color: 'var(--bg-card)',
              fontWeight: 500,
              fontSize: 14,
              cursor: isSaving ? 'not-allowed' : 'pointer',
              opacity: isSaving ? 0.6 : 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
            }}
          >
            {isSaving ? (
              <Loader2
                size={16}
                style={{ animation: 'spin 1s linear infinite' }}
              />
            ) : (
              <Save size={16} />
            )}
            {isSaving ? 'Saqlanmoqda...' : 'Saqlash'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '0 2px' }}>
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] mb-4"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-violet-500/[0.04] to-purple-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-purple-500/[0.03] to-violet-500/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3 sm:gap-3.5">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20 ring-2 ring-violet-500/10 flex-shrink-0">
              <ClipboardList className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                So'rovnomalar
              </h1>
              <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                Kerakli so'rovnomalarni to'ldiring
              </p>
            </div>
          </div>
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            padding: '12px 14px',
            background: 'var(--bg-card)',
            borderRadius: 10,
            border: '1px solid var(--border-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Clock size={18} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {pendingCount}
            </p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
              Kutilmoqda
            </p>
          </div>
        </div>
        <div
          style={{
            padding: '12px 14px',
            background: 'var(--bg-card)',
            borderRadius: 10,
            border: '1px solid var(--border-primary)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <CheckCircle size={18} style={{ color: '#22c55e', flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <p
              style={{
                fontSize: 20,
                fontWeight: 700,
                color: 'var(--text-primary)',
                margin: 0,
              }}
            >
              {completedCount}
            </p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', margin: 0 }}>
              Bajarilgan
            </p>
          </div>
        </div>
      </div>
      <div
        style={{
          background: 'var(--bg-card)',
          borderRadius: 10,
          border: '1px solid var(--border-primary)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid var(--border-primary)',
          }}
        >
          <h3
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--text-primary)',
              margin: 0,
            }}
          >
            Barcha so'rovnomalar
          </h3>
        </div>

        {questionnaires.length === 0 ? (
          <div
            style={{
              padding: '48px 0',
              textAlign: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <ClipboardList
              size={40}
              style={{ margin: '0 auto 12px', opacity: 0.4 }}
            />
            <p style={{ margin: 0, fontSize: 14 }}>
              Hozircha so'rovnomalar yo'q
            </p>
          </div>
        ) : (
          <div>
            {questionnaires.map((q, idx) => (
              <button
                key={q.id}
                onClick={() => q.status === 'pending' && openQuestionnaire(q)}
                disabled={q.status !== 'pending'}
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  background: 'transparent',
                  border: 'none',
                  borderBottom:
                    idx < questionnaires.length - 1
                      ? '1px solid var(--border-primary)'
                      : 'none',
                  textAlign: 'left',
                  cursor: q.status === 'pending' ? 'pointer' : 'default',
                  opacity: q.status !== 'pending' ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  transition: 'background .15s',
                }}
                onMouseEnter={(e) => {
                  if (q.status === 'pending')
                    e.currentTarget.style.background = 'var(--bg-surface)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <ClipboardList
                    size={18}
                    style={{ color: statusColor(q.status), flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <p
                      style={{
                        fontWeight: 500,
                        fontSize: 13,
                        color: 'var(--text-primary)',
                        margin: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {q.title}
                    </p>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        fontSize: 12,
                        color: 'var(--text-muted)',
                        marginTop: 3,
                      }}
                    >
                      <span>{q.questions.length} ta savol</span>
                      {q.dueDate && (
                        <>
                          <span>·</span>
                          <span
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Calendar size={11} />
                            {formatDate(q.dueDate)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 500,
                      padding: '3px 10px',
                      borderRadius: 20,
                      background: `${statusColor(q.status)}15`,
                      color: statusColor(q.status),
                    }}
                  >
                    {statusLabel(q.status)}
                  </span>
                  {q.status === 'pending' && (
                    <ChevronRight
                      size={16}
                      style={{ color: 'var(--text-muted)' }}
                    />
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
