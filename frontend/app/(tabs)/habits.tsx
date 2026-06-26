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
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";

import { colors, fonts, spacing, radius } from "@/src/lib/theme";
import { api, HabitRecord, storage } from "@/src/lib/api";

type LibraryHabit = {
  id: string;
  title: string;
  desc: string;
  category: "FITNESS" | "MINDFULNESS" | "LEARNING" | "WELLNESS" | "PRODUCTIVITY";
  image: string;
};

const LIBRARY: LibraryHabit[] = [
  {
    id: "workout",
    title: "Daily Workout",
    desc: "Perform a 30-minute workout at the gym, 7 days a week.",
    category: "FITNESS",
    image:
      "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&q=80",
  },
  {
    id: "meditate",
    title: "Regular Meditation",
    desc: "Meditate for 30 minutes every day, aiming to reduce stress.",
    category: "MINDFULNESS",
    image:
      "https://images.unsplash.com/photo-1545389336-cf090694435e?w=400&q=80",
  },
  {
    id: "journal",
    title: "Daily Gratitude Journaling",
    desc: "Reflect on the things you're grateful for each day in a dedicated journal.",
    category: "MINDFULNESS",
    image:
      "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=400&q=80",
  },
  {
    id: "learn",
    title: "Learn a New Skill",
    desc: "Spend 2 hours learning a new programming skill or language.",
    category: "LEARNING",
    image:
      "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=400&q=80",
  },
  {
    id: "water",
    title: "Regular Water Intake",
    desc: "Drink at least 2 liters of water every day.",
    category: "WELLNESS",
    image:
      "https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=400&q=80",
  },
  {
    id: "read",
    title: "Read 10 Pages",
    desc: "Read at least 10 pages of a non-fiction book each morning.",
    category: "LEARNING",
    image:
      "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&q=80",
  },
  {
    id: "deepwork",
    title: "Deep Work Block",
    desc: "Schedule one 90-minute distraction-free focus block daily.",
    category: "PRODUCTIVITY",
    image:
      "https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=400&q=80",
  },
];

const STATUS_FILTERS = ["All", "Active", "In progress", "Complete", "On hold"] as const;
type Filter = typeof STATUS_FILTERS[number];

export default function Habits() {
  const router = useRouter();
  const [record, setRecord] = useState<HabitRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");

  const load = useCallback(async () => {
    const uid = await storage.getUserId();
    if (!uid) {
      router.replace("/");
      return;
    }
    try {
      setRecord(await api.getHabit(uid));
    } catch {
      await storage.clearUser();
      router.replace("/");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Derive user's current habit status
  const userStatus = useMemo<{ label: Filter; color: string }>(() => {
    if (!record) return { label: "Active", color: colors.brand };
    const submittedDays = Object.values(record.progress).filter((p) => p.submitted).length;
    if (submittedDays >= 7) return { label: "Complete", color: colors.brand };
    if (submittedDays >= 1) return { label: "In progress", color: colors.brand };
    return { label: "Active", color: colors.brand };
  }, [record]);

  // For library, assign a status based on category for visual variety
  const libraryStatus: Record<LibraryHabit["category"], Filter> = {
    FITNESS: "Active",
    MINDFULNESS: "On hold",
    LEARNING: "Active",
    WELLNESS: "In progress",
    PRODUCTIVITY: "Active",
  };

  const filtered = LIBRARY.filter((h) => {
    if (query && !`${h.title} ${h.desc}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter !== "All" && libraryStatus[h.category] !== filter) return false;
    return true;
  });

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="habits-screen">
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} stickyHeaderIndices={[0]}>
        {/* Sticky header with title + search + filter chips */}
        <View style={styles.stickyHeader}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Habits</Text>
            <Pressable
              onPress={() => router.push("/quiz")}
              style={styles.plusBtn}
              testID="habits-add-button"
              hitSlop={8}
            >
              <Ionicons name="add" size={22} color={colors.onBrand} />
            </Pressable>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={colors.onSurfaceTertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search habits"
              placeholderTextColor={colors.onSurfaceTertiary}
              style={styles.searchInput}
              testID="habits-search-input"
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
            style={styles.chipsScroll}
          >
            {STATUS_FILTERS.map((f) => {
              const active = f === filter;
              return (
                <Pressable
                  key={f}
                  onPress={() => setFilter(f)}
                  style={[styles.chip, active && styles.chipActive]}
                  testID={`filter-${f}`}
                >
                  <Text style={[styles.chipText, active && { color: colors.onBrand }]}>{f}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* User's current habit pinned on top */}
        {record && (
          <View style={styles.section}>
            <Text style={styles.sectionEyebrow}>YOUR JOURNEY</Text>
            <Pressable
              style={styles.currentCard}
              onPress={() => router.push("/(tabs)/today")}
              testID="current-habit-card"
            >
              <View style={styles.currentEmojiBox}>
                <Text style={styles.currentEmoji}>{record.plan.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statusPill, { color: userStatus.color }]}>
                  {userStatus.label.toUpperCase()}
                </Text>
                <Text style={styles.cardTitle} numberOfLines={1}>{record.answers.habit}</Text>
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {record.plan.identity} · {record.plan.week_goal}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.onSurfaceTertiary} />
            </Pressable>
          </View>
        )}

        {/* Library */}
        <View style={styles.section}>
          <Text style={styles.sectionEyebrow}>HABIT LIBRARY</Text>
          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="leaf-outline" size={28} color={colors.onSurfaceTertiary} />
              <Text style={styles.emptyText}>No habits match your filters.</Text>
            </View>
          ) : (
            filtered.map((h) => {
              const status = libraryStatus[h.category];
              return (
                <Pressable
                  key={h.id}
                  style={styles.libCard}
                  onPress={() => router.push("/quiz")}
                  testID={`library-${h.id}`}
                >
                  <Image source={h.image} style={styles.libImg} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.statusPill, { color: colors.brand }]}>
                      {status.toUpperCase()}
                    </Text>
                    <Text style={styles.cardTitle} numberOfLines={1}>{h.title}</Text>
                    <Text style={styles.cardDesc} numberOfLines={2}>{h.desc}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceTertiary} />
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  scroll: { paddingBottom: 140 },
  stickyHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  title: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 32, fontWeight: "500" },
  plusBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand,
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
  },
  searchInput: { flex: 1, color: colors.onSurface, fontFamily: fonts.body, fontSize: 14, paddingVertical: 0 },
  chipsScroll: { marginTop: spacing.md, height: 36 },
  chipsRow: { gap: spacing.sm, paddingRight: spacing.lg },
  chip: {
    flexShrink: 0,
    height: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13 },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  sectionEyebrow: {
    color: colors.onSurfaceTertiary,
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: fonts.body,
    marginBottom: spacing.md,
  },
  currentCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.brandDeep,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.brand,
    marginBottom: spacing.sm,
  },
  currentEmojiBox: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  currentEmoji: { fontSize: 28 },
  libCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  libImg: { width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surfaceTertiary },
  statusPill: {
    fontSize: 10,
    letterSpacing: 1.6,
    fontFamily: fonts.body,
    fontWeight: "500",
    marginBottom: 2,
  },
  cardTitle: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 15, fontWeight: "500" },
  cardDesc: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 12, marginTop: 2, lineHeight: 17 },
  empty: { alignItems: "center", padding: spacing.xl, gap: spacing.sm },
  emptyText: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13 },
});
