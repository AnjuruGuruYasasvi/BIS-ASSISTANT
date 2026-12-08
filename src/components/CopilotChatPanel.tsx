import { ArrowUp, Bot, AlertCircle, Loader2, Trash2 } from 'lucide-react';
import { useState, useRef, useEffect, type FormEvent } from 'react';
import { api } from '../api';
import type { CopilotMessage } from '../types';

interface CopilotChatPanelProps {
  compact?: boolean;
  className?: string;
}

export function CopilotChatPanel({ compact = false, className = '' }: CopilotChatPanelProps) {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  async function handleSend(e?: FormEvent) {
    if (e) e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: CopilotMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const response = await api.chatCopilot({
        message: trimmed,
        sessionId,
        history: nextHistory
          .filter((m) => !m.error)
          .map((m) => ({ role: m.role, content: m.content })),
      });
      setSessionId(response.sessionId);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.answer,
          citations: response.citations,
        },
      ]);
    } catch (err) {
      const errText = err instanceof Error ? err.message : 'Unable to reach BIS Copilot.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: errText,
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className={`flex flex-col rounded-2xl bg-[#111111] border border-white/15 overflow-hidden ${
        compact ? 'h-[460px]' : 'h-[500px]'
      } ${className}`}
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-white/12 flex items-center justify-between bg-[#141414]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg border border-white/20 flex items-center justify-center bg-white/[0.04]">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-white leading-tight">BIS Copilot</p>
            <p className="text-xs text-[#A1A1AA]">Standards, QCO &amp; CRS Assistant</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setSessionId(undefined);
            }}
            title="Clear conversation"
            className="text-xs text-[#A1A1AA] hover:text-white inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Messages Viewport */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-start justify-center text-left max-w-md mx-auto space-y-3">
            <p className="text-sm font-medium text-white">
              Ask any question about Indian Standards, CRS / ISI schemes, SAR thresholds, or QCO mandates.
            </p>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Responses are synthesized directly from indexed BIS standards (including IS 13252 Part 1, IS 16333 Part 3, IS 16046, and active MeitY / DPIIT Quality Control Orders).
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-white text-[#0B0B0B] font-medium'
                    : msg.error
                      ? 'bg-[#1C1212] border border-red-400/35 text-red-200'
                      : 'bg-[#171717] border border-white/12 text-white'
                }`}
              >
                {msg.error ? (
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
                    <span>{msg.content}</span>
                  </div>
                ) : (
                  <div className="whitespace-pre-line">{msg.content}</div>
                )}

                {msg.citations && msg.citations.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-2">
                    {msg.citations.map((cite) => (
                      <span
                        key={cite}
                        className="font-mono text-[11px] text-[#E4E4E7] border border-white/20 bg-white/[0.04] px-2 py-0.5 rounded"
                      >
                        {cite}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-start">
            <div className="rounded-xl px-4 py-3 bg-[#171717] border border-white/12 text-xs text-[#A1A1AA] inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              <span>Retrieving BIS standards &amp; synthesizing response...</span>
            </div>
          </div>
        )}
      </div>

      {/* Empty Input Bar */}
      <form onSubmit={handleSend} className="p-3.5 border-t border-white/12 bg-[#141414]">
        <div className="flex items-center gap-2 rounded-xl bg-[#0B0B0B] border border-white/15 focus-within:border-white/50 px-3.5 py-2 transition-colors">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a product, IS standard, or QCO requirement..."
            aria-label="Ask BIS Copilot"
            className="flex-1 bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length === 0}
            aria-label="Send question to BIS Copilot"
            className="w-8 h-8 rounded-lg bg-white text-[#0B0B0B] flex items-center justify-center hover:bg-neutral-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
