import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors, fonts } from "@/src/lib/theme";

type Props = {
  size?: number;
  progress: number; // 0..1
  thickness?: number;
  label?: string;
  sublabel?: string;
};

// Simple conic-style ring using overlapping circles & a gradient illusion.
// To stay dependency-light we render as a stack of styled views.
export default function Ring({
  size = 140,
  progress,
  thickness = 10,
  label,
  sublabel,
}: Props) {
  const pct = Math.max(0, Math.min(1, progress));
  const innerSize = size - thickness * 2;
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: "center",
        justifyContent: "center",
      }}
      testID="progress-ring"
    >
      <View
        style={[
          styles.track,
          { width: size, height: size, borderRadius: size / 2, borderWidth: thickness },
        ]}
      />
      {/* Fake progress arc using a rotated semi-circle technique */}
      <View
        style={{
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: thickness,
          borderColor: "transparent",
          borderTopColor: colors.brand,
          borderRightColor: pct > 0.25 ? colors.brand : "transparent",
          borderBottomColor: pct > 0.5 ? colors.brand : "transparent",
          borderLeftColor: pct > 0.75 ? colors.brand : "transparent",
          transform: [{ rotate: `${pct * 360 - 90}deg` }],
          opacity: pct === 0 ? 0 : 1,
        }}
      />
      <View
        style={{
          width: innerSize,
          height: innerSize,
          borderRadius: innerSize / 2,
          backgroundColor: colors.surface,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={styles.label}>{label ?? `${Math.round(pct * 100)}%`}</Text>
        {sublabel && <Text style={styles.sub}>{sublabel}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    position: "absolute",
    borderColor: colors.surfaceTertiary,
  },
  label: {
    color: colors.onSurface,
    fontFamily: fonts.display,
    fontSize: 32,
    fontWeight: "500",
  },
  sub: {
    color: colors.onSurfaceSecondary,
    fontFamily: fonts.body,
    fontSize: 12,
    marginTop: 2,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
});
