"""Demo data seeding for West Bengal smallholder farmers."""
from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import CropDiaryEntry, Farmer, FollowUpTask, Plot


def seed_demo_data(db: Session) -> None:
    """Populate initial demo farmers, plots, diary records, and follow-ups if empty."""
    existing = db.scalar(select(Farmer.id).limit(1))
    if existing is not None:
        return

    today = date.today()
    d_20 = (today - timedelta(days=20)).isoformat()
    d_10 = (today - timedelta(days=10)).isoformat()
    d_5 = (today - timedelta(days=5)).isoformat()
    d_plus_3 = (today + timedelta(days=3)).isoformat()
    d_plus_5 = (today + timedelta(days=5)).isoformat()

    rahim = Farmer(
        id="farmer_rahim",
        display_name="রহিম শেখ (Rahim Sheikh)",
        village="মেমারি (Memari)",
        district="Purba Bardhaman",
        preferred_language="bn",
        memory_consent=True,
        is_demo=True,
    )
    lakshmi = Farmer(
        id="farmer_lakshmi",
        display_name="লক্ষ্মী মান্ডি (Lakshmi Mandi)",
        village="বিষ্ণুপুর (Bishnupur)",
        district="Bankura",
        preferred_language="bn",
        memory_consent=True,
        is_demo=True,
    )
    gopal = Farmer(
        id="farmer_gopal",
        display_name="গোপাল দাস (Gopal Das)",
        village="ক্যানিং (Canning)",
        district="South 24 Parganas",
        preferred_language="bn",
        memory_consent=True,
        is_demo=True,
    )
    db.add_all([rahim, lakshmi, gopal])
    db.flush()

    # Plots for Lakshmi and Gopal (Rahim starts clean for the 4-stage demo, or gets updated on Day 1)
    lakshmi_plot_1 = Plot(
        id="plt_lakshmi_1",
        farmer_id=lakshmi.id,
        name="পুকুরপাড়ের জমি (Pondside Plot)",
        area_bigha=3.5,
        soil_type="লাল দোআঁশ (Red Loamy)",
        village_location="বিষ্ণুপুর উত্তর পাড়া",
        current_crop="আমন ধান (Aman Paddy)",
        crop_variety="স্বর্ণ (Swarna MTU-7029)",
        sowing_date=d_20,
        expected_harvest_date=(today + timedelta(days=105)).isoformat(),
        irrigation_method="খাল ও পুকুর সেচ",
    )
    lakshmi_plot_2 = Plot(
        id="plt_lakshmi_2",
        farmer_id=lakshmi.id,
        name="উঁচু ডাঙা জমি (Upland Plot)",
        area_bigha=1.5,
        soil_type="বেলে দোআঁশ (Sandy Loam)",
        village_location="বিষ্ণুপুর",
        current_crop="সরিষা (Mustard)",
        crop_variety="B-9 (বিনয়)",
        sowing_date=d_10,
        expected_harvest_date=(today + timedelta(days=80)).isoformat(),
        irrigation_method="গভীর নলকূপ",
    )
    gopal_plot_1 = Plot(
        id="plt_gopal_1",
        farmer_id=gopal.id,
        name="নদীবাঁধ সংলগ্ন জমি (Embankment Plot)",
        area_bigha=4.0,
        soil_type="এঁটেল দোআঁশ (Clay Loam)",
        village_location="ক্যানিং ২ নম্বর ব্লক",
        current_crop="আমন ধান (Aman Paddy)",
        crop_variety="লবণ-সহনশীল লুনিশ্রী",
        sowing_date=d_20,
        expected_harvest_date=(today + timedelta(days=100)).isoformat(),
        irrigation_method="বৃষ্টি নির্ভর",
    )
    db.add_all([lakshmi_plot_1, lakshmi_plot_2, gopal_plot_1])
    db.flush()

    diary_items = [
        CropDiaryEntry(
            farmer_id=lakshmi.id,
            plot_id=lakshmi_plot_1.id,
            plot_name=lakshmi_plot_1.name,
            event_date=d_20,
            event_type="sowing",
            description="স্বর্ণ আমন ধান বীজ বপন সম্পন্ন (৩.৫ বিঘা)।",
            outcome_status="recorded",
            synced_to_geniffy=False,
        ),
        CropDiaryEntry(
            farmer_id=lakshmi.id,
            plot_id=lakshmi_plot_1.id,
            plot_name=lakshmi_plot_1.name,
            event_date=d_5,
            event_type="fertilizer",
            description="প্রথম চাপান সার ও পটাশ প্রয়োগ করা হয়েছে।",
            outcome_status="recorded",
            synced_to_geniffy=False,
        ),
        CropDiaryEntry(
            farmer_id=gopal.id,
            plot_id=gopal_plot_1.id,
            plot_name=gopal_plot_1.name,
            event_date=d_10,
            event_type="flood_damage",
            description="জোয়ারের জল ও ভারী বৃষ্টির পর জমির নিচু অংশে জল জমে ছিল। নালা কেটে জল বের করা হয়েছে।",
            outcome_status="improving",
            synced_to_geniffy=False,
        ),
        CropDiaryEntry(
            farmer_id=gopal.id,
            plot_id=gopal_plot_1.id,
            plot_name=gopal_plot_1.name,
            event_date=d_5,
            event_type="disease",
            description="কয়েকটি গোছায় খোলপচা ও পাতার দাগ লক্ষ্য করা গেছে।",
            outcome_status="active",
            synced_to_geniffy=False,
        ),
    ]
    db.add_all(diary_items)

    followups = [
        FollowUpTask(
            farmer_id=lakshmi.id,
            plot_id=lakshmi_plot_1.id,
            plot_name=lakshmi_plot_1.name,
            title="আমন ধানের জমিতে আগাছা ও জলের স্তর পরীক্ষা করুন",
            description="চাপান সার দেওয়ার পর জমির অবস্থা পর্যবেক্ষণ",
            due_date=d_plus_3,
            status="pending",
            source="manual",
        ),
        FollowUpTask(
            farmer_id=gopal.id,
            plot_id=gopal_plot_1.id,
            plot_name=gopal_plot_1.name,
            title="জল জমার পর ধানের গোছা ও খোলপচার অবস্থা পুনরায় দেখুন",
            description="আবহাওয়া সতর্কতার পর জল নিকাশ যাচাই",
            due_date=d_plus_5,
            status="pending",
            source="ai_advisor",
        ),
    ]
    db.add_all(followups)
    db.commit()
