import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Pressable } from "react-native";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { colors, fonts, spacing, radius, images } from "@/src/lib/theme";
import { api, storage } from "@/src/lib/api";

const STEPS = [
  "Analyzing your goal…",
  "Designing your 7-day roadmap…",
  "Crafting daily micro-tasks…",
  "Personalizing the coach voice…",
  "Locking in your identity shift…",
];

export default function Generating() {
  const params = useLocalSearchParams<{
    name: string;
    habit: string;
    why: string;
    level: string;
    time: string;
    obstacle: string;
  }>();
  const router = useRouter();
  const [stepIdx, setStepIdx] = useState(0);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const interval = setInterval(() => {
      setStepIdx((i) => (i + 1) % STEPS.length);
    }, 1500);

    (async () => {
      try {
        const res = await api.generatePlan({
          name: String(params.name ?? ""),
          habit: String(params.habit ?? ""),
          why: String(params.why ?? ""),
          level: String(params.level ?? ""),
          time: String(params.time ?? ""),
          obstacle: String(params.obstacle ?? ""),
        });
        await storage.setUserId(res.user_id);
        await storage.setCurrentDay(1);
        if (alive) router.replace("/(tabs)/dashboard");
      } catch (e: any) {
        if (alive) setErrMsg(e?.message ?? "Plan generation failed");
      } finally {
        clearInterval(interval);
      }
    })();
    return () => {
      alive = false;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.container} testID="generating-screen">
      <Image source={images.meditationBg} style={StyleSheet.absoluteFill} contentFit="cover" />
      <BlurView intensity={70} tint="dark" style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={["rgba(15,16,17,0.3)", colors.surface]}
        locations={[0, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.center}>
        <View style={styles.ringWrap}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
        <Text style={styles.title}>Forging your plan</Text>
        <Text style={styles.subtitle}>Claude is designing 7 days made just for you.</Text>

        <View style={styles.stepsBox}>
          {STEPS.map((s, i) => {
            const done = i < stepIdx;
            const active = i === stepIdx;
            return (
              <View key={s} style={styles.stepRow}>
                <Ionicons
                  name={done ? "checkmark-circle" : active ? "ellipse" : "ellipse-outline"}
                  size={16}
                  color={done || active ? colors.brand : colors.onSurfaceTertiary}
                />
                <Text
                  style={[
                    styles.stepText,
                    (done || active) && { color: colors.onSurface },
                  ]}
                >
                  {s}
                </Text>
              </View>
            );
          })}
        </View>

        {errMsg && (
          <View style={styles.errorBox} testID="generating-error">
            <Text style={styles.errorText}>{errMsg}</Text>
            <Pressable
              onPress={() => router.replace("/quiz")}
              style={styles.retryBtn}
              testID="generating-retry-button"
            >
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.surface },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  ringWrap: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(20,217,118,0.07)",
    marginBottom: spacing.xl,
  },
  title: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 30,
    fontWeight: "500",
  },
  subtitle: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 14,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  stepsBox: {
    marginTop: spacing.xxl,
    gap: spacing.md,
    width: "100%",
  },
  stepRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  stepText: { color: colors.onSurfaceTertiary, fontFamily: fonts.body, fontSize: 14 },
  errorBox: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: "rgba(255,77,77,0.1)",
    borderWidth: 1,
    borderColor: colors.error,
    alignItems: "center",
  },
  errorText: { color: colors.onSurface, fontFamily: fonts.body, fontSize: 14, textAlign: "center" },
  retryBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  retryText: { color: colors.onBrand, fontFamily: fonts.body, fontWeight: "500" },
});
