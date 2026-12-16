import type { DiaryEventType, Language, ScreenId } from './types';

export const WB_DISTRICTS = [
  'Purba Bardhaman',
  'Bankura',
  'South 24 Parganas',
  'Nadia',
  'Hooghly',
  'Birbhum',
  'Murshidabad',
  'North 24 Parganas',
  'Paschim Medinipur',
  'Purba Medinipur',
  'Cooch Behar',
  'Malda',
];

export const SCREEN_LABELS: Record<ScreenId, { bn: string; en: string }> = {
  welcome: { bn: 'স্বাগতম', en: 'Welcome' },
  dashboard: { bn: 'ড্যাশবোর্ড', en: 'Dashboard' },
  farm: { bn: 'আমার জমি', en: 'My Farm' },
  plot_form: { bn: 'জমি যোগ/সম্পাদনা', en: 'Add / Edit Plot' },
  advisor: { bn: 'AI কৃষি পরামর্শ', en: 'AI Farm Advisor' },
  diary: { bn: 'ফসলের ডায়েরি', en: 'Crop Diary' },
  treatments: { bn: 'চিকিৎসা ইতিহাস', en: 'Treatment History' },
  weather: { bn: 'আবহাওয়া ও সতর্কতা', en: 'Weather & Alerts' },
  followups: { bn: 'পরবর্তী কাজ', en: 'Follow-up Tasks' },
  memory: { bn: 'কী মনে আছে?', en: 'What Do You Remember?' },
  settings: { bn: 'গোপনীয়তা ও সেটিংস', en: 'Privacy & Settings' },
  extension: { bn: 'কৃষি কর্মী ড্যাশবোর্ড', en: 'Extension Worker' },
};

export const EVENT_TYPE_LABELS: Record<DiaryEventType, { bn: string; en: string }> = {
  sowing: { bn: 'বীজ বপন / রোপণ', en: 'Sowing' },
  fertilizer: { bn: 'সার প্রয়োগ', en: 'Fertilizer' },
  irrigation: { bn: 'সেচ', en: 'Irrigation' },
  disease: { bn: 'রোগের লক্ষণ', en: 'Disease' },
  pest_attack: { bn: 'পোকার আক্রমণ', en: 'Pest Attack' },
  spray: { bn: 'স্প্রে / ওষুধ', en: 'Spray' },
  flood_damage: { bn: 'বন্যা / জল জমা', en: 'Flood Damage' },
  cyclone_damage: { bn: 'ঘূর্ণিঝড় ক্ষতি', en: 'Cyclone Damage' },
  harvest: { bn: 'ফসল কাটা', en: 'Harvest' },
  outcome: { bn: 'চিকিৎসার ফলাফল', en: 'Treatment Outcome' },
};

export function t(lang: Language, bn: string, en: string): string {
  return lang === 'bn' ? bn : en;
}
