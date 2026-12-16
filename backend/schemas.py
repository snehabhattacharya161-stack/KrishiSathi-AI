"""Pydantic v2 request and response schemas."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class DemoLoginRequest(BaseModel):
    farmer_id: Optional[str] = Field(default=None, description="Demo farmer ID or leave empty for default demo farmer")
    role: str = Field(default="farmer", pattern="^(farmer|extension_worker)$")


class FarmerCreate(BaseModel):
    farmer_id: str = Field(..., min_length=2, max_length=64, pattern=r"^[A-Za-z0-9_.\-]+$")
    display_name: str = Field(..., min_length=1, max_length=120)
    village: str = Field(..., min_length=1, max_length=120)
    district: str = Field(..., min_length=1, max_length=120)
    preferred_language: str = Field(default="bn", pattern="^(bn|en)$")
    memory_consent: bool = Field(default=True)


class FarmerUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    village: Optional[str] = Field(default=None, min_length=1, max_length=120)
    district: Optional[str] = Field(default=None, min_length=1, max_length=120)
    preferred_language: Optional[str] = Field(default=None, pattern="^(bn|en)$")
    memory_consent: Optional[bool] = None


class FarmerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    display_name: str
    village: str
    district: str
    preferred_language: str
    memory_consent: bool
    is_demo: bool
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    farmer: Optional[FarmerOut] = None


class PlotCreate(BaseModel):
    plot_id: Optional[str] = Field(default=None, max_length=64)
    name: str = Field(..., min_length=1, max_length=120)
    area_bigha: float = Field(..., gt=0, le=5000)
    soil_type: str = Field(..., min_length=1, max_length=80)
    village_location: str = Field(..., min_length=1, max_length=160)
    current_crop: str = Field(..., min_length=1, max_length=100)
    crop_variety: str = Field(default="", max_length=100)
    sowing_date: str = Field(default="", max_length=32)
    expected_harvest_date: str = Field(default="", max_length=32)
    irrigation_method: str = Field(default="বৃষ্টি নির্ভর", max_length=80)


class PlotUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    area_bigha: Optional[float] = Field(default=None, gt=0, le=5000)
    soil_type: Optional[str] = Field(default=None, min_length=1, max_length=80)
    village_location: Optional[str] = Field(default=None, min_length=1, max_length=160)
    current_crop: Optional[str] = Field(default=None, min_length=1, max_length=100)
    crop_variety: Optional[str] = Field(default=None, max_length=100)
    sowing_date: Optional[str] = Field(default=None, max_length=32)
    expected_harvest_date: Optional[str] = Field(default=None, max_length=32)
    irrigation_method: Optional[str] = Field(default=None, max_length=80)


class PlotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    farmer_id: str
    name: str
    area_bigha: float
    soil_type: str
    village_location: str
    current_crop: str
    crop_variety: str
    sowing_date: str
    expected_harvest_date: str
    irrigation_method: str
    created_at: datetime
    updated_at: datetime


class CropDiaryCreate(BaseModel):
    plot_id: Optional[str] = None
    event_date: str = Field(..., min_length=4, max_length=32)
    event_type: str = Field(
        ...,
        pattern="^(sowing|fertilizer|irrigation|disease|pest_attack|spray|flood_damage|cyclone_damage|harvest|outcome)$",
    )
    description: str = Field(..., min_length=2, max_length=2000)
    outcome_status: str = Field(default="recorded", max_length=32)


class CropDiaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    farmer_id: str
    plot_id: Optional[str]
    plot_name: str
    event_date: str
    event_type: str
    description: str
    outcome_status: str
    synced_to_geniffy: bool
    geniffy_source_id: Optional[str]
    created_at: datetime


class FollowUpCreate(BaseModel):
    plot_id: Optional[str] = None
    title: str = Field(..., min_length=2, max_length=240)
    description: str = Field(default="", max_length=1000)
    due_date: str = Field(..., min_length=4, max_length=32)


class FollowUpUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|completed)$")


class FollowUpOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    farmer_id: str
    plot_id: Optional[str]
    plot_name: str
    title: str
    description: str
    due_date: str
    status: str
    source: str
    created_at: datetime
    completed_at: Optional[datetime]


class ChatSessionCreate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=160)
    demo_stage: Optional[int] = Field(default=None, ge=1, le=4)


class ChatSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    farmer_id: str
    title: str
    is_fresh: bool
    demo_stage: Optional[int]
    created_at: datetime


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: str
    role: str
    content: str
    memory_used: bool
    memory_snippet: str
    next_action: str
    when_to_do: str
    advisor_mode: str
    created_at: datetime


class AdvisorChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=3000)
    session_id: Optional[str] = None
    plot_id: Optional[str] = None
    language: Optional[str] = Field(default=None, pattern="^(bn|en)$")
    demo_stage: Optional[int] = Field(default=None, ge=1, le=4)


class AdvisorChatResponse(BaseModel):
    session_id: str
    user_message: ChatMessageOut
    assistant_message: ChatMessageOut
    memory_mode: str
    advisor_mode: str
    memory_retrieved: bool
    memory_briefing: str
    memory_saved: bool
    memory_save_note: str
    saved_facts: List[str]
    followup_created: Optional[FollowUpOut] = None
    diary_entry_created: Optional[CropDiaryOut] = None
    plot_updated: Optional[PlotOut] = None
    memory_error: Optional[str] = None
    request_id: Optional[str] = None


class MemoryItemOut(BaseModel):
    id: int
    text: str
    kind: str
    status: str
    said_at: Optional[str] = None
    source_title: Optional[str] = None


class MemoryInspectResponse(BaseModel):
    space: str
    consent_enabled: bool
    mode: str  # live_geniffy | demo_fallback | disabled | error
    context_summary: str
    briefing_summary: str
    memories: List[MemoryItemOut]
    request_id: Optional[str] = None
    error: Optional[str] = None


class MemoryCorrectRequest(BaseModel):
    memory_id: int
    corrected_text: str = Field(..., min_length=2, max_length=1000)


class MemoryCorrectResponse(BaseModel):
    ok: bool
    mode: str
    memory_id: int
    corrected_text: str
    detail: str
    request_id: Optional[str] = None


class ForgetMeResponse(BaseModel):
    ok: bool
    space: str
    mode: str
    erased_local_records: int
    message: str
    request_id: Optional[str] = None


class WeatherResponse(BaseModel):
    district: str
    source_mode: str  # live_open_meteo | demo_fallback
    is_demo: bool
    imd_status: str
    imd_alert: Optional[str] = None
    current: Dict[str, Any]
    daily: List[Dict[str, Any]]
    farm_advisories: List[str]


class ExtensionSummaryResponse(BaseModel):
    privacy_notice: str
    total_farmers: int
    total_plots: int
    total_area_bigha: float
    crop_distribution: List[Dict[str, Any]]
    disease_reports: List[Dict[str, Any]]
    climate_risks: List[Dict[str, Any]]
    pending_followups: int
