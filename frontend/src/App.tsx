import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Sprout,
  Mic,
  BookOpen,
  Stethoscope,
  CloudRain,
  ClipboardCheck,
  BrainCircuit,
  Settings,
  LogOut,
  Menu,
  X,
  Download,
  PlusCircle,
  Users,
} from 'lucide-react';
import { api, clearAuthSession, getStoredRole, getStoredToken, saveAuthSession } from './api';
import { SCREEN_LABELS, t } from './i18n';
import type {
  AdvisorChatResponse,
  ChatMessage,
  ChatSession,
  CropDiaryEntry,
  DiaryEventType,
  ExtensionSummaryResponse,
  Farmer,
  FollowUpTask,
  HealthStatus,
  Language,
  MemoryInspectResponse,
  Plot,
  ScreenId,
  WeatherResponse,
} from './types';
import { WelcomeOnboarding } from './components/WelcomeOnboarding';
import { FarmerDashboard } from './components/FarmerDashboard';
import { FarmPlots } from './components/FarmPlots';
import { AiAdvisor } from './components/AiAdvisor';
import { CropDiaryAndTreatments } from './components/CropDiaryAndTreatments';
import { WeatherAlerts } from './components/WeatherAlerts';
import { FollowUpTasks } from './components/FollowUpTasks';
import { MemoryInspector } from './components/MemoryInspector';
import { PrivacySettings } from './components/PrivacySettings';
import { ExtensionDashboard } from './components/ExtensionDashboard';

export function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [screen, setScreen] = useState<ScreenId>('welcome');
  const [role, setRole] = useState<'farmer' | 'extension_worker' | null>(getStoredRole());
  const [farmer, setFarmer] = useState<Farmer | null>(null);
  const [demoFarmers, setDemoFarmers] = useState<Farmer[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [plots, setPlots] = useState<Plot[]>([]);
  const [diary, setDiary] = useState<CropDiaryEntry[]>([]);
  const [followups, setFollowups] = useState<FollowUpTask[]>([]);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastAdvisorMeta, setLastAdvisorMeta] = useState<AdvisorChatResponse | null>(null);
  const [memoryData, setMemoryData] = useState<MemoryInspectResponse | null>(null);
  const [extensionSummary, setExtensionSummary] = useState<ExtensionSummaryResponse | null>(null);

  const [demoModeOpen, setDemoModeOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speechRate, setSpeechRate] = useState(0.95);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installPromptEvent, setInstallPromptEvent] = useState<any>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const loadFarmerWorkspace = useCallback(async () => {
    const [me, plotList, diaryList, followupList, sessionList] = await Promise.all([
      api.getMe(),
      api.listPlots(),
      api.listDiary(),
      api.listFollowups(),
      api.listChatSessions(),
    ]);
    setFarmer(me);
    setLang(me.preferred_language || 'bn');
    setPlots(plotList);
    setDiary(diaryList);
    setFollowups(followupList);
    setSessions(sessionList);
    if (sessionList.length > 0) {
      setActiveSessionId(sessionList[0].id);
      const msgs = await api.getSessionMessages(sessionList[0].id);
      setMessages(msgs);
    } else {
      setActiveSessionId(null);
      setMessages([]);
    }
    try {
      const w = await api.getWeather(false);
      setWeather(w);
    } catch {
      // weather handled gracefully
    }
    try {
      const mem = await api.inspectMemory();
      setMemoryData(mem);
    } catch {
      // ignore memory inspection error on boot
    }
  }, []);

  useEffect(() => {
    const boot = async () => {
      try {
        const [h, demos] = await Promise.all([api.health(), api.listDemoFarmers()]);
        setHealth(h);
        setDemoFarmers(demos);
      } catch {
        // backend may still be starting
      }

      const token = getStoredToken();
      const storedRole = getStoredRole();
      if (token && storedRole === 'extension_worker') {
        try {
          const sum = await api.getExtensionSummary();
          setExtensionSummary(sum);
          setRole('extension_worker');
          setScreen('extension');
          return;
        } catch {
          clearAuthSession();
        }
      } else if (token && storedRole === 'farmer') {
        try {
          await loadFarmerWorkspace();
          setRole('farmer');
          setScreen('dashboard');
          return;
        } catch {
          clearAuthSession();
        }
      }
      setScreen('welcome');
    };
    boot();
  }, [loadFarmerWorkspace]);

  const handleDemoLogin = async (farmerId?: string, loginRole: 'farmer' | 'extension_worker' = 'farmer') => {
    setLoading(true);
    setError(null);
    try {
      const auth = await api.demoLogin({ farmer_id: farmerId, role: loginRole });
      saveAuthSession(auth.access_token, auth.role);
      setRole(auth.role);
      if (auth.role === 'extension_worker') {
        const sum = await api.getExtensionSummary();
        setExtensionSummary(sum);
        setFarmer(null);
        setScreen('extension');
      } else {
        await loadFarmerWorkspace();
        setScreen('dashboard');
      }
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterFarmer = async (payload: {
    farmer_id: string;
    display_name: string;
    village: string;
    district: string;
    preferred_language: Language;
    memory_consent: boolean;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const auth = await api.registerFarmer(payload);
      saveAuthSession(auth.access_token, 'farmer');
      setRole('farmer');
      await loadFarmerWorkspace();
      setScreen('dashboard');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    clearAuthSession();
    setRole(null);
    setFarmer(null);
    setPlots([]);
    setDiary([]);
    setFollowups([]);
    setMessages([]);
    setSessions([]);
    setActiveSessionId(null);
    setMemoryData(null);
    setExtensionSummary(null);
    setLastAdvisorMeta(null);
    setScreen('welcome');
  };

  const handleToggleLanguage = async (nextLang?: Language) => {
    const target = nextLang || (lang === 'bn' ? 'en' : 'bn');
    setLang(target);
    if (farmer && role === 'farmer') {
      try {
        const updated = await api.updateMe({ preferred_language: target });
        setFarmer(updated);
      } catch {
        // local toggle still works
      }
    }
  };

  const handleSavePlot = async (
    payload: {
      plot_id?: string;
      name: string;
      area_bigha: number;
      soil_type: string;
      village_location: string;
      current_crop: string;
      crop_variety: string;
      sowing_date: string;
      expected_harvest_date: string;
      irrigation_method: string;
    },
    editingPlotId?: string
  ) => {
    if (editingPlotId) {
      await api.updatePlot(editingPlotId, payload);
    } else {
      await api.createPlot(payload);
    }
    const [updatedPlots, updatedWeather] = await Promise.all([api.listPlots(), api.getWeather()]);
    setPlots(updatedPlots);
    setWeather(updatedWeather);
    setScreen('farm');
  };

  const handleDeletePlot = async (plotId: string) => {
    await api.deletePlot(plotId);
    setPlots(await api.listPlots());
  };

  const handleSelectSession = async (sessionId: string) => {
    setActiveSessionId(sessionId);
    const msgs = await api.getSessionMessages(sessionId);
    setMessages(msgs);
  };

  const handleStartFreshSession = async (title?: string, demoStage?: number) => {
    const sess = await api.createFreshSession({ title, demo_stage: demoStage });
    setSessions((prev) => [sess, ...prev]);
    setActiveSessionId(sess.id);
    setMessages([]);
    return sess.id;
  };

  const handleSendMessage = async (
    message: string,
    options?: { sessionId?: string; plotId?: string; demoStage?: number }
  ): Promise<AdvisorChatResponse | null> => {
    const res = await api.chat({
      message,
      session_id: options?.sessionId ?? activeSessionId ?? undefined,
      plot_id: options?.plotId,
      language: lang,
      demo_stage: options?.demoStage,
    });
    setLastAdvisorMeta(res);
    setActiveSessionId(res.session_id);

    const [sessList, msgs, plotList, diaryList, followupList, mem] = await Promise.all([
      api.listChatSessions(),
      api.getSessionMessages(res.session_id),
      api.listPlots(),
      api.listDiary(),
      api.listFollowups(),
      api.inspectMemory(),
    ]);
    setSessions(sessList);
    setMessages(msgs);
    setPlots(plotList);
    setDiary(diaryList);
    setFollowups(followupList);
    setMemoryData(mem);
    return res;
  };

  const handleResetDemo = async () => {
    await api.resetDemoState();
    setLastAdvisorMeta(null);
    await loadFarmerWorkspace();
  };

  const handleAddDiaryEntry = async (payload: {
    plot_id?: string | null;
    event_date: string;
    event_type: DiaryEventType;
    description: string;
    outcome_status?: string;
  }) => {
    await api.addDiaryEntry(payload);
    const [diaryList, mem] = await Promise.all([api.listDiary(), api.inspectMemory()]);
    setDiary(diaryList);
    setMemoryData(mem);
  };

  const handleCreateFollowup = async (payload: {
    plot_id?: string | null;
    title: string;
    description: string;
    due_date: string;
  }) => {
    await api.createFollowup(payload);
    setFollowups(await api.listFollowups());
  };

  const handleToggleFollowup = async (task: FollowUpTask) => {
    const nextStatus = task.status === 'pending' ? 'completed' : 'pending';
    await api.updateFollowup(task.id, nextStatus);
    setFollowups(await api.listFollowups());
  };

  const handleRefreshMemory = async (query?: string) => {
    setMemoryData(await api.inspectMemory(query));
  };

  const handleCorrectMemory = async (memoryId: number, correctedText: string) => {
    await api.correctMemory(memoryId, correctedText);
    setMemoryData(await api.inspectMemory());
  };

  const handleToggleConsent = async (consent: boolean) => {
    const updated = await api.updateMe({ memory_consent: consent });
    setFarmer(updated);
    setMemoryData(await api.inspectMemory());
  };

  const handleForgetMe = async () => {
    const res = await api.forgetMemory();
    setMemoryData(await api.inspectMemory());
    setLastAdvisorMeta(null);
    return res.message;
  };

  if (screen === 'welcome' || (!farmer && role !== 'extension_worker')) {
    return (
      <WelcomeOnboarding
        lang={lang}
        onToggleLang={() => handleToggleLanguage()}
        demoFarmers={demoFarmers}
        onDemoLogin={handleDemoLogin}
        onRegisterFarmer={handleRegisterFarmer}
        loading={loading}
        error={error}
      />
    );
  }

  const navItems: Array<{ id: ScreenId; icon: React.ReactNode }> =
    role === 'extension_worker'
      ? [{ id: 'extension', icon: <Users className="w-5 h-5" aria-hidden="true" /> }]
      : [
          { id: 'dashboard', icon: <LayoutDashboard className="w-5 h-5" aria-hidden="true" /> },
          { id: 'advisor', icon: <Mic className="w-5 h-5" aria-hidden="true" /> },
          { id: 'farm', icon: <Sprout className="w-5 h-5" aria-hidden="true" /> },
          { id: 'plot_form', icon: <PlusCircle className="w-5 h-5" aria-hidden="true" /> },
          { id: 'diary', icon: <BookOpen className="w-5 h-5" aria-hidden="true" /> },
          { id: 'treatments', icon: <Stethoscope className="w-5 h-5" aria-hidden="true" /> },
          { id: 'weather', icon: <CloudRain className="w-5 h-5" aria-hidden="true" /> },
          { id: 'followups', icon: <ClipboardCheck className="w-5 h-5" aria-hidden="true" /> },
          { id: 'memory', icon: <BrainCircuit className="w-5 h-5" aria-hidden="true" /> },
          { id: 'settings', icon: <Settings className="w-5 h-5" aria-hidden="true" /> },
        ];

  const navigateTo = (target: ScreenId) => {
    setScreen(target);
    setMobileMenuOpen(false);
    if (target === 'memory' && role === 'farmer') {
      handleRefreshMemory().catch(() => {});
    }
  };

  return (
    <div className={`min-h-screen bg-[#FAF7F0] text-[#1F241D] flex flex-col ${lowBandwidth ? 'low-bandwidth' : ''}`}>
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#1B4332] text-white px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={t(lang, 'মেনু খুলুন', 'Toggle navigation menu')}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden min-w-11 min-h-11 rounded-xl bg-[#2D6A4F] flex items-center justify-center"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => navigateTo(role === 'extension_worker' ? 'extension' : 'dashboard')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-[#2D6A4F] flex items-center justify-center">
                <Sprout className="w-5 h-5 text-[#95D5B2]" aria-hidden="true" />
              </div>
              <div>
                <span className="font-bold text-lg leading-none block">কৃষিসাথী AI</span>
                <span className="text-[11px] text-[#B7E4C7]">
                  {farmer ? `${farmer.display_name} • ${farmer.district}` : 'Extension Worker'}
                </span>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {installPromptEvent && (
              <button
                type="button"
                onClick={async () => {
                  installPromptEvent.prompt();
                  await installPromptEvent.userChoice;
                  setInstallPromptEvent(null);
                }}
                className="min-h-10 px-3 rounded-xl bg-[#95D5B2] text-[#122E22] font-bold text-xs inline-flex items-center gap-1"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t(lang, 'অ্যাপ ইনস্টল', 'Install App')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => handleToggleLanguage()}
              className="min-h-10 px-3 rounded-xl bg-[#2D6A4F] hover:bg-[#40916C] text-xs font-semibold"
            >
              {lang === 'bn' ? 'EN' : 'বাংলা'}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label={t(lang, 'অ্যাকাউন্ট পরিবর্তন / লগআউট', 'Switch Account / Logout')}
              className="min-h-10 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t(lang, 'বদলান', 'Switch')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="max-w-7xl w-full mx-auto flex-1 flex gap-6 px-4 py-5 pb-24 lg:pb-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 gap-1.5">
          <nav aria-label="Primary" className="bg-white rounded-2xl border border-[#DCD4C0] p-3 space-y-1 shadow-sm">
            {navItems.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateTo(item.id)}
                  className={`w-full min-h-12 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-[#1B4332] text-white'
                      : 'text-[#1F241D] hover:bg-[#FAF7F0]'
                  }`}
                >
                  {item.icon}
                  <span>{lang === 'bn' ? SCREEN_LABELS[item.id].bn : SCREEN_LABELS[item.id].en}</span>
                </button>
              );
            })}
          </nav>

          {health && (
            <div className="rounded-2xl bg-[#E8F3EC] border border-[#B7E4C7] p-3.5 text-xs text-[#1B4332] space-y-1">
              <p className="font-bold">System Mode</p>
              <p>Memory: {health.memory_mode}</p>
              <p>AI: {health.ai_mode}</p>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-x-0 top-[64px] bottom-0 z-20 bg-black/40" onClick={() => setMobileMenuOpen(false)}>
            <nav
              aria-label="Mobile drawer"
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-72 max-w-[85vw] h-full p-4 space-y-1.5 overflow-y-auto shadow-xl"
            >
              {navItems.map((item) => {
                const active = screen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full min-h-12 px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold ${
                      active ? 'bg-[#1B4332] text-white' : 'text-[#1F241D] hover:bg-[#FAF7F0]'
                    }`}
                  >
                    {item.icon}
                    <span>{lang === 'bn' ? SCREEN_LABELS[item.id].bn : SCREEN_LABELS[item.id].en}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Active Screen */}
        <main className="flex-1 min-w-0">
          {screen === 'extension' && <ExtensionDashboard lang={lang} summary={extensionSummary} />}

          {farmer && screen === 'dashboard' && (
            <FarmerDashboard
              lang={lang}
              farmer={farmer}
              plots={plots}
              diary={diary}
              followups={followups}
              weather={weather}
              memoryMode={health?.memory_mode || 'demo_fallback'}
              onNavigate={navigateTo}
              onLaunchFourStageDemo={() => {
                setDemoModeOpen(true);
                navigateTo('advisor');
              }}
              onToggleFollowup={handleToggleFollowup}
            />
          )}

          {farmer && (screen === 'farm' || screen === 'plot_form') && (
            <FarmPlots
              key={screen}
              lang={lang}
              plots={plots}
              defaultVillage={farmer.village}
              initialEditPlot={null}
              forceFormMode={screen === 'plot_form'}
              onClearFormMode={() => setScreen('farm')}
              onSavePlot={handleSavePlot}
              onDeletePlot={handleDeletePlot}
            />
          )}

          {farmer && screen === 'advisor' && (
            <AiAdvisor
              lang={lang}
              plots={plots}
              sessions={sessions}
              activeSessionId={activeSessionId}
              messages={messages}
              lastResponseMeta={lastAdvisorMeta}
              speechRate={speechRate}
              autoSpeak={autoSpeak}
              demoModeOpen={demoModeOpen}
              onToggleDemoMode={() => setDemoModeOpen((v) => !v)}
              onSelectSession={handleSelectSession}
              onStartFreshSession={handleStartFreshSession}
              onSendMessage={handleSendMessage}
              onResetDemo={handleResetDemo}
            />
          )}

          {farmer && (screen === 'diary' || screen === 'treatments') && (
            <CropDiaryAndTreatments
              mode={screen}
              lang={lang}
              plots={plots}
              entries={diary}
              onAddEntry={handleAddDiaryEntry}
            />
          )}

          {farmer && screen === 'weather' && (
            <WeatherAlerts
              lang={lang}
              weather={weather}
              onRefresh={async (simFail = false) => {
                setWeather(await api.getWeather(simFail));
              }}
            />
          )}

          {farmer && screen === 'followups' && (
            <FollowUpTasks
              lang={lang}
              plots={plots}
              tasks={followups}
              onCreateTask={handleCreateFollowup}
              onToggleTask={handleToggleFollowup}
            />
          )}

          {farmer && screen === 'memory' && (
            <MemoryInspector
              lang={lang}
              memoryData={memoryData}
              onRefresh={handleRefreshMemory}
              onCorrectMemory={handleCorrectMemory}
            />
          )}

          {farmer && screen === 'settings' && (
            <PrivacySettings
              lang={lang}
              farmer={farmer}
              lowBandwidth={lowBandwidth}
              autoSpeak={autoSpeak}
              speechRate={speechRate}
              onToggleLanguage={(newLang) => handleToggleLanguage(newLang)}
              onToggleConsent={handleToggleConsent}
              onToggleLowBandwidth={setLowBandwidth}
              onToggleAutoSpeak={setAutoSpeak}
              onChangeSpeechRate={setSpeechRate}
              onForgetMe={handleForgetMe}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {role === 'farmer' && (
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DCD4C0] px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1 shadow-lg"
        >
          {(
            [
              ['dashboard', <LayoutDashboard key="d" className="w-5 h-5" />],
              ['farm', <Sprout key="f" className="w-5 h-5" />],
              ['advisor', <Mic key="a" className="w-5 h-5" />],
              ['diary', <BookOpen key="di" className="w-5 h-5" />],
              ['memory', <BrainCircuit key="m" className="w-5 h-5" />],
            ] as Array<[ScreenId, React.ReactNode]>
          ).map(([id, icon]) => {
            const active = screen === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`min-h-12 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  active ? 'bg-[#E8F3EC] text-[#1B4332]' : 'text-[#596054]'
                }`}
              >
                {icon}
                <span className="truncate max-w-full px-1">
                  {lang === 'bn' ? SCREEN_LABELS[id].bn : SCREEN_LABELS[id].en}
                </span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export default App;
