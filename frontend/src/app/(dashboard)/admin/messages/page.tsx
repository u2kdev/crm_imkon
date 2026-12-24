'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { LoadingSpinner } from '@/components/ui';
import { adminApi, getFileUrl } from '@/lib/api';
import {
  MessageSquare,
  Send,
  Search,
  ArrowLeft,
  CheckCheck,
  Check,
  Paperclip,
  User,
  Shield,
  Phone,
  MapPin,
  Briefcase,
  X,
  Download,
  File,
  ArrowDown,
  Trash2,
} from 'lucide-react';
import { useSocket } from '@/contexts/SocketContext';
import { playMessageSound } from '@/lib/notification-sound';
import toast from 'react-hot-toast';

interface Conversation {
  userPanelId: string;
  fullName: string;
  username: string;
  phone?: string;
  country?: string;
  jobType?: string;
  status?: string;
  lastMessage: {
    id: string;
    message: string;
    senderType: 'user' | 'admin';
    createdAt: string;
    isRead: boolean;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

interface Message {
  id: string;
  userPanelId?: string;
  senderType: 'user' | 'admin';
  senderId?: string;
  message: string;
  attachmentUrl?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

interface UserPanelInfo {
  id: string;
  fullName: string;
  username: string;
  phone?: string;
  country?: string;
  jobType?: string;
  status?: string;
}

const getRelativeTime = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Hozirgina';
  if (minutes < 60) return `${minutes} daq`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} soat`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} kun`;
  return new Date(dateStr).toLocaleDateString('uz-UZ', {
    day: 'numeric',
    month: 'short',
  });
};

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

const statusColors: Record<string, string> = {
  new: 'bg-[var(--accent-muted)]',
  contacted: 'bg-[var(--warning-soft)]',
  qualified: 'bg-[var(--success-soft)]',
  negotiation: 'bg-[var(--accent-muted)]',
  won: 'bg-[var(--success-soft)]',
  lost: 'bg-[var(--error-soft)]',
  processing: 'bg-[var(--accent-muted)]',
  documents_collected: 'bg-[var(--success-soft)]',
  visa_applied: 'bg-[var(--accent-muted)]',
  visa_approved: 'bg-[var(--success-soft)]',
  departed: 'bg-[var(--success-soft)]',
};

export default function AdminMessagesPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedPanel, setSelectedPanel] = useState<string | null>(null);
  const [userPanelInfo, setUserPanelInfo] = useState<UserPanelInfo | null>(
    null,
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [attachFile, setAttachFile] = useState<globalThis.File | null>(null);
  const [attachPreview, setAttachPreview] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [clearHistoryTarget, setClearHistoryTarget] = useState<string | null>(
    null,
  );
  const [isClearing, setIsClearing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const selectedPanelRef = useRef<string | null>(null);

  // Keep ref in sync with state
  useEffect(() => {
    selectedPanelRef.current = selectedPanel;
  }, [selectedPanel]);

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

  const { socket, isConnected } = useSocket();

  // WebSocket (uses shared SocketContext)
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewMessage = (message: Message) => {
      if (message.senderType === 'user') {
        const currentPanel = selectedPanelRef.current;
        const isActiveChat =
          currentPanel && message.userPanelId === currentPanel;

        if (isActiveChat) {
          // Chatda turgan — xabarni qo'shamiz va o'qilgan qilamiz
          setMessages((prev) => {
            if (prev.some((m) => m.id === message.id)) return prev;
            return [
              ...prev,
              { ...message, isRead: true, readAt: new Date().toISOString() },
            ];
          });
          // Backend da o'qilgan deb belgilaymiz
          adminApi.markMessageRead(message.id).catch(() => {});
          // User ga WebSocket orqali read receipt (ikkita galochka)
          if (message.senderId) {
            socket.emit('message-read', {
              messageId: message.id,
              targetUserId: message.senderId,
            });
          }
        } else {
          // Chatda turmaymiz — ovoz chiqaramiz
          playMessageSound();
        }

        setConversations((prev) => {
          const exists = prev.some(
            (c) => c.userPanelId === message.userPanelId,
          );
          if (exists) {
            return prev.map((c) => {
              if (c.userPanelId === message.userPanelId) {
                return {
                  ...c,
                  lastMessage: {
                    id: message.id,
                    message: message.message,
                    senderType: 'user',
                    createdAt: message.createdAt,
                    isRead: !!isActiveChat,
                  },
                  unreadCount: isActiveChat ? c.unreadCount : c.unreadCount + 1,
                  updatedAt: message.createdAt,
                };
              }
              return c;
            });
          }
          // Yangi suhbat — ro'yxatga qo'shish
          const newConvo: Conversation = {
            userPanelId: message.userPanelId || '',
            fullName: 'Yangi foydalanuvchi',
            username: '',
            unreadCount: isActiveChat ? 0 : 1,
            lastMessage: {
              id: message.id,
              message: message.message,
              senderType: 'user',
              createdAt: message.createdAt,
              isRead: !!isActiveChat,
            },
            updatedAt: message.createdAt,
          };
          return [newConvo, ...prev];
        });
      }
    };

    const handleUserTyping = (data: { userId: string; isTyping: boolean }) => {
      if (data.userId === selectedPanelRef.current) {
        setIsTyping(data.isTyping);
      }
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

  const fetchConversations = useCallback(async () => {
    try {
      const res = await adminApi.getConversations();
      setConversations(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Suhbatlarni yuklashda xatolik:', err);
      toast.error('Suhbatlarni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const loadMessages = useCallback(async (userPanelId: string) => {
    setMessagesLoading(true);
    try {
      const res = await adminApi.getUserPanelMessages(userPanelId);
      setUserPanelInfo(res.data.userPanel);
      setMessages(Array.isArray(res.data.messages) ? res.data.messages : []);
      setConversations((prev) =>
        prev.map((c) =>
          c.userPanelId === userPanelId ? { ...c, unreadCount: 0 } : c,
        ),
      );
      // Oxirgi xabarga scroll — keyingi renderdan keyin
      setTimeout(() => scrollToBottom(false), 50);
    } catch (err) {
      console.error('Xabarlarni yuklashda xatolik:', err);
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedPanel) {
      loadMessages(selectedPanel);
      setAttachFile(null);
      setAttachPreview(null);
    }
  }, [selectedPanel, loadMessages]);

  useEffect(() => {
    // Scroll faqat pastga yaqin bo'lganda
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

  // File attachment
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
    if ((!newMessage.trim() && !attachFile) || !selectedPanel) return;
    setIsSending(true);
    try {
      let attachmentUrl: string | undefined;
      if (attachFile) {
        setIsUploading(true);
        const formData = new FormData();
        formData.append('file', attachFile);
        const uploadRes = await adminApi.uploadChatFile(formData);
        attachmentUrl = uploadRes.data.url;
        setIsUploading(false);
      }
      const res = await adminApi.sendMessageToUserPanel(selectedPanel, {
        message: newMessage.trim() || (attachFile ? '📎 Fayl' : ''),
        attachmentUrl,
      });
      setMessages((prev) => [...prev, res.data]);
      setNewMessage('');
      setAttachFile(null);
      setAttachPreview(null);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';

      setConversations((prev) =>
        prev.map((c) =>
          c.userPanelId === selectedPanel
            ? {
                ...c,
                lastMessage: {
                  id: res.data.id,
                  message: res.data.message,
                  senderType: 'admin',
                  createdAt: res.data.createdAt,
                  isRead: false,
                },
                updatedAt: res.data.createdAt,
              }
            : c,
        ),
      );
    } catch (err) {
      console.error('Xabar yuborishda xatolik:', err);
      toast.error('Xabar yuborishda xatolik yuz berdi');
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

    if (selectedPanel && socket) {
      socket.emit('typing', {
        targetUserId: selectedPanel,
        isTyping: true,
      });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket?.emit('typing', {
          targetUserId: selectedPanel,
          isTyping: false,
        });
      }, 2000);
    }
  };

  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.username.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q)
    );
  });

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
  const messageGroups = groupMessagesByDate(messages);

  // Sync unread count to sidebar via localStorage
  useEffect(() => {
    try {
      localStorage.setItem('chat_unread_count', String(totalUnread));
    } catch {}
  }, [totalUnread]);

  // Delete conversation handler
  const handleDeleteConversation = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await adminApi.deleteConversation(deleteTarget.userPanelId);
      setConversations((prev) =>
        prev.filter((c) => c.userPanelId !== deleteTarget.userPanelId),
      );
      if (selectedPanel === deleteTarget.userPanelId) {
        setSelectedPanel(null);
        setMessages([]);
        setUserPanelInfo(null);
      }
      setDeleteTarget(null);
      toast.success("Suhbat muvaffaqiyatli o'chirildi");
    } catch (err) {
      console.error("Suhbatni o'chirishda xatolik:", err);
      toast.error("Suhbatni o'chirishda xatolik yuz berdi");
    } finally {
      setIsDeleting(false);
    }
  };

  // Clear chat history handler
  const handleClearHistory = async () => {
    if (!clearHistoryTarget) return;
    setIsClearing(true);
    try {
      await adminApi.deleteConversation(clearHistoryTarget);
      setMessages([]);
      setConversations((prev) =>
        prev.map((c) =>
          c.userPanelId === clearHistoryTarget
            ? { ...c, lastMessage: null, unreadCount: 0 }
            : c,
        ),
      );
      setClearHistoryTarget(null);
      toast.success('Tarix muvaffaqiyatli tozalandi');
    } catch (err) {
      console.error('Tarixni tozalashda xatolik:', err);
      toast.error('Tarixni tozalashda xatolik yuz berdi');
    } finally {
      setIsClearing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div
      className="flex rounded-2xl border border-[var(--border-primary)] overflow-hidden"
      style={{ height: 'calc(100vh - 7rem)', background: 'var(--bg-card)' }}
    >
      <div
        className={`w-full md:w-[340px] flex-shrink-0 border-r border-[var(--border-primary)] flex flex-col ${selectedPanel ? 'hidden md:flex' : 'flex'}`}
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="px-4 py-3 border-b border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg ">
                <MessageSquare className="h-4 w-4 text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold text-[var(--text-primary)]">
                  Chatlar
                </h1>
                <p className="text-[10px] text-[var(--text-dim)]">
                  {conversations.length} suhbat
                  {totalUnread > 0 && ` · ${totalUnread} yangi`}
                </p>
              </div>
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Qidirish..."
              aria-label="Suhbatlarni qidirish"
              className="w-full pl-8 pr-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-xs text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-primary)]/40 transition-colors"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-12 px-4">
              <MessageSquare className="h-8 w-8 text-[var(--text-dim)] mb-2" />
              <p className="text-sm font-medium text-[var(--text-muted)]">
                {searchQuery ? 'Topilmadi' : "Suhbatlar yo'q"}
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => (
              <div
                key={conv.userPanelId}
                onClick={() => setSelectedPanel(conv.userPanelId)}
                className={`group/conv w-full px-4 py-3 flex items-start gap-3 transition-colors text-left border-b border-[var(--border-primary)] hover:bg-[var(--bg-surface)] cursor-pointer ${
                  selectedPanel === conv.userPanelId
                    ? 'bg-[var(--accent-muted)] border-l-2 border-l-blue-500'
                    : ''
                }`}
              >
                <div className="relative flex-shrink-0">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-600 dark:to-slate-700 flex items-center justify-center text-sm font-bold text-[var(--text-secondary)] dark:text-[var(--text-primary)]">
                    {conv.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-[var(--accent-muted)] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                      {conv.unreadCount > 9 ? '9+' : conv.unreadCount}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {conv.fullName || conv.username}
                    </span>
                    <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                      {conv.lastMessage && (
                        <span className="text-[10px] text-[var(--text-dim)]">
                          {getRelativeTime(conv.lastMessage.createdAt)}
                        </span>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(conv);
                        }}
                        className="p-1 rounded-md text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors opacity-0 group-hover/conv:opacity-100"
                        title="Suhbatni o'chirish"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {conv.status && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusColors[conv.status] || 'bg-[var(--bg-elevated)]'}`}
                      />
                    )}
                    {conv.lastMessage ? (
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {conv.lastMessage.senderType === 'admin' && (
                          <span className="text-[var(--text-dim)]">Siz: </span>
                        )}
                        {conv.lastMessage.message}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--text-dim)] italic">
                        Xabar yo&apos;q
                      </p>
                    )}
                  </div>
                  {conv.country && (
                    <p className="text-[10px] text-[var(--text-dim)] mt-0.5 truncate">
                      {conv.country}
                      {conv.jobType ? ` · ${conv.jobType}` : ''}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
      <div
        className={`flex-1 flex flex-col ${!selectedPanel ? 'hidden md:flex' : 'flex'}`}
      >
        {!selectedPanel ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
            <div className="w-16 h-16 rounded-full bg-[var(--bg-surface)] border border-[var(--border-primary)] flex items-center justify-center mb-4">
              <MessageSquare className="h-7 w-7 text-[var(--text-dim)]" />
            </div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Suhbatni tanlang
            </h2>
            <p className="text-xs text-[var(--text-dim)] mt-1 max-w-xs">
              Chap tarafdan mijoz bilan suhbatni tanlang yoki yangi xabar kuting
            </p>
          </div>
        ) : (
          <>
            <div
              className="px-3 sm:px-4 py-2.5 border-b border-[var(--border-primary)] flex items-center gap-3 flex-shrink-0"
              style={{ background: 'var(--bg-card)' }}
            >
              <button
                onClick={() => {
                  setSelectedPanel(null);
                  setMessages([]);
                  setUserPanelInfo(null);
                }}
                aria-label="Orqaga"
                className="md:hidden p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-muted)]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              {userPanelInfo && (
                <>
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-600 dark:to-slate-700 flex items-center justify-center text-sm font-bold text-[var(--text-secondary)] dark:text-[var(--text-primary)]">
                    {userPanelInfo.fullName?.charAt(0)?.toUpperCase() || 'U'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {userPanelInfo.fullName || userPanelInfo.username}
                    </h2>
                    <div className="flex items-center gap-2 text-[10px] text-[var(--text-dim)]">
                      {isTyping ? (
                        <span className="text-[var(--accent-primary)] font-medium animate-pulse">
                          Yozmoqda...
                        </span>
                      ) : (
                        <>
                          {userPanelInfo.phone && (
                            <span className="flex items-center gap-0.5">
                              <Phone className="h-2.5 w-2.5" />{' '}
                              {userPanelInfo.phone}
                            </span>
                          )}
                          {userPanelInfo.country && (
                            <span className="flex items-center gap-0.5 hidden sm:flex">
                              <MapPin className="h-2.5 w-2.5" />{' '}
                              {userPanelInfo.country}
                            </span>
                          )}
                          {userPanelInfo.jobType && (
                            <span className="flex items-center gap-0.5 hidden sm:flex">
                              <Briefcase className="h-2.5 w-2.5" />{' '}
                              {userPanelInfo.jobType}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  {userPanelInfo.status && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium text-white hidden sm:inline-block ${statusColors[userPanelInfo.status] || 'bg-[var(--bg-elevated)]'}`}
                    >
                      {userPanelInfo.status}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      if (selectedPanel) setClearHistoryTarget(selectedPanel);
                    }}
                    aria-label="Tarixni tozalash"
                    className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--warning)] hover:bg-[var(--warning-soft)] transition-colors"
                    title="Tarixni tozalash"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      const conv = conversations.find(
                        (c) => c.userPanelId === selectedPanel,
                      );
                      if (conv) setDeleteTarget(conv);
                    }}
                    aria-label="Suhbatni o'chirish"
                    className="p-1.5 rounded-lg text-[var(--text-dim)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors"
                    title="Suhbatni o'chirish"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
            <div
              ref={messagesContainerRef}
              className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 scrollbar-thin relative"
              style={{
                background: 'var(--bg-surface)',
                backgroundImage:
                  'radial-gradient(circle at 20% 50%, rgba(34,196,238,0.02) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(47,174,110,0.02) 0%, transparent 50%)',
              }}
            >
              {messagesLoading ? (
                <div className="flex items-center justify-center h-full">
                  <LoadingSpinner size="lg" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-12">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--success)] flex items-center justify-center mb-3">
                    <MessageSquare className="h-6 w-6 text-[var(--text-dim)]" />
                  </div>
                  <p className="text-sm font-medium text-[var(--text-muted)]">
                    Hali xabar yo&apos;q
                  </p>
                  <p className="text-xs text-[var(--text-dim)] mt-1">
                    Birinchi xabarni yuboring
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
                      const isAdmin = msg.senderType === 'admin';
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
                          className={`flex ${isAdmin ? 'justify-end' : 'justify-start'} ${isConsecutive ? 'mt-0.5' : 'mt-2.5'}`}
                        >
                          <div className="relative max-w-[80%] sm:max-w-[70%]">
                            <div
                              className={`relative rounded-2xl overflow-hidden ${
                                isAdmin
                                  ? `${isConsecutive ? 'rounded-tr-md' : ''} rounded-br-md`
                                  : `${isConsecutive ? 'rounded-tl-md' : ''} rounded-bl-md`
                              }`}
                              style={
                                isAdmin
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
                                    setPreviewImage(
                                      getFileUrl(msg.attachmentUrl),
                                    )
                                  }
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
                                {!isConsecutive && !isAdmin && (
                                  <p className="text-[10px] font-bold text-[var(--econ-positive)] mb-0.5">
                                    {userPanelInfo?.fullName || 'Mijoz'}
                                  </p>
                                )}

                                {msg.message && msg.message !== '📎 Fayl' && (
                                  <p
                                    className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${
                                      isAdmin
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
                                      isAdmin
                                        ? 'bg-white/10 hover:bg-white/20'
                                        : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]'
                                    }`}
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                                        isAdmin
                                          ? 'bg-white/20'
                                          : 'bg-[var(--accent-muted)]'
                                      }`}
                                    >
                                      <File
                                        className={`h-4 w-4 ${
                                          isAdmin
                                            ? 'text-white'
                                            : 'text-[var(--accent-primary)]'
                                        }`}
                                      />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p
                                        className={`text-xs font-medium truncate ${
                                          isAdmin
                                            ? 'text-white'
                                            : 'text-[var(--text-primary)]'
                                        }`}
                                      >
                                        Ilova fayl
                                      </p>
                                    </div>
                                    <Download
                                      className={`h-3.5 w-3.5 flex-shrink-0 ${
                                        isAdmin
                                          ? 'text-[var(--accent-primary)]'
                                          : 'text-[var(--text-dim)]'
                                      }`}
                                    />
                                  </a>
                                )}

                                <div
                                  className={`flex items-center gap-1 mt-0.5 ${
                                    isAdmin ? 'justify-end' : ''
                                  }`}
                                >
                                  <span
                                    className={`text-[10px] ${
                                      isAdmin
                                        ? 'text-[var(--accent-primary)]'
                                        : 'text-[var(--text-dim)]'
                                    }`}
                                  >
                                    {formatTime(msg.createdAt)}
                                  </span>
                                  {isAdmin &&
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
                    className="rounded-2xl rounded-bl-md px-4 py-2.5 flex items-center gap-1.5"
                    style={{
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-primary)',
                    }}
                  >
                    <span className="text-[10px] text-[var(--econ-positive)] font-bold mr-1">
                      {userPanelInfo?.fullName || 'Mijoz'}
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
            </div>
            {attachFile && (
              <div
                className="px-3 sm:px-4 py-2 border-t border-[var(--border-primary)] flex items-center gap-2"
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
                  aria-label="Faylni olib tashlash"
                  className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <div
              className="px-3 sm:px-4 py-2.5 border-t border-[var(--border-primary)] flex-shrink-0"
              style={{ background: 'var(--bg-card)' }}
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
                  aria-label="Fayl biriktirish"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-muted)] hover:bg-[var(--bg-surface)] transition-colors flex-shrink-0"
                  title="Fayl biriktirish"
                >
                  <Paperclip className="h-[18px] w-[18px]" />
                </button>
                <textarea
                  ref={textareaRef}
                  value={newMessage}
                  onChange={handleTextareaChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Xabar yozing..."
                  aria-label="Xabar matni"
                  rows={1}
                  className="flex-1 resize-none px-3.5 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:border-[var(--accent-primary)]/40 transition-colors"
                  style={{ minHeight: '40px', maxHeight: '120px' }}
                />
                <button
                  onClick={handleSendMessage}
                  disabled={
                    isSending ||
                    isUploading ||
                    (!newMessage.trim() && !attachFile)
                  }
                  aria-label="Xabar yuborish"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] disabled:opacity-40 disabled:hover:bg-[var(--accent-muted)] flex items-center justify-center transition flex-shrink-0 active:scale-95"
                >
                  {isSending || isUploading ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Send className="h-4 w-4 text-white" />
                  )}
                </button>
              </div>
              <p className="text-[10px] text-[var(--text-dim)] mt-1.5 px-1 hidden sm:block">
                Enter — yuborish · Shift+Enter — yangi qator · 10MB gacha fayl
              </p>
            </div>
          </>
        )}
      </div>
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
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center"
          style={{ pointerEvents: 'auto' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => !isDeleting && setDeleteTarget(null)}
          />
          <div
            className="relative w-[380px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.35)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-2xl bg-[var(--error-soft)] flex items-center justify-center">
                <Trash2 className="w-7 h-7 text-[var(--econ-negative)]" />
              </div>
            </div>
            <div className="text-center mb-5">
              <h2
                id="delete-dialog-title"
                className="text-base font-bold mb-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Suhbatni o&apos;chirish
              </h2>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                <strong>
                  {deleteTarget.fullName || deleteTarget.username}
                </strong>{' '}
                bilan bo&apos;lgan barcha xabarlar o&apos;chiriladi. Bu amalni
                ortga qaytarib bo&apos;lmaydi.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={isDeleting}
                className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                style={{
                  border: '1px solid var(--border-primary)',
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-surface)',
                }}
              >
                Bekor qilish
              </button>
              <button
                onClick={handleDeleteConversation}
                disabled={isDeleting}
                className="flex-1 h-10 rounded-xl text-sm font-semibold bg-[var(--error-soft)] hover:bg-[var(--error-soft)] text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isDeleting ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    O&apos;chirish
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {clearHistoryTarget && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center"
          style={{ pointerEvents: 'auto' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => !isClearing && setClearHistoryTarget(null)}
          />
          <div
            className="relative w-[380px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.35)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-2xl bg-[var(--warning-soft)] flex items-center justify-center">
                <Trash2 className="w-7 h-7 text-[var(--warning)]" />
              </div>
            </div>
            <div className="text-center mb-5">
              <h2
                id="clear-dialog-title"
                className="text-base font-bold mb-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                Tarixni tozalash
              </h2>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Barcha xabarlar serverdan o&apos;chiriladi. Bu amalni ortga
                qaytarib bo&apos;lmaydi.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setClearHistoryTarget(null)}
                disabled={isClearing}
                className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                style={{
                  border: '1px solid var(--border-primary)',
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-surface)',
                }}
              >
                Bekor qilish
              </button>
              <button
                onClick={handleClearHistory}
                disabled={isClearing}
                className="flex-1 h-10 rounded-xl text-sm font-semibold bg-[var(--warning-soft)] hover:bg-[var(--warning-soft)] text-white transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isClearing ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" />
                    Tozalash
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
