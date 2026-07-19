import "../global.css";
import { Stack } from "expo-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 2, staleTime: 30_000 },
        },
      }),
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: "#F2F2F7" },
            headerTintColor: "#007AFF",
            headerTitleStyle: { color: "#1C1C1E", fontWeight: "600" },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: "#F2F2F7" },
          }}
        >
          <Stack.Screen
            name="index"
            options={{
              title: "New Message",
            }}
          />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
