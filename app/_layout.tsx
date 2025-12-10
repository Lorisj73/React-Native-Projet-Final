import {
    DarkTheme,
    DefaultTheme,
    ThemeProvider,
} from "@react-navigation/native";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";

import { ColorSchemeProvider } from "@/context/color-scheme-context";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { initDatabase } from "@/services/database";

export default function RootLayout() {
  return (
    <ColorSchemeProvider>
      <InnerRootLayout />
    </ColorSchemeProvider>
  );
}

function InnerRootLayout() {
  const { colorScheme } = useColorScheme();
  const scheme = colorScheme === "dark" ? "dark" : "light";
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });
  const [dbReady, setDbReady] = useState(false);

  // Initialize database
  useEffect(() => {
    let mounted = true;
    
    (async () => {
      try {
        await initDatabase();
        if (mounted) {
          setDbReady(true);
        }
      } catch (error) {
        console.error('Failed to initialize database:', error);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  if (!loaded || !dbReady) {
    // Async font loading only occurs in development.
    return null;
  }

  return (
    <ThemeProvider value={scheme === "dark" ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="not-found" />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
