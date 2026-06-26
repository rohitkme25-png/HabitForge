from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import uuid
import re
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone

from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
EMERGENT_LLM_KEY = os.environ["EMERGENT_LLM_KEY"]

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI()
api_router = APIRouter(prefix="/api")


# ------------------- Models -------------------
class QuizAnswers(BaseModel):
    name: str
    habit: str
    why: str
    level: str
    time: str
    obstacle: str


class GeneratePlanRequest(BaseModel):
    user_id: Optional[str] = None
    answers: QuizAnswers


class PlanTask(BaseModel):
    title: str
    duration: str
    type: str
    tip: str


class PlanDay(BaseModel):
    day: int
    theme: str
    category: str
    focus: str
    tasks: List[PlanTask]


class HabitPlan(BaseModel):
    identity: str
    key_principle: str
    week_goal: str
    emoji: str
    days: List[PlanDay]


class CheckinRequest(BaseModel):
    user_id: str
    day: int
    completed_tasks: int
    total_tasks: int
    habit: str


class CheckinResponse(BaseModel):
    message: str
    tip: str


class HabitRecord(BaseModel):
    user_id: str
    answers: QuizAnswers
    plan: HabitPlan
    progress: Dict[str, Any] = Field(default_factory=dict)  # day_index -> {completed:[idx], submitted:bool, date:str}
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def _extract_json(text: str) -> Dict[str, Any]:
    # try to find first { ... } block
    match = re.search(r"\{[\s\S]*\}", text)
    if not match:
        raise ValueError("No JSON object found in LLM response")
    return json.loads(match.group(0))


PLAN_SYSTEM_PROMPT = (
    "You are HabitForge, a world-class habit coach. You design personalized, science-backed 7-day habit roadmaps. "
    "You return ONLY valid JSON, no markdown, no explanations."
)


def _fallback_plan(a: QuizAnswers) -> HabitPlan:
    """Deterministic template plan used when AI is unavailable (budget/quota issues).
    Keeps the user journey unblocked so we can still demo and persist data.
    """
    habit_short = a.habit.strip().rstrip(".").lower() or "your habit"
    themes = [
        ("The Spark", "Foundation", "Make starting effortless."),
        ("Tiny Reps", "Action", "Build the rhythm in minutes."),
        ("Anchor It", "Habit Stack", "Attach it to something you already do."),
        ("Friction Drop", "Optimize", f"Remove the obstacle: {a.obstacle.lower()}."),
        ("Reflect", "Reflection", "Notice what's working."),
        ("Level Up", "Growth", "Add a small stretch."),
        ("Identity Lock", "Mastery", "Become the person who does this."),
    ]
    duration = a.time or "10 minutes"
    days = []
    for i, (theme, cat, focus) in enumerate(themes, start=1):
        tasks = [
            PlanTask(title=f"Show up for {habit_short} for {duration}", duration=duration, type="action",
                     tip="Start before motivation peaks — momentum follows action."),
            PlanTask(title="Write 1 line about how it felt", duration="1 min", type="reflection",
                     tip="Notice the smallest win, no matter how tiny."),
            PlanTask(title="Plan tomorrow's time slot", duration="1 min", type="prep",
                     tip="Time-boxing eliminates decision fatigue."),
        ]
        days.append(PlanDay(day=i, theme=theme, category=cat, focus=focus, tasks=tasks))
    first_name = (a.name.split() or ["You"])[0]
    return HabitPlan(
        identity=f"The Consistent {first_name}",
        key_principle="Tiny, daily reps compound into identity. Show up small — every day.",
        week_goal=f"In 7 days, {habit_short} feels lighter, automatic, and yours.",
        emoji="🌱",
        days=days,
    )


def build_plan_prompt(a: QuizAnswers) -> str:
    return f"""Create a personalized 7-day habit-building plan for this user.

User profile:
- Name: {a.name}
- Desired habit: {a.habit}
- Why it matters: {a.why}
- Current consistency: {a.level}
- Time available per day: {a.time}
- Biggest obstacle: {a.obstacle}

Return ONLY a JSON object in EXACTLY this shape (no markdown, no commentary):
{{
  "identity": "Short identity statement (e.g., 'The Early Riser')",
  "key_principle": "One sentence — the core principle behind this plan",
  "week_goal": "One sentence describing the outcome after 7 days",
  "emoji": "A single emoji that represents this habit",
  "days": [
    {{
      "day": 1,
      "theme": "Theme name",
      "category": "Foundation | Action | Reflection | Growth | Mastery",
      "focus": "One-line focus statement",
      "tasks": [
        {{"title": "Concrete task", "duration": "5 min", "type": "action | reflection | prep", "tip": "Short actionable tip"}}
      ]
    }}
  ]
}}

Rules:
- Exactly 7 day objects, day numbers 1..7.
- Each day has 3-4 tasks.
- Tasks must be specific, doable in the user's available time, and overcome their stated obstacle.
- Progressively build difficulty across the week.
- Keep all text concise and motivating. No emojis except the top-level "emoji" field.
"""


# ------------------- Routes -------------------
@api_router.get("/")
async def root():
    return {"app": "HabitForge", "status": "ok"}


@api_router.post("/habit/generate-plan")
async def generate_plan(req: GeneratePlanRequest):
    user_id = req.user_id or str(uuid.uuid4())
    session_id = f"plan-{user_id}-{uuid.uuid4().hex[:8]}"

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=PLAN_SYSTEM_PROMPT,
    ).with_model("anthropic", "claude-sonnet-4-6")

    msg = UserMessage(text=build_plan_prompt(req.answers))

    try:
        response_text = await chat.send_message(msg)
        plan_data = _extract_json(response_text)
        plan = HabitPlan(**plan_data)
        ai_used = True
    except Exception as e:
        logging.warning(f"AI plan generation failed, using fallback: {e}")
        plan = _fallback_plan(req.answers)
        ai_used = False

    record = HabitRecord(user_id=user_id, answers=req.answers, plan=plan)
    doc = record.model_dump()
    await db.habits.update_one(
        {"user_id": user_id}, {"$set": doc}, upsert=True
    )

    return {"user_id": user_id, "plan": plan.model_dump(), "ai_used": ai_used}


@api_router.post("/habit/checkin", response_model=CheckinResponse)
async def checkin(req: CheckinRequest):
    session_id = f"checkin-{req.user_id}-{req.day}"
    pct = round((req.completed_tasks / max(req.total_tasks, 1)) * 100)

    chat = LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id,
        system_message=(
            "You are HabitForge AI coach. Reply with ONLY valid JSON like "
            '{"message": "...", "tip": "..."}. Keep each field under 25 words. '
            "Warm, motivating, specific."
        ),
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    user_msg = UserMessage(
        text=(
            f"User finished day {req.day} of the habit '{req.habit}'. "
            f"They completed {req.completed_tasks}/{req.total_tasks} tasks ({pct}%). "
            "Give a 'message' acknowledging today and a 'tip' for tomorrow."
        )
    )

    try:
        text = await chat.send_message(user_msg)
        data = _extract_json(text)
        return CheckinResponse(**data)
    except Exception as e:
        logging.warning(f"Check-in AI fallback: {e}")
        return CheckinResponse(
            message=f"You showed up today — {pct}% complete. That's a win.",
            tip="Tomorrow, start with your easiest task to keep momentum.",
        )


@api_router.get("/habit/{user_id}")
async def get_habit(user_id: str):
    doc = await db.habits.find_one({"user_id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Habit not found")
    return doc


class ProgressUpdate(BaseModel):
    user_id: str
    day: int
    completed_indices: List[int]
    submitted: bool = False


@api_router.post("/habit/progress")
async def update_progress(req: ProgressUpdate):
    key = f"progress.day{req.day}"
    payload = {
        "completed": req.completed_indices,
        "submitted": req.submitted,
        "date": datetime.now(timezone.utc).isoformat(),
    }
    result = await db.habits.update_one(
        {"user_id": req.user_id}, {"$set": {key: payload}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User habit not found")
    return {"ok": True, "progress": payload}


@api_router.delete("/habit/{user_id}")
async def reset_habit(user_id: str):
    await db.habits.delete_one({"user_id": user_id})
    return {"ok": True}


app.include_router(api_router)

_cors_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=_cors_origins or ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
