import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { colors, fonts, spacing, radius } from "@/src/lib/theme";

type Q =
  | { key: keyof Answers; kind: "text"; label: string; helper: string; placeholder: string }
  | { key: keyof Answers; kind: "options"; label: string; helper: string; options: string[] };

type Answers = {
  name: string;
  habit: string;
  why: string;
  level: string;
  time: string;
  obstacle: string;
};

const QUESTIONS: Q[] = [
  {
    key: "name",
    kind: "text",
    label: "What should we call you?",
    helper: "We'll use this throughout your journey.",
    placeholder: "Your first name",
  },
  {
    key: "habit",
    kind: "text",
    label: "Which habit are you building?",
    helper: "Be specific — e.g., 'meditate every morning'.",
    placeholder: "I want to…",
  },
  {
    key: "why",
    kind: "text",
    label: "Why does this matter to you?",
    helper: "Your why is the anchor when motivation dips.",
    placeholder: "Because…",
  },
  {
    key: "level",
    kind: "options",
    label: "How consistent are you today?",
    helper: "Honesty unlocks better plans.",
    options: ["Just starting", "Sometimes", "Often", "Daily but inconsistent"],
  },
  {
    key: "time",
    kind: "options",
    label: "How much time can you give daily?",
    helper: "Small reps compound. Start where you live.",
    options: ["5 minutes", "10 minutes", "20 minutes", "30+ minutes"],
  },
  {
    key: "obstacle",
    kind: "options",
    label: "What's the biggest obstacle?",
    helper: "We'll design around this.",
    options: ["Lack of time", "Forgetting", "Low energy", "Distractions", "Self-doubt"],
  },
];

export default function Quiz() {
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Answers>({
    name: "",
    habit: "",
    why: "",
    level: "",
    time: "",
    obstacle: "",
  });

  const q = QUESTIONS[idx];
  const value = answers[q.key];
  const canNext = value.trim().length > 0;
  const progress = (idx + 1) / QUESTIONS.length;
  const isLast = idx === QUESTIONS.length - 1;

  const next = () => {
    if (!canNext) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (isLast) {
      router.replace({
        pathname: "/generating",
        params: { ...answers },
      });
    } else {
      setIdx((i) => i + 1);
    }
  };

  const back = () => {
    if (idx === 0) {
      router.back();
    } else {
      setIdx((i) => i - 1);
    }
  };

  const select = (val: string) => {
    setAnswers((a) => ({ ...a, [q.key]: val }));
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => {
      if (isLast) {
        router.replace({ pathname: "/generating", params: { ...answers, [q.key]: val } });
      } else {
        setIdx((i) => i + 1);
      }
    }, 200);
  };

  const headerLabel = useMemo(
    () => `Step ${idx + 1} of ${QUESTIONS.length}`,
    [idx]
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]} testID="quiz-screen">
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Pressable onPress={back} hitSlop={12} testID="quiz-back-button">
            <Ionicons name="chevron-back" size={26} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.step}>{headerLabel}</Text>
          <View style={{ width: 26 }} />
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.eyebrow}>QUESTION {idx + 1}</Text>
          <Text style={styles.question}>{q.label}</Text>
          <Text style={styles.helper}>{q.helper}</Text>

          {q.kind === "text" ? (
            <TextInput
              value={value}
              onChangeText={(t) => setAnswers((a) => ({ ...a, [q.key]: t }))}
              placeholder={q.placeholder}
              placeholderTextColor={colors.onSurfaceTertiary}
              style={styles.input}
              autoFocus
              testID={`quiz-input-${q.key}`}
              multiline={q.key === "why" || q.key === "habit"}
              maxLength={120}
              returnKeyType={isLast ? "done" : "next"}
              onSubmitEditing={next}
            />
          ) : (
            <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
              {q.options.map((opt) => {
                const selected = value === opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => select(opt)}
                    testID={`quiz-option-${opt}`}
                    style={[styles.option, selected && styles.optionSelected]}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && { color: colors.brandTint },
                      ]}
                    >
                      {opt}
                    </Text>
                    <Ionicons
                      name={selected ? "radio-button-on" : "radio-button-off"}
                      size={22}
                      color={selected ? colors.brand : colors.onSurfaceTertiary}
                    />
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

        {q.kind === "text" && (
          <View style={styles.footer}>
            <Pressable
              onPress={next}
              disabled={!canNext}
              testID="quiz-next-button"
              style={[styles.cta, !canNext && { opacity: 0.4 }]}
            >
              <Text style={styles.ctaText}>
                {isLast ? "Build my plan" : "Continue"}
              </Text>
              <Ionicons name="arrow-forward" size={18} color={colors.onBrand} />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  step: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 12,
    letterSpacing: 2,
  },
  progressTrack: {
    marginHorizontal: spacing.lg,
    height: 3,
    backgroundColor: colors.surfaceTertiary,
    borderRadius: 999,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: colors.brand,
    borderRadius: 999,
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  eyebrow: {
    color: colors.brand,
    fontSize: 11,
    letterSpacing: 2.4,
    fontFamily: fonts.body,
    marginBottom: spacing.md,
  },
  question: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "500",
  },
  helper: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 14,
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  input: {
    marginTop: spacing.xl,
    backgroundColor: colors.surfaceSecondary,
    color: colors.onSurface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 18,
    fontSize: 16,
    fontFamily: fonts.body,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 60,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionSelected: {
    backgroundColor: colors.brandDeep,
    borderColor: colors.brand,
  },
  optionLabel: {
    color: colors.onSurface,
    fontFamily: fonts.body,
    fontSize: 15,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cta: {
    backgroundColor: colors.brand,
    borderRadius: radius.pill,
    paddingVertical: 16,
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
  },
});
