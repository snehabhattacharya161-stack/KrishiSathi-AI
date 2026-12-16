import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Sprout, Calendar, Droplets, MapPin } from 'lucide-react';
import type { Language, Plot } from '../types';
import { t } from '../i18n';

interface FarmPlotsProps {
  lang: Language;
  plots: Plot[];
  defaultVillage: string;
  initialEditPlot: Plot | null;
  forceFormMode: boolean;
  onClearFormMode: () => void;
  onSavePlot: (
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
  ) => Promise<void>;
  onDeletePlot: (plotId: string) => Promise<void>;
}

export const FarmPlots: React.FC<FarmPlotsProps> = ({
  lang,
  plots,
  defaultVillage,
  initialEditPlot,
  forceFormMode,
  onClearFormMode,
  onSavePlot,
  onDeletePlot,
}) => {
  const [editing, setEditing] = useState<Plot | null>(initialEditPlot);
  const [showForm, setShowForm] = useState(forceFormMode || Boolean(initialEditPlot));

  const [plotId, setPlotId] = useState(initialEditPlot?.id || '');
  const [name, setName] = useState(initialEditPlot?.name || '');
  const [area, setArea] = useState(initialEditPlot ? String(initialEditPlot.area_bigha) : '2');
  const [soilType, setSoilType] = useState(initialEditPlot?.soil_type || 'দোআঁশ (Loamy)');
  const [villageLocation, setVillageLocation] = useState(
    initialEditPlot?.village_location || defaultVillage
  );
  const [currentCrop, setCurrentCrop] = useState(initialEditPlot?.current_crop || 'আমন ধান (Aman Paddy)');
  const [cropVariety, setCropVariety] = useState(initialEditPlot?.crop_variety || 'স্বর্ণ (Swarna)');
  const [sowingDate, setSowingDate] = useState(initialEditPlot?.sowing_date || '');
  const [harvestDate, setHarvestDate] = useState(initialEditPlot?.expected_harvest_date || '');
  const [irrigation, setIrrigation] = useState(
    initialEditPlot?.irrigation_method || 'বৃষ্টি ও খাল সেচ'
  );
  const [saving, setSaving] = useState(false);

  const openNewForm = () => {
    setEditing(null);
    setPlotId('');
    setName('');
    setArea('2');
    setSoilType('দোআঁশ (Loamy)');
    setVillageLocation(defaultVillage);
    setCurrentCrop('আমন ধান (Aman Paddy)');
    setCropVariety('স্বর্ণ');
    setSowingDate('');
    setHarvestDate('');
    setIrrigation('বৃষ্টি ও খাল সেচ');
    setShowForm(true);
  };

  const openEditForm = (p: Plot) => {
    setEditing(p);
    setPlotId(p.id);
    setName(p.name);
    setArea(String(p.area_bigha));
    setSoilType(p.soil_type);
    setVillageLocation(p.village_location);
    setCurrentCrop(p.current_crop);
    setCropVariety(p.crop_variety);
    setSowingDate(p.sowing_date);
    setHarvestDate(p.expected_harvest_date);
    setIrrigation(p.irrigation_method);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePlot(
        {
          plot_id: plotId.trim() || undefined,
          name: name.trim(),
          area_bigha: parseFloat(area) || 1,
          soil_type: soilType.trim(),
          village_location: villageLocation.trim(),
          current_crop: currentCrop.trim(),
          crop_variety: cropVariety.trim(),
          sowing_date: sowingDate,
          expected_harvest_date: harvestDate,
          irrigation_method: irrigation.trim(),
        },
        editing?.id
      );
      setShowForm(false);
      setEditing(null);
      onClearFormMode();
    } finally {
      setSaving(false);
    }
  };

  if (showForm) {
    return (
      <section className="rounded-2xl bg-white border border-[#DCD4C0] p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-[#1B4332]">
            {editing
              ? t(lang, 'জমির তথ্য সম্পাদনা', 'Edit Plot Details')
              : t(lang, 'নতুন জমি যোগ করুন', 'Add New Plot')}
          </h1>
          <button
            type="button"
            onClick={() => {
              setShowForm(false);
              setEditing(null);
              onClearFormMode();
            }}
            className="min-h-11 px-4 rounded-xl bg-[#F0EADC] text-[#1F241D] font-semibold text-sm"
          >
            {t(lang, 'বাতিল', 'Cancel')}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {!editing && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="plot-id" className="text-sm font-semibold">
                {t(lang, 'জমির আইডি (ঐচ্ছিক)', 'Plot ID (optional)')}
              </label>
              <input
                id="plot-id"
                type="text"
                value={plotId}
                onChange={(e) => setPlotId(e.target.value)}
                placeholder="e.g. plt_east_01"
                className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-name" className="text-sm font-semibold">
              {t(lang, 'জমির নাম', 'Plot Name')} *
            </label>
            <input
              id="plot-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t(lang, 'যেমন: পুকুরপাড়ের ৫ বিঘা জমি', 'e.g. Pondside 5 Bigha Plot')}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-area" className="text-sm font-semibold">
              {t(lang, 'জমির পরিমাণ (বিঘা)', 'Area (Bigha)')} *
            </label>
            <input
              id="plot-area"
              type="number"
              step="0.1"
              min="0.1"
              required
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-soil" className="text-sm font-semibold">
              {t(lang, 'মাটির ধরন', 'Soil Type')} *
            </label>
            <select
              id="plot-soil"
              value={soilType}
              onChange={(e) => setSoilType(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            >
              <option value="দোআঁশ (Loamy)">দোআঁশ (Loamy)</option>
              <option value="এঁটেল দোআঁশ (Clay Loam)">এঁটেল দোআঁশ (Clay Loam)</option>
              <option value="বেলে দোআঁশ (Sandy Loam)">বেলে দোআঁশ (Sandy Loam)</option>
              <option value="লাল দোআঁশ (Red Loamy)">লাল দোআঁশ (Red Loamy)</option>
              <option value="পলি মাটি (Alluvial)">পলি মাটি (Alluvial)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-location" className="text-sm font-semibold">
              {t(lang, 'গ্রাম / অবস্থান', 'Village / Location')} *
            </label>
            <input
              id="plot-location"
              type="text"
              required
              value={villageLocation}
              onChange={(e) => setVillageLocation(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-crop" className="text-sm font-semibold">
              {t(lang, 'বর্তমান ফসল', 'Current Crop')} *
            </label>
            <input
              id="plot-crop"
              type="text"
              required
              value={currentCrop}
              onChange={(e) => setCurrentCrop(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-variety" className="text-sm font-semibold">
              {t(lang, 'ফসলের জাত', 'Crop Variety')}
            </label>
            <input
              id="plot-variety"
              type="text"
              value={cropVariety}
              onChange={(e) => setCropVariety(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-sowing" className="text-sm font-semibold">
              {t(lang, 'বীজ বপনের তারিখ', 'Sowing Date')}
            </label>
            <input
              id="plot-sowing"
              type="date"
              value={sowingDate}
              onChange={(e) => setSowingDate(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="plot-harvest" className="text-sm font-semibold">
              {t(lang, 'সম্ভাব্য ফসল কাটার তারিখ', 'Expected Harvest Date')}
            </label>
            <input
              id="plot-harvest"
              type="date"
              value={harvestDate}
              onChange={(e) => setHarvestDate(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label htmlFor="plot-irrigation" className="text-sm font-semibold">
              {t(lang, 'সেচ ব্যবস্থা', 'Irrigation Method')}
            </label>
            <select
              id="plot-irrigation"
              value={irrigation}
              onChange={(e) => setIrrigation(e.target.value)}
              className="min-h-12 rounded-xl border border-[#B8B09C] px-3.5 bg-[#FAF7F0]"
            >
              <option value="বৃষ্টি ও খাল সেচ">বৃষ্টি ও খাল সেচ (Rain & Canal)</option>
              <option value="বৃষ্টি নির্ভর">বৃষ্টি নির্ভর (Rain-fed)</option>
              <option value="গভীর নলকূপ">গভীর নলকূপ (Deep Tubewell)</option>
              <option value="পুকুর / শ্যালো পাম্প">পুকুর / শ্যালো পাম্প (Pond / Shallow Pump)</option>
              <option value="ড্রিপ / ফোয়ারা">ড্রিপ / ফোয়ারা (Drip / Sprinkler)</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 px-6 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold"
            >
              {saving ? t(lang, 'সংরক্ষণ হচ্ছে...', 'Saving...') : t(lang, 'জমি সংরক্ষণ করুন', 'Save Plot')}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1B4332]">{t(lang, 'আমার জমি', 'My Farm')}</h1>
          <p className="text-sm text-[#596054]">
            {t(
              lang,
              'প্রতিটি জমির তথ্য SQLite এবং Geniffy স্মৃতিতে সংরক্ষিত থাকে।',
              'Each plot is persisted in SQLite and synced to your Geniffy space.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="min-h-12 px-4 rounded-xl bg-[#1B4332] hover:bg-[#2D6A4F] text-white font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>{t(lang, 'নতুন জমি যোগ করুন', 'Add Plot')}</span>
        </button>
      </div>

      {plots.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#DCD4C0] p-8 text-center space-y-3">
          <Sprout className="w-10 h-10 text-[#40916C] mx-auto" aria-hidden="true" />
          <p className="font-semibold text-[#1B4332]">
            {t(lang, 'এখনও কোনো জমি যোগ করা হয়নি।', 'No plots registered yet.')}
          </p>
          <p className="text-sm text-[#596054]">
            {t(
              lang,
              'আপনি এখানে নতুন জমি যোগ করতে পারেন অথবা AI পরামর্শদাতাকে আপনার জমির কথা বললে সেটি স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে।',
              'Add a plot here or describe your plot to the AI Advisor to save it automatically.'
            )}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {plots.map((p) => (
            <article
              key={p.id}
              className="rounded-2xl bg-white border border-[#DCD4C0] p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-[#596054]">{p.id}</span>
                    <h2 className="text-lg font-bold text-[#1B4332]">{p.name}</h2>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#D8F3DC] text-[#1B4332]">
                    {p.area_bigha} {t(lang, 'বিঘা', 'Bigha')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-sm pt-1">
                  <p>
                    <span className="text-[#596054]">{t(lang, 'ফসল:', 'Crop:')}</span>{' '}
                    <strong>{p.current_crop}</strong>
                  </p>
                  <p>
                    <span className="text-[#596054]">{t(lang, 'জাত:', 'Variety:')}</span>{' '}
                    <strong>{p.crop_variety || '—'}</strong>
                  </p>
                  <p>
                    <span className="text-[#596054]">{t(lang, 'মাটি:', 'Soil:')}</span> {p.soil_type}
                  </p>
                  <p className="inline-flex items-center gap-1">
                    <Droplets className="w-4 h-4 text-[#2D6A4F]" aria-hidden="true" />
                    <span>{p.irrigation_method}</span>
                  </p>
                </div>

                <div className="text-xs text-[#596054] flex flex-wrap gap-3 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    {p.village_location}
                  </span>
                  {p.sowing_date && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      {t(lang, 'বপন:', 'Sown:')} {p.sowing_date}
                    </span>
                  )}
                  {p.expected_harvest_date && (
                    <span>
                      {t(lang, 'কাটা:', 'Harvest:')} {p.expected_harvest_date}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#EFE9DC]">
                <button
                  type="button"
                  onClick={() => openEditForm(p)}
                  className="min-h-11 flex-1 rounded-xl bg-[#F0EADC] hover:bg-[#E2D9C5] text-[#1B4332] font-semibold text-sm inline-flex items-center justify-center gap-1.5"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, 'সম্পাদনা', 'Edit')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlot(p.id)}
                  className="min-h-11 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-800 font-semibold text-sm inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, 'মুছুন', 'Delete')}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
