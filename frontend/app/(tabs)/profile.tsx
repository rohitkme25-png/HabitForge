import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, radius } from "@/src/lib/theme";
import { api, HabitRecord, storage } from "@/src/lib/api";

type QA = {
  id: string;
  qLabel: string;
  question: string;
  answer: string;
};

export default function Profile() {
  const router = useRouter();
  const [data, setData] = useState<HabitRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [showAbout, setShowAbout] = useState(false);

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

  const responses = useMemo<QA[]>(() => {
    if (!data) return [];
    const a = data.answers;
    return [
      { id: "qstn-001", qLabel: "Your name", question: "What should we call you?", answer: a.name },
      { id: "qstn-002", qLabel: "Habit", question: "Which habit are you building?", answer: a.habit },
      { id: "qstn-003", qLabel: "Motivation", question: "Why does this matter to you?", answer: a.why },
      { id: "qstn-004", qLabel: "Consistency", question: "How consistent are you today?", answer: a.level },
      { id: "qstn-005", qLabel: "Time", question: "How much time can you give daily?", answer: a.time },
      { id: "qstn-006", qLabel: "Obstacle", question: "What's your biggest obstacle?", answer: a.obstacle },
    ];
  }, [data]);

  const filtered = responses.filter(
    (r) =>
      !query ||
      r.id.toLowerCase().includes(query.toLowerCase()) ||
      r.answer.toLowerCase().includes(query.toLowerCase()) ||
      r.question.toLowerCase().includes(query.toLowerCase())
  );

  const reset = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    const uid = await storage.getUserId();
    if (uid) await api.resetHabit(uid).catch(() => {});
    await storage.clearUser();
    router.replace("/");
  };

  const retake = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const uid = await storage.getUserId();
    if (uid) await api.resetHabit(uid).catch(() => {});
    await storage.clearUser();
    router.replace("/quiz");
  };

  if (loading || !data) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const initial = (data.answers.name || "U").trim().charAt(0).toUpperCase();
  const submittedDays = Object.values(data.progress).filter((p) => p.submitted).length;
  const doneTasks = Object.values(data.progress).reduce(
    (n, p) => n + (p.completed?.length ?? 0),
    0
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="profile-screen">
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Avatar header */}
        <View style={styles.headerCard}>
          <LinearGradient
            colors={[colors.brand, colors.brandSoft, colors.brandDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatarBig}
          >
            <Text style={styles.avatarLetter}>{initial}</Text>
          </LinearGradient>
          <Text style={styles.name}>{data.answers.name}</Text>
          <Text style={styles.identity}>{data.plan.identity}</Text>
          <View style={styles.miniStatsRow}>
            <MiniStat label="STREAK" value={`${submittedDays}d`} />
            <View style={styles.miniDivider} />
            <MiniStat label="TASKS" value={`${doneTasks}`} />
            <View style={styles.miniDivider} />
            <MiniStat label="EMOJI" value={data.plan.emoji} />
          </View>
        </View>

        {/* Quiz responses section */}
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Quiz Responses</Text>
            <Pressable
              onPress={retake}
              style={styles.plusBtn}
              testID="retake-quiz-button"
              hitSlop={8}
            >
              <Ionicons name="add" size={20} color={colors.onSurface} />
            </Pressable>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={colors.onSurfaceTertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search"
              placeholderTextColor={colors.onSurfaceTertiary}
              style={styles.searchInput}
              testID="responses-search"
            />
          </View>

          <View style={styles.list}>
            {filtered.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyText}>No matches.</Text>
              </View>
            ) : (
              filtered.map((r) => (
                <Pressable key={r.id} style={styles.row} testID={`response-${r.id}`}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowStatus}>ANSWERED</Text>
                    <Text style={styles.rowId}>{r.id}</Text>
                    <Text style={styles.rowAnswer} numberOfLines={2}>
                      {r.answer}
                    </Text>
                    <Text style={styles.rowQuestion} numberOfLines={1}>
                      {r.question}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceTertiary} />
                </Pressable>
              ))
            )}
          </View>
        </View>

        {/* Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Settings</Text>
          <View style={styles.settingsList}>
            <SettingRow
              icon="refresh-outline"
              label="Re-take quiz"
              hint="Rebuild a new 7-day plan"
              onPress={retake}
              testID="setting-retake"
            />
            <SettingRow
              icon="information-circle-outline"
              label="About HabitForge"
              hint={showAbout ? "AI-powered 7-day habit coach by Claude Sonnet 4.6. Built with Expo + React Native. Made with care." : "AI-powered 7-day habit coach"}
              onPress={() => setShowAbout((s) => !s)}
              testID="setting-about"
            />
            <SettingRow
              icon="log-out-outline"
              label="Reset journey"
              hint="Clear all data and start fresh"
              danger
              onPress={reset}
              testID="setting-reset"
            />
          </View>
        </View>

        <Text style={styles.version}>HabitForge · v1.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniStat}>
      <Text style={styles.miniStatValue}>{value}</Text>
      <Text style={styles.miniStatLabel}>{label}</Text>
    </View>
  );
}

function SettingRow({
  icon,
  label,
  hint,
  danger,
  onPress,
  testID,
}: {
  icon: any;
  label: string;
  hint?: string;
  danger?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  return (
    <Pressable onPress={onPress} style={styles.settingRow} testID={testID}>
      <View style={[styles.settingIcon, danger && { backgroundColor: "rgba(255,77,77,0.12)" }]}>
        <Ionicons name={icon} size={18} color={danger ? colors.error : colors.brand} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.settingLabel, danger && { color: colors.error }]}>{label}</Text>
        {hint && <Text style={styles.settingHint}>{hint}</Text>}
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  scroll: { paddingBottom: 140 },
  headerCard: {
    alignItems: "center",
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  avatarBig: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.md,
  },
  avatarLetter: {
    color: colors.onBrand,
    fontFamily: fonts.display,
    fontSize: 44,
    fontWeight: "500",
  },
  name: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 28, fontWeight: "500" },
  identity: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13, marginTop: 4 },
  miniStatsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniStat: { alignItems: "center", minWidth: 60 },
  miniStatValue: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 18, fontWeight: "500" },
  miniStatLabel: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 10, letterSpacing: 1.4, marginTop: 2 },
  miniDivider: { width: 1, height: 24, backgroundColor: colors.border },
  section: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitle: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 24, fontWeight: "500" },
  plusBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  searchInput: { flex: 1, color: colors.onSurface, fontFamily: fonts.body, fontSize: 14, paddingVertical: 0 },
  list: { borderRadius: radius.lg, overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowStatus: {
    color: colors.brand,
    fontFamily: fonts.body,
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: "500",
  },
  rowId: {
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 15,
    fontWeight: "500",
    marginTop: 2,
  },
  rowAnswer: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  rowQuestion: {
    color: colors.onSurfaceTertiary,
    fontFamily: fonts.body,
    fontSize: 11,
    marginTop: 4,
  },
  empty: { padding: spacing.xl, alignItems: "center", backgroundColor: colors.surfaceSecondary },
  emptyText: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13 },
  settingsList: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  settingIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(20,217,118,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  settingLabel: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 15, fontWeight: "500" },
  settingHint: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  version: {
    color: colors.onSurfaceTertiary,
    fontFamily: fonts.body,
    fontSize: 11,
    textAlign: "center",
    marginTop: spacing.xl,
  },
});
