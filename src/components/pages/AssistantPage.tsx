import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  PhoneCall,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChatLanguage, ChatMessage, DisasterScenario, SiteRoute } from '../../types/disha';
import { safeFetchJson } from '../../utils/safeFetchJson';
import { ROUTE_PATHS } from '../PublicNavbar';

interface AssistantPageProps {
  scenario: DisasterScenario;
  onNavigate: (route: SiteRoute) => void;
}

const WELCOME_MESSAGES: Record<ChatLanguage, string> = {
  English:
    'Hello. I am the DISHA Disaster Safety Assistant. Ask me for clear, verified emergency safety steps on floods, cyclones, earthquakes, landslides, power hazards, or family preparedness—and continue with follow-up questions anytime.',
  Tamil:
    'வணக்கம். நான் DISHA பேரிடர் பாதுகாப்பு உதவியாளர். வெள்ளம், புயல், நிலநடுக்கம், நிலச்சரிவு மற்றும் அவசரகால பாதுகாப்பு வழிமுறைகள் குறித்து தமிழிலோ ஆங்கிலத்திலோ கேட்கலாம்.',
};

const QUICK_TOPICS: Record<ChatLanguage, Array<{ title: string; query: string }>> = {
  English: [
    {
      title: 'Urban Flood Evacuation',
      query: 'What immediate steps should a family take if floodwater enters the ground floor?',
    },
    {
      title: 'Severe Cyclone Readiness',
      query: 'How should we prepare our home, power supply, and emergency kit before a severe cyclone hits?',
    },
    {
      title: 'Earthquake Safety Protocol',
      query: 'What are the exact Drop, Cover, and Hold On steps during and immediately after an earthquake?',
    },
    {
      title: 'Landslide Early Signs',
      query: 'What are the early warning signs of a landslide and how do residents evacuate safely?',
    },
    {
      title: 'Electrical & Water Safety',
      query: 'What electrical and drinking-water precautions should households follow after heavy flooding?',
    },
  ],
  Tamil: [
    {
      title: 'வெள்ளப் பாதுகாப்பு',
      query: 'வீட்டிற்குள் வெள்ள நீர் புகுந்தால் உடனடியாக என்ன பாதுகாப்பு நடவடிக்கைகள் எடுக்க வேண்டும்?',
    },
    {
      title: 'புயல் முன்னெச்சரிக்கை',
      query: 'புயல் தாக்குவதற்கு முன் வீட்டையும் அவசரகாலப் பொருட்களையும் எப்படித் தயார்படுத்துவது?',
    },
    {
      title: 'நிலநடுக்கம் பாதுகாப்பு',
      query: 'நிலநடுக்கம் ஏற்படும்போது உடனடியாக என்ன பாதுகாப்பு முறைகளைப் பின்பற்ற வேண்டும்?',
    },
    {
      title: 'நிலச்சரிவு எச்சரிக்கை',
      query: 'நிலச்சரிவு ஏற்படும் அறிகுறிகள் என்ன, பாதுகாப்பாக வெளியேறுவது எப்படி?',
    },
  ],
};

function getNowTime(): string {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

export function AssistantPage({ scenario, onNavigate }: AssistantPageProps) {
  const [language, setLanguage] = useState<ChatLanguage>('English');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-page-en',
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
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleLanguageChange = (nextLang: ChatLanguage) => {
    setLanguage(nextLang);
    if (messages.length === 1 && messages[0].id.startsWith('welcome-')) {
      setMessages([
        {
          id: `welcome-page-${nextLang}`,
          role: 'assistant',
          text: WELCOME_MESSAGES[nextLang],
          language: nextLang,
          timestamp: getNowTime(),
        },
      ]);
    }
  };

  const handleReset = () => {
    setMessages([
      {
        id: `welcome-page-${language}-${Date.now()}`,
        role: 'assistant',
        text: WELCOME_MESSAGES[language],
        language,
        timestamp: getNowTime(),
      },
    ]);
    setInputText('');
    inputRef.current?.focus();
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800/90 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-2xl">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            04 · AI Disaster Assistant
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50">
            Bilingual Disaster Safety &amp; Preparedness Assistant
          </h1>
          <p className="text-sm text-slate-400">
            Ask Gemini-powered safety questions in English or Tamil about floods, cyclones,
            earthquakes, landslides, medical triage, and household readiness.
          </p>
        </div>

        <a
          href={ROUTE_PATHS.resources}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('resources');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0D1626] px-4 py-2.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap shrink-0 self-start lg:self-auto"
        >
          <span>View Emergency Helplines</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Main Split Layout: Sidebar Guidance + Interactive Chat Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Guidance & Topic Starters */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-orange-500/35 bg-orange-950/20 p-5 space-y-2.5">
            <div className="flex items-center gap-2 font-display text-sm font-semibold text-orange-300">
              <PhoneCall className="h-4 w-4 shrink-0" />
              <span>Life-Threatening Emergency</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {language === 'Tamil'
                ? 'உயிராபத்து அவசர நிலைகளில் உடனடியாக 112 (தேசிய அவசர உதவி எண்) அல்லது 1078 (NDMA) என்ற எண்ணை அழைக்கவும்.'
                : 'If you or someone nearby is in immediate danger, contact India National Emergency Response at 112 or NDMA Helpline at 1078.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-3">
            <div className="font-display text-sm font-semibold text-slate-100">
              {language === 'Tamil' ? 'விரைவு பாதுகாப்புத் தலைப்புகள்' : 'Quick Safety Topics'}
            </div>
            <p className="text-xs text-slate-400">
              {language === 'Tamil'
                ? 'கீழே உள்ள தலைப்பைத் தேர்ந்தெடுத்து உடனடியாகப் பதில் பெறலாம்:'
                : 'Select a hazard scenario below to start a verified safety conversation:'}
            </p>
            <div className="space-y-2">
              {QUICK_TOPICS[language].map((topic) => (
                <button
                  key={topic.title}
                  type="button"
                  disabled={isSending}
                  onClick={() => void sendMessage(topic.query)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#091120] px-3.5 py-2.5 text-left text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50 cursor-pointer"
                >
                  <span>{topic.title}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1626] p-5 space-y-2 text-xs text-slate-400">
            <div className="font-medium text-slate-200">Active Scenario Context</div>
            <div className="text-cyan-300">{scenario.name}</div>
            <div>{scenario.regionLabel}</div>
          </div>
        </aside>

        {/* Right Interactive Gemini Chat Interface */}
        <section
          aria-label="DISHA AI Disaster Assistant Conversation"
          className="lg:col-span-8 flex h-[600px] flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0D1626]"
        >
          {/* Chat Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#091120] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0" />
              <div>
                <div className="font-display text-sm font-semibold text-slate-50">
                  DISHA Disaster Safety Assistant
                </div>
                <div className="text-[11px] text-slate-400">
                  Multi-turn Gemini AI guidance · {scenario.shortTitle}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-md border border-slate-800 bg-[#070D18] p-0.5">
                <button
                  type="button"
                  onClick={() => handleLanguageChange('English')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    language === 'English'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageChange('Tamil')}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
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
                onClick={handleReset}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.isError
                        ? 'border border-orange-500/40 bg-orange-950/40 text-orange-200'
                        : isUser
                        ? 'border border-cyan-500/35 bg-cyan-500/15 text-slate-100'
                        : 'border border-slate-800 bg-[#091120] text-slate-200'
                    }`}
                  >
                    {msg.isError && (
                      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-orange-300">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Assistant Notice</span>
                      </div>
                    )}
                    <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                  </div>
                  <span className="mt-1 px-1 font-mono text-[11px] text-slate-500 tabular-nums">
                    {isUser ? 'You' : 'DISHA AI'} · {msg.timestamp}
                  </span>
                </div>
              );
            })}

            {isSending && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#091120] px-4 py-3 text-xs text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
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

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2.5 border-t border-slate-800 bg-[#091120] p-4"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isSending}
              placeholder={
                language === 'Tamil'
                  ? 'வெள்ளம், புயல், நிலநடுக்கம் அல்லது தொடர் கேள்விகளைக் கேளுங்கள்...'
                  : 'Ask about floods, cyclones, earthquakes, landslides, or follow-up questions...'
              }
              className="flex-1 rounded-lg border border-slate-700 bg-[#070D18] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || !inputText.trim()}
              aria-label="Send message"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
