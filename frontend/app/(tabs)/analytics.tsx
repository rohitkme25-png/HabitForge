import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Dimensions,
  TextInput,
} from "react-native";
import Svg, { Path, Polyline, Circle, G, Rect, Defs, LinearGradient, Stop } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, spacing, radius } from "@/src/lib/theme";
import { api, HabitRecord, storage } from "@/src/lib/api";
import Ring from "@/src/components/Ring";

const SCREEN_W = Dimensions.get("window").width;
const CHART_W = SCREEN_W - spacing.lg * 2 - spacing.lg * 2; // inside a padded card

export default function Analytics() {
  const router = useRouter();
  const [data, setData] = useState<HabitRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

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

  const computed = useMemo(() => {
    if (!data) return null;
    const { plan, progress } = data;
    const daysSubmitted = Object.values(progress).filter((p) => p.submitted).length;
    const doneTasks = Object.values(progress).reduce(
      (n, p) => n + (p.completed?.length ?? 0),
      0
    );
    const totalTasks = plan.days.reduce((n, d) => n + d.tasks.length, 0);
    const completionPct = totalTasks > 0 ? doneTasks / totalTasks : 0;

    // Daily completion ratios for 7-day bar chart
    const dayRatios = plan.days.map((d) => {
      const p = progress[`day${d.day}`];
      return p ? p.completed.length / Math.max(1, d.tasks.length) : 0;
    });

    // Perfect days (100%)
    const perfectDays = dayRatios.filter((r) => r >= 1).length;

    // Task type breakdown
    const typeCount: Record<string, number> = { action: 0, reflection: 0, prep: 0 };
    plan.days.forEach((d, idx) => {
      const p = progress[`day${d.day}`];
      const completed = p?.completed ?? [];
      completed.forEach((cIdx) => {
        const t = d.tasks[cIdx];
        if (!t) return;
        const k = (t.type || "action").toLowerCase();
        typeCount[k] = (typeCount[k] || 0) + 1;
      });
    });

    return {
      daysSubmitted,
      doneTasks,
      totalTasks,
      completionPct,
      dayRatios,
      perfectDays,
      typeCount,
      streak: daysSubmitted,
    };
  }, [data]);

  if (loading || !data || !computed) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.brand} />
      </View>
    );
  }

  const checkinHistory = data.plan.days
    .map((d) => {
      const p = data.progress[`day${d.day}`];
      if (!p?.submitted) return null;
      const ratio = p.completed.length / Math.max(1, d.tasks.length);
      const date = new Date(p.date);
      const dateStr = `${date.getDate()} ${date.toLocaleString("en", { month: "short" })} ${date.getFullYear()}`;
      const timeStr = date.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hour12: false });
      return {
        day: d.day,
        theme: d.theme,
        score: Math.round(ratio * 100),
        when: `${dateStr} at ${timeStr}`,
        ratio,
      };
    })
    .filter(Boolean) as { day: number; theme: string; score: number; when: string; ratio: number }[];

  const filteredHistory = checkinHistory.filter((h) =>
    !query || h.theme.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]} testID="analytics-screen">
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>HABIT ANALYTICS</Text>
            <Text style={styles.title}>Your journey</Text>
            <Text style={styles.subtitle}>{data.answers.habit}</Text>
          </View>
          <Pressable onPress={reset} style={styles.resetIconBtn} testID="reset-button" hitSlop={8}>
            <Ionicons name="refresh-outline" size={18} color={colors.onSurfaceSecondary} />
          </Pressable>
        </View>

        {/* Completion ring + KPIs */}
        <View style={styles.card} testID="overview-card">
          <Text style={styles.cardEyebrow}>OVERVIEW</Text>
          <View style={styles.overviewRow}>
            <Ring size={120} progress={computed.completionPct} thickness={12} sublabel="COMPLETE" />
            <View style={{ flex: 1, gap: spacing.sm }}>
              <Kpi label="LONGEST STREAK" value={`${computed.streak} d`} accent />
              <Kpi label="CURRENT STREAK" value={`${computed.streak} d`} />
              <Kpi label="PERFECT DAYS" value={`${computed.perfectDays}`} />
              <Kpi label="TASKS DONE" value={`${computed.doneTasks}/${computed.totalTasks}`} />
            </View>
          </View>
        </View>

        {/* Bar chart - daily completion ratios */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>DAILY COMPLETION · 7 DAYS</Text>
          <BarChart values={computed.dayRatios} />
        </View>

        {/* Pie - task type breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>TASK TYPE BREAKDOWN</Text>
          <DonutChart counts={computed.typeCount} />
        </View>

        {/* Line - cumulative tasks over days */}
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>MOMENTUM · CUMULATIVE TASKS</Text>
          <LineChart values={cumulative(computed.dayRatios.map((r, i) => Math.round(r * data.plan.days[i].tasks.length)))} />
        </View>

        {/* Check-in history */}
        <View style={[styles.card, { paddingBottom: spacing.sm }]}>
          <View style={styles.historyHeader}>
            <Text style={styles.cardEyebrow}>CHECK-IN HISTORY</Text>
            <Text style={styles.historyCount}>{checkinHistory.length} entries</Text>
          </View>

          <View style={styles.searchBox}>
            <Ionicons name="search" size={14} color={colors.onSurfaceTertiary} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search by theme"
              placeholderTextColor={colors.onSurfaceTertiary}
              style={styles.searchInput}
              testID="history-search"
            />
          </View>

          {filteredHistory.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="calendar-outline" size={24} color={colors.onSurfaceTertiary} />
              <Text style={styles.emptyText}>
                {checkinHistory.length === 0 ? "Submit your first check-in to see it here." : "No matches."}
              </Text>
            </View>
          ) : (
            filteredHistory.map((h) => (
              <View key={h.day} style={styles.histRow} testID={`history-day-${h.day}`}>
                <View style={styles.histThumb}>
                  <MiniRing size={40} progress={h.ratio} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.histScore}>{h.score}.00</Text>
                  <Text style={styles.histTitle}>Day {h.day} · {h.theme}</Text>
                  <Text style={styles.histTime}>{h.when}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.onSurfaceTertiary} />
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function cumulative(arr: number[]): number[] {
  let s = 0;
  return arr.map((v) => (s += v));
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={styles.kpi}>
      <Text style={[styles.kpiLabel, accent && { color: colors.brand }]}>{label}</Text>
      <Text style={styles.kpiValue}>{value}</Text>
    </View>
  );
}

function MiniRing({ size, progress }: { size: number; progress: number }) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * Math.max(0, Math.min(1, progress));
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceTertiary} strokeWidth={stroke} fill="none" />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={colors.brand}
        strokeWidth={stroke}
        fill="none"
        strokeDasharray={`${dash} ${c - dash}`}
        strokeDashoffset={c / 4}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

function BarChart({ values }: { values: number[] }) {
  const w = CHART_W;
  const h = 160;
  const padX = 18;
  const padTop = 10;
  const padBottom = 26;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBottom;
  const barW = innerW / values.length - 8;

  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.brand} stopOpacity={1} />
          <Stop offset="1" stopColor={colors.brandSoft} stopOpacity={0.6} />
        </LinearGradient>
      </Defs>
      {/* baseline */}
      <Rect x={padX} y={h - padBottom} width={innerW} height={1} fill={colors.border} />
      {values.map((v, i) => {
        const barH = Math.max(4, v * innerH);
        const x = padX + i * (innerW / values.length) + 4;
        const y = h - padBottom - barH;
        return (
          <G key={i}>
            <Rect
              x={x}
              y={y}
              width={barW}
              height={barH}
              rx={4}
              fill={v > 0 ? "url(#barGrad)" : colors.surfaceTertiary}
            />
          </G>
        );
      })}
      {/* day labels via overlay below — intentionally omitted to keep SVG clean */}
    </Svg>
  );
}

function DonutChart({ counts }: { counts: Record<string, number> }) {
  const w = CHART_W;
  const h = 180;
  const cx = w / 2;
  const cy = h / 2;
  const r = 60;
  const stroke = 22;
  const colorsMap: Record<string, string> = {
    action: colors.brand,
    reflection: "#FFB347",
    prep: "#5DF5A0",
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  if (total === 0) {
    return (
      <View style={{ alignItems: "center", paddingVertical: spacing.xl }}>
        <MiniRing size={80} progress={0} />
        <Text style={[styles.kpiLabel, { marginTop: spacing.md }]}>No tasks yet</Text>
      </View>
    );
  }

  let acc = 0;
  const c = 2 * Math.PI * r;
  const segments = Object.entries(counts)
    .filter(([_, v]) => v > 0)
    .map(([k, v]) => {
      const frac = v / total;
      const len = frac * c;
      const offset = -acc * c + c / 4; // start at top
      acc += frac;
      return { key: k, color: colorsMap[k] || colors.brand, len, offset, value: v, frac };
    });

  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={w} height={h}>
        <Circle cx={cx} cy={cy} r={r} stroke={colors.surfaceTertiary} strokeWidth={stroke} fill="none" />
        {segments.map((s) => (
          <Circle
            key={s.key}
            cx={cx}
            cy={cy}
            r={r}
            stroke={s.color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${s.len} ${c - s.len}`}
            strokeDashoffset={s.offset}
            strokeLinecap="butt"
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        ))}
      </Svg>
      <View style={styles.legendRow}>
        {Object.entries(counts).map(([k, v]) => (
          <View key={k} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: colorsMap[k] || colors.brand }]} />
            <Text style={styles.legendText}>
              {k} · <Text style={{ color: colors.onSurface }}>{v}</Text>
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function LineChart({ values }: { values: number[] }) {
  const w = CHART_W;
  const h = 160;
  const padX = 18;
  const padTop = 10;
  const padBottom = 18;
  const innerW = w - padX * 2;
  const innerH = h - padTop - padBottom;
  const maxV = Math.max(1, ...values);
  const stepX = innerW / Math.max(1, values.length - 1);

  const points = values.map((v, i) => {
    const x = padX + i * stepX;
    const y = padTop + (1 - v / maxV) * innerH;
    return { x, y };
  });

  const pointsStr = points.map((p) => `${p.x},${p.y}`).join(" ");
  // build area as: M startX baseline → L for each point → L lastX baseline → Z
  const areaD = points.length
    ? `M ${padX} ${h - padBottom} ` +
      points.map((p) => `L ${p.x} ${p.y}`).join(" ") +
      ` L ${points[points.length - 1].x} ${h - padBottom} Z`
    : "";

  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.brand} stopOpacity={0.35} />
          <Stop offset="1" stopColor={colors.brand} stopOpacity={0.0} />
        </LinearGradient>
      </Defs>
      <Path d={areaD} fill="url(#lineGrad)" />
      <Polyline
        points={pointsStr}
        fill="none"
        stroke={colors.brand}
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill={colors.brand} stroke={colors.surface} strokeWidth={1.5} />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  loading: { flex: 1, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
  scroll: { padding: spacing.lg, paddingBottom: 140 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: spacing.lg,
  },
  eyebrow: { color: colors.brand, fontSize: 11, letterSpacing: 2.2, fontFamily: fonts.body },
  title: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 32, fontWeight: "500", marginTop: 4 },
  subtitle: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 14, marginTop: 4 },
  resetIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  cardEyebrow: {
    color: colors.onSurfaceTertiary,
    fontSize: 10,
    letterSpacing: 2,
    fontFamily: fonts.body,
    marginBottom: spacing.md,
  },
  overviewRow: { flexDirection: "row", alignItems: "center", gap: spacing.lg },
  kpi: { gap: 2 },
  kpiLabel: {
    color: colors.onSurfaceTertiary,
    fontSize: 10,
    letterSpacing: 1.6,
    fontFamily: fonts.body,
  },
  kpiValue: { color: colors.onSurface, fontFamily: fonts.display, fontSize: 18, fontWeight: "500" },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.sm, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  historyHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  historyCount: { color: colors.onSurfaceTertiary, fontSize: 11, fontFamily: fonts.body },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    marginBottom: spacing.md,
  },
  searchInput: { flex: 1, color: colors.onSurface, fontFamily: fonts.body, fontSize: 13, paddingVertical: 0 },
  histRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  histThumb: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  histScore: { color: colors.brand, fontFamily: fonts.display, fontSize: 15, fontWeight: "500" },
  histTitle: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 14, marginTop: 2 },
  histTime: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 12, marginTop: 2 },
  empty: { alignItems: "center", padding: spacing.lg, gap: spacing.sm },
  emptyText: { color: colors.onSurfaceSecondary, fontFamily: fonts.body, fontSize: 13, textAlign: "center" },
});
