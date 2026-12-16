"""Weather and climate advisory integration using Open-Meteo and IMD checks."""
from __future__ import annotations

import logging
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

import httpx

from .models import Plot

logger = logging.getLogger("krishisathi.weather")

DISTRICT_COORDS: Dict[str, tuple[float, float, str]] = {
    "Purba Bardhaman": (23.2324, 87.8615, "পূর্ব বর্ধমান"),
    "Bardhaman": (23.2324, 87.8615, "বর্ধমান"),
    "Nadia": (23.4013, 88.4907, "নদিয়া"),
    "Murshidabad": (24.1003, 88.2516, "মুর্শিদাবাদ"),
    "Birbhum": (23.9054, 87.5269, "বীরভূম"),
    "Hooghly": (22.8963, 88.3968, "হুগলি"),
    "Bankura": (23.2324, 87.0716, "বাঁকুড়া"),
    "South 24 Parganas": (22.3137, 88.6579, "দক্ষিণ ২৪ পরগনা"),
    "North 24 Parganas": (22.7228, 88.4806, "উত্তর ২৪ পরগনা"),
    "Paschim Medinipur": (22.4257, 87.3199, "পশ্চিম মেদিনীপুর"),
    "Purba Medinipur": (22.1772, 87.7763, "পূর্ব মেদিনীপুর"),
    "Cooch Behar": (26.3242, 89.4465, "কোচবিহার"),
    "Jalpaiguri": (26.5435, 88.7196, "জলপাইগুড়ি"),
    "Malda": (25.0108, 88.1411, "মালদা"),
}

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
IMD_ALERT_FEED_URL = "https://mausam.imd.gov.in/imd_latest/contents/subdivisionwise-warning.php"


def _resolve_coords(district: str) -> tuple[float, float, str]:
    clean = (district or "").strip()
    if clean in DISTRICT_COORDS:
        return DISTRICT_COORDS[clean]
    for key, val in DISTRICT_COORDS.items():
        if key.lower() in clean.lower() or clean.lower() in key.lower():
            return val
    return DISTRICT_COORDS["Purba Bardhaman"]


def _check_imd_status(district: str, client: Optional[httpx.Client] = None) -> tuple[str, Optional[str]]:
    """Query official IMD warning page safely; never invent live alerts."""
    try:
        own_client = client is None
        http = client or httpx.Client(timeout=3.5)
        try:
            resp = http.get(IMD_ALERT_FEED_URL)
            if resp.status_code == 200 and resp.text:
                text_lower = resp.text.lower()
                if "cyclone" in text_lower and ("west bengal" in text_lower or "gangetic" in text_lower):
                    return (
                        "IMD Live Check: Active cyclone/coastal mention detected on IMD portal — verify local district bulletin.",
                        "IMD পোর্টালে ঘূর্ণিঝড় বা আবহাওয়া সতর্কতার উল্লেখ পাওয়া গেছে। সরকারি জেলা বুলেটিন অনুসরণ করুন।",
                    )
                return (
                    "IMD Live Check: Connected to IMD warning portal; no active cyclone alert matched for your district.",
                    None,
                )
        finally:
            if own_client:
                http.close()
    except Exception as exc:
        logger.info("IMD warning check unavailable for %s: %s", district, exc)
    return (
        "IMD feed unreachable from current environment; live severe alerts not available (never fabricated).",
        None,
    )


def _demo_weather_payload(district: str) -> Dict[str, Any]:
    today = date.today()
    daily = []
    sample_rain_probs = [70, 82, 45, 25, 20, 35, 55]
    sample_precip = [14.2, 26.5, 4.0, 0.5, 0.0, 2.5, 8.4]
    sample_tmax = [31.5, 29.8, 31.0, 32.4, 33.1, 32.0, 30.8]
    sample_tmin = [25.2, 24.5, 24.8, 25.0, 25.4, 25.1, 24.7]
    sample_wind = [22.0, 28.5, 16.0, 12.0, 11.5, 15.0, 19.5]
    for idx in range(7):
        d = (today + timedelta(days=idx)).isoformat()
        daily.append(
            {
                "date": d,
                "temp_max": sample_tmax[idx],
                "temp_min": sample_tmin[idx],
                "precipitation_probability_max": sample_rain_probs[idx],
                "precipitation_sum": sample_precip[idx],
                "wind_speed_max": sample_wind[idx],
            }
        )
    return {
        "current": {
            "temperature": 30.2,
            "humidity": 84,
            "wind_speed": 18.4,
            "precipitation_probability": 70,
            "weather_label_bn": "DEMO: মেঘলা ও বৃষ্টির সম্ভাবনা",
            "weather_label_en": "DEMO: Cloudy with rain likelihood",
        },
        "daily": daily,
    }


def _build_farm_advisories(
    district: str,
    current: Dict[str, Any],
    daily: List[Dict[str, Any]],
    plots: List[Plot],
    language: str = "bn",
) -> List[str]:
    advisories: List[str] = []
    tomorrow = daily[1] if len(daily) > 1 else (daily[0] if daily else {})
    rain_prob = int(tomorrow.get("precipitation_probability_max") or current.get("precipitation_probability") or 0)
    rain_mm = float(tomorrow.get("precipitation_sum") or 0.0)
    humidity = int(current.get("humidity") or 0)
    wind = float(tomorrow.get("wind_speed_max") or current.get("wind_speed") or 0.0)

    crop_names = ", ".join(sorted({p.current_crop for p in plots if p.current_crop})) or "আমন ধান"
    first_plot_name = plots[0].name if plots else "আপনার জমি"

    if rain_prob >= 60 or rain_mm >= 10.0:
        if language == "en":
            advisories.append(
                f"High rainfall chance ({rain_prob}%, ~{rain_mm:.1f} mm) tomorrow in {district}. Check drainage channels on {first_plot_name} ({crop_names}) and postpone spraying."
            )
        else:
            advisories.append(
                f"আগামীকাল ভারী বৃষ্টির সম্ভাবনা রয়েছে ({rain_prob}%, প্রায় {rain_mm:.1f} মিমি)। আপনার জমি ({first_plot_name} — {crop_names})-তে জল নিকাশের নালা পরিষ্কার রাখুন এবং স্প্রে বন্ধ রাখুন।"
            )
    if humidity >= 80:
        if language == "en":
            advisories.append(
                f"High humidity ({humidity}%) increases fungal and leaf-spot risk in {crop_names}. Inspect lower leaves early in the morning."
            )
        else:
            advisories.append(
                f"বাতাসে আর্দ্রতা বেশি ({humidity}%) থাকায় {crop_names}-এ ছত্রাকজনিত বা পাতার দাগের ঝুঁকি বাড়তে পারে। সকালে জমির পাতা পরীক্ষা করুন।"
            )
    if wind >= 35.0:
        if language == "en":
            advisories.append(
                f"Strong winds ({wind:.0f} km/h) expected. Secure bunds and support tall crops or vegetable trellises."
            )
        else:
            advisories.append(
                f"দমকা হাওয়ার সম্ভাবনা ({wind:.0f} কিমি/ঘণ্টা)। জমির আল শক্ত রাখুন এবং সবজির মাচা পরীক্ষা করুন।"
            )
    if not advisories:
        if language == "en":
            advisories.append(
                f"Weather looks moderate in {district}. Continue regular field scouting on {first_plot_name} ({crop_names})."
            )
        else:
            advisories.append(
                f"{district}-এ আবহাওয়া স্বাভাবিক রয়েছে। {first_plot_name} ({crop_names}) জমিতে নিয়মিত পর্যবেক্ষণ চালিয়ে যান।"
            )
    return advisories


def get_weather_forecast(
    district: str,
    plots: List[Plot],
    *,
    language: str = "bn",
    simulate_failure: bool = False,
    http_client: Optional[httpx.Client] = None,
) -> Dict[str, Any]:
    """Fetch 7-day forecast from Open-Meteo and connect it with the farmer's plots."""
    lat, lon, bn_district = _resolve_coords(district)
    imd_status, imd_alert = _check_imd_status(district, client=http_client)

    if not simulate_failure:
        try:
            own_client = http_client is None
            client = http_client or httpx.Client(timeout=6.0)
            try:
                resp = client.get(
                    OPEN_METEO_URL,
                    params={
                        "latitude": lat,
                        "longitude": lon,
                        "current": "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation",
                        "daily": "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max",
                        "timezone": "Asia/Kolkata",
                        "forecast_days": 7,
                    },
                )
                resp.raise_for_status()
                payload = resp.json()
            finally:
                if own_client:
                    client.close()

            cur = payload.get("current") or {}
            daily_raw = payload.get("daily") or {}
            dates = daily_raw.get("time") or []
            daily: List[Dict[str, Any]] = []
            for idx, day_str in enumerate(dates):
                daily.append(
                    {
                        "date": day_str,
                        "temp_max": (daily_raw.get("temperature_2m_max") or [30.0])[idx],
                        "temp_min": (daily_raw.get("temperature_2m_min") or [24.0])[idx],
                        "precipitation_probability_max": (
                            daily_raw.get("precipitation_probability_max") or [0]
                        )[idx],
                        "precipitation_sum": (daily_raw.get("precipitation_sum") or [0.0])[idx],
                        "wind_speed_max": (daily_raw.get("wind_speed_10m_max") or [10.0])[idx],
                    }
                )
            prob_today = int(daily[0]["precipitation_probability_max"]) if daily else 0
            current_obj = {
                "temperature": cur.get("temperature_2m", 30.0),
                "humidity": cur.get("relative_humidity_2m", 75),
                "wind_speed": cur.get("wind_speed_10m", 12.0),
                "precipitation_probability": prob_today,
                "weather_label_bn": "লাইভ Open-Meteo পূর্বাভাস" if language == "bn" else "Live Open-Meteo Forecast",
                "weather_label_en": "Live Open-Meteo Forecast",
            }
            return {
                "district": f"{district} ({bn_district})",
                "source_mode": "live_open_meteo",
                "is_demo": False,
                "imd_status": imd_status,
                "imd_alert": imd_alert,
                "current": current_obj,
                "daily": daily,
                "farm_advisories": _build_farm_advisories(district, current_obj, daily, plots, language=language),
            }
        except Exception as exc:
            logger.warning("Open-Meteo weather request failed for %s: %s", district, exc)

    demo = _demo_weather_payload(district)
    return {
        "district": f"{district} ({bn_district})",
        "source_mode": "demo_fallback",
        "is_demo": True,
        "imd_status": imd_status,
        "imd_alert": imd_alert,
        "current": demo["current"],
        "daily": demo["daily"],
        "farm_advisories": _build_farm_advisories(
            district, demo["current"], demo["daily"], plots, language=language
        ),
    }
