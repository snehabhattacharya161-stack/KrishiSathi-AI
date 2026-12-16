"""SQLAlchemy ORM models for KrishiSathi AI."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Farmer(Base):
    """Registered or demo farmer account."""

    __tablename__ = "farmers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    village: Mapped[str] = mapped_column(String(120), nullable=False)
    district: Mapped[str] = mapped_column(String(120), nullable=False)
    preferred_language: Mapped[str] = mapped_column(String(8), default="bn", nullable=False)
    memory_consent: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    plots: Mapped[list["Plot"]] = relationship("Plot", back_populates="farmer", cascade="all, delete-orphan")
    diary_entries: Mapped[list["CropDiaryEntry"]] = relationship(
        "CropDiaryEntry", back_populates="farmer", cascade="all, delete-orphan"
    )
    followups: Mapped[list["FollowUpTask"]] = relationship(
        "FollowUpTask", back_populates="farmer", cascade="all, delete-orphan"
    )
    chat_sessions: Mapped[list["ChatSession"]] = relationship(
        "ChatSession", back_populates="farmer", cascade="all, delete-orphan"
    )


class AuthSession(Base):
    """Server-side bearer token session bound strictly to one farmer or extension worker."""

    __tablename__ = "auth_sessions"

    token: Mapped[str] = mapped_column(String(128), primary_key=True)
    farmer_id: Mapped[Optional[str]] = mapped_column(
        String(64), ForeignKey("farmers.id", ondelete="CASCADE"), nullable=True
    )
    role: Mapped[str] = mapped_column(String(32), default="farmer", nullable=False)  # farmer | extension_worker
    display_label: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Plot(Base):
    """Agricultural plot belonging to a farmer."""

    __tablename__ = "plots"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farmer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("farmers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    area_bigha: Mapped[float] = mapped_column(Float, nullable=False)
    soil_type: Mapped[str] = mapped_column(String(80), nullable=False)
    village_location: Mapped[str] = mapped_column(String(160), nullable=False)
    current_crop: Mapped[str] = mapped_column(String(100), nullable=False)
    crop_variety: Mapped[str] = mapped_column(String(100), default="", nullable=False)
    sowing_date: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    expected_harvest_date: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    irrigation_method: Mapped[str] = mapped_column(String(80), default="বৃষ্টি নির্ভর / Rain-fed", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    farmer: Mapped["Farmer"] = relationship("Farmer", back_populates="plots")


class CropDiaryEntry(Base):
    """Chronological agricultural diary and treatment history entry."""

    __tablename__ = "crop_diary_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    farmer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("farmers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    plot_id: Mapped[Optional[str]] = mapped_column(
        String(64), ForeignKey("plots.id", ondelete="SET NULL"), nullable=True
    )
    plot_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    event_date: Mapped[str] = mapped_column(String(32), nullable=False)
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    outcome_status: Mapped[str] = mapped_column(String(32), default="recorded", nullable=False)
    synced_to_geniffy: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    geniffy_source_id: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    farmer: Mapped["Farmer"] = relationship("Farmer", back_populates="diary_entries")


class FollowUpTask(Base):
    """Actionable follow-up task linked to a farmer and optional plot."""

    __tablename__ = "followup_tasks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    farmer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("farmers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    plot_id: Mapped[Optional[str]] = mapped_column(
        String(64), ForeignKey("plots.id", ondelete="SET NULL"), nullable=True
    )
    plot_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    due_date: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)  # pending | completed
    source: Mapped[str] = mapped_column(String(32), default="manual", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    farmer: Mapped["Farmer"] = relationship("Farmer", back_populates="followups")


class ChatSession(Base):
    """Conversation session for a farmer (supports fresh Day 2 / Day 3 sessions)."""

    __tablename__ = "chat_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    farmer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("farmers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(160), default="নতুন পরামর্শ", nullable=False)
    is_fresh: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    demo_stage: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    farmer: Mapped["Farmer"] = relationship("Farmer", back_populates="chat_sessions")
    messages: Mapped[list["ChatMessage"]] = relationship(
        "ChatMessage", back_populates="session", cascade="all, delete-orphan", order_by="ChatMessage.id"
    )


class ChatMessage(Base):
    """Individual message in an advisor conversation."""

    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("chat_sessions.id", ondelete="CASCADE"), index=True, nullable=False
    )
    farmer_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("farmers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    memory_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    memory_snippet: Mapped[str] = mapped_column(Text, default="", nullable=False)
    next_action: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    when_to_do: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    advisor_mode: Mapped[str] = mapped_column(String(32), default="demo_fallback", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    session: Mapped["ChatSession"] = relationship("ChatSession", back_populates="messages")


class LocalMemoryEntry(Base):
    """Space-isolated local fallback memory store used ONLY when GENIFFY_API_KEY is unconfigured."""

    __tablename__ = "local_memory_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    space_name: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    kind: Mapped[str] = mapped_column(String(32), default="detail", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="current", nullable=False)  # current | corrected
    source_title: Mapped[str] = mapped_column(String(160), default="Farmer Chat", nullable=False)
    said_at: Mapped[str] = mapped_column(String(64), nullable=False)
    superseded_by_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
