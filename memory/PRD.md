# HabitForge - PRD

## What
An AI-powered habit-coaching mobile app (React Native Expo). Users answer a brief quiz; Claude generates a personalized 7-day micro-task roadmap; users check in daily and the AI coach reacts with feedback. Streaks, badges, stats track progress.

## Stack
- Frontend: Expo Router (SDK 54), React Native, expo-blur, expo-image, expo-linear-gradient, expo-haptics, @expo/vector-icons (Ionicons), AsyncStorage.
- Backend: FastAPI + MongoDB + emergentintegrations (Claude Sonnet 4.6 via Emergent LLM key).
- Theme: "Glass / Luxe Dark" - Charcoal #0F1011 surface, Emerald #14D976 brand. Platform serif (Georgia / serif) for display headings.

## Screens
1. `/` — Splash + Onboarding hero (auto-resumes existing user)
2. `/quiz` — 6-question wizard (name, habit, why, level, time, obstacle)
3. `/generating` — AI plan loading screen
4. `/(tabs)/dashboard` — Hero identity card, stats grid, 7-day skyline, key principle, roadmap, continue CTA
5. `/(tabs)/today` — Day theme, ring progress, task cards with check-off, AI coach feedback after submit
6. `/(tabs)/stats` — Big completion ring, stats grid, habit details, achievement badges, reset

## Backend Endpoints (all `/api/*`)
- `GET /` — health
- `POST /habit/generate-plan` — body: `{user_id?, answers}` → calls Claude, persists, returns plan (with deterministic template fallback if AI unavailable)
- `POST /habit/checkin` — body: `{user_id, day, completed_tasks, total_tasks, habit}` → AI feedback `{message, tip}` (with fallback)
- `POST /habit/progress` — body: `{user_id, day, completed_indices, submitted}`
- `GET /habit/{user_id}` — full record
- `DELETE /habit/{user_id}` — reset journey

## Persistence
- MongoDB collection `habits`, keyed by `user_id` (UUID). `_id` is excluded from all responses.
- AsyncStorage stores `habitforge.user_id` so users resume on the dashboard.

## Status
- AI integration WORKING (Claude Sonnet 4.6 via Emergent LLM key)
- Fallback plan/coach generator in place if AI fails
- No authentication (matches reference behavior — frictionless)
