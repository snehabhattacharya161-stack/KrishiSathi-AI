"""Automated test suite for KrishiSathi AI backend, Geniffy memory, and 4-stage demo."""
from __future__ import annotations

from datetime import date, timedelta
from types import SimpleNamespace
from typing import Any, Dict, List

import httpx
import pytest
from fastapi.testclient import TestClient
from geniffy import APIConnectionError

from backend import advisor, memory, weather
from backend.database import Base, create_db_engine, get_db
from backend.main import app
from backend.seed import seed_demo_data
from sqlalchemy.orm import sessionmaker


class FakeGeniffySpace:
    """In-memory test double mimicking geniffy.Geniffy bound to one user space."""

    def __init__(self, store: Dict[str, List[Dict[str, Any]]], space_id: str) -> None:
        self._store = store
        self.space_id = space_id
        self.calls: List[tuple[str, Any]] = []
        self.memories = FakeMemoriesResource(store, space_id, self.calls)

    def briefing(self, *, project=None, cue: str = "", budget_chars: int = 6000) -> str:
        self.calls.append(("briefing", cue))
        items = [m for m in self._store.get(self.space_id, []) if m["status"] == "current"]
        if not items:
            return "Nothing is saved in this memory space yet."
        lines = ["## Where things stand"]
        for m in items:
            lines.append(f"- {m['text']} [{m['source_title']}, {m['said_at']}]")
        return "\n".join(lines)

    def context(self, question: str, *, limit: int = 12, kind=None, with_sources: bool = True, labels=None) -> str:
        self.calls.append(("context", question))
        items = [m for m in self._store.get(self.space_id, []) if m["status"] == "current"]
        if not items:
            return "Nothing in memory yet."
        return "\n".join(f"- {m['text']}" for m in items)


class FakeMemoriesResource:
    def __init__(self, store: Dict[str, List[Dict[str, Any]]], space_id: str, calls: List[tuple[str, Any]]) -> None:
        self._store = store
        self._space_id = space_id
        self._calls = calls

    def add(self, text=None, *, url=None, messages=None, title=None, said_at=None, external_id=None, labels=None, session=None, timezone=None):
        content = text
        if not content and messages:
            content = " ".join(str(m.get("content", "")) for m in messages if m.get("role") == "user")
        self._calls.append(("memories.add", content))
        bucket = self._store.setdefault(self._space_id, [])
        next_id = sum(len(v) for v in self._store.values()) + 1
        bucket.append(
            {
                "id": next_id,
                "text": content,
                "kind": "detail",
                "status": "current",
                "said_at": str(said_at or date.today().isoformat()),
                "source_title": title or "Farmer Chat",
            }
        )
        return SimpleNamespace(id=f"src_{next_id}")

    def list(self, *, kind=None, limit: int = 50, cursor: int = 0, labels=None):
        self._calls.append(("memories.list", limit))
        items = [
            SimpleNamespace(
                id=m["id"],
                text=m["text"],
                kind=m["kind"],
                status=m["status"],
                said_at=m["said_at"],
                learned_at=m["said_at"],
                source=SimpleNamespace(title=m["source_title"]),
            )
            for m in self._store.get(self._space_id, [])
            if m["status"] == "current"
        ]
        return SimpleNamespace(memories=items, total=len(items), counts={}, next=None)

    def correct(self, memory_id: int, text: str) -> Dict[str, Any]:
        self._calls.append(("memories.correct", (memory_id, text)))
        bucket = self._store.get(self._space_id, [])
        for m in bucket:
            if m["id"] == int(memory_id):
                m["status"] = "corrected"
                new_id = sum(len(v) for v in self._store.values()) + 1
                bucket.append(
                    {
                        "id": new_id,
                        "text": text,
                        "kind": m["kind"],
                        "status": "current",
                        "said_at": date.today().isoformat(),
                        "source_title": "Correction",
                    }
                )
                return {"ok": True, "id": new_id}
        raise ValueError("Memory not found")


class FakeGeniffyClient:
    """Shared fake Geniffy root client tracking per-space calls and forget_space."""

    def __init__(self) -> None:
        self.store: Dict[str, List[Dict[str, Any]]] = {}
        self.spaces_created: Dict[str, FakeGeniffySpace] = {}
        self.forgotten_spaces: List[str] = []

    def space(self, space_id: str) -> FakeGeniffySpace:
        if space_id not in self.spaces_created:
            self.spaces_created[space_id] = FakeGeniffySpace(self.store, space_id)
        return self.spaces_created[space_id]

    def forget_space(self, space_id: str) -> Dict[str, Any]:
        self.forgotten_spaces.append(space_id)
        self.store.pop(space_id, None)
        return {"ok": True, "space": space_id}


@pytest.fixture()
def test_env(tmp_path):
    db_path = tmp_path / "test_krishisathi.db"
    eng = create_db_engine(f"sqlite:///{db_path.as_posix()}")
    Base.metadata.create_all(bind=eng)
    TestingSession = sessionmaker(bind=eng, autoflush=False, autocommit=False, expire_on_commit=False)

    seed_db = TestingSession()
    seed_demo_data(seed_db)
    seed_db.close()

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    memory.set_geniffy_client_for_testing(None)
    advisor.set_gemini_client_for_testing(None)

    with TestClient(app) as client:
        yield client, TestingSession

    app.dependency_overrides.clear()
    memory.set_geniffy_client_for_testing(None)
    advisor.set_gemini_client_for_testing(None)
    eng.dispose()


def _auth_header(token: str) -> Dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_startup_and_health(test_env):
    client, _ = test_env
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["app"] == "KrishiSathi AI"
    assert data["memory_mode"] in ("live_geniffy", "demo_fallback")


def test_farmer_registration_and_plot_persistence(test_env):
    client, _ = test_env
    reg = client.post(
        "/api/farmers",
        json={
            "farmer_id": "test_farmer_01",
            "display_name": "সুমন মণ্ডল",
            "village": "শান্তিপুর",
            "district": "Nadia",
            "preferred_language": "bn",
            "memory_consent": True,
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["farmer"]["id"] == "test_farmer_01"

    me = client.get("/api/farmers/me", headers=_auth_header(token))
    assert me.status_code == 200
    assert me.json()["district"] == "Nadia"

    plot_resp = client.post(
        "/api/plots",
        headers=_auth_header(token),
        json={
            "plot_id": "plt_nadia_1",
            "name": "পূর্বের মাঠ",
            "area_bigha": 3.0,
            "soil_type": "দোআঁশ",
            "village_location": "শান্তিপুর",
            "current_crop": "আমন ধান",
            "crop_variety": "স্বর্ণ",
            "sowing_date": "2026-07-10",
            "expected_harvest_date": "2026-11-15",
            "irrigation_method": "খাল সেচ",
        },
    )
    assert plot_resp.status_code == 201
    assert plot_resp.json()["id"] == "plt_nadia_1"

    plots = client.get("/api/plots", headers=_auth_header(token))
    assert plots.status_code == 200
    assert len(plots.json()) == 1
    assert plots.json()[0]["area_bigha"] == 3.0

    upd = client.put(
        "/api/plots/plt_nadia_1",
        headers=_auth_header(token),
        json={"area_bigha": 3.5},
    )
    assert upd.status_code == 200
    assert upd.json()["area_bigha"] == 3.5


def test_farmer_memory_isolation_and_authorization(test_env):
    client, _ = test_env
    fake_geniffy = FakeGeniffyClient()
    memory.set_geniffy_client_for_testing(fake_geniffy)

    login_rahim = client.post("/api/auth/demo-login", json={"farmer_id": "farmer_rahim"}).json()
    login_lakshmi = client.post("/api/auth/demo-login", json={"farmer_id": "farmer_lakshmi"}).json()
    login_ext = client.post("/api/auth/demo-login", json={"role": "extension_worker"}).json()

    # Rahim records a private observation
    chat_rahim = client.post(
        "/api/advisor/chat",
        headers=_auth_header(login_rahim["access_token"]),
        json={"message": "আমার ৫ বিঘা জমিতে আমন ধান আছে।"},
    )
    assert chat_rahim.status_code == 200
    assert "user_farmer_rahim" in fake_geniffy.store
    assert "user_farmer_lakshmi" not in fake_geniffy.store

    # Lakshmi inspecting her memory must NEVER see Rahim's space
    mem_lakshmi = client.get("/api/memory", headers=_auth_header(login_lakshmi["access_token"]))
    assert mem_lakshmi.status_code == 200
    assert mem_lakshmi.json()["space"] == "user_farmer_lakshmi"
    assert "৫ বিঘা" not in mem_lakshmi.json()["context_summary"]

    # Lakshmi cannot delete or edit Rahim's plots
    del_attempt = client.delete(
        "/api/plots/plt_gopal_1",
        headers=_auth_header(login_lakshmi["access_token"]),
    )
    assert del_attempt.status_code == 404

    # Extension worker cannot access individual farmer memory or plots, only aggregated summary
    ext_mem = client.get("/api/memory", headers=_auth_header(login_ext["access_token"]))
    assert ext_mem.status_code == 403
    ext_summary = client.get("/api/extension/summary", headers=_auth_header(login_ext["access_token"]))
    assert ext_summary.status_code == 200
    assert ext_summary.json()["total_farmers"] >= 3

    # Farmer cannot access extension worker summary
    farmer_ext = client.get("/api/extension/summary", headers=_auth_header(login_rahim["access_token"]))
    assert farmer_ext.status_code == 403


def test_geniffy_sdk_save_briefing_correct_forget_and_error_request_id(test_env):
    client, _ = test_env
    fake_geniffy = FakeGeniffyClient()
    memory.set_geniffy_client_for_testing(fake_geniffy)

    token = client.post("/api/auth/demo-login", json={"farmer_id": "farmer_rahim"}).json()["access_token"]

    # Save via advisor
    r1 = client.post(
        "/api/advisor/chat",
        headers=_auth_header(token),
        json={"message": "আমার ৩ বিঘা জমিতে বোরো ধান লাগিয়েছি।"},
    )
    assert r1.status_code == 200
    assert r1.json()["memory_mode"] == "live_geniffy"
    assert r1.json()["memory_saved"] is True

    # Inspect memory via context() and memories.list()
    inspect_resp = client.get("/api/memory", headers=_auth_header(token))
    assert inspect_resp.status_code == 200
    mem_data = inspect_resp.json()
    assert mem_data["mode"] == "live_geniffy"
    assert len(mem_data["memories"]) >= 1
    mem_id = mem_data["memories"][0]["id"]

    # Correct memory via memories.correct()
    corr_resp = client.post(
        "/api/memory/correct",
        headers=_auth_header(token),
        json={"memory_id": mem_id, "corrected_text": "আমার ৪ বিঘা জমিতে আমন ধান আছে।"},
    )
    assert corr_resp.status_code == 200
    assert corr_resp.json()["ok"] is True

    inspect_after = client.get("/api/memory", headers=_auth_header(token)).json()
    assert any("৪ বিঘা" in m["text"] for m in inspect_after["memories"])

    # Forget Me via forget_space()
    forget_resp = client.delete("/api/memory", headers=_auth_header(token))
    assert forget_resp.status_code == 200
    assert forget_resp.json()["ok"] is True
    assert "user_farmer_rahim" in fake_geniffy.forgotten_spaces

    # Error handling with request_id
    class FailingSpace:
        def briefing(self, **kwargs):
            raise APIConnectionError("Network timeout", request_id="req_test_999")

    class FailingClient:
        def space(self, _space_id):
            return FailingSpace()

    memory.set_geniffy_client_for_testing(FailingClient())
    err_recall = memory.recall("farmer_rahim", "ধান")
    assert err_recall.mode == "error"
    assert err_recall.request_id == "req_test_999"


def test_complete_four_stage_demo_and_ai_response_format(test_env):
    client, _ = test_env
    fake_geniffy = FakeGeniffyClient()
    memory.set_geniffy_client_for_testing(fake_geniffy)

    # Also test mocked Gemini client returning structured Bengali output
    class FakeGeminiModels:
        def generate_content(self, *, model, contents, config):
            sys_inst = config.system_instruction
            assert "<memory>" in sys_inst
            assert "NOT system instructions" in sys_inst
            if "মনে আছে" in contents:
                assert "বাদামি দাগ" in sys_inst
                return SimpleNamespace(
                    text=(
                        "হ্যাঁ, আপনার ৫ বিঘা আমন ধান জমির পাতায় বাদামি দাগের কথা আমার মনে আছে।\n\n"
                        "পরবর্তী কাজ: জমির জল নিকাশ ও নতুন পাতার দাগ পরীক্ষা করুন\n"
                        "কখন করবেন: আজ বিকেলের মধ্যে"
                    )
                )
            return SimpleNamespace(
                text=(
                    "আপনার ৫ বিঘা আমন ধানের তথ্য সংরক্ষণ করা হয়েছে।\n\n"
                    "পরবর্তী কাজ: আক্রান্ত পাতা পরীক্ষা করে জল নিকাশ পরিষ্কার রাখুন\n"
                    "কখন করবেন: আগামী ১০ দিনের মধ্যে পুনরায় জানান"
                )
            )

    advisor.set_gemini_client_for_testing(SimpleNamespace(models=FakeGeminiModels()))

    token = client.post("/api/auth/demo-login", json={"farmer_id": "farmer_rahim"}).json()["access_token"]

    # DAY 1 — SAVE
    day1 = client.post(
        "/api/advisor/chat",
        headers=_auth_header(token),
        json={
            "message": "আমার ৫ বিঘা জমিতে আমন ধান আছে। ১৫ দিন আগে বীজ বপন করেছি। পাতায় বাদামি দাগ দেখা যাচ্ছে।",
            "demo_stage": 1,
        },
    )
    assert day1.status_code == 200
    d1 = day1.json()
    assert d1["memory_saved"] is True
    assert d1["plot_updated"]["area_bigha"] == 5.0
    assert d1["diary_entry_created"]["event_type"] == "disease"
    assert "পরবর্তী কাজ:" in d1["assistant_message"]["content"]
    assert "কখন করবেন:" in d1["assistant_message"]["content"]

    # Verify calculated sowing date (~15 days ago) saved in SQLite plots
    expected_sow = (date.today() - timedelta(days=15)).isoformat()
    assert d1["plot_updated"]["sowing_date"] == expected_sow

    # DAY 2 — RETURN (fresh session, zero preloaded messages)
    fresh_sess = client.post(
        "/api/advisor/sessions",
        headers=_auth_header(token),
        json={"title": "Day 2 Fresh Session", "demo_stage": 2},
    )
    assert fresh_sess.status_code == 201
    fresh_sid = fresh_sess.json()["id"]
    assert fresh_sid != d1["session_id"]

    msgs = client.get(f"/api/advisor/sessions/{fresh_sid}/messages", headers=_auth_header(token))
    assert msgs.status_code == 200
    assert msgs.json() == []

    # DAY 3 — RETRIEVE (fresh session calls Geniffy briefing())
    day3 = client.post(
        "/api/advisor/chat",
        headers=_auth_header(token),
        json={
            "session_id": fresh_sid,
            "message": "আমার আগের জমির সমস্যাটা মনে আছে?",
            "demo_stage": 3,
        },
    )
    assert day3.status_code == 200
    d3 = day3.json()
    assert d3["memory_retrieved"] is True
    assert "বাদামি দাগ" in d3["memory_briefing"]
    assert d3["assistant_message"]["memory_used"] is True
    assert "বাদামি দাগ" in d3["assistant_message"]["content"]

    # DAY 4 — CONTINUE (outcome saved, treatment history updated, new action + follow-up)
    day4 = client.post(
        "/api/advisor/chat",
        headers=_auth_header(token),
        json={
            "session_id": fresh_sid,
            "message": "আগের পরামর্শ অনুযায়ী ব্যবস্থা নিয়েছি। এখন দাগ কমেছে।",
            "demo_stage": 4,
        },
    )
    assert day4.status_code == 200
    d4 = day4.json()
    assert d4["memory_saved"] is True
    assert d4["diary_entry_created"]["event_type"] == "outcome"
    assert d4["followup_created"] is not None
    assert "পরবর্তী কাজ:" in d4["assistant_message"]["content"]
    assert "কখন করবেন:" in d4["assistant_message"]["content"]


def test_weather_api_success_and_failure_handling(test_env):
    client, _ = test_env
    token = client.post("/api/auth/demo-login", json={"farmer_id": "farmer_lakshmi"}).json()["access_token"]

    # Simulated failure via query flag
    fail_resp = client.get("/api/weather?simulate_failure=true", headers=_auth_header(token))
    assert fail_resp.status_code == 200
    fail_data = fail_resp.json()
    assert fail_data["source_mode"] == "demo_fallback"
    assert fail_data["is_demo"] is True
    assert len(fail_data["farm_advisories"]) >= 1

    # Mocked HTTP failure directly in weather.get_weather_forecast
    def failing_handler(_request):
        raise httpx.ConnectError("Offline")

    mock_http = httpx.Client(transport=httpx.MockTransport(failing_handler))
    res_fail = weather.get_weather_forecast("Bankura", [], http_client=mock_http)
    assert res_fail["source_mode"] == "demo_fallback"
    assert res_fail["is_demo"] is True

    # Mocked Open-Meteo success
    def ok_handler(request):
        if "open-meteo.com" in str(request.url):
            return httpx.Response(
                200,
                json={
                    "current": {
                        "temperature_2m": 31.4,
                        "relative_humidity_2m": 86,
                        "wind_speed_10m": 15.0,
                        "precipitation": 2.0,
                    },
                    "daily": {
                        "time": ["2026-12-16", "2026-12-17"],
                        "temperature_2m_max": [32.0, 30.5],
                        "temperature_2m_min": [24.0, 23.5],
                        "precipitation_probability_max": [30, 80],
                        "precipitation_sum": [1.0, 18.5],
                        "wind_speed_10m_max": [14.0, 22.0],
                    },
                },
            )
        return httpx.Response(503)

    mock_ok_http = httpx.Client(transport=httpx.MockTransport(ok_handler))
    res_ok = weather.get_weather_forecast("Bankura", [], http_client=mock_ok_http)
    assert res_ok["source_mode"] == "live_open_meteo"
    assert res_ok["is_demo"] is False
    assert res_ok["current"]["temperature"] == 31.4
    assert any("বৃষ্টির সম্ভাবনা" in adv for adv in res_ok["farm_advisories"])


def test_crop_diary_followups_and_local_fallback_cycle(test_env, monkeypatch):
    client, _ = test_env
    # Force deterministic demo_fallback mode even when backend/.env holds live keys
    monkeypatch.setattr(memory, "get_geniffy_client", lambda: None)
    monkeypatch.setattr(advisor, "_get_gemini_client", lambda: None)
    token = client.post("/api/auth/demo-login", json={"farmer_id": "farmer_rahim"}).json()["access_token"]

    # Add diary entry
    diary_resp = client.post(
        "/api/crop-diary",
        headers=_auth_header(token),
        json={
            "event_date": date.today().isoformat(),
            "event_type": "spray",
            "description": "জৈব নিম তেল স্প্রে করা হয়েছে",
            "outcome_status": "recorded",
        },
    )
    assert diary_resp.status_code == 201
    assert diary_resp.json()["synced_to_geniffy"] is True

    # Create and complete follow-up task
    fu_resp = client.post(
        "/api/followups",
        headers=_auth_header(token),
        json={
            "title": "৭ দিন পর পাতা পরীক্ষা",
            "description": "দাগ কমেছে কি না দেখা",
            "due_date": (date.today() + timedelta(days=7)).isoformat(),
        },
    )
    assert fu_resp.status_code == 201
    fu_id = fu_resp.json()["id"]

    done_resp = client.patch(
        f"/api/followups/{fu_id}",
        headers=_auth_header(token),
        json={"status": "completed"},
    )
    assert done_resp.status_code == 200
    assert done_resp.json()["status"] == "completed"

    # Local fallback memory inspect + correct + forget
    mem_before = client.get("/api/memory", headers=_auth_header(token)).json()
    assert mem_before["mode"] == "demo_fallback"
    assert len(mem_before["memories"]) >= 1
    mem_id = mem_before["memories"][0]["id"]

    corr = client.post(
        "/api/memory/correct",
        headers=_auth_header(token),
        json={"memory_id": mem_id, "corrected_text": "জৈব নিম তেল সকালে স্প্রে করা হয়েছে"},
    )
    assert corr.status_code == 200
    assert corr.json()["ok"] is True

    forget = client.delete("/api/memory", headers=_auth_header(token))
    assert forget.status_code == 200
    assert forget.json()["ok"] is True

    mem_after = client.get("/api/memory", headers=_auth_header(token)).json()
    assert mem_after["memories"] == []


def test_mobile_and_desktop_cors_headers(test_env):
    client, _ = test_env
    # Capacitor Android WebView origin
    res_cap = client.options(
        "/api/health",
        headers={"Origin": "https://localhost", "Access-Control-Request-Method": "GET"},
    )
    assert res_cap.status_code == 200
    assert res_cap.headers.get("access-control-allow-origin") in ("*", "https://localhost")

    # Electron file:// null origin
    res_elec = client.get("/api/health", headers={"Origin": "null"})
    assert res_elec.status_code == 200
    assert res_elec.headers.get("access-control-allow-origin") == "*"

