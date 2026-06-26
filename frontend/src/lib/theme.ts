import { Platform } from "react-native";

// HabitForge — Glass / Luxe Dark theme tokens
export const colors = {
  surface: "#0F1011",
  surfaceSecondary: "#1A1B1D",
  surfaceTertiary: "#26272A",
  onSurface: "#FFFFFF",
  onSurfaceSecondary: "#A3A6AA",
  onSurfaceTertiary: "#808388",
  brand: "#14D976",
  brandSoft: "#0FA95B",
  brandDeep: "#064022",
  brandTint: "#5DF5A0",
  onBrand: "#042A16",
  warning: "#FFB347",
  error: "#FF4D4D",
  border: "#26272A",
  borderStrong: "#3A3C40",
  divider: "#26272A",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

// We avoid @expo-google-fonts; use platform serif for the elegant display feel.
export const fonts = {
  display: Platform.select({ ios: "Georgia", android: "serif", default: "Georgia" }) as string,
  body: Platform.select({ ios: "System", android: "sans-serif", default: "System" }) as string,
};

export const images = {
  onboardingBg:
    "https://images.unsplash.com/photo-1710438399422-2fca27686bcd?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA3MDR8MHwxfHNlYXJjaHwyfHxkYXJrJTIwbW9vZHklMjBlbWVyYWxkJTIwZ3JlZW4lMjBhYnN0cmFjdCUyMHRleHR1cmV8ZW58MHx8fHwxNzgyNDQ3MDg0fDA&ixlib=rb-4.1.0&q=85",
  heroFoilBg:
    "https://images.pexels.com/photos/19889188/pexels-photo-19889188.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  meditationBg:
    "https://images.unsplash.com/photo-1633434896425-715c2c82509a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjAzMzN8MHwxfHNlYXJjaHwxfHxwZXJzb24lMjBtZWRpdGF0aW5nJTIwZGFyayUyMHNpbGhvdWV0dGUlMjBuZW9uJTIwYWNjZW50fGVufDB8fHx8MTc4MjQ0NzA4NHww&ixlib=rb-4.1.0&q=85",
};
