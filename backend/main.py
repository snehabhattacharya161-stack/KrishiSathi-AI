"""FastAPI application entrypoint and REST API routes for KrishiSathi AI."""
from __future__ import annotations

import uuid
from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from . import advisor, memory
from .auth import create_auth_session, get_current_farmer, get_current_session, require_extension_worker
from .config import get_settings
from .database import SessionLocal, get_db, init_db
from .models import AuthSession, ChatMessage, ChatSession, CropDiaryEntry, Farmer, FollowUpTask, Plot
from .schemas import (
    AdvisorChatRequest,
    AdvisorChatResponse,
    AuthResponse,
    ChatMessageOut,
    ChatSessionCreate,
    ChatSessionOut,
    CropDiaryCreate,
    CropDiaryOut,
    DemoLoginRequest,
    ExtensionSummaryResponse,
    FarmerCreate,
    FarmerOut,
    FarmerUpdate,
    FollowUpCreate,
    FollowUpOut,
    FollowUpUpdate,
    ForgetMeResponse,
    MemoryCorrectRequest,
    MemoryCorrectResponse,
    MemoryInspectResponse,
    PlotCreate,
    PlotOut,
    PlotUpdate,
    WeatherResponse,
)
from .seed import seed_demo_data
from .weather import get_weather_forecast


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="KrishiSathi AI API",
    description="Climate-resilient Bengali agricultural advisor with persistent Geniffy memory.",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if settings.cors_allow_all else settings.cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    cfg = get_settings()
    return {
        "status": "ok",
        "app": "KrishiSathi AI",
        "memory_mode": memory.memory_mode_status(),
        "ai_mode": "live_gemini" if cfg.has_gemini_key else "demo_fallback",
        "weather_provider": "open-meteo",
    }


@app.get("/api/demo/farmers", response_model=List[FarmerOut])
def list_demo_farmers(db: Session = Depends(get_db)):
    """Public list of non-personal demo farmer profiles for onboarding selector."""
    return list(db.scalars(select(Farmer).where(Farmer.is_demo.is_(True)).order_by(Farmer.id.asc())))


@app.post("/api/auth/demo-login", response_model=AuthResponse)
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    if payload.role == "extension_worker":
        sess = create_auth_session(db, role="extension_worker", display_label="Block Extension Worker (Demo)")
        return AuthResponse(access_token=sess.token, role="extension_worker", farmer=None)

    target_id = payload.farmer_id or "farmer_rahim"
    farmer = db.scalar(select(Farmer).where(Farmer.id == target_id))
    if farmer is None:
        raise HTTPException(status_code=404, detail=f"Demo farmer '{target_id}' not found.")
    sess = create_auth_session(db, role="farmer", farmer_id=farmer.id, display_label=farmer.display_name)
    return AuthResponse(access_token=sess.token, role="farmer", farmer=FarmerOut.model_validate(farmer))


@app.post("/api/auth/logout")
def logout(sess: AuthSession = Depends(get_current_session), db: Session = Depends(get_db)):
    db.delete(sess)
    db.commit()
    return {"ok": True}


@app.post("/api/farmers", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register_farmer(payload: FarmerCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(Farmer).where(Farmer.id == payload.farmer_id))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Farmer ID already exists.")
    farmer = Farmer(
        id=payload.farmer_id,
        display_name=payload.display_name,
        village=payload.village,
        district=payload.district,
        preferred_language=payload.preferred_language,
        memory_consent=payload.memory_consent,
        is_demo=True,
    )
    db.add(farmer)
    db.commit()
    db.refresh(farmer)
    sess = create_auth_session(db, role="farmer", farmer_id=farmer.id, display_label=farmer.display_name)
    return AuthResponse(access_token=sess.token, role="farmer", farmer=FarmerOut.model_validate(farmer))


@app.get("/api/farmers/me", response_model=FarmerOut)
def get_me(farmer: Farmer = Depends(get_current_farmer)):
    return farmer


@app.patch("/api/farmers/me", response_model=FarmerOut)
def update_me(
    payload: FarmerUpdate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    for field_name in ("display_name", "village", "district", "preferred_language", "memory_consent"):
        val = getattr(payload, field_name)
        if val is not None:
            setattr(farmer, field_name, val)
    db.commit()
    db.refresh(farmer)
    return farmer


@app.get("/api/plots", response_model=List[PlotOut])
def list_plots(farmer: Farmer = Depends(get_current_farmer), db: Session = Depends(get_db)):
    return list(
        db.scalars(select(Plot).where(Plot.farmer_id == farmer.id).order_by(Plot.created_at.desc()))
    )


@app.post("/api/plots", response_model=PlotOut, status_code=status.HTTP_201_CREATED)
def create_plot(
    payload: PlotCreate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    plot_id = (payload.plot_id or "").strip() or f"plt_{uuid.uuid4().hex[:8]}"
    existing = db.scalar(select(Plot).where(Plot.id == plot_id))
    if existing is not None:
        raise HTTPException(status_code=409, detail="Plot ID already exists.")

    plot = Plot(
        id=plot_id,
        farmer_id=farmer.id,
        name=payload.name,
        area_bigha=payload.area_bigha,
        soil_type=payload.soil_type,
        village_location=payload.village_location,
        current_crop=payload.current_crop,
        crop_variety=payload.crop_variety,
        sowing_date=payload.sowing_date,
        expected_harvest_date=payload.expected_harvest_date,
        irrigation_method=payload.irrigation_method,
    )
    db.add(plot)
    db.commit()
    db.refresh(plot)

    if farmer.memory_consent:
        summary = (
            f"Farmer registered plot '{plot.name}' (ID: {plot.id}) in {plot.village_location}: "
            f"{plot.area_bigha:g} bigha, {plot.soil_type} soil, crop {plot.current_crop}"
            f"{' (' + plot.crop_variety + ')' if plot.crop_variety else ''}, "
            f"sowing date {plot.sowing_date or 'not specified'}, irrigation {plot.irrigation_method}."
        )
        memory.remember(
            farmer.id,
            summary,
            db=db,
            consent=True,
            title=f"Plot Registered: {plot.name}",
            labels={"type": "plot", "plot_id": plot.id},
            as_note=True,
        )
    return plot


@app.put("/api/plots/{plot_id}", response_model=PlotOut)
def update_plot(
    plot_id: str,
    payload: PlotUpdate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    plot = db.scalar(select(Plot).where(Plot.id == plot_id, Plot.farmer_id == farmer.id))
    if plot is None:
        raise HTTPException(status_code=404, detail="Plot not found.")
    for field_name in (
        "name",
        "area_bigha",
        "soil_type",
        "village_location",
        "current_crop",
        "crop_variety",
        "sowing_date",
        "expected_harvest_date",
        "irrigation_method",
    ):
        val = getattr(payload, field_name)
        if val is not None:
            setattr(plot, field_name, val)
    db.commit()
    db.refresh(plot)

    if farmer.memory_consent:
        memory.remember(
            farmer.id,
            f"Updated plot '{plot.name}': {plot.area_bigha:g} bigha, crop {plot.current_crop}, sown {plot.sowing_date or 'N/A'}.",
            db=db,
            consent=True,
            title=f"Plot Updated: {plot.name}",
            labels={"type": "plot", "plot_id": plot.id},
            as_note=True,
        )
    return plot


@app.delete("/api/plots/{plot_id}")
def delete_plot(
    plot_id: str,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    plot = db.scalar(select(Plot).where(Plot.id == plot_id, Plot.farmer_id == farmer.id))
    if plot is None:
        raise HTTPException(status_code=404, detail="Plot not found.")
    db.delete(plot)
    db.commit()
    return {"ok": True, "deleted_plot_id": plot_id}


@app.get("/api/advisor/sessions", response_model=List[ChatSessionOut])
def list_chat_sessions(farmer: Farmer = Depends(get_current_farmer), db: Session = Depends(get_db)):
    return list(
        db.scalars(
            select(ChatSession)
            .where(ChatSession.farmer_id == farmer.id)
            .order_by(ChatSession.created_at.desc())
        )
    )


@app.post("/api/advisor/sessions", response_model=ChatSessionOut, status_code=status.HTTP_201_CREATED)
def create_fresh_chat_session(
    payload: ChatSessionCreate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """Start a completely fresh conversation without preloading old messages (Day 2)."""
    sess = ChatSession(
        id=f"sess_{uuid.uuid4().hex[:12]}",
        farmer_id=farmer.id,
        title=payload.title or "নতুন পরামর্শ (Fresh Session)",
        is_fresh=True,
        demo_stage=payload.demo_stage,
    )
    db.add(sess)
    db.commit()
    db.refresh(sess)
    return sess


@app.get("/api/advisor/sessions/{session_id}/messages", response_model=List[ChatMessageOut])
def get_session_messages(
    session_id: str,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    sess = db.scalar(
        select(ChatSession).where(ChatSession.id == session_id, ChatSession.farmer_id == farmer.id)
    )
    if sess is None:
        raise HTTPException(status_code=404, detail="Conversation session not found.")
    return list(
        db.scalars(
            select(ChatMessage)
            .where(ChatMessage.session_id == sess.id, ChatMessage.farmer_id == farmer.id)
            .order_by(ChatMessage.id.asc())
        )
    )


@app.post("/api/advisor/chat", response_model=AdvisorChatResponse)
def advisor_chat(
    payload: AdvisorChatRequest,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    result = advisor.run_advisor_turn(
        db=db,
        farmer=farmer,
        user_message=payload.message,
        session_id=payload.session_id,
        plot_id=payload.plot_id,
        language=payload.language,
        demo_stage=payload.demo_stage,
    )
    return AdvisorChatResponse(
        session_id=result["session_id"],
        user_message=ChatMessageOut.model_validate(result["user_message"]),
        assistant_message=ChatMessageOut.model_validate(result["assistant_message"]),
        memory_mode=result["memory_mode"],
        advisor_mode=result["advisor_mode"],
        memory_retrieved=result["memory_retrieved"],
        memory_briefing=result["memory_briefing"],
        memory_saved=result["memory_saved"],
        memory_save_note=result["memory_save_note"],
        saved_facts=result["saved_facts"],
        followup_created=(
            FollowUpOut.model_validate(result["followup_created"])
            if result["followup_created"]
            else None
        ),
        diary_entry_created=(
            CropDiaryOut.model_validate(result["diary_entry_created"])
            if result["diary_entry_created"]
            else None
        ),
        plot_updated=(
            PlotOut.model_validate(result["plot_updated"]) if result["plot_updated"] else None
        ),
        memory_error=result["memory_error"],
        request_id=result["request_id"],
    )


@app.get("/api/memory", response_model=MemoryInspectResponse)
def inspect_farmer_memory(
    query: str = Query(
        default="What crops, plots, problems, treatments, and outcomes are recorded for this farm?"
    ),
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    res = memory.inspect_memory(farmer.id, query=query, db=db, consent=farmer.memory_consent)
    return MemoryInspectResponse(
        space=res.space,
        consent_enabled=farmer.memory_consent,
        mode=res.mode,
        context_summary=res.context_summary,
        briefing_summary=res.briefing_summary,
        memories=res.memories,
        request_id=res.request_id,
        error=res.error,
    )


@app.post("/api/memory/correct", response_model=MemoryCorrectResponse)
def correct_farmer_memory(
    payload: MemoryCorrectRequest,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    res = memory.correct_memory(
        farmer.id,
        payload.memory_id,
        payload.corrected_text,
        db=db,
        consent=farmer.memory_consent,
    )
    return MemoryCorrectResponse(
        ok=res.ok,
        mode=res.mode,
        memory_id=res.memory_id,
        corrected_text=res.corrected_text,
        detail=res.detail,
        request_id=res.request_id,
    )


@app.delete("/api/memory", response_model=ForgetMeResponse)
def forget_farmer_memory(
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    res = memory.forget(farmer.id, db=db)
    return ForgetMeResponse(
        ok=res.ok,
        space=res.space,
        mode=res.mode,
        erased_local_records=res.erased_local_records,
        message=res.message,
        request_id=res.request_id,
    )


@app.post("/api/demo/reset")
def reset_demo_state_for_farmer(
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    """Reset the authenticated demo farmer's chat sessions, diary, follow-ups, and Geniffy space for a fresh demo run."""
    if not farmer.is_demo:
        raise HTTPException(status_code=403, detail="Reset is allowed only for demo accounts.")
    memory.forget(farmer.id, db=db)
    db.execute(delete(ChatMessage).where(ChatMessage.farmer_id == farmer.id))
    db.execute(delete(ChatSession).where(ChatSession.farmer_id == farmer.id))
    db.execute(delete(CropDiaryEntry).where(CropDiaryEntry.farmer_id == farmer.id))
    db.execute(delete(FollowUpTask).where(FollowUpTask.farmer_id == farmer.id))
    db.execute(delete(Plot).where(Plot.farmer_id == farmer.id))
    db.commit()
    return {"ok": True, "farmer_id": farmer.id, "message": "Demo farmer state reset cleanly."}


@app.get("/api/crop-diary", response_model=List[CropDiaryOut])
def list_crop_diary(
    event_type: Optional[str] = None,
    plot_id: Optional[str] = None,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    stmt = select(CropDiaryEntry).where(CropDiaryEntry.farmer_id == farmer.id)
    if event_type:
        stmt = stmt.where(CropDiaryEntry.event_type == event_type)
    if plot_id:
        stmt = stmt.where(CropDiaryEntry.plot_id == plot_id)
    stmt = stmt.order_by(CropDiaryEntry.event_date.desc(), CropDiaryEntry.id.desc())
    return list(db.scalars(stmt))


@app.post("/api/crop-diary", response_model=CropDiaryOut, status_code=status.HTTP_201_CREATED)
def add_crop_diary_entry(
    payload: CropDiaryCreate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    plot_name = "সাধারণ জমি (General Farm)"
    resolved_plot_id = None
    if payload.plot_id:
        plot = db.scalar(select(Plot).where(Plot.id == payload.plot_id, Plot.farmer_id == farmer.id))
        if plot is None:
            raise HTTPException(status_code=404, detail="Selected plot not found for this farmer.")
        plot_name = plot.name
        resolved_plot_id = plot.id

    synced = False
    source_id = None
    if farmer.memory_consent:
        fact_text = (
            f"Crop diary entry on {payload.event_date} for plot '{plot_name}' "
            f"[{payload.event_type}]: {payload.description}"
        )
        mem_res = memory.remember(
            farmer.id,
            fact_text,
            db=db,
            consent=True,
            title=f"Diary: {payload.event_type} ({payload.event_date})",
            labels={"type": "diary", "event_type": payload.event_type},
            as_note=True,
            said_at=payload.event_date,
        )
        synced = mem_res.saved
        source_id = mem_res.source_id

    entry = CropDiaryEntry(
        farmer_id=farmer.id,
        plot_id=resolved_plot_id,
        plot_name=plot_name,
        event_date=payload.event_date,
        event_type=payload.event_type,
        description=payload.description,
        outcome_status=payload.outcome_status,
        synced_to_geniffy=synced,
        geniffy_source_id=source_id,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@app.get("/api/weather", response_model=WeatherResponse)
def get_farmer_weather(
    simulate_failure: bool = Query(default=False),
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    plots = list(db.scalars(select(Plot).where(Plot.farmer_id == farmer.id)))
    return get_weather_forecast(
        farmer.district,
        plots,
        language=farmer.preferred_language,
        simulate_failure=simulate_failure,
    )


@app.get("/api/followups", response_model=List[FollowUpOut])
def list_followups(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    stmt = select(FollowUpTask).where(FollowUpTask.farmer_id == farmer.id)
    if status_filter:
        stmt = stmt.where(FollowUpTask.status == status_filter)
    stmt = stmt.order_by(FollowUpTask.status.desc(), FollowUpTask.due_date.asc())
    return list(db.scalars(stmt))


@app.post("/api/followups", response_model=FollowUpOut, status_code=status.HTTP_201_CREATED)
def create_followup(
    payload: FollowUpCreate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    plot_name = "সাধারণ জমি"
    resolved_plot_id = None
    if payload.plot_id:
        plot = db.scalar(select(Plot).where(Plot.id == payload.plot_id, Plot.farmer_id == farmer.id))
        if plot is None:
            raise HTTPException(status_code=404, detail="Plot not found.")
        plot_name = plot.name
        resolved_plot_id = plot.id

    task = FollowUpTask(
        farmer_id=farmer.id,
        plot_id=resolved_plot_id,
        plot_name=plot_name,
        title=payload.title,
        description=payload.description,
        due_date=payload.due_date,
        status="pending",
        source="manual",
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@app.patch("/api/followups/{followup_id}", response_model=FollowUpOut)
def update_followup(
    followup_id: int,
    payload: FollowUpUpdate,
    farmer: Farmer = Depends(get_current_farmer),
    db: Session = Depends(get_db),
):
    task = db.scalar(
        select(FollowUpTask).where(FollowUpTask.id == followup_id, FollowUpTask.farmer_id == farmer.id)
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Follow-up task not found.")
    task.status = payload.status
    task.completed_at = datetime.now(timezone.utc) if payload.status == "completed" else None
    db.commit()
    db.refresh(task)
    return task


@app.get("/api/extension/summary", response_model=ExtensionSummaryResponse)
def extension_summary(
    _worker: AuthSession = Depends(require_extension_worker),
    db: Session = Depends(get_db),
):
    """Aggregated village/district overview. Never exposes individual farmer memory or identities."""
    farmers = list(db.scalars(select(Farmer)))
    plots = list(db.scalars(select(Plot)))
    diary = list(db.scalars(select(CropDiaryEntry)))
    pending_count = len(
        list(db.scalars(select(FollowUpTask.id).where(FollowUpTask.status == "pending")))
    )

    farmer_district = {f.id: f.district for f in farmers}

    crop_counts: Counter[str] = Counter()
    crop_area: Counter[str] = Counter()
    for p in plots:
        crop_counts[p.current_crop] += 1
        crop_area[p.current_crop] += float(p.area_bigha)

    crop_distribution = [
        {"crop": crop, "plot_count": count, "total_bigha": round(crop_area[crop], 2)}
        for crop, count in crop_counts.most_common()
    ]

    disease_counter: Counter[tuple[str, str]] = Counter()
    for d in diary:
        if d.event_type in ("disease", "pest_attack", "flood_damage", "cyclone_damage"):
            dist = farmer_district.get(d.farmer_id, "West Bengal")
            disease_counter[(dist, d.event_type)] += 1

    disease_reports = [
        {"district": dist, "category": cat, "count": cnt}
        for (dist, cat), cnt in disease_counter.most_common()
    ]

    districts_present = sorted({f.district for f in farmers})
    climate_risks = []
    for dist in districts_present:
        risk_level = "Moderate"
        note_bn = "নিয়মিত জল নিকাশ ও আর্দ্রতা পর্যবেক্ষণ প্রয়োজন"
        if "24 Parganas" in dist:
            risk_level = "Elevated (Coastal)"
            note_bn = "উপকূলীয় এলাকায় ভারী বৃষ্টি ও জল জমার ঝুঁকি তুলনামূলক বেশি"
        climate_risks.append({"district": dist, "risk_level": risk_level, "advisory_bn": note_bn})

    return ExtensionSummaryResponse(
        privacy_notice=(
            "Individual farmer Geniffy memories and personal chat logs are strictly isolated and "
            "cannot be viewed from the Extension Worker Dashboard."
        ),
        total_farmers=len(farmers),
        total_plots=len(plots),
        total_area_bigha=round(sum(float(p.area_bigha) for p in plots), 2),
        crop_distribution=crop_distribution,
        disease_reports=disease_reports,
        climate_risks=climate_risks,
        pending_followups=pending_count,
    )
