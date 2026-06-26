import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, spacing, radius, images } from "@/src/lib/theme";
import { api, HabitRecord, storage } from "@/src/lib/api";

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<HabitRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const uid = await storage.getUserId();
    if (!uid) {
      router.replace("/");
      return;
    }
    try {
      const rec = await api.getHabit(uid);
      setData(rec);
    } catch {
      await storage.clearUser();
      router.replace("/");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <View style={styles.loading} testID="dashboard-loading">
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }
  if (!data) return null;

  const { plan, progress, answers } = data;

  // current day = 1 + completed-day count, capped at 7
  const completedDays = Object.entries(progress)
    .filter(([_, p]) => p.submitted)
    .map(([k]) => parseInt(k.replace("day", ""), 10));
  const currentDay = Math.min(7, (completedDays.length || 0) + 1);

  const tasksDone = Object.values(progress).reduce(
    (n, p) => n + (p.completed?.length ?? 0),
    0
  );
  const totalTasks = plan.days.reduce((n, d) => n + d.tasks.length, 0);
  const completionPct = Math.round((tasksDone / totalTasks) * 100);
  const streak = completedDays.length;

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.brand}
          />
        }
        testID="dashboard-scroll"
      >
        <SafeAreaView edges={["top"]} style={{ backgroundColor: "transparent" }}>
          <View style={styles.heroWrap}>
            <Image source={images.heroFoilBg} style={StyleSheet.absoluteFill} contentFit="cover" />
            <LinearGradient
              colors={["rgba(15,16,17,0.2)", "rgba(15,16,17,0.85)", colors.surface]}
              locations={[0, 0.7, 1]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.heroContent}>
              <Text style={styles.greeting}>Welcome back, {answers.name}</Text>
              <Text style={styles.heroEmoji}>{plan.emoji}</Text>
              <Text style={styles.identityLabel}>YOU ARE BECOMING</Text>
              <Text style={styles.identityValue}>{plan.identity}</Text>
              <Text style={styles.heroHabit}>{answers.habit}</Text>
            </View>
          </View>
        </SafeAreaView>

        <View style={styles.bodyPad}>
          {/* Stats grid */}
          <View style={styles.statsGrid}>
            <Stat label="Day" value={`${currentDay}/7`} icon="calendar-outline" />
            <Stat label="Streak" value={`${streak}`} icon="flame-outline" />
            <Stat label="Done" value={`${tasksDone}`} icon="checkmark-done-outline" />
            <Stat label="Rate" value={`${completionPct}%`} icon="trending-up-outline" />
          </View>

          {/* Skyline */}
          <View style={styles.card}>
            <Text style={styles.cardEyebrow}>7-DAY SKYLINE</Text>
            <View style={styles.skyline}>
              {plan.days.map((d) => {
                const p = progress[`day${d.day}`];
                const ratio = p ? (p.completed.length / Math.max(1, d.tasks.length)) : 0;
                const barH = 12 + ratio * 70;
                const active = d.day === currentDay;
                return (
                  <View key={d.day} style={styles.skyCol}>
                    <View
                      style={[
                        styles.skyBar,
                        {
                          height: barH,
                          backgroundColor: ratio > 0 ? colors.brand : colors.surfaceTertiary,
                          opacity: ratio > 0 ? 0.4 + ratio * 0.6 : 1,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.skyLabel,
                        active && { color: colors.brand, fontWeight: "500" },
                      ]}
                    >
                      D{d.day}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Principle */}
          <View style={styles.card}>
            <Text style={styles.cardEyebrow}>KEY PRINCIPLE</Text>
            <Text style={styles.principle}>“{plan.key_principle}”</Text>
          </View>

          {/* Roadmap */}
          <Text style={styles.sectionTitle}>The 7-day roadmap</Text>
          <View style={{ gap: spacing.md }}>
            {plan.days.map((d) => {
              const p = progress[`day${d.day}`];
              const done = p?.submitted;
              const active = d.day === currentDay;
              return (
                <View
                  key={d.day}
                  style={[
                    styles.dayRow,
                    active && { borderColor: colors.brand, backgroundColor: colors.brandDeep },
                  ]}
                  testID={`roadmap-day-${d.day}`}
                >
                  <View style={styles.dayNum}>
                    <Text style={styles.dayNumText}>{d.day}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dayTheme}>{d.theme}</Text>
                    <Text style={styles.dayFocus} numberOfLines={1}>
                      {d.focus}
                    </Text>
                  </View>
                  {done ? (
                    <Ionicons name="checkmark-circle" size={22} color={colors.brand} />
                  ) : active ? (
                    <View style={styles.activePill}>
                      <Text style={styles.activePillText}>TODAY</Text>
                    </View>
                  ) : (
                    <Ionicons name="lock-closed-outline" size={18} color={colors.onSurfaceTertiary} />
                  )}
                </View>
              );
            })}
          </View>

          <Pressable
            onPress={async () => {
              await storage.setCurrentDay(currentDay);
              router.push("/(tabs)/today");
            }}
            style={styles.continueCta}
            testID="dashboard-continue-button"
          >
            <Text style={styles.continueText}>
              {streak === 0 ? "Begin Day 1" : `Continue to Day ${currentDay}`}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={colors.onBrand} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: any }) {
  return (
    <View style={styles.stat} testID={`stat-${label.toLowerCase()}`}>
      <Ionicons name={icon} size={16} color={colors.brand} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  scroll: { paddingBottom: 120 },
  heroWrap: {
    height: 320,
    margin: spacing.lg,
    borderRadius: radius.lg,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  heroContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  greeting: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 13,
    letterSpacing: 0.5,
  },
  heroEmoji: { fontSize: 38, marginTop: spacing.sm },
  identityLabel: {
    color: colors.brand,
    fontSize: 10,
    letterSpacing: 2.4,
    fontFamily: fonts.body,
    marginTop: spacing.md,
  },
  identityValue: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "500",
    marginTop: 4,
  },
  heroHabit: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 13,
    marginTop: spacing.sm,
  },
  bodyPad: { paddingHorizontal: spacing.lg },
  statsGrid: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "flex-start",
    gap: 4,
  },
  statValue: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 22,
    fontWeight: "500",
  },
  statLabel: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  cardEyebrow: {
    color: colors.onSurfaceTertiary,
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: fonts.body,
    marginBottom: spacing.md,
  },
  skyline: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", height: 100 },
  skyCol: { flex: 1, alignItems: "center", gap: 6 },
  skyBar: { width: 14, borderRadius: 4 },
  skyLabel: { color: colors.onSurfaceTertiary, fontFamily: fonts.body, fontSize: 10 },
  principle: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 18, lineHeight: 26 },
  sectionTitle: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 22,
    marginBottom: spacing.md,
    fontWeight: "500",
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dayNum: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  dayNumText: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 16, fontWeight: "500" },
  dayTheme: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 14 },
  dayFocus: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  activePill: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  activePillText: { color: colors.onBrand, fontFamily: fonts.body, fontSize: 10, letterSpacing: 1, fontWeight: "500" },
  continueCta: {
    marginTop: spacing.xl,
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  continueText: { color: colors.onBrand, fontFamily: fonts.body, fontSize: 15, fontWeight: "500" },
});
