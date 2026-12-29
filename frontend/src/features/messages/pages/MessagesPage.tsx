import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Star,
  Send,
  Users,
  MessageSquare,
  ArrowLeft,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { cn } from '@/lib/utils';
import { Avatar, Badge, useToastStore } from '@/components/ui';
import { ErrorState } from '@/components/feedback';

interface ChatThread {
  thread_key: string;
  is_group: boolean;
  user_id?: number;
  name: string;
  email: string;
  display_role: string;
  member_count?: number;
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
  is_favorite: boolean;
}

interface ChatMessage {
  id: number;
  thread_key: string;
  channel_id: string;
  sender_id: number;
  recipient_id: number | null;
  sender_name: string;
  sender_role: string;
  content: string;
  created_at: string | null;
}

type FilterKey = 'all' | 'unread' | 'favorites' | 'groups';

function formatShortTime(iso: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const now = new Date();
  const sameDay = dt.toDateString() === now.toDateString();
  if (sameDay) {
    return dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

function roleBadgeVariant(role: string): 'primary' | 'success' | 'warning' | 'neutral' {
  const r = role.toLowerCase();
  if (r.includes('co-founder') || r.includes('admin')) return 'primary';
  if (r === 'hr') return 'success';
  if (r === 'group') return 'neutral';
  return 'warning';
}

export function MessagesPage() {
  const user = useAuthStore((s) => s.user);
  const pushToast = useToastStore((s) => s.push);
  const [searchParams] = useSearchParams();
  const threadParam = searchParams.get('thread');

  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const appliedThreadRef = useRef<string | null>(null);

  const loadThreads = useCallback(async (silent = false) => {
    if (!silent) setLoadingThreads(true);
    try {
      const res = await api.get<ChatThread[]>('/collaboration/chat-threads');
      setThreads(res);
      setError(null);
      if (
        threadParam &&
        threadParam !== appliedThreadRef.current &&
        res.some((t) => t.thread_key === threadParam)
      ) {
        appliedThreadRef.current = threadParam;
        setSelectedKey(threadParam);
        setMobileShowChat(true);
      } else {
        setSelectedKey((prev) => prev || (res[0]?.thread_key ?? null));
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Failed to load conversations');
      }
    } finally {
      if (!silent) setLoadingThreads(false);
    }
  }, [threadParam]);

  useEffect(() => {
    if (!threadParam || threadParam === appliedThreadRef.current) return;
    if (threads.some((t) => t.thread_key === threadParam)) {
      appliedThreadRef.current = threadParam;
      setSelectedKey(threadParam);
      setMobileShowChat(true);
    }
  }, [threadParam, threads]);

  const loadMessages = useCallback(async (tkey: string, silent = false) => {
    if (!silent) setLoadingMsgs(true);
    try {
      const res = await api.get<ChatMessage[]>(
        `/collaboration/messages?thread_key=${encodeURIComponent(tkey)}`
      );
      setMessages(res);
    } catch {
      if (!silent) setMessages([]);
    } finally {
      if (!silent) setLoadingMsgs(false);
    }
  }, []);

  const markRead = useCallback(async (tkey: string) => {
    setThreads((prev) =>
      prev.map((t) => (t.thread_key === tkey ? { ...t, unread_count: 0 } : t))
    );
    await api.post(`/collaboration/threads/${encodeURIComponent(tkey)}/read`).catch(() => undefined);
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (!selectedKey) return;
    void loadMessages(selectedKey);
    void markRead(selectedKey);
  }, [selectedKey, loadMessages, markRead]);

  // Lightweight polling for near-real-time updates (serverless friendly)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void loadThreads(true);
      if (selectedKey) void loadMessages(selectedKey, true);
    }, 8000);
    return () => window.clearInterval(id);
  }, [selectedKey, loadThreads, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedKey]);

  const toggleFavorite = async (tkey: string) => {
    try {
      const res = await api.post<{ is_favorite: boolean }>(
        `/collaboration/threads/${encodeURIComponent(tkey)}/favorite`
      );
      setThreads((prev) =>
        prev.map((t) => (t.thread_key === tkey ? { ...t, is_favorite: res.is_favorite } : t))
      );
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Could not update favorite',
        variant: 'error',
      });
    }
  };

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || !selectedKey || sending) return;
    setSending(true);
    try {
      const created = await api.post<ChatMessage>('/collaboration/messages', {
        thread_key: selectedKey,
        content: text,
        channel_id: selectedKey.startsWith('group:') ? selectedKey.replace('group:', '') : 'dm',
      });
      setDraft('');
      setMessages((prev) => [...prev, created]);
      setThreads((prev) =>
        prev.map((t) =>
          t.thread_key === selectedKey
            ? {
                ...t,
                last_message: created.content,
                last_message_at: created.created_at,
                unread_count: 0,
              }
            : t
        )
      );
    } catch (err) {
      pushToast({
        title: err instanceof Error ? err.message : 'Failed to send message',
        variant: 'error',
      });
    } finally {
      setSending(false);
    }
  };

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === 'unread' && t.unread_count === 0) return false;
      if (filter === 'favorites' && !t.is_favorite) return false;
      if (filter === 'groups' && !t.is_group) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.display_role.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q)
      );
    });
  }, [threads, search, filter]);

  const activeThread = useMemo(
    () => threads.find((t) => t.thread_key === selectedKey) || null,
    [threads, selectedKey]
  );

  if (error) {
    return <ErrorState description={error} onRetry={() => void loadThreads()} />;
  }

  return (
    <div className="h-[calc(100vh-8.5rem)] flex overflow-hidden cv-glass-strong rounded-2xl border border-cv-border">
      {/* Left Sidebar (320-350px) */}
      <aside
        className={cn(
          'w-full md:w-[340px] shrink-0 border-r border-cv-border flex flex-col min-h-0 bg-cv-surface/40',
          mobileShowChat && 'hidden md:flex'
        )}
      >
        {/* Search & Filter Pills */}
        <div className="p-3 border-b border-cv-border space-y-2.5 shrink-0">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-cv-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or role..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-cv-border bg-cv-surface-subtle text-xs text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'groups', label: 'Groups' },
              ] as Array<{ id: FilterKey; label: string }>
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={cn(
                  'px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer',
                  filter === pill.id
                    ? 'bg-cv-btn-primary text-white'
                    : 'bg-cv-surface-subtle text-cv-text-secondary hover:bg-cv-surface-hover border border-cv-border'
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Chat List */}
        <div className="flex-1 overflow-y-auto min-h-0 divide-y divide-cv-border/60">
          {loadingThreads ? (
            <div className="p-6 text-center text-xs text-cv-text-muted">Loading team chats...</div>
          ) : filteredThreads.length === 0 ? (
            <div className="p-8 text-center text-xs text-cv-text-muted">
              No conversations match your filter.
            </div>
          ) : (
            filteredThreads.map((t) => {
              const active = t.thread_key === selectedKey;
              return (
                <div
                  key={t.thread_key}
                  onClick={() => {
                    setSelectedKey(t.thread_key);
                    setMobileShowChat(true);
                  }}
                  className={cn(
                    'flex items-start gap-3 px-3 py-3 cursor-pointer transition-colors',
                    active
                      ? 'bg-cv-primary-light/70 border-l-2 border-l-cv-primary'
                      : 'hover:bg-cv-surface-hover/60 border-l-2 border-l-transparent'
                  )}
                >
                  {t.is_group ? (
                    <div className="h-9 w-9 rounded-full bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                      <Users size={17} />
                    </div>
                  ) : (
                    <Avatar name={t.name} size="sm" />
                  )}

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-cv-text-primary truncate">{t.name}</p>
                      <span className="text-[10px] font-mono text-cv-text-muted shrink-0">
                        {formatShortTime(t.last_message_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-cv-text-muted truncate">
                        {t.last_message || 'No messages yet — say hi!'}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {t.unread_count > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-cv-btn-primary text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                            {t.unread_count}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={t.is_favorite ? 'Remove favorite' : 'Mark favorite'}
                          onClick={(e) => {
                            e.stopPropagation();
                            void toggleFavorite(t.thread_key);
                          }}
                          className="text-cv-text-muted hover:text-cv-warning transition-colors cursor-pointer"
                        >
                          <Star
                            size={13}
                            className={t.is_favorite ? 'fill-cv-warning text-cv-warning' : ''}
                          />
                        </button>
                      </div>
                    </div>

                    <div>
                      <Badge variant={roleBadgeVariant(t.display_role)}>{t.display_role}</Badge>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Chat Pane */}
      <section
        className={cn(
          'flex-1 flex flex-col min-w-0 min-h-0',
          !mobileShowChat && 'hidden md:flex'
        )}
      >
        {!activeThread ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-cv-text-muted">
            <div className="w-12 h-12 rounded-2xl bg-cv-primary-light text-cv-primary flex items-center justify-center mb-3">
              <MessageSquare size={22} />
            </div>
            <p className="text-sm font-semibold text-cv-text-primary">Select a conversation</p>
            <p className="text-xs mt-1">Pick a team member or group on the left to start chatting.</p>
          </div>
        ) : (
          <>
            {/* Chat Header */}
            <header className="px-4 py-3 border-b border-cv-border bg-cv-surface/60 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Back to chats"
                  className="md:hidden p-1.5 rounded-lg hover:bg-cv-surface-hover text-cv-text-secondary cursor-pointer"
                >
                  <ArrowLeft size={17} />
                </button>
                {activeThread.is_group ? (
                  <div className="h-9 w-9 rounded-full bg-cv-primary-light text-cv-primary flex items-center justify-center shrink-0">
                    <Users size={17} />
                  </div>
                ) : (
                  <Avatar name={activeThread.name} size="sm" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-cv-text-primary truncate">
                    {activeThread.name}
                  </p>
                  <p className="text-[11px] text-cv-text-muted truncate">
                    {activeThread.is_group
                      ? `Group · ${activeThread.member_count || 0} members`
                      : activeThread.display_role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void toggleFavorite(activeThread.thread_key)}
                aria-label={activeThread.is_favorite ? 'Remove favorite' : 'Favorite conversation'}
                className="p-2 rounded-xl hover:bg-cv-surface-hover text-cv-text-muted hover:text-cv-warning transition-colors cursor-pointer"
              >
                <Star
                  size={17}
                  className={activeThread.is_favorite ? 'fill-cv-warning text-cv-warning' : ''}
                />
              </button>
            </header>

            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto min-h-0 p-4 sm:p-6 space-y-3">
              {loadingMsgs ? (
                <div className="text-center py-12 text-xs text-cv-text-muted">
                  Loading messages...
                </div>
              ) : messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-8">
                  <div className="w-11 h-11 rounded-2xl bg-cv-primary-light text-cv-primary flex items-center justify-center mb-3">
                    <MessageSquare size={20} />
                  </div>
                  <p className="text-sm font-semibold text-cv-text-primary">No messages yet</p>
                  <p className="text-xs text-cv-text-muted mt-1">
                    Send the first message to start this conversation.
                  </p>
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.sender_id === user?.id;
                  return (
                    <div
                      key={m.id}
                      className={cn('flex flex-col', isMe ? 'items-end' : 'items-start')}
                    >
                      {!isMe && activeThread.is_group && (
                        <div className="flex items-center gap-1.5 mb-1 px-1">
                          <span className="text-[11px] font-semibold text-cv-text-secondary">
                            {m.sender_name}
                          </span>
                          <span className="text-[10px] font-mono text-cv-primary">
                            {m.sender_role}
                          </span>
                        </div>
                      )}
                      <div
                        className={cn(
                          'max-w-[78%] sm:max-w-md px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-xs whitespace-pre-wrap break-words',
                          isMe
                            ? 'bg-cv-btn-primary text-white rounded-tr-xs'
                            : 'bg-cv-surface text-cv-text-primary border border-cv-border rounded-tl-xs'
                        )}
                      >
                        <p>{m.content}</p>
                        <p
                          className={cn(
                            'text-[10px] font-mono mt-1 text-right',
                            isMe ? 'text-white/75' : 'text-cv-text-muted'
                          )}
                        >
                          {formatShortTime(m.created_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Bottom Composer (Enter sends, Shift+Enter newline) */}
            <div className="p-3 border-t border-cv-border bg-cv-surface/60 shrink-0 flex items-end gap-2">
              <textarea
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={`Message ${activeThread.name}... (Enter to send, Shift+Enter for newline)`}
                className="flex-1 resize-none max-h-28 px-3.5 py-2.5 rounded-xl border border-cv-border bg-cv-surface-subtle text-xs text-cv-text-primary placeholder:text-cv-text-muted focus:outline-none focus:border-cv-primary"
              />
              <button
                type="button"
                disabled={!draft.trim() || sending}
                onClick={() => void handleSend()}
                aria-label="Send message"
                className="h-10 w-10 rounded-xl bg-cv-btn-primary hover:bg-cv-primary-hover disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Send size={16} />
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
