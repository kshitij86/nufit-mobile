import { isLiquidGlassAvailable } from "expo-glass-effect";

// Liquid Glass needs iOS 26+. Where it's available the tab bar floats over the tab
// screens, so they have to leave room for it themselves.
export const isGlassAvailable = isLiquidGlassAvailable();
