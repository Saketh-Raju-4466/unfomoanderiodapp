import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, MessageSquarePlus, Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api.ts';

interface ConversationItem {
  id: string;
  title: string;
  remember_context: boolean;
  message_count: number;
  updated_at: string;
}

interface MessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source: string;
  is_crisis: number;
  created_at: string;
}

const STARTER_PROMPTS = [
  'Everyone in my college seems to be landing internships while I am still applying.',
  'Scrolling Instagram tonight made me feel like my life is dull compared to my friends.',
  'I feel behind financially compared to peers my age and it makes me restless.',
  'Friends made plans without inviting me and I am spiraling over what it means.',
  'How can I set calmer boundaries with LinkedIn without disconnecting from my career?',
];

export function CompanionPage() {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeConv, setActiveConv] = useState<ConversationItem | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [aiUsage, setAiUsage] = useState<{ usedToday: number; dailyLimit: number; remaining: number } | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadConversations = async (selectId?: string) => {
    try {
      const data = await apiRequest<{
        conversations: ConversationItem[];
        aiUsage: { usedToday: number; dailyLimit: number; remaining: number };
      }>('/api/companion/conversations');
      setConversations(data.conversations);
      setAiUsage(data.aiUsage);

      const nextId = selectId || activeId || data.conversations[0]?.id || null;
      if (nextId && data.conversations.some((c) => c.id === nextId)) {
        setActiveId(nextId);
      } else {
        setActiveId(null);
        setActiveConv(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load conversations.');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!activeId) return;
    let mounted = true;
    apiRequest<{
      conversation: ConversationItem;
      messages: MessageItem[];
      aiUsage: { usedToday: number; dailyLimit: number; remaining: number };
    }>(`/api/companion/conversations/${activeId}/messages`)
      .then((res) => {
        if (!mounted) return;
        setActiveConv(res.conversation);
        setMessages(res.messages);
        setAiUsage(res.aiUsage);
      })
      .catch((err) => {
        if (mounted) setError(err instanceof Error ? err.message : 'Unable to load messages.');
      });
    return () => {
      mounted = false;
    };
  }, [activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleNewConversation = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ conversation: ConversationItem }>(
        '/api/companion/conversations',
        { method: 'POST', body: { title: 'New Reflection', rememberContext: false } }
      );
      await loadConversations(res.conversation.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create conversation.');
    }
  };

  const handleToggleContext = async () => {
    if (!activeConv) return;
    const next = !activeConv.remember_context;
    try {
      await apiRequest(`/api/companion/conversations/${activeConv.id}`, {
        method: 'PATCH',
        body: { rememberContext: next },
      });
      setActiveConv({ ...activeConv, remember_context: next });
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConv.id ? { ...c, remember_context: next } : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update context preference.');
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await apiRequest(`/api/companion/conversations/${id}`, { method: 'DELETE' });
      const remaining = conversations.filter((c) => c.id !== id);
      setConversations(remaining);
      if (activeId === id) {
        setActiveId(remaining[0]?.id || null);
        if (!remaining.length) {
          setActiveConv(null);
          setMessages([]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete conversation.');
    }
  };

  const handleSend = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setNotice(null);
    setSending(true);

    try {
      let targetId = activeId;
      if (!targetId) {
        const created = await apiRequest<{ conversation: ConversationItem }>(
          '/api/companion/conversations',
          { method: 'POST', body: { title: 'New Reflection', rememberContext: false } }
        );
        targetId = created.conversation.id;
        setActiveId(targetId);
        setActiveConv(created.conversation);
      }

      if (!textOverride) setInput('');

      const res = await apiRequest<{
        userMessage: MessageItem;
        assistantMessage: MessageItem;
        notice: string | null;
        aiUsage: { usedToday: number; dailyLimit: number; remaining: number };
      }>(`/api/companion/conversations/${targetId}/messages`, {
        method: 'POST',
        body: { content },
      });

      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      setAiUsage(res.aiUsage);
      if (res.notice) setNotice(res.notice);
      await loadConversations(targetId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[#1F2330]">AI Companion</h1>
          <p className="text-sm text-[#5A6072] mt-1">
            A calm reflection partner for FOMO and comparison—not a therapist, doctor, or crisis service.
          </p>
        </div>
        {aiUsage && (
          <p className="font-mono text-xs text-[#676D80] tabular-nums">
            Daily AI reflections: {aiUsage.usedToday}/{aiUsage.dailyLimit} used
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px]">
        {/* Conversations List */}
        <aside className="lg:col-span-4 rounded-xl border border-[#E5E3EE] bg-white p-4 flex flex-col">
          <button
            type="button"
            onClick={handleNewConversation}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] transition-colors mb-4"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>New Conversation</span>
          </button>

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {loadingList ? (
              <p className="text-xs text-[#676D80] p-3">Loading conversations…</p>
            ) : conversations.length === 0 ? (
              <p className="text-xs text-[#676D80] p-3 leading-relaxed">
                No conversations yet. Start one above or pick a starter prompt to begin reflecting.
              </p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    conv.id === activeId
                      ? 'bg-[#ECEAF5] text-[#1F2330]'
                      : 'text-[#4E5466] hover:bg-[#F3F2F8]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(conv.id);
                      setNotice(null);
                      setError(null);
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="font-medium truncate">{conv.title}</p>
                    <p className="text-[11px] text-[#676D80] font-mono tabular-nums mt-0.5">
                      {conv.message_count} messages · {conv.remember_context ? 'Context on' : 'Stateless'}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.id)}
                    aria-label="Delete conversation"
                    className="p-1.5 rounded text-[#8A90A2] hover:text-[#8F3A28]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Active Chat Thread */}
        <section className="lg:col-span-8 rounded-xl border border-[#E5E3EE] bg-white flex flex-col overflow-hidden">
          {/* Context Consent Bar */}
          <div className="border-b border-[#ECEAF3] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#FDFCF9]">
            <p className="text-sm font-medium text-[#1F2330] truncate">
              {activeConv ? activeConv.title : 'Start a reflection'}
            </p>
            {activeConv && (
              <label className="inline-flex items-center gap-2 text-xs text-[#555B6E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeConv.remember_context}
                  onChange={handleToggleContext}
                  className="rounded border-[#CFCBD9] accent-[#4C5B8B]"
                />
                <span>Remember prior messages in this thread</span>
              </label>
            )}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="py-6 space-y-4">
                <p className="text-sm text-[#555B6E]">
                  Choose a reflection starter or write what is on your mind:
                </p>
                <div className="space-y-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending}
                      onClick={() => handleSend(prompt)}
                      className="block w-full text-left rounded-lg border border-[#E5E3EE] bg-[#FAF9F6] px-4 py-3 text-sm text-[#2F364C] hover:bg-[#F3F2F8] transition-colors"
                    >
                      “{prompt}”
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      msg.is_crisis === 1
                        ? 'border border-[#E8C5BD] bg-[#FDF5F3] text-[#4B231B]'
                        : msg.role === 'user'
                          ? 'bg-[#4C5B8B] text-white'
                          : 'border border-[#E5E3EE] bg-[#FAF9F6] text-[#1F2330]'
                    }`}
                  >
                    {msg.is_crisis === 1 && (
                      <div className="flex items-center gap-1.5 font-semibold text-[#8F3A28] mb-2">
                        <AlertTriangle className="h-4 w-4" />
                        <span>Crisis & Emergency Support Resources</span>
                      </div>
                    )}
                    {msg.content}
                    {msg.role === 'assistant' && msg.source === 'fallback' && (
                      <p className="mt-2 pt-2 border-t border-[#E5E3EE] text-[11px] text-[#676D80]">
                        Structured offline reflection fallback
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="text-xs text-[#676D80]">Reflecting thoughtfully…</div>
            )}
            <div ref={endRef} />
          </div>

          {notice && (
            <div className="mx-5 mb-2 rounded-lg border border-[#E5DEC9] bg-[#FBF8EE] px-3.5 py-2 text-xs text-[#6E5B24]">
              {notice}
            </div>
          )}
          {error && (
            <div role="alert" className="mx-5 mb-2 rounded-lg border border-[#E8C5BD] bg-[#FDF5F3] px-3.5 py-2 text-xs text-[#8F3A28]">
              {error}
            </div>
          )}

          {/* Message Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-[#ECEAF3] p-4 flex items-end gap-3 bg-white"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Share what triggered FOMO or comparison today…"
              className="flex-1 resize-none rounded-lg border border-[#DCD9E8] bg-[#FAF9F6] px-3.5 py-2 text-sm text-[#1F2330] focus:border-[#4C5B8B] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4C5B8B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3C4973] disabled:opacity-50 transition-colors shrink-0"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
