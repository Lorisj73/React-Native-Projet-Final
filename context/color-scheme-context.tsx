import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance, InteractionManager } from "react-native";

export type AppColorScheme = "light" | "dark";

type ColorSchemeContextProps = {
  colorScheme: AppColorScheme;
  setColorScheme: (scheme: AppColorScheme) => void;
  isSystem: boolean;
  setIsSystem: (isSystem: boolean) => void;
};

export const ColorSchemeContext = createContext<ColorSchemeContextProps | undefined>(
  undefined
);

export const COLOR_SCHEME_KEY = "USER_COLOR_SCHEME";
export const IS_SYSTEM_KEY = "IS_SYSTEM_THEME";

export function ColorSchemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = Appearance.getColorScheme() || "light";
  const [colorScheme, setColorSchemeState] =
    useState<AppColorScheme>(systemScheme);
  const [isSystem, setIsSystemState] = useState(true);
  useEffect(() => {
    const loadPreference = async () => {
      try {
        const [storedScheme, storedIsSystem] = await Promise.all([
          AsyncStorage.getItem(
            COLOR_SCHEME_KEY
          ) as Promise<AppColorScheme | null>,
          AsyncStorage.getItem(IS_SYSTEM_KEY),
        ]);

        if (storedIsSystem === "false" && storedScheme) {
          setColorSchemeState(storedScheme);
          setIsSystemState(false);
        } else {
          // If isSystem is true or not set, or no scheme stored, use system
          setColorSchemeState(systemScheme);
          setIsSystemState(true);
        }
      } catch (_e) {
        // Error reading preference, default to system
        setColorSchemeState(systemScheme);
        setIsSystemState(true);
      }
    };
    loadPreference();
  }, [systemScheme]);

  // Listen to system changes if isSystem is true
  useEffect(() => {
    const subscription = Appearance.addChangeListener(
      ({ colorScheme: newScheme }) => {
        if (isSystem) {
          setColorSchemeState(newScheme || "light");
        }
      }
    );
    return () => subscription.remove();
  }, [isSystem]);
  const setColorScheme = useCallback((scheme: AppColorScheme) => {
    setColorSchemeState(scheme);
    setIsSystemState(false);

    // Defer storage operations to after interactions complete
    InteractionManager.runAfterInteractions(async () => {
      try {
        await Promise.all([
          AsyncStorage.setItem(COLOR_SCHEME_KEY, scheme),
          AsyncStorage.setItem(IS_SYSTEM_KEY, "false"),
        ]);
      } catch (_e) {
        // intentionally ignore storage errors
      }
    });
  }, []);
  const setIsSystem = useCallback((system: boolean) => {
    setIsSystemState(system);

    if (system) {
      // If switching back to system, update to current system theme immediately
      const currentSystemScheme = Appearance.getColorScheme() || "light";
      setColorSchemeState(currentSystemScheme);
    }

    // Defer storage operations to after interactions complete
    InteractionManager.runAfterInteractions(async () => {
      try {
        await AsyncStorage.setItem(IS_SYSTEM_KEY, String(system));
      } catch (_e) {
        // intentionally ignore storage errors
      }
    });
  }, []);

  const contextValue = useMemo(
    () => ({
      colorScheme,
      setColorScheme,
      isSystem,
      setIsSystem,
    }),
    [colorScheme, isSystem, setColorScheme, setIsSystem]
  );

  return (
    <ColorSchemeContext.Provider value={contextValue}>
      {children}
    </ColorSchemeContext.Provider>
  );
}

export function useColorSchemeContext() {
  const context = useContext(ColorSchemeContext);
  if (context === undefined) {
    // Fallback: no provider yet — return current system scheme with no-op setters
    const system = (Appearance.getColorScheme() || "light") as AppColorScheme;
    return {
      colorScheme: system,
      setColorScheme: () => {},
      isSystem: true,
      setIsSystem: () => {},
    };
  }
  return context;
}
