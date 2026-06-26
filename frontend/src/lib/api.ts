import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

export type QuizAnswers = {
  name: string;
  habit: string;
  why: string;
  level: string;
  time: string;
  obstacle: string;
};

export type PlanTask = {
  title: string;
  duration: string;
  type: string;
  tip: string;
};

export type PlanDay = {
  day: number;
  theme: string;
  category: string;
  focus: string;
  tasks: PlanTask[];
};

export type HabitPlan = {
  identity: string;
  key_principle: string;
  week_goal: string;
  emoji: string;
  days: PlanDay[];
};

export type DayProgress = {
  completed: number[];
  submitted: boolean;
  date: string;
};

export type HabitRecord = {
  user_id: string;
  answers: QuizAnswers;
  plan: HabitPlan;
  progress: Record<string, DayProgress>;
  created_at: string;
};

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`API ${res.status}: ${txt}`);
  }
  return res.json();
}

export const api = {
  generatePlan: (answers: QuizAnswers, userId?: string) =>
    http<{ user_id: string; plan: HabitPlan }>("/habit/generate-plan", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, answers }),
    }),
  getHabit: (userId: string) => http<HabitRecord>(`/habit/${userId}`),
  saveProgress: (
    userId: string,
    day: number,
    completedIndices: number[],
    submitted: boolean
  ) =>
    http<{ ok: boolean; progress: DayProgress }>("/habit/progress", {
      method: "POST",
      body: JSON.stringify({
        user_id: userId,
        day,
        completed_indices: completedIndices,
        submitted,
      }),
    }),
  checkin: (
    userId: string,
    day: number,
    completedTasks: number,
    totalTasks: number,
    habit: string
  ) =>
    http<{ message: string; tip: string }>("/habit/checkin", {
      method: "POST",
      body: JSON.stringify({
        user_id: userId,
        day,
        completed_tasks: completedTasks,
        total_tasks: totalTasks,
        habit,
      }),
    }),
  resetHabit: (userId: string) =>
    http<{ ok: boolean }>(`/habit/${userId}`, { method: "DELETE" }),
};

const USER_KEY = "habitforge.user_id";
const CURRENT_DAY_KEY = "habitforge.current_day";

export const storage = {
  getUserId: () => AsyncStorage.getItem(USER_KEY),
  setUserId: (id: string) => AsyncStorage.setItem(USER_KEY, id),
  clearUser: () => AsyncStorage.multiRemove([USER_KEY, CURRENT_DAY_KEY]),
  getCurrentDay: async () => {
    const v = await AsyncStorage.getItem(CURRENT_DAY_KEY);
    return v ? parseInt(v, 10) : 1;
  },
  setCurrentDay: (d: number) =>
    AsyncStorage.setItem(CURRENT_DAY_KEY, String(d)),
};
