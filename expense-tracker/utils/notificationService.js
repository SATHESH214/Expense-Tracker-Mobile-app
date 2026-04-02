import { Platform } from "react-native";

const isWeb = Platform.OS === "web";
const RECURRING_CHANNEL_ID = "recurring-reminders";

const getNotificationsModule = async () => {
    if (isWeb) return null;

    try {
        const Notifications = await import("expo-notifications");
        return Notifications;
    } catch (error) {
        console.log("Notifications module load error:", error);
        return null;
    }
};

export const setupNotificationHandler = async () => {
    if (isWeb) return { success: false, reason: "web-not-supported" };

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
        return { success: false, reason: "module-unavailable" };
    }

    try {
        Notifications.setNotificationHandler({
            handleNotification: async () => ({
                shouldPlaySound: true,
                shouldSetBadge: false,
                shouldShowBanner: true,
                shouldShowList: true,
            }),
        });

        return { success: true, reason: "configured" };
    } catch (error) {
        console.log("setupNotificationHandler error:", error);
        return { success: false, reason: "handler-setup-failed" };
    }
};

export const registerForLocalNotificationsAsync = async () => {
    if (isWeb) {
        return {
            granted: false,
            reason: "web-not-supported",
        };
    }

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
        return {
            granted: false,
            reason: "module-unavailable",
        };
    }

    try {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== "granted") {
            const { status } = await Notifications.requestPermissionsAsync();
            finalStatus = status;
        }

        if (finalStatus !== "granted") {
            return {
                granted: false,
                reason: "permission-denied",
            };
        }

        if (Platform.OS === "android") {
            await Notifications.setNotificationChannelAsync(RECURRING_CHANNEL_ID, {
                name: "Recurring Reminders",
                importance: Notifications.AndroidImportance.HIGH,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: "#6C63FF",
                sound: "default",
            });
        }

        return {
            granted: true,
            reason: "granted",
        };
    } catch (error) {
        console.log("registerForLocalNotificationsAsync error:", error);
        return {
            granted: false,
            reason: "permission-check-failed",
        };
    }
};

export const clearAllScheduledNotifications = async () => {
    if (isWeb) return { success: false, reason: "web-not-supported" };

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
        return { success: false, reason: "module-unavailable" };
    }

    try {
        await Notifications.cancelAllScheduledNotificationsAsync();
        return { success: true, reason: "cleared" };
    } catch (error) {
        console.log("clearAllScheduledNotifications error:", error);
        return { success: false, reason: "clear-failed" };
    }
};

export const clearRecurringReminderNotifications = async () => {
    if (isWeb) return { success: false, reason: "web-not-supported" };

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
        return { success: false, reason: "module-unavailable" };
    }

    try {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();

        for (const item of scheduled) {
            const type = item?.content?.data?.type;
            if (type === "recurring-reminder") {
                await Notifications.cancelScheduledNotificationAsync(item.identifier);
            }
        }

        return { success: true, reason: "cleared" };
    } catch (error) {
        console.log("clearRecurringReminderNotifications error:", error);
        return { success: false, reason: "clear-failed" };
    }
};

const parseDueDate = (dueDateString) => {
    const [year, month, day] = String(dueDateString || "")
        .split("-")
        .map(Number);

    if (!year || !month || !day) return null;

    const dueDate = new Date(year, month - 1, day, 9, 0, 0, 0);
    if (Number.isNaN(dueDate.getTime())) return null;

    return dueDate;
};

const getBestReminderDate = (dueDateString, reminderDaysBefore = 1) => {
    const now = new Date();
    const dueDate = parseDueDate(dueDateString);

    if (!dueDate) return null;

    const safeReminderDays =
        Number.isFinite(Number(reminderDaysBefore)) && Number(reminderDaysBefore) >= 0
            ? Number(reminderDaysBefore)
            : 1;

    const preferredReminder = new Date(dueDate);
    preferredReminder.setDate(preferredReminder.getDate() - safeReminderDays);

    if (preferredReminder > now) {
        return preferredReminder;
    }

    const tenMinutesLater = new Date(now.getTime() + 10 * 60 * 1000);
    if (tenMinutesLater < dueDate) {
        return tenMinutesLater;
    }

    if (dueDate > now) {
        return dueDate;
    }

    return null;
};

export const scheduleRecurringReminderNotifications = async (
    items = [],
    options = {}
) => {
    const { clearExisting = true } = options;

    if (isWeb) {
        return {
            scheduledCount: 0,
            permissionGranted: false,
            reason: "web-not-supported",
        };
    }

    const Notifications = await getNotificationsModule();
    if (!Notifications) {
        return {
            scheduledCount: 0,
            permissionGranted: false,
            reason: "module-unavailable",
        };
    }

    const permission = await registerForLocalNotificationsAsync();

    if (!permission.granted) {
        return {
            scheduledCount: 0,
            permissionGranted: false,
            reason: permission.reason,
        };
    }

    if (clearExisting) {
        await clearRecurringReminderNotifications();
    }

    let scheduledCount = 0;
    const scheduledKeys = new Set();

    for (const item of Array.isArray(items) ? items : []) {
        if (!item?.id || !item?.next_due_date) continue;

        const reminderDaysBefore =
            typeof item.reminder_days_before === "number"
                ? item.reminder_days_before
                : Number(item.reminder_days_before ?? 1);

        const reminderDate = getBestReminderDate(
            item.next_due_date,
            reminderDaysBefore
        );

        if (!reminderDate) continue;

        const uniqueKey = `${item.id}_${item.next_due_date}_${reminderDaysBefore}`;
        if (scheduledKeys.has(uniqueKey)) continue;

        const title = "Upcoming recurring payment";
        const body = `${item.description || "Recurring Expense"} • ₹${Number(
            item.amount || 0
        ).toFixed(2)} • due on ${item.next_due_date}`;

        try {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title,
                    body,
                    sound: "default",
                    data: {
                        type: "recurring-reminder",
                        recurringId: item.id,
                        next_due_date: item.next_due_date,
                        reminder_days_before: reminderDaysBefore,
                        url: "/recurring-expenses",
                    },
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes.DATE,
                    date: reminderDate,
                    channelId:
                        Platform.OS === "android"
                            ? RECURRING_CHANNEL_ID
                            : undefined,
                },
            });

            scheduledKeys.add(uniqueKey);
            scheduledCount += 1;
        } catch (error) {
            console.log(
                `Failed to schedule reminder for recurring expense ${item.id}:`,
                error
            );
        }
    }

    return {
        scheduledCount,
        permissionGranted: true,
        reason: scheduledCount > 0 ? "scheduled" : "no-valid-reminders",
    };
};