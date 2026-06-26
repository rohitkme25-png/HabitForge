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
6. `/(tabs)/habits` — **NEW**: Habits library with sticky header, search, horizontal filter chips (All/Active/In progress/Complete/On hold), pinned current-habit card, 7-item curated library with images and status pills.
7. `/(tabs)/analytics` — **NEW**: Rich analytics powered by `react-native-svg`:
   - Overview ring + 4 KPI cards (longest streak, current streak, perfect days, tasks done)
   - Bar chart (7-day daily completion with emerald gradient)
   - Donut chart with legend (task type breakdown: action/reflection/prep)
   - Line chart with area gradient (cumulative tasks momentum)
   - Searchable check-in history list with mini-rings, scores, and timestamps
   - Reset journey button
8. `/(tabs)/profile` — **NEW**: Avatar circle (emerald gradient) with first-letter initial, name + identity headline, mini stats strip (STREAK/TASKS/EMOJI). Quiz Responses section: searchable list of 6 `qstn-001..006` rows, each row shows "ANSWERED" pill + qstn id + answer + question label. Settings section: Re-take quiz, About (expand-on-tap), Reset journey (red, danger).
9. `/(tabs)/stats` — kept in code (`href:null` in tab nav) for legacy access; functionality migrated into Analytics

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
