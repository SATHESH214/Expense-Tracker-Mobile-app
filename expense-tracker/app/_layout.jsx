import { Stack, router } from "expo-router";
import { useEffect } from "react";
import { LogBox, Platform } from "react-native";
import { setupNotificationHandler } from "../utils/notificationService";
import { ThemeProvider } from "../utils/ThemeContext";

function useNotificationObserver() {
  useEffect(() => {
    if (Platform.OS === "web") {
      return;
    }

    let subscription;

    const initNotifications = async () => {
      try {
        const Notifications = await import("expo-notifications");

        const redirect = (notification) => {
          const url = notification?.request?.content?.data?.url;

          if (typeof url === "string" && url.length > 0) {
            router.push(url);
          }
        };

        try {
          const response =
            Notifications.getLastNotificationResponse?.();

          if (response?.notification) {
            redirect(response.notification);
          }
        } catch (error) {
          console.log("getLastNotificationResponse error:", error);
        }

        subscription =
          Notifications.addNotificationResponseReceivedListener(
            (response) => {
              redirect(response.notification);
            }
          );
      } catch (error) {
        console.log("Notification observer init error:", error);
      }
    };

    initNotifications();

    return () => {
      if (subscription?.remove) {
        subscription.remove();
      }
    };
  }, []);
}

export default function RootLayout() {
  useEffect(() => {
    setupNotificationHandler();

    LogBox.ignoreLogs([
      "expo-notifications: Android Push notifications",
      "`expo-notifications` functionality is not fully supported in Expo Go",
      "[expo-notifications]: `shouldShowAlert` is deprecated",
    ]);
  }, []);

  useNotificationObserver();

  return (
    <ThemeProvider>
      <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ headerShown: false }} />
      <Stack.Screen name="forgot-password" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="dashboard" options={{ headerShown: false }} />
      <Stack.Screen name="add-expense" options={{ headerShown: false }} />
      <Stack.Screen name="expense-history" options={{ headerShown: false }} />
      <Stack.Screen name="expense-details" options={{ headerShown: false }} />
      <Stack.Screen name="analytics" options={{ headerShown: false }} />
      <Stack.Screen name="reports" options={{ headerShown: false }} />
      <Stack.Screen name="edit-expense" options={{ headerShown: false }} />
      <Stack.Screen name="recurring-expenses" options={{ headerShown: false }} />
      <Stack.Screen
        name="add-recurring-expense"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="edit-recurring-expense"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="financial-tools"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="calendar" options={{ headerShown: false }} />
      <Stack.Screen name="admin-dashboard" options={{ headerShown: false }} />
      <Stack.Screen name="admin-users" options={{ headerShown: false }} />
      <Stack.Screen
        name="admin-categories"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="admin-activity-logs"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="admin-reviews" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen
        name="configurations"
        options={{ headerShown: false }}
      />
      <Stack.Screen name="backup" options={{ headerShown: false }} />
      <Stack.Screen name="help" options={{ headerShown: false }} />
      <Stack.Screen name="recommend" options={{ headerShown: false }} />
      <Stack.Screen name="write-review" options={{ headerShown: false }} />
      <Stack.Screen name="my-reviews" options={{ headerShown: false }} />
    </Stack>
    </ThemeProvider>
  );

}