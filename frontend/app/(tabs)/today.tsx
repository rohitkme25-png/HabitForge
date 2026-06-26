import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, radius } from "@/src/lib/theme";
import { api, HabitRecord, storage } from "@/src/lib/api";
import Ring from "@/src/components/Ring";

export default function Today() {
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [data, setData] = useState<HabitRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [coach, setCoach] = useState<{ message: string; tip: string } | null>(null);
  const [completed, setCompleted] = useState<number[]>([]);
  const [currentDay, setCurrentDay] = useState(1);

  const load = useCallback(async () => {
    const uid = await storage.getUserId();
    if (!uid) {
      router.replace("/");
      return;
    }
    try {
      const rec = await api.getHabit(uid);
      setData(rec);
      const completedDays = Object.entries(rec.progress)
        .filter(([_, p]) => p.submitted)
        .map(([k]) => parseInt(k.replace("day", ""), 10));
      const today = Math.min(7, completedDays.length + 1);
      setCurrentDay(today);
      const todayKey = `day${today}`;
      setCompleted(rec.progress[todayKey]?.completed ?? []);
      setCoach(null);
    } catch {
      await storage.clearUser();
      router.replace("/");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const day = useMemo(() => data?.plan.days.find((d) => d.day === currentDay), [data, currentDay]);

  if (loading || !data || !day) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const total = day.tasks.length;
  const pct = total > 0 ? completed.length / total : 0;
  const allDone = completed.length === total;

  const toggleTask = async (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const next = completed.includes(idx)
      ? completed.filter((i) => i !== idx)
      : [...completed, idx];
    setCompleted(next);
    try {
      await api.saveProgress(data.user_id, currentDay, next, false);
    } catch {
      /* silent */
    }
  };

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      await api.saveProgress(data.user_id, currentDay, completed, true);
      const res = await api.checkin(
        data.user_id,
        currentDay,
        completed.length,
        total,
        data.answers.habit
      );
      setCoach(res);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 200);
    } catch {
      setCoach({
        message: "Great work today.",
        tip: "Show up tomorrow — that's all that matters.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const submitted = data.progress[`day${currentDay}`]?.submitted;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="today-screen">
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>DAY {day.day} · {day.category.toUpperCase()}</Text>
            <Text style={styles.theme}>{day.theme}</Text>
            <Text style={styles.focus}>{day.focus}</Text>
          </View>
          <Ring size={92} progress={pct} thickness={8} label={`${completed.length}/${total}`} sublabel="DONE" />
        </View>

        <Text style={styles.sectionTitle}>Today&apos;s micro-tasks</Text>
        <View style={{ gap: spacing.md }}>
          {day.tasks.map((t, i) => {
            const done = completed.includes(i);
            return (
              <Pressable
                key={i}
                onPress={() => toggleTask(i)}
                style={[styles.taskRow, done && styles.taskRowDone]}
                testID={`task-${i}`}
              >
                <Ionicons
                  name={done ? "checkmark-circle" : "ellipse-outline"}
                  size={26}
                  color={done ? colors.brand : colors.onSurfaceTertiary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.taskTitle, done && { textDecorationLine: "line-through", color: colors.onSurfaceSecondary }]}>
                    {t.title}
                  </Text>
                  <View style={styles.taskMeta}>
                    <Text style={styles.taskBadge}>{t.duration}</Text>
                    <Text style={styles.taskBadgeAlt}>{t.type}</Text>
                  </View>
                  <Text style={styles.taskTip}>💡 {t.tip}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {coach && (
          <View style={styles.coachCard} testID="coach-feedback">
            <Text style={styles.coachEyebrow}>COACH · CLAUDE</Text>
            <Text style={styles.coachMsg}>{coach.message}</Text>
            <View style={styles.divider} />
            <Text style={styles.coachTip}>💡 {coach.tip}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          onPress={submit}
          disabled={submitting || total === 0 || (!allDone && !submitted)}
          style={[
            styles.submitBtn,
            !allDone && !submitted && { backgroundColor: colors.surfaceTertiary },
            submitting && { opacity: 0.7 },
          ]}
          testID="submit-checkin-button"
        >
          {submitting ? (
            <ActivityIndicator color={colors.onBrand} />
          ) : (
            <>
              <Text style={[styles.submitText, !allDone && { color: colors.onSurfaceSecondary }]}>
                {submitted ? "Re-check with coach" : allDone ? "Submit check-in" : `Complete ${total - completed.length} more`}
              </Text>
              {allDone && <Ionicons name="arrow-forward" size={18} color={colors.onBrand} />}
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  scroll: { padding: spacing.lg, paddingBottom: 200 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.xl,
  },
  eyebrow: { color: colors.brand, fontSize: 11, letterSpacing: 2.2, fontFamily: fonts.body },
  theme: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "500",
    marginTop: spacing.xs,
    maxWidth: 200,
  },
  focus: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 13,
    marginTop: spacing.xs,
    maxWidth: 200,
  },
  sectionTitle: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 20,
    marginBottom: spacing.md,
    fontWeight: "500",
  },
  taskRow: {
    flexDirection: "row",
    gap: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  taskRowDone: { borderColor: colors.brand, backgroundColor: colors.brandDeep },
  taskTitle: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 15 },
  taskMeta: { flexDirection: "row", gap: spacing.sm, marginTop: 6 },
  taskBadge: {
    color: colors.brand,
    fontSize: 11,
    backgroundColor: "rgba(20,217,118,0.12)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    fontFamily: fonts.body,
  },
  taskBadgeAlt: {
    color: colors.onSurfaceSecondary,
    fontSize: 11,
    backgroundColor: colors.surfaceTertiary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    fontFamily: fonts.body,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  taskTip: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 12, marginTop: 8, lineHeight: 18 },
  coachCard: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.brand,
  },
  coachEyebrow: { color: colors.brand, fontSize: 11, letterSpacing: 2.2, fontFamily: fonts.body, marginBottom: spacing.sm },
  coachMsg: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 18, lineHeight: 24 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  coachTip: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13, lineHeight: 20 },
  footer: {
    position: "absolute",
    bottom: 90,
    left: spacing.lg,
    right: spacing.lg,
  },
  submitBtn: {
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  submitText: { color: colors.onBrand, fontFamily: fonts.body, fontSize: 15, fontWeight: "500" },
});
