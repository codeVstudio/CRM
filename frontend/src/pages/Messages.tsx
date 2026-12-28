import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '../store/auth';
import { CompanySelector } from '../components/ui/CompanySelector';
import { 
  MessageSquare, 
  Send
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { API_BASE_URL } from '../lib/api';

export function Messages() {
  const { token, user } = useAuthStore();
  const [messages, setMessages] = useState<any[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>(user?.company_id);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeCompanyId = user?.is_admin ? selectedCompanyId : user?.company_id;

  useEffect(() => {
    if (activeCompanyId) fetchMessages();
    else {
      setMessages([]);
      setLoading(false);
    }
  }, [activeCompanyId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/messages?company_id=${activeCompanyId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !activeCompanyId || sending) return;
    
    setSending(true);
    try {
      const res = await fetch(`${API_BASE_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: content.trim(), company_id: activeCompanyId })
      });
      if (res.ok) {
        setContent('');
        fetchMessages();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 pb-6 flex flex-col h-[calc(100vh-120px)]">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-cv-text-primary tracking-tight">Messages & Communication</h1>
        <p className="text-sm text-cv-text-muted mt-1">
          Direct messaging channel between client stakeholders and CodeVStudio project managers.
        </p>
      </div>

      <CompanySelector selectedId={selectedCompanyId} onSelect={setSelectedCompanyId} />

      {!activeCompanyId && user?.is_admin ? (
        <EmptyState
          title="Select a company channel"
          description="Select a client workspace above to view their communication stream."
          icon={<MessageSquare size={24} />}
        />
      ) : (
        <div className="flex-1 cv-glass-strong border border-cv-border rounded-2xl shadow-xs flex flex-col overflow-hidden">
          {/* Channel Header */}
          <div className="p-4 border-b border-cv-border flex items-center justify-between bg-cv-surface/60">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-cv-primary-light text-cv-primary flex items-center justify-center font-bold text-xs">
                <MessageSquare size={16} />
              </div>
              <div>
                <span className="text-xs font-bold text-cv-text-primary block leading-tight">
                  Direct Workspace Thread
                </span>
                <span className="text-[11px] text-cv-text-muted">
                  {messages.length} messages in conversation
                </span>
              </div>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-6 overflow-y-auto space-y-4">
            {loading ? (
              <div className="text-center py-12 text-sm text-cv-text-muted">Loading conversation...</div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <div className="w-12 h-12 rounded-2xl bg-cv-primary-light text-cv-primary flex items-center justify-center mb-3">
                  <MessageSquare size={20} />
                </div>
                <h4 className="text-sm font-bold text-cv-text-primary">Start the conversation</h4>
                <p className="text-xs text-cv-text-muted max-w-sm mt-1">
                  Send a message below to coordinate deliverables, feedback, or support queries.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMe = msg.sender_id === user?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 px-1">
                      <span className="text-[11px] font-semibold text-cv-text-secondary">
                        {isMe ? 'You' : (msg.sender?.name || 'CodeVStudio Staff')}
                      </span>
                      <span className="text-[10px] text-cv-text-muted">
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div
                      className={`max-w-md px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                        isMe 
                          ? 'bg-cv-btn-primary text-white rounded-tr-xs' 
                          : 'bg-cv-surface text-cv-text-primary border border-cv-border rounded-tl-xs'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Composer Input Bar */}
          <form onSubmit={sendMessage} className="p-3 border-t border-cv-border bg-cv-surface/50 flex items-center gap-2">
            <input
              type="text"
              placeholder="Type your message..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 px-4 py-2.5 bg-cv-surface hover:bg-cv-surface-hover border border-cv-border focus:border-cv-primary rounded-xl text-xs text-cv-text-primary placeholder:text-cv-text-muted outline-none focus:ring-2 focus:ring-cv-primary/20 transition-all"
            />
            <button
              type="submit"
              disabled={!content.trim() || sending}
              className="p-2.5 bg-cv-btn-primary hover:bg-cv-btn-primary-hover disabled:opacity-50 text-white rounded-xl shadow-xs transition-colors shrink-0"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
