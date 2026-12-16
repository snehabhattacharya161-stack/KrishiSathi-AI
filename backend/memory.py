"""Dedicated Geniffy memory integration for KrishiSathi AI.

Implements farmer-isolated memory spaces (`user_{user_id}`) using one shared
Geniffy client, with safe handling for missing API keys, network errors, and
request IDs. When GENIFFY_API_KEY is absent, falls back transparently to a
space-isolated SQLite memory table (`demo_fallback`) so the workflow stays
testable while clearly distinguishing demo mode from live Geniffy.
"""
from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from datetime import datetime, timezone
from threading import Lock
from typing import Any, Dict, List, Optional

from geniffy import (
    APIConnectionError,
    AuthenticationError,
    Geniffy,
    GeniffyError,
    NotFoundError,
    RateLimitError,
    UsageLimitError,
)
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .config import get_settings
from .models import LocalMemoryEntry

logger = logging.getLogger("krishisathi.memory")

_client_lock = Lock()
_shared_client: Optional[Geniffy] = None
_override_client: Optional[Any] = None


@dataclass
class MemoryRecallResult:
    space: str
    briefing: str
    found: bool
    mode: str  # live_geniffy | demo_fallback | disabled | error
    error: Optional[str] = None
    request_id: Optional[str] = None


@dataclass
class MemorySaveResult:
    space: str
    saved: bool
    mode: str
    source_id: Optional[str] = None
    error: Optional[str] = None
    request_id: Optional[str] = None


@dataclass
class MemoryInspectResult:
    space: str
    mode: str
    context_summary: str
    briefing_summary: str
    memories: List[Dict[str, Any]] = field(default_factory=list)
    error: Optional[str] = None
    request_id: Optional[str] = None


@dataclass
class MemoryCorrectResult:
    ok: bool
    mode: str
    memory_id: int
    corrected_text: str
    detail: str
    request_id: Optional[str] = None


@dataclass
class MemoryForgetResult:
    ok: bool
    space: str
    mode: str
    erased_local_records: int
    message: str
    request_id: Optional[str] = None


def space_name_for(user_id: str) -> str:
    clean = (user_id or "").strip()
    if not clean:
        raise ValueError("user_id must be a non-empty string for memory space isolation.")
    return f"user_{clean}"


def set_geniffy_client_for_testing(client: Optional[Any]) -> None:
    """Inject a mock or test double Geniffy client (or None to reset)."""
    global _override_client
    with _client_lock:
        _override_client = client


def reset_shared_client() -> None:
    """Reset cached Geniffy client (useful when env changes in tests)."""
    global _shared_client
    with _client_lock:
        if _shared_client is not None:
            try:
                _shared_client.close()
            except Exception:
                pass
            _shared_client = None


def get_geniffy_client() -> Optional[Geniffy]:
    """Return the single shared Geniffy client, or None if GENIFFY_API_KEY is missing."""
    global _shared_client
    with _client_lock:
        if _override_client is not None:
            return _override_client
        if _shared_client is not None:
            return _shared_client
        settings = get_settings()
        if not settings.has_geniffy_key:
            return None
        try:
            _shared_client = Geniffy(api_key=settings.geniffy_api_key, timeout=20.0, max_retries=2)
            return _shared_client
        except AuthenticationError as exc:
            logger.warning("Geniffy authentication key invalid or missing (request_id=%s): %s", exc.request_id, exc)
            return None


def memory_mode_status() -> str:
    """Return current configured memory mode without making a network call."""
    if _override_client is not None:
        return "live_geniffy"
    return "live_geniffy" if get_settings().has_geniffy_key else "demo_fallback"


def space_for(user_id: str) -> Optional[Any]:
    """Return the Geniffy space client scoped strictly to `user_{user_id}`."""
    client = get_geniffy_client()
    if client is None:
        return None
    return client.space(space_name_for(user_id))


def _format_geniffy_error(exc: GeniffyError) -> str:
    if isinstance(exc, AuthenticationError):
        return "Geniffy API key authentication failed."
    if isinstance(exc, APIConnectionError):
        return "Could not reach Geniffy memory service (network/timeout)."
    if isinstance(exc, RateLimitError):
        return "Geniffy rate limit reached; please try again shortly."
    if isinstance(exc, UsageLimitError):
        return "Geniffy monthly learning allowance reached; recall remains active."
    return str(exc)


def _tokenize_cue(text: str) -> set[str]:
    return {t for t in re.findall(r"[\w\u0980-\u09FF]+", (text or "").lower()) if len(t) >= 2}


def _local_recall(db: Session, space: str, cue: str) -> MemoryRecallResult:
    rows = list(
        db.scalars(
            select(LocalMemoryEntry)
            .where(LocalMemoryEntry.space_name == space, LocalMemoryEntry.status == "current")
            .order_by(LocalMemoryEntry.id.desc())
            .limit(40)
        )
    )
    if not rows:
        return MemoryRecallResult(
            space=space,
            briefing="",
            found=False,
            mode="demo_fallback",
        )
    cue_tokens = _tokenize_cue(cue)
    scored: list[tuple[int, LocalMemoryEntry]] = []
    for row in rows:
        row_tokens = _tokenize_cue(row.text + " " + row.source_title)
        overlap = len(cue_tokens & row_tokens)
        scored.append((overlap, row))
    scored.sort(key=lambda item: (item[0], item[1].id), reverse=True)
    selected = [r for _, r in scored[:8]]
    lines = ["## Farm Memory Briefing (Local Demo Fallback)"]
    for r in selected:
        lines.append(f"- {r.text} [{r.source_title}, {r.said_at[:10]}]")
    return MemoryRecallResult(
        space=space,
        briefing="\n".join(lines),
        found=True,
        mode="demo_fallback",
    )


def recall(
    user_id: str,
    cue: str,
    *,
    db: Optional[Session] = None,
    consent: bool = True,
) -> MemoryRecallResult:
    """Retrieve pre-compiled memory briefing for a single farmer space."""
    space_id = space_name_for(user_id)
    if not consent:
        return MemoryRecallResult(
            space=space_id,
            briefing="",
            found=False,
            mode="disabled",
        )

    space_client = space_for(user_id)
    if space_client is None:
        if db is None:
            return MemoryRecallResult(space=space_id, briefing="", found=False, mode="demo_fallback")
        return _local_recall(db, space_id, cue)

    try:
        briefing_text = space_client.briefing(cue=cue or "farm status crop issue")
        cleaned = (briefing_text or "").strip()
        has_content = bool(cleaned) and "nothing" not in cleaned.lower()[:60]
        return MemoryRecallResult(
            space=space_id,
            briefing=cleaned,
            found=has_content,
            mode="live_geniffy",
        )
    except GeniffyError as exc:
        logger.error(
            "Geniffy recall failed for space=%s request_id=%s status=%s: %s",
            space_id,
            exc.request_id,
            exc.status,
            exc,
        )
        return MemoryRecallResult(
            space=space_id,
            briefing="",
            found=False,
            mode="error",
            error=_format_geniffy_error(exc),
            request_id=exc.request_id,
        )


def remember(
    user_id: str,
    user_message: str,
    *,
    db: Optional[Session] = None,
    consent: bool = True,
    title: str = "Farmer Conversation",
    labels: Optional[Dict[str, str]] = None,
    as_note: bool = False,
    said_at: Optional[str] = None,
) -> MemorySaveResult:
    """Persist explicitly farmer-provided facts into their isolated Geniffy space."""
    space_id = space_name_for(user_id)
    if not consent:
        return MemorySaveResult(
            space=space_id,
            saved=False,
            mode="disabled",
            error="Farmer memory consent is disabled.",
        )

    clean_message = (user_message or "").strip()
    if not clean_message:
        return MemorySaveResult(space=space_id, saved=False, mode=memory_mode_status(), error="Empty message.")

    now_iso = said_at or datetime.now(timezone.utc).isoformat()
    space_client = space_for(user_id)

    if space_client is None:
        if db is None:
            return MemorySaveResult(space=space_id, saved=False, mode="demo_fallback", error="No DB session.")
        entry = LocalMemoryEntry(
            space_name=space_id,
            text=clean_message,
            kind="detail",
            status="current",
            source_title=title,
            said_at=now_iso,
        )
        db.add(entry)
        db.commit()
        db.refresh(entry)
        return MemorySaveResult(
            space=space_id,
            saved=True,
            mode="demo_fallback",
            source_id=f"local_{entry.id}",
        )

    try:
        if as_note:
            source = space_client.memories.add(
                text=clean_message,
                title=title,
                labels=labels,
                said_at=said_at,
                timezone="+05:30",
            )
        else:
            source = space_client.memories.add(
                messages=[{"role": "user", "content": clean_message}],
                title=title,
                labels=labels,
                said_at=said_at,
                timezone="+05:30",
            )
        return MemorySaveResult(
            space=space_id,
            saved=True,
            mode="live_geniffy",
            source_id=getattr(source, "id", None),
        )
    except GeniffyError as exc:
        logger.error(
            "Geniffy remember failed for space=%s request_id=%s status=%s: %s",
            space_id,
            exc.request_id,
            exc.status,
            exc,
        )
        return MemorySaveResult(
            space=space_id,
            saved=False,
            mode="error",
            error=_format_geniffy_error(exc),
            request_id=exc.request_id,
        )


def inspect_memory(
    user_id: str,
    query: str = "What crops, plots, problems, treatments, and outcomes are recorded for this farm?",
    *,
    db: Optional[Session] = None,
    consent: bool = True,
) -> MemoryInspectResult:
    """Inspect a farmer's memory space via Geniffy `context()` and `memories.list()`."""
    space_id = space_name_for(user_id)
    if not consent:
        return MemoryInspectResult(
            space=space_id,
            mode="disabled",
            context_summary="Memory consent is turned off in Privacy and Settings.",
            briefing_summary="",
            memories=[],
        )

    space_client = space_for(user_id)
    if space_client is None:
        if db is None:
            return MemoryInspectResult(
                space=space_id,
                mode="demo_fallback",
                context_summary="",
                briefing_summary="",
                memories=[],
            )
        rows = list(
            db.scalars(
                select(LocalMemoryEntry)
                .where(LocalMemoryEntry.space_name == space_id, LocalMemoryEntry.status == "current")
                .order_by(LocalMemoryEntry.id.desc())
                .limit(50)
            )
        )
        recall_res = _local_recall(db, space_id, query)
        items = [
            {
                "id": r.id,
                "text": r.text,
                "kind": r.kind,
                "status": r.status,
                "said_at": r.said_at,
                "source_title": r.source_title,
            }
            for r in rows
        ]
        context_summary = (
            "\n".join(f"- {r.text} [{r.source_title}, {r.said_at[:10]}]" for r in rows)
            if rows
            else "No memories saved yet in this farmer's space."
        )
        return MemoryInspectResult(
            space=space_id,
            mode="demo_fallback",
            context_summary=context_summary,
            briefing_summary=recall_res.briefing,
            memories=items,
        )

    try:
        context_summary = space_client.context(query)
        briefing_summary = space_client.briefing(cue=query)
        page = space_client.memories.list(limit=50)
        items = [
            {
                "id": m.id,
                "text": m.text,
                "kind": m.kind,
                "status": m.status,
                "said_at": m.said_at or m.learned_at,
                "source_title": m.source.title if m.source else "Geniffy Memory",
            }
            for m in page.memories
        ]
        return MemoryInspectResult(
            space=space_id,
            mode="live_geniffy",
            context_summary=context_summary,
            briefing_summary=briefing_summary,
            memories=items,
        )
    except GeniffyError as exc:
        logger.error(
            "Geniffy inspect failed for space=%s request_id=%s status=%s: %s",
            space_id,
            exc.request_id,
            exc.status,
            exc,
        )
        return MemoryInspectResult(
            space=space_id,
            mode="error",
            context_summary="",
            briefing_summary="",
            memories=[],
            error=_format_geniffy_error(exc),
            request_id=exc.request_id,
        )


def correct_memory(
    user_id: str,
    memory_id: int,
    corrected_text: str,
    *,
    db: Optional[Session] = None,
    consent: bool = True,
) -> MemoryCorrectResult:
    """Correct an inaccurate or outdated memory using Geniffy `memories.correct()`."""
    space_id = space_name_for(user_id)
    if not consent:
        return MemoryCorrectResult(
            ok=False,
            mode="disabled",
            memory_id=memory_id,
            corrected_text=corrected_text,
            detail="Memory consent is disabled.",
        )

    clean_text = (corrected_text or "").strip()
    if not clean_text:
        return MemoryCorrectResult(
            ok=False,
            mode=memory_mode_status(),
            memory_id=memory_id,
            corrected_text="",
            detail="Corrected text cannot be empty.",
        )

    space_client = space_for(user_id)
    if space_client is None:
        if db is None:
            return MemoryCorrectResult(
                ok=False,
                mode="demo_fallback",
                memory_id=memory_id,
                corrected_text=clean_text,
                detail="Database session unavailable.",
            )
        old_entry = db.scalar(
            select(LocalMemoryEntry).where(
                LocalMemoryEntry.id == memory_id,
                LocalMemoryEntry.space_name == space_id,
            )
        )
        if old_entry is None:
            return MemoryCorrectResult(
                ok=False,
                mode="demo_fallback",
                memory_id=memory_id,
                corrected_text=clean_text,
                detail="Memory entry not found in this farmer's space.",
            )
        new_entry = LocalMemoryEntry(
            space_name=space_id,
            text=clean_text,
            kind=old_entry.kind,
            status="current",
            source_title="Farmer Correction",
            said_at=datetime.now(timezone.utc).isoformat(),
        )
        db.add(new_entry)
        db.flush()
        old_entry.status = "corrected"
        old_entry.superseded_by_id = new_entry.id
        db.commit()
        return MemoryCorrectResult(
            ok=True,
            mode="demo_fallback",
            memory_id=new_entry.id,
            corrected_text=clean_text,
            detail="Local demo fallback memory corrected; previous entry retired.",
        )

    try:
        space_client.memories.correct(int(memory_id), clean_text)
        return MemoryCorrectResult(
            ok=True,
            mode="live_geniffy",
            memory_id=int(memory_id),
            corrected_text=clean_text,
            detail="Memory corrected in Geniffy.",
        )
    except NotFoundError as exc:
        return MemoryCorrectResult(
            ok=False,
            mode="error",
            memory_id=int(memory_id),
            corrected_text=clean_text,
            detail="Memory ID not found in this farmer's Geniffy space.",
            request_id=exc.request_id,
        )
    except GeniffyError as exc:
        logger.error(
            "Geniffy correct failed for space=%s memory_id=%s request_id=%s: %s",
            space_id,
            memory_id,
            exc.request_id,
            exc,
        )
        return MemoryCorrectResult(
            ok=False,
            mode="error",
            memory_id=int(memory_id),
            corrected_text=clean_text,
            detail=_format_geniffy_error(exc),
            request_id=exc.request_id,
        )


def forget(user_id: str, *, db: Optional[Session] = None) -> MemoryForgetResult:
    """Completely erase a farmer's Geniffy space (`forget_space`) and local fallback entries."""
    space_id = space_name_for(user_id)
    erased_local = 0
    if db is not None:
        res = db.execute(delete(LocalMemoryEntry).where(LocalMemoryEntry.space_name == space_id))
        erased_local = int(res.rowcount or 0)
        db.commit()

    client = get_geniffy_client()
    if client is None:
        return MemoryForgetResult(
            ok=True,
            space=space_id,
            mode="demo_fallback",
            erased_local_records=erased_local,
            message="All local demo memories for this farmer have been erased.",
        )

    try:
        client.forget_space(space_id)
        return MemoryForgetResult(
            ok=True,
            space=space_id,
            mode="live_geniffy",
            erased_local_records=erased_local,
            message="Farmer Geniffy space permanently erased.",
        )
    except NotFoundError:
        return MemoryForgetResult(
            ok=True,
            space=space_id,
            mode="live_geniffy",
            erased_local_records=erased_local,
            message="Farmer space had no remaining remote data and is clear.",
        )
    except GeniffyError as exc:
        logger.error(
            "Geniffy forget_space failed for space=%s request_id=%s: %s",
            space_id,
            exc.request_id,
            exc,
        )
        return MemoryForgetResult(
            ok=False,
            space=space_id,
            mode="error",
            erased_local_records=erased_local,
            message=_format_geniffy_error(exc),
            request_id=exc.request_id,
        )
