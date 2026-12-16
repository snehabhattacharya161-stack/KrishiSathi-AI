import React from 'react';
import {
  Mic,
  CloudRain,
  ClipboardCheck,
  BookOpen,
  Sprout,
  Play,
  BrainCircuit,
  ArrowRight,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import type {
  CropDiaryEntry,
  Farmer,
  FollowUpTask,
  Language,
  Plot,
  ScreenId,
  WeatherResponse,
} from '../types';
import { t } from '../i18n';

interface FarmerDashboardProps {
  lang: Language;
  farmer: Farmer;
  plots: Plot[];
  diary: CropDiaryEntry[];
  followups: FollowUpTask[];
  weather: WeatherResponse | null;
  memoryMode: string;
  onNavigate: (screen: ScreenId) => void;
  onLaunchFourStageDemo: () => void;
  onToggleFollowup: (task: FollowUpTask) => Promise<void>;
}

export const FarmerDashboard: React.FC<FarmerDashboardProps> = ({
  lang,
  farmer,
  plots,
  diary,
  followups,
  weather,
  memoryMode,
  onNavigate,
  onLaunchFourStageDemo,
  onToggleFollowup,
}) => {
  const pendingFollowups = followups.filter((f) => f.status === 'pending');
  const totalArea = plots.reduce((sum, p) => sum + Number(p.area_bigha || 0), 0);

  return (
    <div className="space-y-6">
      {/* Greeting & Memory Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-[#1B4332] to-[#2D6A4F] text-white p-6 shadow-md">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-wider text-[#B7E4C7] font-semibold">
              {t(lang, 'নমস্কার / স্বাগতম', 'Welcome back')}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold">{farmer.display_name}</h1>
            <p className="text-sm text-[#D8F3DC] inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4" aria-hidden="true" />
              <span>
                {farmer.village}, {farmer.district}
              </span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/15 text-white">
              <BrainCircuit className="w-4 h-4 text-[#95D5B2]" aria-hidden="true" />
              <span>
                {farmer.memory_consent
                  ? memoryMode === 'live_geniffy'
                    ? t(lang, 'Geniffy স্মৃতি সক্রিয় (Live)', 'Geniffy Memory Live')
                    : t(lang, 'স্মৃতি সক্রিয় (Demo Fallback)', 'Memory Active (Demo Fallback)')
                  : t(lang, 'স্মৃতি সংরক্ষণ বন্ধ', 'Memory Consent Off')}
              </span>
            </span>
            <button
              type="button"
              onClick={onLaunchFourStageDemo}
              className="min-h-11 px-4 py-2 rounded-xl bg-[#95D5B2] hover:bg-[#74C69D] text-[#122E22] font-bold text-sm inline-flex items-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              <span>{t(lang, '৪-ধাপ স্মৃতি ডেমো দেখুন', 'Launch 4-Stage Memory Demo')}</span>
            </button>
          </div>
        </div>

        {/* Quick Farm KPI strip */}
        <div className="grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/15">
          <div>
            <p className="text-xs text-[#B7E4C7]">{t(lang, 'মোট জমি', 'Plots')}</p>
            <p className="text-xl font-bold">
              {plots.length} ({totalArea.toFixed(1)} {t(lang, 'বিঘা', 'bigha')})
            </p>
          </div>
          <div>
            <p className="text-xs text-[#B7E4C7]">{t(lang, 'ডায়েরি রেকর্ড', 'Diary Logs')}</p>
            <p className="text-xl font-bold">{diary.length}</p>
          </div>
          <div>
            <p className="text-xs text-[#B7E4C7]">{t(lang, 'বাকি ফলো-আপ', 'Due Tasks')}</p>
            <p className="text-xl font-bold">{pendingFollowups.length}</p>
          </div>
        </div>
      </section>

      {/* Primary Quick Actions */}
      <section aria-label={t(lang, 'দ্রুত কাজ', 'Quick Actions')} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('advisor')}
          className="min-h-24 rounded-2xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white p-4 flex flex-col items-start justify-between shadow-sm transition-colors text-left"
        >
          <Mic className="w-6 h-6 text-[#95D5B2]" aria-hidden="true" />
          <span className="font-bold text-sm sm:text-base">
            {t(lang, 'AI পরামর্শদাতাকে বলুন', 'Ask AI Advisor')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('diary')}
          className="min-h-24 rounded-2xl bg-white hover:bg-[#F0EADC] border border-[#DCD4C0] p-4 flex flex-col items-start justify-between shadow-sm transition-colors text-left"
        >
          <BookOpen className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
          <span className="font-bold text-sm sm:text-base text-[#1B4332]">
            {t(lang, 'ডায়েরি লিখুন', 'Crop Diary')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('farm')}
          className="min-h-24 rounded-2xl bg-white hover:bg-[#F0EADC] border border-[#DCD4C0] p-4 flex flex-col items-start justify-between shadow-sm transition-colors text-left"
        >
          <Sprout className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
          <span className="font-bold text-sm sm:text-base text-[#1B4332]">
            {t(lang, 'আমার জমি দেখুন', 'My Farm Plots')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('memory')}
          className="min-h-24 rounded-2xl bg-white hover:bg-[#F0EADC] border border-[#DCD4C0] p-4 flex flex-col items-start justify-between shadow-sm transition-colors text-left"
        >
          <BrainCircuit className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
          <span className="font-bold text-sm sm:text-base text-[#1B4332]">
            {t(lang, 'কী মনে আছে?', 'Memory Inspector')}
          </span>
        </button>
      </section>

      {/* Weather + Follow-up Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Weather Snapshot */}
        <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#1B4332] flex items-center gap-2">
              <CloudRain className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
              <span>{t(lang, 'আবহাওয়া ও ফসল সতর্কতা', 'Weather & Plot Advisory')}</span>
            </h2>
            {weather && (
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  weather.is_demo ? 'bg-amber-100 text-amber-900' : 'bg-[#D8F3DC] text-[#1B4332]'
                }`}
              >
                {weather.is_demo ? 'DEMO' : 'LIVE'}
              </span>
            )}
          </div>

          {weather ? (
            <>
              <div className="grid grid-cols-3 gap-3 bg-[#FAF7F0] rounded-xl p-3.5 text-center">
                <div>
                  <p className="text-xs text-[#596054]">{t(lang, 'তাপমাত্রা', 'Temp')}</p>
                  <p className="text-lg font-bold">{weather.current.temperature}°C</p>
                </div>
                <div>
                  <p className="text-xs text-[#596054]">{t(lang, 'আর্দ্রতা', 'Humidity')}</p>
                  <p className="text-lg font-bold">{weather.current.humidity}%</p>
                </div>
                <div>
                  <p className="text-xs text-[#596054]">{t(lang, 'বৃষ্টির সম্ভাবনা', 'Rain Prob')}</p>
                  <p className="text-lg font-bold">{weather.current.precipitation_probability}%</p>
                </div>
              </div>
              {weather.farm_advisories[0] && (
                <p className="text-sm bg-[#E8F3EC] text-[#1B4332] rounded-xl p-3.5 leading-relaxed font-medium">
                  {weather.farm_advisories[0]}
                </p>
              )}
              <button
                type="button"
                onClick={() => onNavigate('weather')}
                className="text-sm font-semibold text-[#2D6A4F] hover:underline inline-flex items-center gap-1"
              >
                <span>{t(lang, '৭ দিনের পূর্বাভাস দেখুন', 'View 7-day forecast')}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <p className="text-sm text-[#596054]">{t(lang, 'আবহাওয়া লোড হচ্ছে...', 'Loading weather...')}</p>
          )}
        </section>

        {/* Due Follow-up Tasks */}
        <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#1B4332] flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
              <span>{t(lang, 'করনীয় কাজ (ফলো-আপ)', 'Due Follow-up Tasks')}</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('followups')}
              className="text-sm font-semibold text-[#2D6A4F] hover:underline"
            >
              {t(lang, 'সব দেখুন', 'View all')}
            </button>
          </div>

          {pendingFollowups.length === 0 ? (
            <div className="rounded-xl bg-[#FAF7F0] p-4 text-sm text-[#596054]">
              {t(
                lang,
                'কোনো বাকি কাজ নেই। AI পরামর্শদাতার সাথে কথা বললে নতুন ফলো-আপ তৈরি হবে।',
                'No pending follow-ups. Chat with the AI Advisor to schedule next checks.'
              )}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {pendingFollowups.slice(0, 4).map((task) => (
                <li
                  key={task.id}
                  className="rounded-xl border border-[#E5DEC9] bg-[#FAF7F0] p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="font-semibold text-sm text-[#1F241D]">{task.title}</p>
                    <p className="text-xs text-[#596054]">
                      {task.plot_name} • {t(lang, 'শেষ তারিখ:', 'Due:')} {task.due_date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleFollowup(task)}
                    className="min-h-10 px-3 rounded-lg bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>{t(lang, 'সম্পন্ন', 'Done')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
