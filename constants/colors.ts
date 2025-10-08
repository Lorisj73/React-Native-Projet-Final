/**
 * Modern color system inspired by shadcn/ui with comprehensive theming support.
 * Colors are designed to work seamlessly across light and dark modes.
 */

const tintColorLight = "#0f172a";
const tintColorDark = "#f8fafc";

export const Colors = {
  light: {
    // Base colors
    background: "#ffffff",
    foreground: "#0f172a",

    // Card colors
    card: "#ffffff",
    cardForeground: "#0f172a",

    // Popover colors
    popover: "#ffffff",
    popoverForeground: "#0f172a",

    // Primary colors
    primary: "#0f172a",
    primaryForeground: "#f8fafc",

    // Secondary colors
    secondary: "#f1f5f9",
    secondaryForeground: "#0f172a",

    // Muted colors
    muted: "#f1f5f9",
    mutedForeground: "#64748b",

    // Accent colors
    accent: "#f1f5f9",
    accentForeground: "#0f172a",

    // Destructive colors
    destructive: "#ef4444",
    destructiveForeground: "#f8fafc",

    // Success colors
    success: "#22c55e",
    successForeground: "#f8fafc",

    // Warning colors
    warning: "#f59e0b",
    warningForeground: "#f8fafc",

    // Info colors
    info: "#3b82f6",
    infoForeground: "#f8fafc",

    // Border colors
    border: "#e2e8f0",
    borderSecondary: "#cbd5e1",

    // Input colors
    input: "#e2e8f0",
    inputForeground: "#0f172a",

    // Ring colors (focus states)
    ring: "#94a3b8",

    // Legacy support
    text: "#0f172a",
    tint: tintColorLight,
    icon: "#64748b",
    tabIconDefault: "#64748b",
    tabIconSelected: tintColorLight,
  },
  dark: {
    // Base colors
    background: "#000000",
    foreground: "#fafafa",

    // Card colors
    card: "#1a1a1a",
    cardForeground: "#fafafa",

    // Popover colors
    popover: "#1a1a1a",
    popoverForeground: "#fafafa",

    // Primary colors
    primary: "#fafafa",
    primaryForeground: "#0a0a0a",

    // Secondary colors - neutral grays
    secondary: "#262626",
    secondaryForeground: "#fafafa",

    // Muted colors - clean neutral background
    muted: "#262626",
    mutedForeground: "#a3a3a3",

    // Accent colors
    accent: "#262626",
    accentForeground: "#fafafa",

    // Destructive colors
    destructive: "#dc2626",
    destructiveForeground: "#fafafa",

    // Success colors
    success: "#16a34a",
    successForeground: "#fafafa",

    // Warning colors
    warning: "#d97706",
    warningForeground: "#fafafa",

    // Info colors
    info: "#2563eb",
    infoForeground: "#fafafa",

    // Border colors - clean neutral borders
    border: "#404040",
    borderSecondary: "#525252",

    // Input colors - neutral gray
    input: "#262626",
    inputForeground: "#fafafa",

    // Ring colors (focus states)
    ring: "#525252",

    // Legacy support
    text: "#fafafa",
    tint: tintColorDark,
    icon: "#a3a3a3",
    tabIconDefault: "#a3a3a3",
    tabIconSelected: tintColorDark,
  },
};
