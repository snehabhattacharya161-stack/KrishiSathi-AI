import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  Volume2,
  Square,
  BrainCircuit,
  MessageSquarePlus,
  Sparkles,
  CheckCircle2,
  CalendarClock,
  RotateCcw,
} from 'lucide-react';
import type {
  AdvisorChatResponse,
  ChatMessage,
  ChatSession,
  Language,
  Plot,
} from '../types';
import { t } from '../i18n';
import { useBengaliVoice } from '../hooks/useBengaliVoice';

interface AiAdvisorProps {
  lang: Language;
  plots: Plot[];
  sessions: ChatSession[];
  activeSessionId: string | null;
  messages: ChatMessage[];
  lastResponseMeta: AdvisorChatResponse | null;
  speechRate: number;
  autoSpeak: boolean;
  demoModeOpen: boolean;
  onToggleDemoMode: () => void;
  onSelectSession: (sessionId: string) => Promise<void>;
  onStartFreshSession: (title?: string, demoStage?: number) => Promise<string>;
  onSendMessage: (
    message: string,
    options?: { sessionId?: string; plotId?: string; demoStage?: number }
  ) => Promise<AdvisorChatResponse | null>;
  onResetDemo: () => Promise<void>;
}

const DEMO_STAGE_PROMPTS = [
  {
    stage: 1,
    labelBn: 'দিন ১: সেভ',
    labelEn: 'Day 1: Save',
    descBn: '৫ বিঘা আমন ধান, ১৫ দিন আগে বপন ও বাদামি দাগের তথ্য সংরক্ষণ করুন।',
    descEn: 'Farmer reports 5 bigha Aman paddy, sown 15 days ago, brown leaf spots.',
    prompt: 'আমার ৫ বিঘা জমিতে আমন ধান আছে। ১৫ দিন আগে বীজ বপন করেছি। পাতায় বাদামি দাগ দেখা যাচ্ছে।',
  },
  {
    stage: 2,
    labelBn: 'দিন ২: নতুন সেশন',
    labelEn: 'Day 2: Return (Fresh)',
    descBn: 'পুরানো চ্যাট প্রিলোড না করেই একদম নতুন সেশন শুরু করুন।',
    descEn: 'Start a completely fresh conversation without preloading old chat messages.',
    prompt: '',
  },
  {
    stage: 3,
    labelBn: 'দিন ৩: স্মৃতি উদ্ধার',
    labelEn: 'Day 3: Retrieve',
    descBn: 'নতুন সেশনে Geniffy briefing() থেকে আগের জমির সমস্যা মনে করিয়ে দিন।',
    descEn: 'Ask in the fresh session to retrieve prior history via Geniffy briefing().',
    prompt: 'আমার আগের জমির সমস্যাটা মনে আছে?',
  },
  {
    stage: 4,
    labelBn: 'দিন ৪: চালিয়ে যান',
    labelEn: 'Day 4: Continue',
    descBn: 'দাগ কমেছে জানান — চিকিৎসা ইতিহাস আপডেট, নতুন কাজ ও ফলো-আপ নির্ধারণ হবে।',
    descEn: 'Report spots improved — saves outcome, updates treatment history, schedules follow-up.',
    prompt: 'আগের পরামর্শ অনুযায়ী ব্যবস্থা নিয়েছি। এখন দাগ কমেছে।',
  },
];

export const AiAdvisor: React.FC<AiAdvisorProps> = ({
  lang,
  plots,
  sessions,
  activeSessionId,
  messages,
  lastResponseMeta,
  speechRate,
  autoSpeak,
  demoModeOpen,
  onToggleDemoMode,
  onSelectSession,
  onStartFreshSession,
  onSendMessage,
  onResetDemo,
}) => {
  const [inputText, setInputText] = useState('');
  const [selectedPlotId, setSelectedPlotId] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [activeDemoStep, setActiveDemoStep] = useState<number>(1);
  const [expandedBriefingId, setExpandedBriefingId] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const {
    speechSupported,
    ttsSupported,
    isListening,
    voiceStatus,
    speakingMsgId,
    startListening,
    speakText,
  } = useBengaliVoice(lang, (transcript) => setInputText(transcript));

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInputText('');
    try {
      const res = await onSendMessage(trimmed, {
        sessionId: activeSessionId || undefined,
        plotId: selectedPlotId || undefined,
      });
      if (res && autoSpeak && ttsSupported) {
        speakText(res.assistant_message.id, res.assistant_message.content, speechRate);
      }
    } finally {
      setSending(false);
    }
  };

  // IME-safe Enter-to-submit per Modern Web Guidance
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  };

  const runDemoStage = async (stageNum: number) => {
    setSending(true);
    try {
      if (stageNum === 1) {
        const sid = await onStartFreshSession('দিন ১: ফসল ও সমস্যা সেভ (Day 1)', 1);
        const res = await onSendMessage(DEMO_STAGE_PROMPTS[0].prompt, {
          sessionId: sid,
          demoStage: 1,
        });
        setActiveDemoStep(2);
        if (res && autoSpeak && ttsSupported) {
          speakText(res.assistant_message.id, res.assistant_message.content, speechRate);
        }
      } else if (stageNum === 2) {
        await onStartFreshSession('দিন ২–৪: নতুন সেশন (Fresh Session)', 2);
        setActiveDemoStep(3);
      } else if (stageNum === 3) {
        const res = await onSendMessage(DEMO_STAGE_PROMPTS[2].prompt, {
          sessionId: activeSessionId || undefined,
          demoStage: 3,
        });
        setActiveDemoStep(4);
        if (res && autoSpeak && ttsSupported) {
          speakText(res.assistant_message.id, res.assistant_message.content, speechRate);
        }
      } else if (stageNum === 4) {
        const res = await onSendMessage(DEMO_STAGE_PROMPTS[3].prompt, {
          sessionId: activeSessionId || undefined,
          demoStage: 4,
        });
        setActiveDemoStep(4);
        if (res && autoSpeak && ttsSupported) {
          speakText(res.assistant_message.id, res.assistant_message.content, speechRate);
        }
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1B4332]">
            {t(lang, 'AI কৃষি পরামর্শদাতা', 'AI Farm Advisor')}
          </h1>
          <p className="text-sm text-[#596054]">
            {t(
              lang,
              'প্রতিটি উত্তরের আগে Geniffy স্মৃতি ও জমির রেকর্ড যাচাই করা হয়।',
              'Retrieves your Geniffy space and farm records before every reply.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleDemoMode}
            className={`min-h-11 px-4 rounded-xl font-semibold text-sm inline-flex items-center gap-2 border transition-colors ${
              demoModeOpen
                ? 'bg-[#1B4332] text-white border-[#1B4332]'
                : 'bg-white text-[#1B4332] border-[#2D6A4F] hover:bg-[#F0EADC]'
            }`}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, '৪-ধাপ স্মৃতি ডেমো', '4-Stage Memory Demo')}</span>
          </button>

          <button
            type="button"
            onClick={() => onStartFreshSession(t(lang, 'নতুন কথাবার্তা (Fresh)', 'Fresh Conversation'))}
            className="min-h-11 px-4 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-semibold text-sm inline-flex items-center gap-2"
          >
            <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'নতুন সেশন', 'Fresh Chat')}</span>
          </button>
        </div>
      </div>

      {/* 4-Stage Judge Demo Stepper */}
      {demoModeOpen && (
        <section
          aria-label={t(lang, '৪-ধাপ ডেমো মোড', '4-Stage Memory Demo Mode')}
          className="rounded-2xl bg-[#E8F3EC] border-2 border-[#40916C] p-4 sm:p-5 space-y-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-[#1B4332] text-base sm:text-lg">
                {t(
                  lang,
                  'বাধ্যতামূলক ৪-ধাপ ডেমো: সেভ → ফিরে আসুন → স্মৃতি উদ্ধার → চালিয়ে যান',
                  'Mandatory 4-Stage Demo: Save → Return → Retrieve → Continue'
                )}
              </h2>
              <p className="text-xs sm:text-sm text-[#3D4A3E]">
                {t(
                  lang,
                  'প্রতিটি ধাপ আসল FastAPI ব্যাকএন্ড, SQLite এবং Geniffy API কল চালায় (কোনো হার্ডকোড উত্তর নয়)।',
                  'Each stage runs real backend, SQLite, and Geniffy operations (no hardcoded retrieval).'
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={sending}
              onClick={async () => {
                await onResetDemo();
                setActiveDemoStep(1);
              }}
              className="min-h-10 px-3 rounded-lg bg-white border border-[#B7E4C7] text-[#1B4332] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t(lang, 'ডেমো রিসেট', 'Reset Demo')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {DEMO_STAGE_PROMPTS.map((item) => {
              const isCurrent = activeDemoStep === item.stage;
              return (
                <div
                  key={item.stage}
                  className={`rounded-xl p-3.5 bg-white border flex flex-col justify-between gap-3 ${
                    isCurrent ? 'border-[#1B4332] ring-2 ring-[#52B788]/40' : 'border-[#CBE5D4]'
                  }`}
                >
                  <div className="space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#2D6A4F]">
                      {lang === 'bn' ? item.labelBn : item.labelEn}
                    </span>
                    <p className="text-xs text-[#596054] leading-relaxed">
                      {lang === 'bn' ? item.descBn : item.descEn}
                    </p>
                    {item.prompt && (
                      <p className="text-xs bg-[#FAF7F0] rounded-lg p-2 text-[#1F241D] font-medium">
                        “{item.prompt}”
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => runDemoStage(item.stage)}
                    className="min-h-11 w-full rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white text-xs font-bold px-3"
                  >
                    {t(lang, `ধাপ ${item.stage} চালান`, `Run Stage ${item.stage}`)}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Session & Plot Selectors */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label htmlFor="chat-session-select" className="text-xs font-semibold text-[#596054]">
            {t(lang, 'সেশন:', 'Session:')}
          </label>
          <select
            id="chat-session-select"
            value={activeSessionId || ''}
            onChange={(e) => e.target.value && onSelectSession(e.target.value)}
            className="min-h-10 rounded-xl border border-[#DCD4C0] bg-white px-3 text-sm"
          >
            {sessions.length === 0 && <option value="">{t(lang, 'নতুন সেশন', 'New Session')}</option>}
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </div>

        {plots.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="chat-plot-select" className="text-xs font-semibold text-[#596054]">
              {t(lang, 'জমি:', 'Plot:')}
            </label>
            <select
              id="chat-plot-select"
              value={selectedPlotId}
              onChange={(e) => setSelectedPlotId(e.target.value)}
              className="min-h-10 rounded-xl border border-[#DCD4C0] bg-white px-3 text-sm"
            >
              <option value="">{t(lang, 'স্বয়ংক্রিয় নির্বাচন', 'Auto-detect plot')}</option>
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.current_crop})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Save Confirmation / Backend Execution Status Strip */}
      {lastResponseMeta && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-white border border-[#DCD4C0] px-4 py-2.5 text-xs flex flex-wrap items-center gap-3 text-[#3D4A3E]"
        >
          <span className="inline-flex items-center gap-1 font-semibold text-[#1B4332]">
            <BrainCircuit className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            {lastResponseMeta.memory_retrieved
              ? t(lang, 'Geniffy স্মৃতি ব্যবহৃত হয়েছে', 'Farm Memory Retrieved')
              : t(lang, 'নতুন স্মৃতি তৈরি হচ্ছে', 'Building Farm Memory')}
            {' · '}
            {lastResponseMeta.memory_mode}
          </span>
          {lastResponseMeta.memory_saved && (
            <span className="inline-flex items-center gap-1 text-[#1B4332] bg-[#D8F3DC] px-2.5 py-0.5 rounded-full font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              {t(lang, 'তথ্য সংরক্ষিত হয়েছে', 'Facts Saved to Memory')}
            </span>
          )}
          {lastResponseMeta.saved_facts.map((fact, idx) => (
            <span key={idx} className="bg-[#FAF7F0] border border-[#E5DEC9] px-2 py-0.5 rounded-md">
              {fact}
            </span>
          ))}
        </div>
      )}

      {/* Conversation History */}
      <div className="rounded-2xl bg-white border border-[#DCD4C0] p-4 sm:p-5 min-h-[320px] max-h-[52vh] overflow-y-auto space-y-4 shadow-sm">
        {messages.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <BrainCircuit className="w-10 h-10 text-[#40916C] mx-auto" aria-hidden="true" />
            <p className="font-bold text-[#1B4332]">
              {t(
                lang,
                'এটি একটি সম্পূর্ণ নতুন সেশন। আপনার জমির কথা বলুন বা প্রশ্ন করুন!',
                'Fresh conversation started. Speak or type in Bengali to ask your farm advisor!'
              )}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setInputText('আমার ৫ বিঘা জমিতে আমন ধান আছে। ১৫ দিন আগে বীজ বপন করেছি। পাতায় বাদামি দাগ দেখা যাচ্ছে।')
                }
                className="min-h-10 px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-[#F0EADC] border border-[#DCD4C0] text-xs font-medium"
              >
                “আমার ৫ বিঘা জমিতে আমন ধান আছে...”
              </button>
              <button
                type="button"
                onClick={() => setInputText('আমার আগের জমির সমস্যাটা মনে আছে?')}
                className="min-h-10 px-3 py-1.5 rounded-xl bg-[#FAF7F0] hover:bg-[#F0EADC] border border-[#DCD4C0] text-xs font-medium"
              >
                “আমার আগের জমির সমস্যাটা মনে আছে?”
              </button>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[90%] sm:max-w-[78%] rounded-2xl p-4 space-y-2.5 ${
                    isUser
                      ? 'bg-[#1B4332] text-white rounded-br-sm'
                      : 'bg-[#FAF7F0] border border-[#DCD4C0] text-[#1F241D] rounded-bl-sm'
                  }`}
                >
                  {!isUser && msg.memory_used && (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedBriefingId(expandedBriefingId === msg.id ? null : msg.id)
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332] text-xs font-bold"
                      >
                        <BrainCircuit className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {t(lang, 'জমির পুরোনো স্মৃতি ব্যবহার করা হয়েছে', 'Using Farm Memory')}
                        </span>
                      </button>
                      {expandedBriefingId === msg.id && msg.memory_snippet && (
                        <pre className="text-xs whitespace-pre-wrap bg-white border border-[#CBE5D4] rounded-xl p-2.5 text-[#3D4A3E]">
                          {msg.memory_snippet}
                        </pre>
                      )}
                    </div>
                  )}

                  <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed">
                    {msg.content}
                  </p>

                  {!isUser && (msg.next_action || msg.when_to_do) && (
                    <div className="rounded-xl bg-[#E8F3EC] border border-[#B7E4C7] p-3 text-xs sm:text-sm space-y-1">
                      {msg.next_action && (
                        <p className="font-bold text-[#1B4332]">
                          {t(lang, 'পরবর্তী কাজ:', 'Next Action:')} {msg.next_action}
                        </p>
                      )}
                      {msg.when_to_do && (
                        <p className="text-[#2D6A4F] inline-flex items-center gap-1 font-semibold">
                          <CalendarClock className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {t(lang, 'কখন করবেন:', 'When:')} {msg.when_to_do}
                          </span>
                        </p>
                      )}
                    </div>
                  )}

                  {!isUser && ttsSupported && (
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => speakText(msg.id, msg.content, speechRate)}
                        className="min-h-10 px-3 rounded-lg bg-white border border-[#DCD4C0] hover:bg-[#F0EADC] text-[#1B4332] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        {speakingMsgId === msg.id ? (
                          <>
                            <Square className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{t(lang, 'থামান', 'Stop Audio')}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                            <span>{t(lang, 'বাংলায় শুনুন', 'Listen in Bengali')}</span>
                          </>
                        )}
                      </button>
                      <span className="text-[11px] text-[#596054]">{msg.advisor_mode}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Voice + IME-safe Bengali Input Bar */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-[#DCD4C0] p-3 sm:p-4 shadow-sm space-y-3"
      >
        {(voiceStatus || !speechSupported) && (
          <p role="status" aria-live="polite" className="text-xs font-medium text-[#2D6A4F]">
            {voiceStatus ||
              t(
                lang,
                'ভয়েস ইনপুট সমর্থিত না হলে নিচে বাংলায় টাইপ করুন।',
                'Type below if browser voice recognition is unavailable.'
              )}
          </p>
        )}

        <div className="flex items-end gap-2.5">
          <button
            type="button"
            onClick={startListening}
            aria-label={isListening ? t(lang, 'ভয়েস বন্ধ করুন', 'Stop microphone') : t(lang, 'বাংলায় বলুন', 'Speak in Bengali')}
            aria-pressed={isListening}
            className={`min-w-14 min-h-14 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
              isListening
                ? 'bg-red-600 text-white animate-pulse'
                : 'bg-[#2D6A4F] hover:bg-[#1B4332] text-white'
            }`}
          >
            {isListening ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
          </button>

          <div className="flex-1 flex flex-col">
            <label htmlFor="advisor-chat-input" className="visually-hidden">
              {t(lang, 'আপনার ফসলের প্রশ্ন বা সমস্যা লিখুন', 'Ask your farm advisor')}
            </label>
            <textarea
              id="advisor-chat-input"
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t(
                lang,
                'এখানে বাংলায় লিখুন বা মাইকে বলুন... (যেমন: আমার ধানের পাতায় বাদামি দাগ)',
                'Type in Bengali or English, or tap the mic...'
              )}
              className="w-full rounded-xl border border-[#B8B09C] bg-[#FAF7F0] px-3.5 py-2.5 text-base resize-y min-h-14"
            />
          </div>

          <button
            type="submit"
            disabled={sending || !inputText.trim()}
            className="min-w-14 min-h-14 px-4 rounded-2xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Send className="w-5 h-5" aria-hidden="true" />
            <span className="hidden sm:inline">
              {sending ? t(lang, 'পাঠাচ্ছে...', 'Sending...') : t(lang, 'পাঠান', 'Send')}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
