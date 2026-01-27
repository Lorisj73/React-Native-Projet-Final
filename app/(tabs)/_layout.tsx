import { Tabs } from "expo-router";
import { Platform } from "react-native";

import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import TabBarBackground from "@/components/ui/tab-bar-background";
import { Colors } from "@/constants/colors";
import { useColorScheme } from "@/hooks/use-color-scheme";

export default function TabLayout() {
  const { colorScheme } = useColorScheme();
  const resolvedScheme =
    colorScheme === "dark" || colorScheme === "light" ? colorScheme : "light";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[resolvedScheme].tabIconSelected,
        tabBarInactiveTintColor: Colors[resolvedScheme].tabIconDefault,
        tabBarStyle: {
          backgroundColor: Colors[resolvedScheme].card,
          borderTopColor: Colors[resolvedScheme].border,
        },
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarBackground: Platform.select({
          ios: TabBarBackground,
          default: undefined,
        }),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Accueil",
          tabBarIcon: ({ color }) => (
            <IconSymbol color={color} name="house.fill" size={28} />
          ),
        }}
      />
      <Tabs.Screen
        name="programs"
        options={{
          title: "Séances",
          tabBarIcon: ({ color }) => (
            <IconSymbol color={color} name="list.bullet" size={28} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Paramètres",
          tabBarIcon: ({ color }) => (
            <IconSymbol color={color} name="gearshape.fill" size={28} />
          ),
        }}
      />
    </Tabs>
  );
}
