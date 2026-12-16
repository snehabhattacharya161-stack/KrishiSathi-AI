import React, { useState } from 'react';
import { CloudRain, Thermometer, Wind, Droplets, AlertTriangle, RefreshCw } from 'lucide-react';
import type { Language, WeatherResponse } from '../types';
import { t } from '../i18n';

interface WeatherAlertsProps {
  lang: Language;
  weather: WeatherResponse | null;
  onRefresh: (simulateFailure?: boolean) => Promise<void>;
}

export const WeatherAlerts: React.FC<WeatherAlertsProps> = ({ lang, weather, onRefresh }) => {
  const [simulateDemo, setSimulateDemo] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async (simFail: boolean) => {
    setRefreshing(true);
    setSimulateDemo(simFail);
    try {
      await onRefresh(simFail);
    } finally {
      setRefreshing(false);
    }
  };

  if (!weather) {
    return (
      <div className="rounded-2xl bg-white border border-[#DCD4C0] p-8 text-center">
        {t(lang, 'আবহাওয়ার তথ্য লোড হচ্ছে...', 'Loading weather forecast...')}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1B4332]">
            {t(lang, 'আবহাওয়া ও জলবায়ু সতর্কতা', 'Weather & Climate Alerts')}
          </h1>
          <p className="text-sm text-[#596054]">{weather.district}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(false)}
            className="min-h-11 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{t(lang, 'লাইভ রিফ্রেশ', 'Refresh Live')}</span>
          </button>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => handleRefresh(!simulateDemo)}
            className="min-h-11 px-3 rounded-xl border border-[#DCD4C0] bg-white hover:bg-[#F0EADC] text-xs font-semibold text-[#596054]"
          >
            {simulateDemo
              ? t(lang, 'লাইভে ফিরুন', 'Exit Offline Test')
              : t(lang, 'অফলাইন DEMO মোড দেখুন', 'Test Offline Fallback')}
          </button>
        </div>
      </div>

      {/* Data Source & IMD Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div
          className={`rounded-2xl p-4 border text-sm font-medium ${
            weather.is_demo
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-[#E8F3EC] border-[#B7E4C7] text-[#1B4332]'
          }`}
        >
          <p className="font-bold">
            {weather.is_demo
              ? 'DEMO — Sample Weather Fallback'
              : 'LIVE — Open-Meteo Forecast'}
          </p>
          <p className="text-xs mt-1">
            {lang === 'bn' ? weather.current.weather_label_bn : weather.current.weather_label_en}
          </p>
        </div>

        <div
          className={`rounded-2xl p-4 border text-sm ${
            weather.imd_alert
              ? 'bg-red-50 border-red-300 text-red-950'
              : 'bg-white border-[#DCD4C0] text-[#3D4A3E]'
          }`}
        >
          <p className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            <span>{t(lang, 'IMD ঘূর্ণিঝড় ও দুর্যোগ বার্তা', 'IMD Cyclone & Severe Weather')}</span>
          </p>
          <p className="text-xs mt-1">{weather.imd_alert || weather.imd_status}</p>
        </div>
      </div>

      {/* Current Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#596054]">
            <Thermometer className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'তাপমাত্রা', 'Temperature')}</span>
          </div>
          <p className="text-2xl font-bold text-[#1B4332]">{weather.current.temperature}°C</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#596054]">
            <Droplets className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'আর্দ্রতা', 'Humidity')}</span>
          </div>
          <p className="text-2xl font-bold text-[#1B4332]">{weather.current.humidity}%</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#596054]">
            <CloudRain className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'বৃষ্টির সম্ভাবনা', 'Rain Probability')}</span>
          </div>
          <p className="text-2xl font-bold text-[#1B4332]">
            {weather.current.precipitation_probability}%
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-4 space-y-1">
          <div className="flex items-center gap-1.5 text-xs text-[#596054]">
            <Wind className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'বাতাসের গতি', 'Wind Speed')}</span>
          </div>
          <p className="text-2xl font-bold text-[#1B4332]">{weather.current.wind_speed} km/h</p>
        </div>
      </div>

      {/* Plot-Connected Advisories */}
      <section className="rounded-2xl bg-[#E8F3EC] border border-[#B7E4C7] p-5 space-y-2.5">
        <h2 className="font-bold text-[#1B4332]">
          {t(lang, 'আপনার জমি ও ফসল অনুযায়ী আবহাওয়া পরামর্শ', 'Plot-Linked Weather Advisories')}
        </h2>
        <ul className="space-y-2">
          {weather.farm_advisories.map((adv, i) => (
            <li key={i} className="text-sm bg-white rounded-xl p-3 border border-[#CBE5D4] font-medium">
              {adv}
            </li>
          ))}
        </ul>
      </section>

      {/* Clean 7-Day Rainfall & Temp Chart */}
      <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 space-y-4">
        <h2 className="font-bold text-[#1B4332]">
          {t(lang, '৭ দিনের বৃষ্টি ও তাপমাত্রা পূর্বাভাস', '7-Day Rain & Temperature Forecast')}
        </h2>
        <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
          {weather.daily.slice(0, 7).map((day) => {
            const prob = Math.max(4, Math.min(100, Number(day.precipitation_probability_max || 0)));
            return (
              <div key={day.date} className="flex flex-col items-center justify-end h-full gap-1.5">
                <span className="text-[11px] font-bold text-[#1B4332]">{prob}%</span>
                <div className="w-full max-w-8 bg-[#FAF7F0] rounded-t-lg h-24 flex items-end overflow-hidden border border-[#E5DEC9]">
                  <div
                    className="w-full bg-gradient-to-t from-[#1B4332] to-[#52B788] rounded-t-md transition-all"
                    style={{ height: `${prob}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold text-[#596054]">
                  {Math.round(day.temp_max)}°/{Math.round(day.temp_min)}°
                </span>
                <span className="text-[10px] text-[#596054]">{day.date.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
