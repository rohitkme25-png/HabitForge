"""HabitForge backend API tests covering plan generation, persistence, progress and checkin."""
import os
import pytest
import requests

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://design-preview-258.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def quiz_answers():
    return {
        "name": "TEST_Alex",
        "habit": "meditate every morning for 10 minutes",
        "why": "to feel calmer and focused",
        "level": "Just starting",
        "time": "10 minutes",
        "obstacle": "Forgetting",
    }


@pytest.fixture(scope="session")
def created_user(session, quiz_answers):
    """Create one habit plan to reuse across tests."""
    r = session.post(f"{API}/habit/generate-plan", json={"answers": quiz_answers}, timeout=90)
    assert r.status_code == 200, f"generate-plan failed: {r.status_code} {r.text}"
    data = r.json()
    yield data
    # cleanup
    try:
        session.delete(f"{API}/habit/{data['user_id']}", timeout=15)
    except Exception:
        pass


# ---- Root ----
def test_root(session):
    r = session.get(f"{API}/", timeout=15)
    assert r.status_code == 200
    body = r.json()
    assert body.get("app") == "HabitForge"


# ---- Plan generation ----
def test_generate_plan_structure(created_user):
    assert "user_id" in created_user
    assert "plan" in created_user
    assert "ai_used" in created_user
    plan = created_user["plan"]
    for k in ("identity", "key_principle", "week_goal", "emoji", "days"):
        assert k in plan, f"Missing {k}"
    assert len(plan["days"]) == 7
    for d in plan["days"]:
        assert d["day"] in range(1, 8)
        assert len(d["tasks"]) >= 3, f"day {d['day']} has <3 tasks"
        for t in d["tasks"]:
            for tk in ("title", "duration", "type", "tip"):
                assert tk in t


def test_generate_plan_fallback_field_present(created_user):
    # whether AI used or fallback, field must exist and be bool
    assert isinstance(created_user["ai_used"], bool)


# ---- GET habit ----
def test_get_habit_returns_data_and_no_objectid(session, created_user):
    uid = created_user["user_id"]
    r = session.get(f"{API}/habit/{uid}", timeout=15)
    assert r.status_code == 200
    body = r.json()
    assert "_id" not in body
    assert body["user_id"] == uid
    assert "plan" in body and "answers" in body and "progress" in body


def test_get_habit_404(session):
    r = session.get(f"{API}/habit/does-not-exist-xyz", timeout=15)
    assert r.status_code == 404


# ---- Progress ----
def test_update_progress(session, created_user):
    uid = created_user["user_id"]
    r = session.post(
        f"{API}/habit/progress",
        json={"user_id": uid, "day": 1, "completed_indices": [0, 1], "submitted": False},
        timeout=15,
    )
    assert r.status_code == 200
    assert r.json()["ok"] is True

    # verify persistence via GET
    g = session.get(f"{API}/habit/{uid}", timeout=15).json()
    assert "day1" in g["progress"]
    assert g["progress"]["day1"]["completed"] == [0, 1]
    assert g["progress"]["day1"]["submitted"] is False


def test_update_progress_404(session):
    r = session.post(
        f"{API}/habit/progress",
        json={"user_id": "nope-id", "day": 1, "completed_indices": [0], "submitted": False},
        timeout=15,
    )
    assert r.status_code == 404


# ---- Checkin ----
def test_checkin_returns_message_and_tip(session, created_user):
    uid = created_user["user_id"]
    r = session.post(
        f"{API}/habit/checkin",
        json={
            "user_id": uid,
            "day": 1,
            "completed_tasks": 3,
            "total_tasks": 3,
            "habit": "meditate every morning",
        },
        timeout=60,
    )
    assert r.status_code == 200
    body = r.json()
    assert "message" in body and "tip" in body
    assert isinstance(body["message"], str) and len(body["message"]) > 0
    assert isinstance(body["tip"], str) and len(body["tip"]) > 0


# ---- Delete ----
def test_delete_habit(session, quiz_answers):
    # create a separate one to delete
    r = session.post(f"{API}/habit/generate-plan", json={"answers": quiz_answers}, timeout=90)
    assert r.status_code == 200
    uid = r.json()["user_id"]

    d = session.delete(f"{API}/habit/{uid}", timeout=15)
    assert d.status_code == 200
    assert d.json()["ok"] is True

    g = session.get(f"{API}/habit/{uid}", timeout=15)
    assert g.status_code == 404
