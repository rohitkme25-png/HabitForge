import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, radius, images } from "@/src/lib/theme";
import { storage, api } from "@/src/lib/api";

const { height: SCREEN_H } = Dimensions.get("window");

export default function Index() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      const uid = await storage.getUserId();
      if (!uid) {
        if (alive) setChecking(false);
        return;
      }
      try {
        await api.getHabit(uid);
        if (alive) router.replace("/(tabs)/dashboard");
      } catch {
        await storage.clearUser();
        if (alive) setChecking(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [router]);

  if (checking) {
    return (
      <View style={styles.splash} testID="splash-screen">
        <Text style={styles.brandMark}>H</Text>
        <Text style={styles.brand}>HabitForge</Text>
        <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="onboarding-screen">
      <Image
        source={images.onboardingBg}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={300}
      />
      <LinearGradient
        colors={["rgba(15,16,17,0.1)", "rgba(15,16,17,0.7)", colors.surface]}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <View style={styles.topRow}>
          <View style={styles.logoDot}>
            <Text style={styles.logoLetter}>H</Text>
          </View>
          <Text style={styles.logoText}>HabitForge</Text>
        </View>

        <View style={styles.bottomBlock}>
          <Text style={styles.eyebrow}>AI · 7-DAY HABIT COACH</Text>
          <Text style={styles.headline}>
            Forge the{"\n"}identity you{"\n"}deserve.
          </Text>
          <Text style={styles.subtitle}>
            Tell us your goal. Claude builds your personal roadmap, holds you
            accountable, and celebrates every win.
          </Text>

          <View style={styles.featureRow}>
            <Feature icon="sparkles-outline" label="AI plans" />
            <Feature icon="flash-outline" label="Micro tasks" />
            <Feature icon="trophy-outline" label="Badges" />
          </View>

          <Pressable
            testID="start-journey-button"
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              router.push("/quiz");
            }}
          >
            <Text style={styles.ctaText}>Start your journey</Text>
            <Ionicons name="arrow-forward" size={20} color={colors.onBrand} />
          </Pressable>

          <Text style={styles.footnote}>Takes 60 seconds · No signup</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Feature({ icon, label }: { icon: any; label: string }) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={16} color={colors.brand} />
      </View>
      <Text style={styles.featureLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMark: {
    fontFamily: fonts.display,
    color: colors.brand,
    fontSize: 64,
    fontWeight: "500",
  },
  brand: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 24,
    marginTop: spacing.sm,
    letterSpacing: 1,
  },
  container: { flex: 1, backgroundColor: colors.surface },
  safe: { flex: 1, justifyContent: "space-between", paddingHorizontal: spacing.xl },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  logoDot: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
  },
  logoLetter: {
    color: colors.onBrand,
    fontFamily: fonts.display,
    fontSize: 22,
    fontWeight: "500",
  },
  logoText: {
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 16,
    letterSpacing: 0.5,
  },
  bottomBlock: { paddingBottom: spacing.lg },
  eyebrow: {
    color: colors.brand,
    fontSize: 11,
    letterSpacing: 2.4,
    fontFamily: fonts.body,
    marginBottom: spacing.md,
  },
  headline: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: SCREEN_H < 700 ? 44 : 54,
    lineHeight: SCREEN_H < 700 ? 48 : 58,
    fontWeight: "500",
  },
  subtitle: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.lg,
    paddingRight: spacing.lg,
  },
  featureRow: {
    flexDirection: "row",
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: "rgba(26,27,29,0.7)",
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIcon: { width: 18, height: 18, alignItems: "center", justifyContent: "center" },
  featureLabel: {
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 12,
    letterSpacing: 0.3,
  },
  cta: {
    marginTop: spacing.xl,
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingVertical: 18,
    paddingHorizontal: spacing.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  ctaText: {
    color: colors.onBrand,
    fontFamily: fonts.body,
    fontSize: 16,
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  footnote: {
    color: colors.onSurfaceTertiary,
    textAlign: "center",
    marginTop: spacing.md,
    fontSize: 12,
    fontFamily: fonts.body,
  },
});
