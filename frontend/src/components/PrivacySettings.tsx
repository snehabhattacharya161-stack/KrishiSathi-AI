import React, { useRef, useState } from 'react';
import { ShieldAlert, Trash2, Volume2, Wifi, Languages, BrainCircuit, Server } from 'lucide-react';
import { getApiBaseUrl, setApiBaseUrlOverride } from '../api';
import type { Farmer, Language } from '../types';
import { t } from '../i18n';

interface PrivacySettingsProps {
  lang: Language;
  farmer: Farmer;
  lowBandwidth: boolean;
  autoSpeak: boolean;
  speechRate: number;
  onToggleLanguage: (newLang: Language) => Promise<void>;
  onToggleConsent: (consent: boolean) => Promise<void>;
  onToggleLowBandwidth: (val: boolean) => void;
  onToggleAutoSpeak: (val: boolean) => void;
  onChangeSpeechRate: (val: number) => void;
  onForgetMe: () => Promise<string>;
}

export const PrivacySettings: React.FC<PrivacySettingsProps> = ({
  lang,
  farmer,
  lowBandwidth,
  autoSpeak,
  speechRate,
  onToggleLanguage,
  onToggleConsent,
  onToggleLowBandwidth,
  onToggleAutoSpeak,
  onChangeSpeechRate,
  onForgetMe,
}) => {
  const forgetDialogRef = useRef<HTMLDialogElement | null>(null);
  const [forgetting, setForgetting] = useState(false);
  const [forgetMessage, setForgetMessage] = useState<string | null>(null);
  const [backendUrlInput, setBackendUrlInput] = useState(getApiBaseUrl());
  const [backendUrlSaved, setBackendUrlSaved] = useState(false);

  const handleConfirmForget = async () => {
    setForgetting(true);
    try {
      const msg = await onForgetMe();
      setForgetMessage(msg);
      forgetDialogRef.current?.close();
    } finally {
      setForgetting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1B4332]">
          {t(lang, 'গোপনীয়তা ও সেটিংস', 'Privacy & Settings')}
        </h1>
        <p className="text-sm text-[#596054]">
          {t(
            lang,
            'আপনার ভাষা, ভয়েস, ডেটা সাশ্রয় এবং Geniffy স্মৃতির নিয়ন্ত্রণ এখানে।',
            'Control your language, voice playback, low-bandwidth mode, and Geniffy memory sovereignty.'
          )}
        </p>
      </div>

      {forgetMessage && (
        <div
          role="status"
          className="rounded-2xl bg-[#D8F3DC] border border-[#52B788] text-[#1B4332] p-4 text-sm font-semibold"
        >
          {forgetMessage}
        </div>
      )}

      {/* Language & Bandwidth */}
      <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Languages className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
            <div>
              <p className="font-bold text-[#1F241D]">{t(lang, 'অ্যাপের ভাষা', 'App Language')}</p>
              <p className="text-xs text-[#596054]">
                {t(lang, 'বাংলা ডিফল্ট ভাষা', 'Bengali is default with instant English toggle')}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onToggleLanguage('bn')}
              className={`min-h-11 px-4 rounded-xl font-semibold text-sm ${
                lang === 'bn' ? 'bg-[#1B4332] text-white' : 'bg-[#FAF7F0] border border-[#DCD4C0]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage('en')}
              className={`min-h-11 px-4 rounded-xl font-semibold text-sm ${
                lang === 'en' ? 'bg-[#1B4332] text-white' : 'bg-[#FAF7F0] border border-[#DCD4C0]'
              }`}
            >
              English
            </button>
          </div>
        </div>

        <hr className="border-[#EFE9DC]" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrainCircuit className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
            <div>
              <label htmlFor="setting-consent" className="font-bold text-[#1F241D] block">
                {t(lang, 'Geniffy স্মৃতি সংরক্ষণ সম্মতি', 'Geniffy Memory Consent')}
              </label>
              <p className="text-xs text-[#596054]">
                {t(
                  lang,
                  'চালু থাকলে ফসলের সমস্যা ও ইতিহাস আপনার ব্যক্তিগত স্পেসে জমা হবে।',
                  'When enabled, explicit farm facts are saved to your isolated Geniffy space.'
                )}
              </p>
            </div>
          </div>
          <input
            id="setting-consent"
            type="checkbox"
            checked={farmer.memory_consent}
            onChange={(e) => onToggleConsent(e.target.checked)}
            className="w-6 h-6 accent-[#1B4332]"
          />
        </div>

        <hr className="border-[#EFE9DC]" />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Wifi className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
            <div>
              <label htmlFor="setting-lowbw" className="font-bold text-[#1F241D] block">
                {t(lang, 'লো-ব্যান্ডউইথ মোড (কম ডেটা)', 'Low-Bandwidth Mode')}
              </label>
              <p className="text-xs text-[#596054]">
                {t(
                  lang,
                  'দুর্বল নেটওয়ার্কে অ্যানিমেশন কমিয়ে দ্রুত ব্যবহার নিশ্চিত করে।',
                  'Disables transitions for faster rendering on 2G/3G rural networks.'
                )}
              </p>
            </div>
          </div>
          <input
            id="setting-lowbw"
            type="checkbox"
            checked={lowBandwidth}
            onChange={(e) => onToggleLowBandwidth(e.target.checked)}
            className="w-6 h-6 accent-[#1B4332]"
          />
        </div>

        <hr className="border-[#EFE9DC]" />

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Volume2 className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
              <div>
                <label htmlFor="setting-autospeak" className="font-bold text-[#1F241D] block">
                  {t(lang, 'স্বয়ংক্রিয় বাংলা ভয়েস উত্তর', 'Auto-Speak AI Replies')}
                </label>
                <p className="text-xs text-[#596054]">
                  {t(lang, 'উত্তর এলে স্বয়ংক্রিয়ভাবে পড়ে শোনাবে।', 'Automatically reads advisor replies aloud.')}
                </p>
              </div>
            </div>
            <input
              id="setting-autospeak"
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => onToggleAutoSpeak(e.target.checked)}
              className="w-6 h-6 accent-[#1B4332]"
            />
          </div>
          <div className="flex items-center gap-3 pl-8">
            <label htmlFor="setting-speech-rate" className="text-xs font-semibold text-[#596054]">
              {t(lang, 'বলার গতি:', 'Voice Speed:')} {speechRate.toFixed(2)}x
            </label>
            <input
              id="setting-speech-rate"
              type="range"
              min="0.75"
              max="1.25"
              step="0.05"
              value={speechRate}
              onChange={(e) => onChangeSpeechRate(parseFloat(e.target.value))}
              className="accent-[#1B4332]"
            />
          </div>
        </div>
      </section>

      {/* Backend Server URL (for Mobile APK / Desktop EXE) */}
      <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 space-y-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <Server className="w-5 h-5 text-[#2D6A4F]" aria-hidden="true" />
          <div>
            <h2 className="font-bold text-[#1F241D]">
              {t(lang, 'ব্যাকএন্ড সার্ভার URL', 'Backend API Server URL')}
            </h2>
            <p className="text-xs text-[#596054]">
              {t(
                lang,
                'মোবাইল বা ডেস্কটপ অ্যাপের জন্য আপনার হোস্ট করা HTTPS FastAPI সার্ভারের ঠিকানা দিন।',
                'Hosted HTTPS FastAPI server URL used by Android APK and Windows desktop builds.'
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <label htmlFor="setting-backend-url" className="visually-hidden">
            {t(lang, 'ব্যাকএন্ড সার্ভার URL', 'Backend API Server URL')}
          </label>
          <input
            id="setting-backend-url"
            type="url"
            value={backendUrlInput}
            onChange={(e) => {
              setBackendUrlInput(e.target.value);
              setBackendUrlSaved(false);
            }}
            placeholder="https://api.krishisathi.example.com"
            className="min-h-11 flex-1 min-w-[220px] rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0] text-sm"
          />
          <button
            type="button"
            onClick={() => {
              setApiBaseUrlOverride(backendUrlInput);
              setBackendUrlSaved(true);
            }}
            className="min-h-11 px-4 rounded-xl bg-[#2D6A4F] hover:bg-[#1B4332] text-white text-sm font-semibold"
          >
            {t(lang, 'সংরক্ষণ', 'Save URL')}
          </button>
        </div>
        {backendUrlSaved && (
          <p role="status" className="text-xs font-semibold text-[#1B4332]">
            {t(lang, 'সার্ভার URL সংরক্ষিত হয়েছে।', 'Backend URL saved.')}
          </p>
        )}
      </section>

      {/* Forget Me Danger Zone */}
      <section className="rounded-2xl bg-red-50 border border-red-200 p-5 space-y-3">
        <h2 className="font-bold text-red-900 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          <span>{t(lang, 'আমাকে ভুলে যান (Forget Me)', 'Forget Me — Erase Memory Space')}</span>
        </h2>
        <p className="text-sm text-red-900/90 leading-relaxed">
          {t(
            lang,
            `এটি আপনার ব্যক্তিগত Geniffy স্পেস (user_${farmer.id}) থেকে সমস্ত সংরক্ষিত কথাবার্তা ও স্মৃতি স্থায়ীভাবে মুছে ফেলবে।`,
            `Permanently erases your entire Geniffy memory space (user_${farmer.id}) via forget_space().`
          )}
        </p>
        <button
          type="button"
          onClick={() => forgetDialogRef.current?.showModal()}
          className="min-h-12 px-5 rounded-xl bg-red-700 hover:bg-red-800 text-white font-semibold inline-flex items-center gap-2"
        >
          <Trash2 className="w-4 h-4" aria-hidden="true" />
          <span>{t(lang, 'আমার সব স্মৃতি মুছে ফেলুন', 'Forget Me (Erase All Memory)')}</span>
        </button>
      </section>

      {/* Native <dialog> Confirmation */}
      <dialog ref={forgetDialogRef} aria-labelledby="forget-dialog-title">
        <div className="bg-white p-6 rounded-2xl border border-red-200 shadow-xl space-y-4 w-[min(92vw,28rem)]">
          <h1 id="forget-dialog-title" className="text-lg font-bold text-red-900">
            {t(lang, 'আপনি কি নিশ্চিত?', 'Erase your entire memory space?')}
          </h1>
          <p className="text-sm text-[#3D4A3E]">
            {t(
              lang,
              'এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না। আপনার Geniffy স্মৃতি স্পেসের সমস্ত তথ্য মুছে যাবে।',
              'This cannot be undone. All facts and sources in your Geniffy memory space will be permanently erased.'
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => forgetDialogRef.current?.close()}
              className="min-h-11 px-4 rounded-xl bg-[#F0EADC] font-semibold text-sm"
            >
              {t(lang, 'বাতিল করুন', 'Keep Memory')}
            </button>
            <button
              type="button"
              disabled={forgetting}
              onClick={handleConfirmForget}
              className="min-h-11 px-4 rounded-xl bg-red-700 hover:bg-red-800 text-white font-semibold text-sm"
            >
              {forgetting ? t(lang, 'মুছছে...', 'Erasing...') : t(lang, 'হ্যাঁ, মুছে ফেলুন', 'Yes, Forget Me')}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
