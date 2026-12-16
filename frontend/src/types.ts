export type Language = 'bn' | 'en';

export type ScreenId =
  | 'welcome'
  | 'dashboard'
  | 'farm'
  | 'plot_form'
  | 'advisor'
  | 'diary'
  | 'treatments'
  | 'weather'
  | 'followups'
  | 'memory'
  | 'settings'
  | 'extension';

export interface Farmer {
  id: string;
  display_name: string;
  village: string;
  district: string;
  preferred_language: Language;
  memory_consent: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  role: 'farmer' | 'extension_worker';
  farmer: Farmer | null;
}

export interface Plot {
  id: string;
  farmer_id: string;
  name: string;
  area_bigha: number;
  soil_type: string;
  village_location: string;
  current_crop: string;
  crop_variety: string;
  sowing_date: string;
  expected_harvest_date: string;
  irrigation_method: string;
  created_at: string;
  updated_at: string;
}

export type DiaryEventType =
  | 'sowing'
  | 'fertilizer'
  | 'irrigation'
  | 'disease'
  | 'pest_attack'
  | 'spray'
  | 'flood_damage'
  | 'cyclone_damage'
  | 'harvest'
  | 'outcome';

export interface CropDiaryEntry {
  id: number;
  farmer_id: string;
  plot_id: string | null;
  plot_name: string;
  event_date: string;
  event_type: DiaryEventType;
  description: string;
  outcome_status: string;
  synced_to_geniffy: boolean;
  geniffy_source_id: string | null;
  created_at: string;
}

export interface FollowUpTask {
  id: number;
  farmer_id: string;
  plot_id: string | null;
  plot_name: string;
  title: string;
  description: string;
  due_date: string;
  status: 'pending' | 'completed';
  source: string;
  created_at: string;
  completed_at: string | null;
}

export interface ChatSession {
  id: string;
  farmer_id: string;
  title: string;
  is_fresh: boolean;
  demo_stage: number | null;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  session_id: string;
  role: 'user' | 'assistant';
  content: string;
  memory_used: boolean;
  memory_snippet: string;
  next_action: string;
  when_to_do: string;
  advisor_mode: string;
  created_at: string;
}

export interface AdvisorChatResponse {
  session_id: string;
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  memory_mode: string;
  advisor_mode: string;
  memory_retrieved: boolean;
  memory_briefing: string;
  memory_saved: boolean;
  memory_save_note: string;
  saved_facts: string[];
  followup_created: FollowUpTask | null;
  diary_entry_created: CropDiaryEntry | null;
  plot_updated: Plot | null;
  memory_error: string | null;
  request_id: string | null;
}

export interface MemoryItem {
  id: number;
  text: string;
  kind: string;
  status: string;
  said_at?: string | null;
  source_title?: string | null;
}

export interface MemoryInspectResponse {
  space: string;
  consent_enabled: boolean;
  mode: string;
  context_summary: string;
  briefing_summary: string;
  memories: MemoryItem[];
  request_id: string | null;
  error: string | null;
}

export interface WeatherDay {
  date: string;
  temp_max: number;
  temp_min: number;
  precipitation_probability_max: number;
  precipitation_sum: number;
  wind_speed_max: number;
}

export interface WeatherResponse {
  district: string;
  source_mode: 'live_open_meteo' | 'demo_fallback';
  is_demo: boolean;
  imd_status: string;
  imd_alert: string | null;
  current: {
    temperature: number;
    humidity: number;
    wind_speed: number;
    precipitation_probability: number;
    weather_label_bn: string;
    weather_label_en: string;
  };
  daily: WeatherDay[];
  farm_advisories: string[];
}

export interface ExtensionSummaryResponse {
  privacy_notice: string;
  total_farmers: number;
  total_plots: number;
  total_area_bigha: number;
  crop_distribution: Array<{ crop: string; plot_count: number; total_bigha: number }>;
  disease_reports: Array<{ district: string; category: string; count: number }>;
  climate_risks: Array<{ district: string; risk_level: string; advisory_bn: string }>;
  pending_followups: number;
}

export interface HealthStatus {
  status: string;
  app: string;
  memory_mode: string;
  ai_mode: string;
  weather_provider: string;
}
