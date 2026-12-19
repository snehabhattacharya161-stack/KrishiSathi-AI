import React, { useState } from 'react';
import { Sprout, ShieldCheck, UserPlus, Users, ArrowRight, BrainCircuit } from 'lucide-react';
import type { Farmer, Language } from '../types';
import { WB_DISTRICTS, t } from '../i18n';

interface WelcomeOnboardingProps {
  lang: Language;
  onToggleLang: () => void;
  demoFarmers: Farmer[];
  onDemoLogin: (farmerId?: string, role?: 'farmer' | 'extension_worker') => Promise<void>;
  onRegisterFarmer: (payload: {
    farmer_id: string;
    display_name: string;
    village: string;
    district: string;
    preferred_language: Language;
    memory_consent: boolean;
  }) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const WelcomeOnboarding: React.FC<WelcomeOnboardingProps> = ({
  lang,
  onToggleLang,
  demoFarmers,
  onDemoLogin,
  onRegisterFarmer,
  loading,
  error,
}) => {
  const [showRegister, setShowRegister] = useState(false);
  const [farmerId, setFarmerId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState('Purba Bardhaman');
  const [preferredLang, setPreferredLang] = useState<Language>('bn');
  const [memoryConsent, setMemoryConsent] = useState(true);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRegisterFarmer({
      farmer_id: farmerId.trim(),
      display_name: displayName.trim(),
      village: village.trim(),
      district,
      preferred_language: preferredLang,
      memory_consent: memoryConsent,
    });
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#1F241D]">
      <header className="bg-[#1B4332] text-white px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#2D6A4F] flex items-center justify-center border border-[#74C69D]/30">
              <Sprout className="w-6 h-6 text-[#95D5B2]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xl font-bold tracking-tight">কৃষিসাথী AI</p>
              <p className="text-xs text-[#B7E4C7]">KrishiSathi AI • West Bengal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLang}
            className="min-h-12 px-4 rounded-xl bg-[#2D6A4F] hover:bg-[#40916C] text-white font-medium text-sm transition-colors"
          >
            {lang === 'bn' ? 'English' : 'বাংলা'}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 sm:py-10 space-y-8">
        {/* Hero */}
        <section className="rounded-3xl bg-gradient-to-br from-[#1B4332] via-[#24553F] to-[#2D6A4F] text-white p-6 sm:p-10 shadow-lg">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 text-[#D8F3DC] text-xs font-semibold mb-4">
            <BrainCircuit className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'Geniffy স্মৃতি-সক্ষম কৃষি পরামর্শ', 'Geniffy Memory-Powered Farm Advisory')}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold leading-snug mb-3">
            {t(
              lang,
              'আপনার জমি মনে রাখে। আপনার AI পরামর্শদাতা পথ দেখায়।',
              'Your Farm Remembers. Your AI Advisor Guides.'
            )}
          </h1>
          <p className="text-[#D8F3DC] text-base sm:text-lg max-w-2xl leading-relaxed">
            {t(
              lang,
              'পশ্চিমবঙ্গের ক্ষুদ্র ও প্রান্তিক কৃষকদের জন্য বাংলা ভয়েস ও স্মৃতি-ভিত্তিক জলবায়ু-সহনশীল কৃষি সহায়তা। আপনার ফসল, রোগ ও চিকিৎসার ইতিহাস প্রতিটি কথাবার্তায় মনে রাখা হয়।',
              'Personalized Bengali voice and memory-first climate advisory for West Bengal farmers, FPOs, and extension workers. Every crop, symptom, and treatment outcome stays remembered across sessions.'
            )}
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-300 bg-red-50 text-red-900 px-4 py-3 text-sm font-medium"
          >
            {error}
          </div>
        )}

        {/* Demo Farmers */}
        <section aria-labelledby="demo-farmers-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="demo-farmers-heading" className="text-xl font-bold text-[#1B4332]">
                {t(lang, 'ডেমো কৃষক অ্যাকাউন্ট নির্বাচন করুন', 'Choose a Demo Farmer Profile')}
              </h2>
              <p className="text-sm text-[#596054]">
                {t(
                  lang,
                  'প্রতিটি কৃষকের জন্য আলাদা সুরক্ষিত Geniffy স্মৃতি স্পেস রয়েছে।',
                  'Each farmer gets a strictly isolated Geniffy memory space.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRegister((v) => !v)}
              className="min-h-12 px-4 py-2 rounded-xl border border-[#2D6A4F] text-[#1B4332] bg-white hover:bg-[#F0EADC] font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{t(lang, 'নতুন ডেমো কৃষক যোগ করুন', 'Register New Test Farmer')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {demoFarmers.map((f) => (
              <div
                key={f.id}
                className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm flex flex-col justify-between gap-4 hover:border-[#40916C] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono px-2.5 py-1 rounded-lg bg-[#F0EADC] text-[#1B4332]">
                      {f.id}
                    </span>
                    {f.id === 'farmer_rahim' && (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#D8F3DC] text-[#1B4332]">
                        {t(lang, '৪-ধাপ ডেমো', '4-Stage Demo')}
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-[#1F241D] pt-1">{f.display_name}</h3>
                  <p className="text-sm text-[#596054]">
                    {f.village}, {f.district}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => onDemoLogin(f.id, 'farmer')}
                  className="min-h-12 w-full rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] disabled:opacity-60 text-white font-semibold px-4 inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span>{t(lang, 'প্রবেশ করুন', 'Continue as Farmer')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Registration Form */}
        {showRegister && (
          <section className="rounded-2xl bg-white border border-[#DCD4C0] p-6 shadow-sm">
            <h2 className="text-lg font-bold text-[#1B4332] mb-4">
              {t(lang, 'নতুন কৃষক নিবন্ধন (শুধুমাত্র পরীক্ষার তথ্য)', 'Test Farmer Registration (Demo Only)')}
            </h2>
            <form onSubmit={handleRegisterSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-farmer-id" className="text-sm font-semibold">
                  {t(lang, 'কৃষক আইডি (ইংরেজি/সংখ্যা)', 'Farmer ID (letters/numbers)')} *
                </label>
                <input
                  id="reg-farmer-id"
                  name="farmer_id"
                  type="text"
                  required
                  pattern="[A-Za-z0-9_.\-]+"
                  placeholder="e.g. wb_demo_09"
                  value={farmerId}
                  onChange={(e) => setFarmerId(e.target.value)}
                  className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-display-name" className="text-sm font-semibold">
                  {t(lang, 'নাম (ডাকনাম)', 'Display Name')} *
                </label>
                <input
                  id="reg-display-name"
                  name="display_name"
                  type="text"
                  required
                  placeholder={t(lang, 'যেমন: অরুণ মাহাতো', 'e.g. Arun Mahato')}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-village" className="text-sm font-semibold">
                  {t(lang, 'গ্রাম / ব্লক', 'Village')} *
                </label>
                <input
                  id="reg-village"
                  name="village"
                  type="text"
                  required
                  placeholder={t(lang, 'যেমন: কালনা', 'e.g. Kalna')}
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-district" className="text-sm font-semibold">
                  {t(lang, 'জেলা', 'District')} *
                </label>
                <select
                  id="reg-district"
                  name="district"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
                >
                  {WB_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-lang" className="text-sm font-semibold">
                  {t(lang, 'পছন্দের ভাষা', 'Preferred Language')}
                </label>
                <select
                  id="reg-lang"
                  name="preferred_language"
                  value={preferredLang}
                  onChange={(e) => setPreferredLang(e.target.value as Language)}
                  className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
                >
                  <option value="bn">বাংলা (Bengali)</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="flex items-start gap-3 sm:col-span-2 bg-[#F0EADC] p-4 rounded-xl">
                <input
                  id="reg-consent"
                  name="memory_consent"
                  type="checkbox"
                  checked={memoryConsent}
                  onChange={(e) => setMemoryConsent(e.target.checked)}
                  className="w-5 h-5 mt-0.5 accent-[#1B4332]"
                />
                <label htmlFor="reg-consent" className="text-sm leading-relaxed">
                  {t(
                    lang,
                    'আমি ভবিষ্যতের কৃষি পরামর্শের জন্য Geniffy স্মৃতিতে আমার ফসল, জমি ও সমস্যার তথ্য সংরক্ষণ করার সম্মতি দিচ্ছি। (যেকোনো সময় মুছে ফেলা যাবে)',
                    'I consent to saving my plots, crops, and farm observations in Geniffy persistent memory for future advice (can be erased anytime).'
                  )}
                </label>
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="min-h-12 px-6 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white font-semibold"
                >
                  {t(lang, 'নিবন্ধন সম্পন্ন করুন', 'Create Test Farmer')}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Extension Worker + Privacy Notice */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-[#DCD4C0] p-5 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-bold text-[#1B4332] flex items-center gap-2">
                <Users className="w-5 h-5" aria-hidden="true" />
                <span>{t(lang, 'কৃষি সম্প্রসারণ কর্মী / FPO মোড', 'Extension Worker / FPO View')}</span>
              </h2>
              <p className="text-sm text-[#596054]">
                {t(
                  lang,
                  'শুধুমাত্র গ্রাম ও জেলা ভিত্তিক সমষ্টিগত ফসল ও রোগের পরিসংখ্যান দেখুন।',
                  'View aggregated village-level crop, disease, and climate summaries without personal farmer memory.'
                )}
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => onDemoLogin(undefined, 'extension_worker')}
              className="min-h-12 shrink-0 px-4 rounded-xl bg-[#F0EADC] hover:bg-[#E2D9C5] text-[#1B4332] font-semibold text-sm"
            >
              {t(lang, 'প্রবেশ', 'Open View')}
            </button>
          </div>

          <div className="rounded-2xl bg-[#E8F3EC] border border-[#B7E4C7] p-5 flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-[#1F241D]">
              <p className="font-bold text-[#1B4332]">
                {t(lang, 'স্মৃতি সুরক্ষা ও হ্যাকাথন ডেমো নীতি', 'Privacy & Buildathon Demo Guarantee')}
              </p>
              <p className="mt-1 text-[#3D4A3E]">
                {t(
                  lang,
                  'প্রদর্শনের জন্য কোনো আসল ব্যক্তিগত তথ্য সংগ্রহ করা হয় না। আপনি যেকোনো সময় "Forget Me" বোতামে আপনার সম্পূর্ণ Geniffy স্মৃতি মুছে ফেলতে পারবেন।',
                  'No real personal data is collected. Every farmer has an isolated memory space and one-tap Forget Me erasure.'
                )}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
