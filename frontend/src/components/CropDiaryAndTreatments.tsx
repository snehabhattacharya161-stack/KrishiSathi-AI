import React, { useState } from 'react';
import { BookOpen, Plus, Stethoscope, BrainCircuit, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { CropDiaryEntry, DiaryEventType, Language, Plot } from '../types';
import { EVENT_TYPE_LABELS, t } from '../i18n';

interface CropDiaryAndTreatmentsProps {
  mode: 'diary' | 'treatments';
  lang: Language;
  plots: Plot[];
  entries: CropDiaryEntry[];
  onAddEntry: (payload: {
    plot_id?: string | null;
    event_date: string;
    event_type: DiaryEventType;
    description: string;
    outcome_status?: string;
  }) => Promise<void>;
}

const TREATMENT_TYPES: DiaryEventType[] = ['disease', 'pest_attack', 'spray', 'fertilizer', 'outcome'];

export const CropDiaryAndTreatments: React.FC<CropDiaryAndTreatmentsProps> = ({
  mode,
  lang,
  plots,
  entries,
  onAddEntry,
}) => {
  const [filterType, setFilterType] = useState<string>('');
  const [filterPlot, setFilterPlot] = useState<string>('');
  const [showAdd, setShowAdd] = useState(false);

  const [plotId, setPlotId] = useState<string>(plots[0]?.id || '');
  const [eventDate, setEventDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [eventType, setEventType] = useState<DiaryEventType>(
    mode === 'treatments' ? 'spray' : 'sowing'
  );
  const [description, setDescription] = useState('');
  const [outcomeStatus, setOutcomeStatus] = useState('recorded');
  const [saving, setSaving] = useState(false);

  const filtered = entries.filter((e) => {
    if (mode === 'treatments' && !TREATMENT_TYPES.includes(e.event_type)) return false;
    if (filterType && e.event_type !== filterType) return false;
    if (filterPlot && e.plot_id !== filterPlot) return false;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setSaving(true);
    try {
      await onAddEntry({
        plot_id: plotId || null,
        event_date: eventDate,
        event_type: eventType,
        description: description.trim(),
        outcome_status: outcomeStatus,
      });
      setDescription('');
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1B4332] flex items-center gap-2">
            {mode === 'treatments' ? (
              <Stethoscope className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
            ) : (
              <BookOpen className="w-6 h-6 text-[#2D6A4F]" aria-hidden="true" />
            )}
            <span>
              {mode === 'treatments'
                ? t(lang, 'চিকিৎসা ও রোগের ইতিহাস', 'Treatment History')
                : t(lang, 'ফসলের ডায়েরি (সময়রেখা)', 'Crop Diary Timeline')}
            </span>
          </h1>
          <p className="text-sm text-[#596054]">
            {mode === 'treatments'
              ? t(
                  lang,
                  'রোগ, পোকা, স্প্রে, সার এবং চিকিৎসার ফলাফল দেখুন।',
                  'Track reported diseases, sprays, fertilizers, and treatment outcomes.'
                )
              : t(
                  lang,
                  'চাষের প্রতিটি ধাপ SQLite এবং Geniffy স্মৃতিতে সংরক্ষিত থাকে।',
                  'Chronological agricultural timeline saved to SQLite and Geniffy memory.'
                )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="min-h-12 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>{t(lang, 'নতুন তথ্য যোগ করুন', 'Add Entry')}</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="diary-date" className="text-sm font-semibold">
              {t(lang, 'তারিখ', 'Date')} *
            </label>
            <input
              id="diary-date"
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="diary-plot" className="text-sm font-semibold">
              {t(lang, 'জমি নির্বাচন', 'Plot')}
            </label>
            <select
              id="diary-plot"
              value={plotId}
              onChange={(e) => setPlotId(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            >
              <option value="">{t(lang, 'সাধারণ জমি', 'General Farm')}</option>
              {plots.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="diary-type" className="text-sm font-semibold">
              {t(lang, 'ঘটনার ধরন', 'Event Type')} *
            </label>
            <select
              id="diary-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value as DiaryEventType)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            >
              {(Object.keys(EVENT_TYPE_LABELS) as DiaryEventType[]).map((key) => (
                <option key={key} value={key}>
                  {lang === 'bn' ? EVENT_TYPE_LABELS[key].bn : EVENT_TYPE_LABELS[key].en}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="diary-outcome" className="text-sm font-semibold">
              {t(lang, 'অবস্থা', 'Status / Outcome')}
            </label>
            <select
              id="diary-outcome"
              value={outcomeStatus}
              onChange={(e) => setOutcomeStatus(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            >
              <option value="recorded">{t(lang, 'সংরক্ষিত', 'Recorded')}</option>
              <option value="active">{t(lang, 'চলমান সমস্যা', 'Active Issue')}</option>
              <option value="improving">{t(lang, 'উন্নতি হচ্ছে', 'Improving')}</option>
              <option value="resolved">{t(lang, 'সমাধান হয়েছে', 'Resolved')}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="diary-desc" className="text-sm font-semibold">
              {t(lang, 'বিবরণ', 'Description')} *
            </label>
            <textarea
              id="diary-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t(
                lang,
                'কী কাজ করা হয়েছে বা কী লক্ষণ দেখা গেছে লিখুন...',
                'Describe the activity, observation, or outcome...'
              )}
              className="rounded-xl border border-[#B8B09C] p-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="min-h-11 px-4 rounded-xl bg-[#F0EADC] font-semibold text-sm"
            >
              {t(lang, 'বাতিল', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 px-5 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold text-sm"
            >
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'সংরক্ষণ করুন', 'Save Entry')}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <select
          aria-label={t(lang, 'ধরন অনুযায়ী ফিল্টার', 'Filter by event type')}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="min-h-11 rounded-xl border border-[#DCD4C0] bg-white px-3 text-sm"
        >
          <option value="">{t(lang, 'সব ধরন', 'All Event Types')}</option>
          {(Object.keys(EVENT_TYPE_LABELS) as DiaryEventType[]).map((key) => (
            <option key={key} value={key}>
              {lang === 'bn' ? EVENT_TYPE_LABELS[key].bn : EVENT_TYPE_LABELS[key].en}
            </option>
          ))}
        </select>

        <select
          aria-label={t(lang, 'জমি অনুযায়ী ফিল্টার', 'Filter by plot')}
          value={filterPlot}
          onChange={(e) => setFilterPlot(e.target.value)}
          className="min-h-11 rounded-xl border border-[#DCD4C0] bg-white px-3 text-sm"
        >
          <option value="">{t(lang, 'সব জমি', 'All Plots')}</option>
          {plots.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-8 text-center text-[#596054]">
          {t(lang, 'কোনো রেকর্ড পাওয়া যায়নি।', 'No diary or treatment records found.')}
        </div>
      ) : (
        <ol className="space-y-3">
          {filtered.map((item) => {
            const label = EVENT_TYPE_LABELS[item.event_type] || {
              bn: item.event_type,
              en: item.event_type,
            };
            const isIssue = item.outcome_status === 'active' || item.event_type === 'disease';
            return (
              <li
                key={item.id}
                className="rounded-2xl bg-white border border-[#DCD4C0] p-4 sm:p-5 shadow-sm space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#E8F3EC] text-[#1B4332]">
                      {lang === 'bn' ? label.bn : label.en}
                    </span>
                    <span className="text-xs font-semibold text-[#596054]">
                      {item.event_date} • {item.plot_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.outcome_status === 'improving' || item.outcome_status === 'resolved' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.outcome_status}
                      </span>
                    ) : isIssue ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.outcome_status}
                      </span>
                    ) : null}

                    {item.synced_to_geniffy && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#F0EADC] text-[#1B4332]">
                        <BrainCircuit className="w-3 h-3" aria-hidden="true" />
                        Geniffy
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm sm:text-base text-[#1F241D] leading-relaxed">
                  {item.description}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
};
