import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, spacing, radius } from "@/src/lib/theme";
import { api, HabitRecord, storage } from "@/src/lib/api";
import Ring from "@/src/components/Ring";

type Badge = {
  id: string;
  label: string;
  desc: string;
  icon: any;
  test: (s: { streak: number; doneTasks: number; perfectDays: number; daysSubmitted: number }) => boolean;
};

const BADGES: Badge[] = [
  { id: "first-step", label: "First Step", desc: "Submit your Day 1 check-in", icon: "footsteps-outline", test: (s) => s.daysSubmitted >= 1 },
  { id: "spark", label: "Spark", desc: "3-day streak", icon: "flame-outline", test: (s) => s.streak >= 3 },
  { id: "blaze", label: "Blaze", desc: "5-day streak", icon: "flash-outline", test: (s) => s.streak >= 5 },
  { id: "alchemist", label: "Alchemist", desc: "Complete the full 7 days", icon: "trophy-outline", test: (s) => s.daysSubmitted >= 7 },
  { id: "perfectionist", label: "Perfectionist", desc: "Score 3 perfect days", icon: "diamond-outline", test: (s) => s.perfectDays >= 3 },
  { id: "century", label: "Centurion", desc: "Complete 25 tasks", icon: "ribbon-outline", test: (s) => s.doneTasks >= 25 },
];

export default function Stats() {
  const router = useRouter();
  const [data, setData] = useState<HabitRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const uid = await storage.getUserId();
    if (!uid) {
      router.replace("/");
      return;
    }
    try {
      setData(await api.getHabit(uid));
    } catch {
      await storage.clearUser();
      router.replace("/");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const reset = async () => {
    const uid = await storage.getUserId();
    if (uid) await api.resetHabit(uid).catch(() => {});
    await storage.clearUser();
    router.replace("/");
  };

  if (loading || !data) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const { plan, progress, answers } = data;
  const submittedKeys = Object.entries(progress).filter(([_, p]) => p.submitted);
  const daysSubmitted = submittedKeys.length;
  const doneTasks = Object.values(progress).reduce((n, p) => n + (p.completed?.length ?? 0), 0);
  const totalTasks = plan.days.reduce((n, d) => n + d.tasks.length, 0);
  const perfectDays = submittedKeys.filter(([dayK, p]) => {
    const d = plan.days.find((x) => `day${x.day}` === dayK);
    return d && p.completed.length === d.tasks.length;
  }).length;
  const completionPct = totalTasks > 0 ? doneTasks / totalTasks : 0;
  const streak = daysSubmitted;

  const stats = { streak, doneTasks, perfectDays, daysSubmitted };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="stats-screen">
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Your journey</Text>
        <Text style={styles.subtitle}>{answers.habit}</Text>

        <View style={styles.ringWrap}>
          <Ring size={200} progress={completionPct} thickness={14} sublabel="COMPLETE" />
        </View>

        <View style={styles.grid}>
          <Card label="STREAK" value={`${streak}d`} icon="flame-outline" />
          <Card label="DAYS" value={`${daysSubmitted}/7`} icon="calendar-outline" />
          <Card label="PERFECT" value={`${perfectDays}`} icon="diamond-outline" />
          <Card label="TASKS" value={`${doneTasks}`} icon="checkmark-done-outline" />
        </View>

        <Text style={styles.sectionTitle}>Habit details</Text>
        <View style={styles.detailsCard}>
          <Row label="IDENTITY" value={plan.identity} />
          <Row label="WHY" value={answers.why} />
          <Row label="WEEK GOAL" value={plan.week_goal} />
        </View>

        <Text style={styles.sectionTitle}>Achievements</Text>
        <View style={styles.badgeGrid}>
          {BADGES.map((b) => {
            const earned = b.test(stats);
            return (
              <View
                key={b.id}
                style={[styles.badge, earned && styles.badgeEarned]}
                testID={`badge-${b.id}`}
              >
                <View style={[styles.badgeIcon, earned && { backgroundColor: colors.brand }]}>
                  <Ionicons name={b.icon} size={20} color={earned ? colors.onBrand : colors.onSurfaceTertiary} />
                </View>
                <Text style={[styles.badgeLabel, earned && { color: colors.onSurface }]}>{b.label}</Text>
                <Text style={styles.badgeDesc} numberOfLines={2}>{b.desc}</Text>
              </View>
            );
          })}
        </View>

        <Pressable onPress={reset} style={styles.resetBtn} testID="reset-button">
          <Ionicons name="refresh-outline" size={16} color={colors.onSurfaceSecondary} />
          <Text style={styles.resetText}>Reset journey</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({ label, value, icon }: { label: string; value: string; icon: any }) {
  return (
    <View style={styles.card}>
      <Ionicons name={icon} size={16} color={colors.brand} />
      <Text style={styles.cardValue}>{value}</Text>
      <Text style={styles.cardLabel}>{label}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  scroll: { padding: spacing.lg, paddingBottom: 140 },
  title: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 32, fontWeight: "500" },
  subtitle: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 14, marginTop: spacing.xs },
  ringWrap: { alignItems: "center", marginVertical: spacing.xl },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  card: {
    flexBasis: "48%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  cardValue: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 24, fontWeight: "500" },
  cardLabel: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 11, letterSpacing: 1 },
  sectionTitle: {
    color: colors.onSurface, fontFamily: fonts.display, fontSize: 20, marginTop: spacing.xl, marginBottom: spacing.md, fontWeight: "500",
  },
  detailsCard: { backgroundColor: colors.surfaceSecondary, borderRadius: radius.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border, gap: spacing.md },
  row: { gap: 4 },
  rowLabel: { color: colors.brand, fontSize: 10, letterSpacing: 2, fontFamily: fonts.body },
  rowValue: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  badge: {
    flexBasis: "48%",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    opacity: 0.6,
  },
  badgeEarned: { opacity: 1, borderColor: colors.brand },
  badgeIcon: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.surfaceTertiary, alignItems: "center", justifyContent: "center",
  },
  badgeLabel: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 14, fontWeight: "500" },
  badgeDesc: { color: colors.onSurfaceTertiary, fontFamily: fonts.body, fontSize: 11, lineHeight: 16 },
  resetBtn: {
    marginTop: spacing.xxl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.md,
  },
  resetText: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13 },
});
