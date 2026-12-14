import React, { useState } from 'react';
import { Bot, Send } from 'lucide-react';
import { apiPost } from '../api/client';

interface Message {
  role: 'user' | 'assistant';
  text: string;
  sources?: string[];
}

const SAMPLE_QUESTIONS = [
  'What is the groundwater situation in Hosapete taluk?',
  'How can groundwater recharge be improved?',
  'What does the prediction model accuracy mean?',
  'What water quality information is available for Davangere?',
];

export const AssistantPage: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      text: 'Hello! I am Aqua Assistant. Ask me about Karnataka groundwater levels, taluk trends, water quality records, ML predictions, or recharge practices.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendQuery = async (q: string) => {
    if (!q.trim()) return;
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const res = await apiPost<{ answer: string; sources: string[] }>('/api/assistant/query', {
        question: q,
      });
      setMessages((m) => [...m, { role: 'assistant', text: res.answer, sources: res.sources }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: err instanceof Error ? err.message : 'Unable to reach Aqua Assistant backend.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-8 max-w-4xl mx-auto flex flex-col gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold text-gradient-aqua flex items-center gap-2">
          <Bot className="w-7 h-7 text-aqua" /> Aqua Assistant
        </h1>
        <p className="text-xs text-slate-300 mt-1">
          Dataset-backed groundwater retrieval assistant (free local mode, never invents measurements)
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SAMPLE_QUESTIONS.map((sq) => (
          <button
            key={sq}
            onClick={() => sendQuery(sq)}
            className="px-3 py-1.5 rounded-full bg-white/5 border border-white/15 text-xs text-slate-200 hover:border-aqua/40 hover:text-aqua"
          >
            {sq}
          </button>
        ))}
      </div>

      <div className="glass-panel rounded-2xl p-5 flex-1 min-h-[380px] max-h-[520px] overflow-y-auto space-y-3">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`p-3.5 rounded-xl text-sm max-w-[85%] ${
              m.role === 'user'
                ? 'ml-auto bg-aqua/20 border border-aqua/30 text-ice'
                : 'bg-white/5 border border-white/10 text-slate-200'
            }`}
          >
            <p className="leading-relaxed">{m.text}</p>
            {m.sources && m.sources.length > 0 && (
              <div className="mt-2 text-[10px] text-aqua/80">
                Sources: {m.sources.join(' • ')}
              </div>
            )}
          </div>
        ))}
        {loading && <div className="text-xs text-aqua">Querying groundwater database...</div>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about a district, taluk, water quality, or recharge..."
          className="flex-1 px-4 py-3 rounded-xl bg-midnight/80 border border-white/15 text-sm text-ice focus:outline-none focus:border-aqua"
        />
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-3 rounded-xl bg-aqua text-midnight font-semibold text-sm hover:bg-aqua/90 flex items-center gap-1.5"
        >
          <Send className="w-4 h-4" /> Send
        </button>
      </form>
    </div>
  );
};

