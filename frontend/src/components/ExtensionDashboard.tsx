import React from 'react';
import { Users, Sprout, AlertTriangle, ClipboardList, ShieldCheck, CloudRain } from 'lucide-react';
import type { ExtensionSummaryResponse, Language } from '../types';
import { t } from '../i18n';

interface ExtensionDashboardProps {
  lang: Language;
  summary: ExtensionSummaryResponse | null;
}

export const ExtensionDashboard: React.FC<ExtensionDashboardProps> = ({ lang, summary }) => {
  if (!summary) {
    return (
      <div className="rounded-2xl bg-white border border-[#DCD4C0] p-8 text-center">
        {t(lang, 'কৃষি সম্প্রসারণ তথ্য লোড হচ্ছে...', 'Loading aggregated village metrics...')}
      </div>
    );
  }

  const maxCropPlots = Math.max(1, ...summary.crop_distribution.map((c) => c.plot_count));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1B4332]">
          {t(lang, 'কৃষি সম্প্রসারণ কর্মী ড্যাশবোর্ড', 'Extension Worker Dashboard')}
        </h1>
        <p className="text-sm text-[#596054]">
          {t(
            lang,
            'গ্রাম ও জেলা স্তরের সমষ্টিগত ফসল, রোগ ও জলবায়ু ঝুঁকির চিত্র।',
            'Aggregated village and district overview for FPOs and agricultural officers.'
          )}
        </p>
      </div>

      {/* Privacy Guardrail */}
      <div className="rounded-2xl bg-[#E8F3EC] border border-[#B7E4C7] p-4 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-sm text-[#1B4332] font-medium">{summary.privacy_notice}</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-[#596054]">
            <Users className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'ডেমো কৃষক', 'Demo Farmers')}</span>
          </div>
          <p className="text-3xl font-bold text-[#1B4332] mt-2">{summary.total_farmers}</p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-[#596054]">
            <Sprout className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'মোট জমি', 'Registered Plots')}</span>
          </div>
          <p className="text-3xl font-bold text-[#1B4332] mt-2">
            {summary.total_plots}{' '}
            <span className="text-sm font-normal text-[#596054]">
              ({summary.total_area_bigha} {t(lang, 'বিঘা', 'bigha')})
            </span>
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-[#596054]">
            <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
            <span>{t(lang, 'রোগ ও ক্ষতি রিপোর্ট', 'Disease/Risk Logs')}</span>
          </div>
          <p className="text-3xl font-bold text-[#1B4332] mt-2">
            {summary.disease_reports.reduce((acc, r) => acc + r.count, 0)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs text-[#596054]">
            <ClipboardList className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
            <span>{t(lang, 'বাকি ফলো-আপ', 'Pending Follow-ups')}</span>
          </div>
          <p className="text-3xl font-bold text-[#1B4332] mt-2">{summary.pending_followups}</p>
        </div>
      </div>

      {/* Crop Distribution & Disease Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 space-y-4 shadow-sm">
          <h2 className="font-bold text-[#1B4332]">
            {t(lang, 'ফসল অনুযায়ী জমির বণ্টন', 'Crop Distribution')}
          </h2>
          {summary.crop_distribution.length === 0 ? (
            <p className="text-sm text-[#596054]">{t(lang, 'তথ্য নেই।', 'No plot data yet.')}</p>
          ) : (
            <ul className="space-y-3">
              {summary.crop_distribution.map((c) => {
                const widthPct = Math.round((c.plot_count / maxCropPlots) * 100);
                return (
                  <li key={c.crop} className="space-y-1">
                    <div className="flex justify-between text-sm font-semibold">
                      <span>{c.crop}</span>
                      <span>
                        {c.plot_count} {t(lang, 'জমি', 'plots')} ({c.total_bigha}{' '}
                        {t(lang, 'বিঘা', 'bigha')})
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#FAF7F0] overflow-hidden border border-[#E5DEC9]">
                      <div
                        className="h-full bg-[#2D6A4F] rounded-full"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl bg-white border border-[#DCD4C0] p-5 space-y-4 shadow-sm">
          <h2 className="font-bold text-[#1B4332]">
            {t(lang, 'জেলা ভিত্তিক রোগ ও জলবায়ু ঝুঁকি', 'District Disease & Climate Risks')}
          </h2>

          {summary.disease_reports.length > 0 && (
            <div className="space-y-2">
              {summary.disease_reports.map((r, i) => (
                <div
                  key={i}
                  className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center justify-between text-sm"
                >
                  <span className="font-semibold text-amber-950">
                    {r.district} — {r.category}
                  </span>
                  <span className="font-bold text-amber-900">{r.count}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {summary.climate_risks.map((cr, i) => (
              <div
                key={i}
                className="rounded-xl bg-[#FAF7F0] border border-[#E5DEC9] p-3 text-sm space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1B4332] inline-flex items-center gap-1.5">
                    <CloudRain className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
                    {cr.district}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#D8F3DC] text-[#1B4332]">
                    {cr.risk_level}
                  </span>
                </div>
                <p className="text-xs text-[#596054]">{cr.advisory_bn}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
