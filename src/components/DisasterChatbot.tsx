import {
  AlertTriangle,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ChatLanguage, ChatMessage, DisasterScenario } from '../types/disha';
import { safeFetchJson } from '../utils/safeFetchJson';

interface DisasterChatbotProps {
  scenario: DisasterScenario;
}

const WELCOME_MESSAGES: Record<ChatLanguage, string> = {
  English:
    'Hello. I am the DISHA Disaster Safety Assistant. Ask me for verified safety instructions on floods, cyclones, earthquakes, landslides, or emergency preparedness—and ask follow-up questions anytime.',
  Tamil:
    'வணக்கம். நான் DISHA பேரிடர் பாதுகாப்பு உதவியாளர். வெள்ளம், புயல், நிலநடுக்கம், நிலச்சரிவு மற்றும் அவசரகால பாதுகாப்பு வழிமுறைகள் குறித்து தமிழிலோ ஆங்கிலத்திலோ கேட்கலாம்.',
};

const QUICK_PROMPTS: Record<ChatLanguage, Array<{ label: string; query: string }>> = {
  English: [
    { label: 'Flood Safety', query: 'What immediate steps should a family take if floodwater enters the ground floor?' },
    { label: 'Cyclone Prep', query: 'How should we prepare our home and emergency kit before a severe cyclone hits?' },
    { label: 'Earthquake', query: 'What are the exact Drop, Cover, and Hold On steps during an earthquake?' },
    { label: 'Landslide', query: 'What are the early warning signs of a landslide and how do we evacuate safely?' },
  ],
  Tamil: [
    { label: 'வெள்ளப் பாதுகாப்பு', query: 'வீட்டிற்குள் வெள்ள நீர் புகுந்தால் உடனடியாக என்ன பாதுகாப்பு நடவடிக்கைகள் எடுக்க வேண்டும்?' },
    { label: 'புயல் முன்னெச்சரிக்கை', query: 'புயல் தாக்குவதற்கு முன் வீட்டையும் அவசரகாலப் பொருட்களையும் எப்படித் தயார்படுத்துவது?' },
    { label: 'நிலநடுக்கம்', query: 'நிலநடுக்கம் ஏற்படும்போது உடனடியாக என்ன பாதுகாப்பு முறைகளைப் பின்பற்ற வேண்டும்?' },
    { label: 'நிலச்சரிவு', query: 'நிலச்சரிவு ஏற்படும் அறிகுறிகள் என்ன, பாதுகாப்பாக வெளியேறுவது எப்படி?' },
  ],
};

function getNowTime(): string {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function DisasterChatbot({ scenario }: DisasterChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState<ChatLanguage>('English');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-en',
      role: 'assistant',
      text: WELCOME_MESSAGES.English,
      language: 'English',
      timestamp: getNowTime(),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, isSending]);

  const handleLanguageChange = (nextLang: ChatLanguage) => {
    setLanguage(nextLang);
    if (messages.length === 1 && messages[0].id.startsWith('welcome-')) {
      setMessages([
        {
          id: `welcome-${nextLang}`,
          role: 'assistant',
          text: WELCOME_MESSAGES[nextLang],
          language: nextLang,
          timestamp: getNowTime(),
        },
      ]);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${language}-${Date.now()}`,
        role: 'assistant',
        text: WELCOME_MESSAGES[language],
        language,
        timestamp: getNowTime(),
      },
    ]);
    setInputText('');
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      language,
      timestamp: getNowTime(),
    };

    const historyForApi = messages
      .filter((m) => !m.isError && !m.id.startsWith('welcome-'))
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMessage]);
    setInputText('');
    setIsSending(true);

    try {
      const data = await safeFetchJson<{ reply: string; timestamp?: string }>('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language,
          history: historyForApi,
          scenarioContext: `${scenario.name} — ${scenario.regionLabel} (${scenario.disasterType})`,
        }),
      });

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        language,
        timestamp: data.timestamp || getNowTime(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to reach DISHA Disaster Assistant right now.',
        language,
        timestamp: getNowTime(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(inputText);
  };

  const hasUserConversation = messages.some((m) => m.role === 'user');

  return (
    <>
      {/* Floating Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            aria-label="DISHA Disaster Assistance Chatbot"
            className="fixed bottom-20 right-4 z-50 flex h-[540px] max-h-[calc(100vh-6.5rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#0D1626] shadow-2xl sm:right-6 sm:w-[410px]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#091120] px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0" />
                  <h2 className="font-display text-sm font-semibold text-slate-50 truncate">
                    Disaster Safety Assistant
                  </h2>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                  Verified guidance · {scenario.shortTitle}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Language Switcher */}
                <div className="inline-flex rounded-md border border-slate-800 bg-[#070D18] p-0.5">
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('English')}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      language === 'English'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('Tamil')}
                    className={`rounded px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      language === 'Tamil'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    தமிழ்
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Reset conversation"
                  aria-label="Reset conversation"
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Close assistant"
                  aria-label="Close disaster assistance chatbot"
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Emergency Disclaimer Strip */}
            <div className="border-b border-slate-800/80 bg-[#070D18] px-4 py-2 text-[11px] text-slate-400">
              {language === 'Tamil'
                ? 'உயிராபத்து அவசர நிலைகளில் உடனே 112 என்ற எண்ணை அழைக்கவும்.'
                : 'For immediate life-threatening emergencies in India, call 112.'}
            </div>

            {/* Conversation History */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.isError
                          ? 'border border-orange-500/40 bg-orange-950/40 text-orange-200'
                          : isUser
                          ? 'bg-cyan-500/20 border border-cyan-500/35 text-slate-100'
                          : 'border border-slate-800 bg-[#091120] text-slate-200'
                      }`}
                    >
                      {msg.isError && (
                        <div className="mb-1 flex items-center gap-1.5 font-semibold text-orange-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>Assistant Notice</span>
                        </div>
                      )}
                      <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                    </div>
                    <span className="mt-1 px-1 font-mono text-[10px] text-slate-500 tabular-nums">
                      {isUser ? 'You' : 'DISHA AI'} · {msg.timestamp}
                    </span>
                  </div>
                );
              })}

              {/* Quick Topic Starters before first user question */}
              {!hasUserConversation && !isSending && (
                <div className="space-y-2 pt-2">
                  <div className="text-[11px] font-medium text-slate-400">
                    {language === 'Tamil' ? 'விரைவு தலைப்புகள்' : 'Quick Safety Topics'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS[language].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => void sendMessage(item.query)}
                        className="rounded-md border border-slate-700/80 bg-[#070D18] px-2.5 py-1.5 text-[11px] font-medium text-cyan-300 transition-colors hover:border-cyan-500/60 hover:bg-cyan-500/10 cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isSending && (
                <div className="flex items-start">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#091120] px-3.5 py-2.5 text-xs text-slate-300">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                    <span>
                      {language === 'Tamil'
                        ? 'பாதுகாப்பு தகவல்கள் தயாராகின்றன...'
                        : 'Preparing verified safety guidance...'}
                    </span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Footer */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-slate-800 bg-[#091120] p-3"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                disabled={isSending}
                placeholder={
                  language === 'Tamil'
                    ? 'வெள்ளம், புயல், நிலநடுக்கம் பற்றி கேளுங்கள்...'
                    : 'Ask about floods, cyclones, earthquakes, or follow-ups...'
                }
                className="flex-1 rounded-lg border border-slate-700 bg-[#070D18] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSending || !inputText.trim()}
                aria-label="Send message"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 shrink-0 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Chatbot Launcher Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Close Disaster Safety Assistant' : 'Open Disaster Safety Assistant'}
        aria-expanded={isOpen}
        className="fixed bottom-4 right-4 z-50 inline-flex h-12 items-center gap-2.5 rounded-xl border border-cyan-400/50 bg-cyan-500 px-4 text-xs font-semibold text-slate-950 shadow-lg transition-transform hover:scale-[1.02] hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 sm:bottom-6 sm:right-6 cursor-pointer"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">Close Assistant</span>
          </>
        ) : (
          <>
            <MessageSquare className="h-4 w-4 shrink-0" />
            <span className="whitespace-nowrap">Disaster Assistant</span>
          </>
        )}
      </button>
    </>
  );
}
