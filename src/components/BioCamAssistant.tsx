import React, { useState } from 'react';
import { Bot, Languages, Send } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { AssistantLanguage } from '../types.ts';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS: Record<AssistantLanguage, string[]> = {
  en: [
    'How do I distinguish a Monstera deliciosa from a split-leaf Philodendron?',
    'What soil pH and drainage suit Curcuma longa (Turmeric)?',
    'Why are my indoor fern frond tips turning brown?',
  ],
  ta: [
    'துளசி (Ocimum tenuiflorum) செடியை ஆரோக்கியமாக வளர்க்கும் வழிமுறைகள் என்ன?',
    'மஞ்சள் செடியின் இலைகள் மஞ்சளாக மாறுவதற்கான காரணங்கள் என்ன?',
    'வீட்டுத் தோட்டத்தில் பல்லுயிர் பெருக்கத்தை எவ்வாறு ஊக்குவிப்பது?',
  ],
  hi: [
    'तुलसी (Ocimum tenuiflorum) के पौधे की देखभाल और पानी देने का सही तरीका क्या है?',
    'पत्तों पर भूरे धब्बे और फंगल रोगों से बचाव कैसे करें?',
    'जंगली मशरूम की पहचान करते समय किन सुरक्षा सावधानियों का ध्यान रखना चाहिए?',
  ],
};

export const BioCamAssistant: React.FC<{
  defaultLanguage?: AssistantLanguage;
}> = ({ defaultLanguage = 'en' }) => {
  const [language, setLanguage] = useState<AssistantLanguage>(defaultLanguage);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Hello, I am BioCam AI by Eta Helix. Ask me about plant identification, botanical care, biodiversity, or conservation in English, Tamil (தமிழ்), or Hindi (हिन्दी).',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;
    setError(null);
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    try {
      const res = await apiFetch<{ reply: string }>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          language,
          history: messages,
        }),
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach BioCam AI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold text-[#0D1A13] dark:text-[#F4F3EE]">
            BioCam AI Botanical Assistant
          </h1>
          <p className="mt-1 text-sm text-[#3B4D43] dark:text-[#B9C7BE]">
            Ask questions about plant biology, species care, ecology, and conservation in English,
            Tamil, or Hindi.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#EFECE3] dark:bg-[#0D1712] p-1 border border-emerald-900/10 dark:border-emerald-100/10 self-start">
          <Languages className="w-4 h-4 text-emerald-700 dark:text-emerald-300 mx-2" />
          {[
            { id: 'en' as const, label: 'English' },
            { id: 'ta' as const, label: 'தமிழ் (Tamil)' },
            { id: 'hi' as const, label: 'हिन्दी (Hindi)' },
          ].map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => setLanguage(lang.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                language === lang.id
                  ? 'bg-emerald-700 text-white'
                  : 'text-[#3B4D43] dark:text-[#B9C7BE]'
              }`}
            >
              {lang.label}
            </button>
          ))}
        </div>
      </div>

      {/* Starter prompts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {STARTER_PROMPTS[language].map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => sendMessage(prompt)}
            className="text-left rounded-xl border border-emerald-900/12 dark:border-emerald-200/12 bg-white dark:bg-[#0D1712] p-3.5 text-xs text-[#27382E] dark:text-[#CBD7D0] hover:border-emerald-600/45 transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat container */}
      <div className="rounded-2xl border border-emerald-900/15 dark:border-emerald-200/15 bg-white dark:bg-[#0D1712] flex flex-col h-[460px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-[#F3F1E9] dark:bg-[#13211A] text-[#0D1A13] dark:text-[#F4F3EE]'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                    <Bot className="w-3.5 h-3.5" />
                    BioCam AI
                  </div>
                )}
                {msg.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-[#F3F1E9] dark:bg-[#13211A] px-4 py-3 text-xs text-[#56695E] dark:text-[#8CA094]">
                BioCam AI is composing a botanical response...
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="mx-5 mb-2 rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-4 border-t border-emerald-900/10 dark:border-emerald-100/10 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              language === 'ta'
                ? 'தாவரவியல் கேள்வியை இங்கே உள்ளிடவும்...'
                : language === 'hi'
                ? 'यहाँ अपना वनस्पति विज्ञान प्रश्न लिखें...'
                : 'Ask about species, soil, plant biology, or conservation...'
            }
            className="flex-1 rounded-xl border border-emerald-900/15 dark:border-emerald-200/15 bg-[#FAF9F5] dark:bg-[#070D0A] px-4 py-2.5 text-sm focus:outline-none focus:border-emerald-600"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
};
