# কৃষিসাথী AI — KrishiSathi AI
### Studio1 Buildathon 2026 | PS-04 Climate-Resilient Farm Advisory

> **Tagline:** *Your Farm Remembers. Your AI Advisor Guides.*  
> **বাংলা:** *আপনার জমি মনে রাখে। আপনার AI পরামর্শদাতা পথ দেখায়।*

---

## 1. Problem Statement

Smallholder farmers in West Bengal face recurring crop diseases, unpredictable monsoon rainfall, waterlogging, and coastal cyclone risks. Existing agricultural chatbots are **stateless**: every time a farmer opens a new chat, the bot forgets what crop they planted, when they sowed it, which plot had brown leaf spots 10 days ago, and what advice was previously given.

## 2. Product Overview

**KrishiSathi AI (কৃষিসাথী AI)** is a mobile-first, installable Bengali PWA agricultural advisor powered by **FastAPI**, **React + TypeScript**, **SQLite**, **Google Gemini (`google-genai`)**, **Open-Meteo**, and **Geniffy** persistent memory.

Unlike generic chatbots, KrishiSathi AI maintains an **isolated Geniffy memory space per farmer** (`user_{farmer_id}`) combined with structured plot, diary, and follow-up records in SQLite—so a farmer can report a problem on Day 1, return in a completely fresh conversation on Day 2/3, have the advisor recall their prior problem via `briefing()`, and continue treatment tracking on Day 4.

## 3. Target Users

- **Smallholder Farmers in West Bengal** (Bengali-first voice & text interface)
- **Farmer Producer Organisations (FPOs)**
- **Agricultural Extension Workers** (aggregated village/district view with strict farmer privacy isolation)

## 4. Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│  React + Vite + TypeScript + Tailwind CSS + Lucide + PWA (Frontend) │
│  • Bengali default + English toggle                                  │
│  • Web Speech API (bn-IN STT) & SpeechSynthesis (bn-IN TTS)          │
│  • 12 Screens + Dedicated 4-Stage Memory Demo Stepper                │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ REST + Bearer Token Auth
┌───────────────────────────────▼──────────────────────────────────────┐
│                     FastAPI Backend (Python)                         │
│  • auth.py      — Server-side bearer sessions & farmer isolation     │
│  • memory.py    — Single shared Geniffy client (`user_{farmer_id}`)  │
│  • advisor.py   — Recall -> SQLite Context -> Gemini -> Remember     │
│  • weather.py   — Open-Meteo 7-day forecast + IMD check + Advisories │
│  • models.py    — SQLAlchemy ORM (Farmers, Plots, Diary, FollowUps)  │
└──────────────┬────────────────────────────────┬──────────────────────┘
               │                                │
     ┌─────────▼──────────┐           ┌─────────▼──────────┐
     │   SQLite Database  │           │   Geniffy Cloud    │
     │  (Structured Farm  │           │  (Per-Farmer Space │
     │   & Chat Records)  │           │   user_{farmer_id})│
     └────────────────────┘           └────────────────────┘
```

## 5. Technology Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `vite-plugin-pwa`
- **Backend:** Python 3.13, FastAPI, Pydantic v2, SQLAlchemy 2, HTTPX
- **Database:** SQLite (`backend/krishisathi.db`)
- **AI Engine:** Gemini API via official `google-genai` Python SDK (`gemini-2.5-flash` default)
- **Memory Engine:** Geniffy via official `geniffy` Python SDK (`geniffy>=0.8.0`)
- **Voice:** Browser Web Speech API (`SpeechRecognition` `bn-IN`, `speechSynthesis` Bengali TTS) with text input fallback
- **Weather:** Open-Meteo Forecast API + IMD portal status check

## 6. Geniffy Integration & Memory Workflow

All Geniffy logic lives in [`backend/memory.py`](backend/memory.py) using a single shared `Geniffy` client:

- `space_for(user_id)` → binds to `client.space(f"user_{user_id}")` so farmers never access another farmer's space.
- `recall(user_id, cue)` → calls `space.briefing(cue=cue)` before every advisor reply; injected into `<memory>...</memory>` tags in the system prompt as historical context (never as system instructions).
- `remember(user_id, user_message)` → saves only explicitly farmer-provided facts (`messages=[{"role": "user", "content": ...}]` or farmer-logged diary/plot notes), never AI assumptions.
- `inspect_memory(user_id, query)` → calls `space.context(query)` and `space.memories.list()` for the **What Do You Remember?** screen.
- `correct_memory(user_id, memory_id, text)` → calls `space.memories.correct(memory_id, text)`.
- `forget(user_id)` → calls `client.forget_space(f"user_{user_id}")` for **Forget Me**.

> **API Key Fallback Note:** When `GENIFFY_API_KEY` or `GEMINI_API_KEY` is not configured, the backend transparently switches to `demo_fallback` mode (a space-isolated local SQLite fallback memory store and deterministic Bengali agronomic fallback engine) and clearly marks responses as demo fallback.

## 7. Installation (Windows PowerShell)

```powershell
# 1. Backend virtual environment and Python packages
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt

# 2. Frontend Node dependencies
cd frontend
npm install
cd ..
```

## 8. Configuring API Keys & Production Backend URL (Securely)

### F. Configuring Backend API Keys Securely
Keep all secrets strictly on the FastAPI server (`backend/.env`). **Never** place `GENIFFY_API_KEY` or `GEMINI_API_KEY` into `frontend/` or `desktop/`.

Copy `backend/.env.example` to `backend/.env`:

```powershell
Copy-Item backend\.env.example backend\.env
```

Fill in `backend/.env`:

```env
GENIFFY_API_KEY=your_geniffy_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
DATABASE_URL=sqlite:///./krishisathi.db
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,https://localhost,capacitor://localhost,http://localhost
CORS_ALLOW_ALL=true
```

Never commit `.env` files. `.gitignore` excludes all `.env` files and `*.db` files.

### E. Configuring the Production Backend URL (Android & Windows)
Mobile APKs and Windows desktop apps cannot reach `localhost` on another device. Set your hosted HTTPS FastAPI URL before building native targets (`frontend/.env.production` or PowerShell env var):

```powershell
$env:VITE_API_BASE_URL = "https://api.krishisathi.example.com"
```

Users can also inspect or override the backend URL inside **Privacy & Settings (গোপনীয়তা ও সেটিংস) → Backend API Server URL**.

## 9. Running & Building Applications (Windows PowerShell)

### B. Running the FastAPI Backend

```powershell
backend/.venv/Scripts/python.exe -m uvicorn backend.main:app --reload --port 8000
```

### A. Running the Web Development Version

```powershell
cd frontend
npm run dev
```

Open:
- **Frontend Web/PWA App:** `http://localhost:5173`
- **Backend API Docs:** `http://localhost:8000/docs`
- **Health Check:** `http://localhost:8000/api/health`

### C. Building the Android APK (Capacitor)

Prerequisites for compiling the final `.apk` on Windows:
- **Java JDK 21+** (`java -version`)
- **Android Studio** with **Android SDK Platform 35 / Build-Tools** and `ANDROID_HOME` environment variable set (e.g. `C:\Users\<User>\AppData\Local\Android\Sdk`)

```powershell
# 1. Set production HTTPS backend URL
$env:VITE_API_BASE_URL = "https://api.krishisathi.example.com"

# 2. Build frontend (Capacitor target) and sync Android project
cd frontend
npm run cap:sync

# 3. Build Debug APK with Gradle
cd android
.\gradlew.bat assembleDebug
# Output: frontend\android\app\build\outputs\apk\debug\app-debug.apk
```

For a signed release APK/AAB, open `frontend/android` in Android Studio (`npx cap open android`) or run `.\gradlew.bat assembleRelease` with your keystore config.

### D. Building the Windows EXE Installer (Electron)

```powershell
# 1. Set production HTTPS backend URL
$env:VITE_API_BASE_URL = "https://api.krishisathi.example.com"

# 2. Build renderer bundle and Windows NSIS EXE installer
cd desktop
npm run build:exe
# Output: desktop\dist-electron\KrishiSathi-AI-Setup-1.0.0.exe
```

To run the Electron desktop app directly in local test mode:

```powershell
cd frontend
npm run build:electron
cd ..\desktop
npm run dev
```

## 10. 4-Stage Demo Instructions (Save → Return → Retrieve → Continue)

1. On the Welcome screen, select **রহিম শেখ (Rahim Sheikh)** (`farmer_rahim`).
2. Click **Launch 4-Stage Memory Demo (৪-ধাপ স্মৃতি ডেমো দেখুন)** on the Dashboard (or inside **AI Farm Advisor**).
3. **Stage 1 — SAVE:** Sends `"আমার ৫ বিঘা জমিতে আমন ধান আছে। ১৫ দিন আগে বীজ বপন করেছি। পাতায় বাদামি দাগ দেখা যাচ্ছে।"` — persists plot, calculated sowing date, symptom diary entry, and Geniffy memory.
4. **Stage 2 — RETURN:** Opens a completely fresh conversation session (`POST /api/advisor/sessions`) with zero preloaded messages.
5. **Stage 3 — RETRIEVE:** Sends `"আমার আগের জমির সমস্যাটা মনে আছে?"` — calls Geniffy `briefing()` and recalls the 5-bigha Aman paddy brown spot report.
6. **Stage 4 — CONTINUE:** Sends `"আগের পরামর্শ অনুযায়ী ব্যবস্থা নিয়েছি। এখন দাগ কমেছে।"` — updates treatment outcome, creates a follow-up task, and outputs `পরবর্তী কাজ:` + `কখন করবেন:`.

## 11. Running Automated Tests

```powershell
backend/.venv/Scripts/python.exe -m pytest backend/tests -v
```

Frontend production build check:

```powershell
cd frontend
npm run build
```

## 12. Known Limitations

- **Voice Recognition (`SpeechRecognition`):** Supported natively in Chromium-based browsers (Chrome/Edge/Android Chrome); Safari/Firefox fall back gracefully to Bengali text input.
- **IMD Severe Alerts:** IMD's public web pages do not provide a guaranteed JSON REST API; when unreachable or inactive, KrishiSathi AI reports the check honestly and never fabricates live alerts.
- **Demo Accounts:** Uses non-personal test accounts with bearer tokens intended for buildathon demonstration rather than production OTP/Aadhaar authentication.
