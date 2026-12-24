'use client';
import toast from 'react-hot-toast';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Paperclip,
  CheckCheck,
  Check,
  Shield,
  ArrowDown,
  Download,
  File as FileIcon,
} from 'lucide-react';
import { useAuthStore } from '@/store';
import { userApi, getFileUrl } from '@/lib/api';
import { useSocket } from '@/contexts/SocketContext';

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

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isImageUrl(url: string) {
  return /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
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

export const FloatingChat = () => {
  const { user } = useAuthStore();
  const { socket, isConnected } = useSocket();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isTyping, setIsTyping] = useState(false);
  const [adminId, setAdminId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [attachFile, setAttachFile] = useState<File | null>(null);
  const [attachPreview, setAttachPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isOpenRef = useRef(false);

  // Header dan open-floating-chat event-ni eshitish
  useEffect(() => {
    const handleOpenChat = () => setIsOpen(true);
    window.addEventListener('open-floating-chat', handleOpenChat);
    return () =>
      window.removeEventListener('open-floating-chat', handleOpenChat);
  }, []);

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

  // WebSocket (uses shared SocketContext)
  useEffect(() => {
    if (user?.role !== 'user') return;
    if (!socket || !isConnected) return;

    const handleNewMessage = (message: Message) => {
      if (message.senderType === 'admin') {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          if (isOpenRef.current) {
            // Chat ochiq — o'qilgan deb belgilaymiz
            userApi.markMessageRead(message.id).catch(() => {});
            if (message.senderId) {
              socket.emit('message-read', {
                messageId: message.id,
                targetUserId: message.senderId,
              });
            }
            // Bu xabar uchun kelgan notification-ni o'chiramiz
            userApi.deleteMessageNotifications().catch(() => {});
            window.dispatchEvent(new CustomEvent('chat-messages-read'));
            return [
              ...prev,
              { ...message, isRead: true, readAt: new Date().toISOString() },
            ];
          } else {
            // Chat yopiq — unread count oshiramiz
            setUnreadCount((c) => c + 1);
            return [...prev, message];
          }
        });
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
  }, [socket, isConnected, user?.role]);

  // Fetch messages
  const fetchMessages = useCallback(async () => {
    if (user?.role !== 'user') return;
    try {
      const res = await userApi.getMessages({ limit: 50 });
      const payload = res.data;
      const data = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
      setMessages(data);
      const adminMsg = data.find(
        (m: Message) => m.senderType === 'admin' && m.senderId,
      );
      if (adminMsg) setAdminId(adminMsg.senderId!);
      // O'qilmagan admindan kelgan xabarlarni hisoblash
      const unread = data.filter(
        (m: Message) => m.senderType === 'admin' && !m.isRead,
      ).length;
      setUnreadCount(unread);
    } catch (err) {
      console.error('Xabarlarni yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMessages();
    const interval = setInterval(fetchMessages, 30000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  // Scroll on messages change (when open)
  useEffect(() => {
    if (!isOpen) return;
    const container = messagesContainerRef.current;
    if (container) {
      const diff =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      if (diff < 300) scrollToBottom(false);
    } else {
      scrollToBottom(false);
    }
  }, [messages, isOpen]);

  // When opening chat, mark unread as read
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => scrollToBottom(false), 100);
      // O'qilmagan xabarlarni o'qilgan deb belgilaymiz
      const unreadMsgs = messages.filter(
        (m) => m.senderType === 'admin' && !m.isRead,
      );
      unreadMsgs.forEach((m) => {
        userApi.markMessageRead(m.id).catch(() => {});
        if (m.senderId && socket) {
          socket.emit('message-read', {
            messageId: m.id,
            targetUserId: m.senderId,
          });
        }
      });
      if (unreadMsgs.length > 0) {
        setMessages((prev) =>
          prev.map((m) =>
            m.senderType === 'admin' && !m.isRead
              ? { ...m, isRead: true, readAt: new Date().toISOString() }
              : m,
          ),
        );
      }
      setUnreadCount(0);

      // Xabar bildirishnomalarini o'chiramiz (Header eshitadi)
      userApi.deleteMessageNotifications().catch(() => {});
      window.dispatchEvent(new CustomEvent('chat-messages-read'));
    }
  }, [isOpen]);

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
    textarea.style.height = Math.min(textarea.scrollHeight, 100) + 'px';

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

  const messageGroups = groupMessagesByDate(messages);

  // Only render for user role — placed after all hooks
  if (user?.role !== 'user') return null;

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Chatni yopish' : 'Chat ochish'}
        className={`fixed bottom-5 right-5 z-50 w-14 h-14 rounded-2xl shadow-xl flex items-center justify-center transition duration-300 hover:scale-105 active:scale-95 ${
          isOpen
            ? 'bg-[var(--error-soft)] hover:bg-[var(--error-soft)] rotate-0'
            : 'bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)]'
        }`}
        style={{
          boxShadow: isOpen
            ? '0 8px 32px rgba(226,91,85,0.4)'
            : '0 8px 32px rgba(34,196,238,0.4)',
        }}
      >
        {isOpen ? (
          <X className="h-6 w-6 text-white" />
        ) : (
          <>
            <MessageSquare className="h-6 w-6 text-white" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1.5 bg-[var(--error-soft)] rounded-full text-[11px] font-bold text-white flex items-center justify-center border-2 border-white shadow-lg">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </>
        )}
      </button>
      {isOpen && (
        <div
          className="fixed bottom-24 right-5 z-50 w-[calc(100vw-2.5rem)] sm:w-[400px] max-h-[calc(100dvh-8rem)] flex flex-col rounded-2xl overflow-hidden border animate-scale-in"
          style={{
            background: 'var(--bg-card)',
            borderColor: 'var(--border-primary)',
            boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
          }}
        >
          <div className="relative overflow-hidden flex-shrink-0">
            <div
              className="px-4 py-3 flex items-center gap-3"
              style={{
                background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-primary))',
              }}
            >
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <Shield className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white leading-none">
                  Admin Support
                </h3>
                <div className="flex items-center gap-1.5 mt-1">
                  {isTyping ? (
                    <span className="text-[11px] text-[var(--accent-primary)] font-medium animate-pulse">
                      yozmoqda...
                    </span>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-[var(--success-soft)] flex-shrink-0" />
                      <span className="text-[11px] text-[var(--accent-primary)] font-medium">
                        Online
                      </span>
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Chatni yopish"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
              >
                <X className="h-4 w-4 text-white" />
              </button>
            </div>
          </div>
          <div
            ref={messagesContainerRef}
            className="flex-1 overflow-y-auto px-3 py-3 scrollbar-thin min-h-[280px] max-h-[400px]"
            style={{
              background: 'var(--bg-surface)',
              backgroundImage:
                'radial-gradient(circle at 20% 50%, rgba(34,196,238,0.03) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(47,174,110,0.03) 0%, transparent 50%)',
            }}
          >
            {isLoading ? (
              <div className="flex items-center justify-center h-full py-12">
                <div className="w-6 h-6 border-2 border-[var(--accent-primary)]/40 border-t-blue-500 rounded-full animate-spin" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-8">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--success)] flex items-center justify-center mb-3">
                  <MessageSquare className="h-6 w-6 text-[var(--text-dim)]" />
                </div>
                <p className="text-sm font-semibold text-[var(--text-muted)]">
                  Suhbatni boshlang
                </p>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 max-w-[200px]">
                  Adminga savolingizni yozing
                </p>
              </div>
            ) : (
              messageGroups.map((group) => (
                <div key={group.date}>
                  <div className="flex items-center justify-center my-2.5">
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-medium"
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
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'} ${
                          isConsecutive ? 'mt-0.5' : 'mt-2'
                        }`}
                      >
                        <div className="relative max-w-[82%]">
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
                                onClick={() =>
                                  setPreviewImage(getFileUrl(msg.attachmentUrl))
                                }
                              >
                                <img
                                  src={getFileUrl(msg.attachmentUrl)}
                                  alt="Rasm"
                                  className="max-w-full max-h-[200px] object-cover"
                                  loading="lazy"
                                />
                              </div>
                            )}
                            <div
                              className={`px-2.5 py-1.5 ${hasImage ? 'pt-1' : ''}`}
                            >
                              {!isConsecutive && !isUser && (
                                <p className="text-[10px] font-bold text-[var(--econ-positive)] mb-0.5">
                                  Admin
                                </p>
                              )}
                              {msg.message && msg.message !== '📎 Fayl' && (
                                <p
                                  className={`text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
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
                                  className={`flex items-center gap-1.5 mt-1 p-1.5 rounded-lg transition-colors ${
                                    isUser
                                      ? 'bg-white/10 hover:bg-white/20'
                                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                                  }`}
                                >
                                  <div
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${isUser ? 'bg-white/20' : 'bg-[var(--accent-muted)]'}`}
                                  >
                                    <FileIcon
                                      className={`h-3.5 w-3.5 ${isUser ? 'text-white' : 'text-[var(--accent-primary)]'}`}
                                    />
                                  </div>
                                  <span
                                    className={`text-[11px] font-medium ${isUser ? 'text-white' : 'text-[var(--text-primary)]'}`}
                                  >
                                    Fayl
                                  </span>
                                  <Download
                                    className={`h-3 w-3 ml-auto ${isUser ? 'text-[var(--accent-primary)]' : 'text-[var(--text-dim)]'}`}
                                  />
                                </a>
                              )}
                              <div
                                className={`flex items-center gap-1 mt-0.5 ${isUser ? 'justify-end' : ''}`}
                              >
                                <span
                                  className={`text-[10px] ${isUser ? 'text-[var(--accent-primary)]' : 'text-[var(--text-dim)]'}`}
                                >
                                  {formatTime(msg.createdAt)}
                                </span>
                                {isUser &&
                                  (msg.isRead ? (
                                    <CheckCheck className="h-3 w-3 text-[var(--accent-primary)]" />
                                  ) : (
                                    <Check className="h-3 w-3 text-[var(--accent-primary)]" />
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
                  className="rounded-2xl rounded-bl-md px-3 py-2 flex items-center gap-1"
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
          </div>
          {attachFile && (
            <div
              className="px-3 py-2 flex items-center gap-2 border-t"
              style={{
                background: 'var(--bg-card)',
                borderColor: 'var(--border-primary)',
              }}
            >
              <div className="flex-1 flex items-center gap-2 min-w-0">
                {attachPreview ? (
                  <img
                    src={attachPreview}
                    alt="Preview"
                    className="w-10 h-10 rounded-lg object-cover border border-[var(--border-primary)]"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center border border-[var(--border-primary)]">
                    <FileIcon className="h-4 w-4 text-[var(--accent-primary)]" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-[var(--text-primary)] truncate">
                    {attachFile.name}
                  </p>
                  <p className="text-[10px] text-[var(--text-dim)]">
                    {(attachFile.size / 1024).toFixed(0)} KB
                  </p>
                </div>
              </div>
              <button
                onClick={removeAttachment}
                aria-label="Faylni olib tashlash"
                className="p-1 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          <div
            className="px-3 py-2 flex-shrink-0 border-t"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-primary)',
            }}
          >
            <div className="flex items-end gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                onChange={handleFileSelect}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                aria-label="Fayl biriktirish"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-muted)] hover:bg-[var(--bg-surface)] transition-colors flex-shrink-0"
                title="Fayl biriktirish"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <textarea
                ref={textareaRef}
                value={newMessage}
                onChange={handleTextareaChange}
                onKeyDown={handleKeyDown}
                placeholder="Xabar yozing..."
                aria-label="Xabar matni"
                rows={1}
                className="flex-1 resize-none px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-primary)]/40 transition-colors"
                style={{ minHeight: '36px', maxHeight: '100px' }}
              />
              <button
                onClick={handleSendMessage}
                disabled={
                  isSending ||
                  isUploading ||
                  (!newMessage.trim() && !attachFile)
                }
                aria-label="Xabar yuborish"
                className="w-8 h-8 rounded-lg bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] disabled:opacity-40 disabled:hover:bg-[var(--accent-muted)] flex items-center justify-center transition flex-shrink-0 active:scale-95"
              >
                {isSending || isUploading ? (
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5 text-white" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {previewImage && (
        <div
          className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <button
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            aria-label="Yopish"
            onClick={() => setPreviewImage(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <a
            href={previewImage}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Rasmni yuklab olish"
            className="absolute top-4 right-16 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            onClick={(e) => e.stopPropagation()}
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
    </>
  );
};
