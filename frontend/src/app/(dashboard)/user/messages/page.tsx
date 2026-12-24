'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { LoadingSpinner } from '@/components/ui';
import { userApi, getFileUrl } from '@/lib/api';
import {
  MessageSquare,
  Send,
  CheckCheck,
  Check,
  Paperclip,
  X,
  Download,
  Shield,
  ArrowDown,
  File,
} from 'lucide-react';
import { useSocket } from '@/contexts/SocketContext';
import toast from 'react-hot-toast';

interface Message {
  id: string;
  senderType: 'user' | 'admin';
  senderId?: string;
  message: string;
  attachmentUrl?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

function groupMessagesByDate(messages: Message[]) {
  const groups: { date: string; messages: Message[] }[] = [];
  let currentDate = '';
  messages.forEach((msg) => {
    const msgDate = new Date(msg.createdAt).toLocaleDateString('uz-UZ', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    if (msgDate !== currentDate) {
      currentDate = msgDate;
      groups.push({ date: msgDate, messages: [msg] });
    } else {
      groups[groups.length - 1].messages.push(msg);
    }
  });
  return groups;
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isImageUrl(url: string) {
  return /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
}

function normalizeMessagesPayload(payload: unknown): {
  data: Message[];
  hasMore: boolean;
  nextCursor: string | null;
} {
  if (Array.isArray(payload)) {
    return { data: payload as Message[], hasMore: false, nextCursor: null };
  }
  const p = (payload || {}) as {
    data?: Message[];
    hasMore?: boolean;
    nextCursor?: string | null;
  };
  return {
    data: Array.isArray(p.data) ? p.data : [],
    hasMore: !!p.hasMore,
    nextCursor: p.nextCursor ?? null,
  };
}

export default function UserMessagesPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [adminId, setAdminId] = useState<string | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [attachFile, setAttachFile] = useState<File | null>(null);
  const [attachPreview, setAttachPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { socket, isConnected } = useSocket();

  const scrollToBottom = (smooth = true) => {
    const container = messagesContainerRef.current;
    if (container) {
      if (smooth) {
        container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
      } else {
        container.scrollTop = container.scrollHeight;
      }
    }
  };

  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;
    const diff =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    setShowScrollBtn(diff > 200);
  };

  // WebSocket (uses shared SocketContext)
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewMessage = (message: Message) => {
      if (message.senderType === 'admin') {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [
            ...prev,
            { ...message, isRead: true, readAt: new Date().toISOString() },
          ];
        });
        // User chatda turgan — ovoz chiqarmaymiz, avtomatik o'qilgan qilamiz
        userApi.markMessageRead(message.id).catch(() => {});
        // Admin ga WebSocket orqali read receipt yuboramiz (ikkita galochka)
        if (message.senderId) {
          socket.emit('message-read', {
            messageId: message.id,
            targetUserId: message.senderId,
          });
        }
      }
    };

    const handleUserTyping = (data: { userId: string; isTyping: boolean }) => {
      setIsTyping(data.isTyping);
    };

    const handleMessageRead = (data: { messageId: string }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === data.messageId
            ? { ...m, isRead: true, readAt: new Date().toISOString() }
            : m,
        ),
      );
    };

    socket.on('new-message', handleNewMessage);
    socket.on('user-typing', handleUserTyping);
    socket.on('message-read', handleMessageRead);

    return () => {
      socket.off('new-message', handleNewMessage);
      socket.off('user-typing', handleUserTyping);
      socket.off('message-read', handleMessageRead);
    };
  }, [socket, isConnected]);

  const fetchMessages = useCallback(async (mode: 'initial' | 'poll' = 'initial') => {
    try {
      const res = await userApi.getMessages({ limit: 50 });
      const payload = normalizeMessagesPayload(res.data);
      const data = payload.data;
      setMessages((prev) => {
        if (mode === 'initial' || prev.length === 0) return data;
        // Polling: keep older pages already loaded, refresh the latest window.
        const latestIds = new Set(data.map((m) => m.id));
        const older = prev.filter((m) => !latestIds.has(m.id));
        return [...older, ...data];
      });
      if (mode === 'initial') {
        setHasMore(payload.hasMore);
        setNextCursor(payload.nextCursor);
      }
      const adminMsg = [...data]
        .reverse()
        .find((m: Message) => m.senderType === 'admin' && m.senderId);
      if (adminMsg) setAdminId(adminMsg.senderId!);
    } catch (err) {
      console.error('Xabarlarni yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMessages('initial');
  }, [fetchMessages]);

  const handleLoadMore = async () => {
    if (!hasMore || !nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    const container = messagesContainerRef.current;
    const prevHeight = container?.scrollHeight ?? 0;
    const prevTop = container?.scrollTop ?? 0;
    try {
      const res = await userApi.getMessages({ before: nextCursor, limit: 50 });
      const payload = normalizeMessagesPayload(res.data);
      setMessages((prev) => {
        const existing = new Set(prev.map((m) => m.id));
        const older = payload.data.filter((m) => !existing.has(m.id));
        return [...older, ...prev];
      });
      setHasMore(payload.hasMore);
      setNextCursor(payload.nextCursor);
      if (container) {
        requestAnimationFrame(() => {
          const el = messagesContainerRef.current;
          if (el) el.scrollTop = prevTop + (el.scrollHeight - prevHeight);
        });
      }
    } catch (err) {
      console.error('Eski xabarlarni yuklashda xatolik:', err);
      toast.error("Eski xabarlarni yuklab bo'lmadi");
    } finally {
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    // Scroll faqat pastga yaqin bo'lganda yoki yangi xabarda
    const container = messagesContainerRef.current;
    if (container) {
      const diff =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      if (diff < 300) {
        scrollToBottom(false);
      }
    } else {
      scrollToBottom(false);
    }
  }, [messages]);

  useEffect(() => {
    const interval = setInterval(() => fetchMessages('poll'), 30000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Fayl hajmi 10MB dan oshmasligi kerak');
      return;
    }
    setAttachFile(file);
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => setAttachPreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setAttachPreview(null);
    }
    if (e.target) e.target.value = '';
  };

  const removeAttachment = () => {
    setAttachFile(null);
    setAttachPreview(null);
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() && !attachFile) return;
    setIsSending(true);
    try {
      let attachmentUrl: string | undefined;
      if (attachFile) {
        setIsUploading(true);
        const formData = new FormData();
        formData.append('file', attachFile);
        const uploadRes = await userApi.uploadChatFile(formData);
        attachmentUrl = uploadRes.data.url;
        setIsUploading(false);
      }
      const res = await userApi.sendMessage({
        message: newMessage.trim() || (attachFile ? '📎 Fayl' : ''),
        attachmentUrl,
      });
      setMessages((prev) => [...prev, res.data]);
      setNewMessage('');
      setAttachFile(null);
      setAttachPreview(null);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    } catch (err) {
      console.error('Xabar yuborishda xatolik:', err);
      toast.error("Xabar yuborilmadi. Qayta urinib ko'ring.");
      setIsUploading(false);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewMessage(e.target.value);
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';

    if (socket && adminId) {
      socket.emit('typing', {
        targetUserId: adminId,
        isTyping: true,
      });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket?.emit('typing', {
          targetUserId: adminId,
          isTyping: false,
        });
      }, 2000);
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await userApi.markMessageRead(id);
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, isRead: true } : m)),
      );
    } catch {}
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const messageGroups = groupMessagesByDate(messages);

  return (
    <div
      className="max-w-3xl mx-auto flex flex-col"
      style={{ height: 'calc(100dvh - 7rem)' }}
    >
      <div
        className="relative overflow-hidden rounded-t-2xl border border-[var(--border-primary)] border-b-0 flex-shrink-0"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="relative px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center shadow-lg  flex-shrink-0">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-none">
                Admin Support
              </h1>
              <div className="flex items-center gap-1.5 mt-1">
                {isTyping ? (
                  <span className="text-xs text-[var(--accent-primary)] font-medium animate-pulse">
                    yozmoqda...
                  </span>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-[var(--success-soft)] flex-shrink-0" />
                    <span className="text-[11px] text-[var(--text-dim)] font-medium">
                      Xabar yozing
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto border-x border-[var(--border-primary)] px-3 py-3 sm:px-4 scrollbar-thin relative"
        style={{
          background: 'var(--bg-surface)',
          backgroundImage:
            'radial-gradient(circle at 20% 50%, rgba(34,196,238,0.02) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(47,174,110,0.02) 0%, transparent 50%)',
        }}
      >
        {hasMore && messages.length > 0 && (
          <div className="flex justify-center mb-2">
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={isLoadingMore}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-primary)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] disabled:opacity-60"
              style={{ background: 'var(--bg-card)' }}
            >
              {isLoadingMore ? (
                <span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" />
              ) : (
                <ArrowDown className="h-3 w-3 rotate-180" />
              )}
              {isLoadingMore ? 'Yuklanmoqda...' : 'Eski xabarlarni yuklash'}
            </button>
          </div>
        )}
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--success)] flex items-center justify-center mb-4">
              <MessageSquare className="h-7 w-7 text-[var(--text-dim)]" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-muted)]">
              Suhbatni boshlang
            </p>
            <p className="text-xs text-[var(--text-dim)] mt-1 max-w-[200px]">
              Adminga savolingizni yozing, tez orada javob olasiz
            </p>
          </div>
        ) : (
          messageGroups.map((group) => (
            <div key={group.date}>
              <div className="flex items-center justify-center my-3">
                <span
                  className="px-3 py-0.5 rounded-full text-[10px] font-medium"
                  style={{
                    background: 'var(--bg-card)',
                    color: 'var(--text-dim)',
                    border: '1px solid var(--border-primary)',
                  }}
                >
                  {group.date}
                </span>
              </div>

              {group.messages.map((msg, idx) => {
                const isUser = msg.senderType === 'user';
                const isConsecutive =
                  idx > 0 &&
                  group.messages[idx - 1].senderType === msg.senderType;
                const hasImage =
                  msg.attachmentUrl && isImageUrl(msg.attachmentUrl);
                const hasFile =
                  msg.attachmentUrl && !isImageUrl(msg.attachmentUrl);

                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'} ${isConsecutive ? 'mt-0.5' : 'mt-2.5'}`}
                    onClick={() => {
                      if (!isUser && !msg.isRead) markAsRead(msg.id);
                    }}
                  >
                    <div className="relative max-w-[85%] sm:max-w-[75%]">
                      <div
                        className={`relative rounded-2xl overflow-hidden ${
                          isUser
                            ? `${isConsecutive ? 'rounded-tr-md' : ''} rounded-br-md`
                            : `${isConsecutive ? 'rounded-tl-md' : ''} rounded-bl-md`
                        }`}
                        style={
                          isUser
                            ? {
                                background:
                                  'linear-gradient(135deg, var(--accent-primary), var(--accent-primary))',
                              }
                            : {
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-primary)',
                              }
                        }
                      >
                        {hasImage && (
                          <div
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewImage(getFileUrl(msg.attachmentUrl));
                            }}
                          >
                            <img
                              src={getFileUrl(msg.attachmentUrl)}
                              alt="Rasm"
                              className="max-w-full max-h-[280px] object-cover"
                              loading="lazy"
                            />
                          </div>
                        )}

                        <div
                          className={`px-3 py-2 ${hasImage ? 'pt-1.5' : ''}`}
                        >
                          {!isConsecutive && !isUser && (
                            <p className="text-[10px] font-bold text-[var(--econ-positive)] mb-0.5">
                              Admin
                            </p>
                          )}

                          {msg.message && msg.message !== '📎 Fayl' && (
                            <p
                              className={`text-[13px] sm:text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                isUser
                                  ? 'text-white'
                                  : 'text-[var(--text-primary)]'
                              }`}
                            >
                              {msg.message}
                            </p>
                          )}

                          {hasFile && (
                            <a
                              href={getFileUrl(msg.attachmentUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`flex items-center gap-2 mt-1 p-2 rounded-lg transition-colors ${
                                isUser
                                  ? 'bg-white/10 hover:bg-white/20'
                                  : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                              }`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div
                                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                  isUser ? 'bg-white/20' : 'bg-[var(--accent-muted)]'
                                }`}
                              >
                                <File
                                  className={`h-4 w-4 ${
                                    isUser ? 'text-white' : 'text-[var(--accent-primary)]'
                                  }`}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-xs font-medium truncate ${
                                    isUser
                                      ? 'text-white'
                                      : 'text-[var(--text-primary)]'
                                  }`}
                                >
                                  Ilova fayl
                                </p>
                                <p
                                  className={`text-[10px] ${
                                    isUser
                                      ? 'text-[var(--accent-primary)]'
                                      : 'text-[var(--text-dim)]'
                                  }`}
                                >
                                  Yuklab olish
                                </p>
                              </div>
                              <Download
                                className={`h-3.5 w-3.5 flex-shrink-0 ${
                                  isUser
                                    ? 'text-[var(--accent-primary)]'
                                    : 'text-[var(--text-dim)]'
                                }`}
                              />
                            </a>
                          )}

                          <div
                            className={`flex items-center gap-1 mt-0.5 ${
                              isUser ? 'justify-end' : ''
                            }`}
                          >
                            <span
                              className={`text-[10px] ${
                                isUser
                                  ? 'text-[var(--accent-primary)]'
                                  : 'text-[var(--text-dim)]'
                              }`}
                            >
                              {formatTime(msg.createdAt)}
                            </span>
                            {isUser &&
                              (msg.isRead ? (
                                <CheckCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                              ) : (
                                <Check className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                              ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}

        {isTyping && (
          <div className="flex justify-start mt-2">
            <div
              className="rounded-2xl rounded-bl-md px-4 py-2.5 flex items-center gap-1.5"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-primary)',
              }}
            >
              <span className="text-[10px] text-[var(--econ-positive)] font-bold mr-1">
                Admin
              </span>
              <span
                className="w-1.5 h-1.5 rounded-full bg-[var(--text-dim)] animate-bounce"
                style={{ animationDelay: '0ms' }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full bg-[var(--text-dim)] animate-bounce"
                style={{ animationDelay: '150ms' }}
              />
              <span
                className="w-1.5 h-1.5 rounded-full bg-[var(--text-dim)] animate-bounce"
                style={{ animationDelay: '300ms' }}
              />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />

        {showScrollBtn && (
          <button
            onClick={() => scrollToBottom()}
            className="sticky bottom-2 left-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-lg flex items-center justify-center hover:bg-[var(--bg-surface)] transition-colors z-10"
            aria-label="Pastga tushish"
          >
            <ArrowDown className="h-4 w-4 text-[var(--text-muted)]" />
          </button>
        )}
      </div>
      {attachFile && (
        <div
          className="border-x border-[var(--border-primary)] px-3 py-2 flex items-center gap-2"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex-1 flex items-center gap-2 min-w-0">
            {attachPreview ? (
              <img
                src={attachPreview}
                alt="Preview"
                className="w-12 h-12 rounded-lg object-cover border border-[var(--border-primary)]"
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center border border-[var(--border-primary)]">
                <File className="h-5 w-5 text-[var(--accent-primary)]" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                {attachFile.name}
              </p>
              <p className="text-[10px] text-[var(--text-dim)]">
                {(attachFile.size / 1024).toFixed(0)} KB
              </p>
            </div>
          </div>
          <button
            onClick={removeAttachment}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
            aria-label="Ilovani olib tashlash"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      <div
        className="rounded-b-2xl border border-[var(--border-primary)] border-t-0 p-2 sm:p-2.5 flex-shrink-0"
        style={{
          background: 'var(--bg-card)',
          borderTop: '1px solid var(--border-primary)',
        }}
      >
        <div className="flex items-end gap-1.5 sm:gap-2">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
            onChange={handleFileSelect}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-muted)] hover:bg-[var(--bg-surface)] transition-colors flex-shrink-0"
            title="Fayl biriktirish"
            aria-label="Fayl biriktirish"
          >
            <Paperclip className="h-[18px] w-[18px]" />
          </button>

          <textarea
            ref={textareaRef}
            value={newMessage}
            onChange={handleTextareaChange}
            onKeyDown={handleKeyDown}
            placeholder="Xabar yozing..."
            rows={1}
            className="flex-1 resize-none px-3 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-primary)]/40 transition-colors"
            style={{ minHeight: '40px', maxHeight: '120px' }}
          />

          <button
            onClick={handleSendMessage}
            disabled={
              isSending || isUploading || (!newMessage.trim() && !attachFile)
            }
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] disabled:opacity-40 disabled:hover:bg-[var(--accent-muted)] flex items-center justify-center transition flex-shrink-0 active:scale-95"
            aria-label="Xabar yuborish"
          >
            {isSending || isUploading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Send className="h-4 w-4 text-white" />
            )}
          </button>
        </div>
        <p className="text-[10px] text-[var(--text-dim)] mt-1 px-1 hidden sm:block">
          Enter — yuborish · Shift+Enter — yangi qator · 10MB gacha fayl
        </p>
      </div>
      {previewImage && (
        <div
          className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <button
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            onClick={() => setPreviewImage(null)}
            aria-label="Rasmni yopish"
          >
            <X className="h-5 w-5" />
          </button>
          <a
            href={previewImage}
            target="_blank"
            rel="noopener noreferrer"
            className="absolute top-4 right-16 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            onClick={(e) => e.stopPropagation()}
            aria-label="Rasmni yuklab olish"
          >
            <Download className="h-5 w-5" />
          </a>
          <img
            src={previewImage}
            alt="Preview"
            className="max-w-full max-h-[90vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
