import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    Alert,
    Pressable,
    StatusBar,
    Image as RNImage,
    useWindowDimensions,
    Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";

import { getExpenses, deleteExpense } from "../utils/expenseService";
import { clearAuthStorage } from "../utils/storage";
import { getCurrentBudget, setBudget } from "../utils/budgetService";
import {
    getAnalyticsSummary,
    getPeriodComparison,
} from "../utils/analyticsService";
import { getUpcomingRecurringExpenses } from "../utils/recurringExpenseService";
import {
    scheduleRecurringReminderNotifications,
    registerForLocalNotificationsAsync,
    clearAllScheduledNotifications,
} from "../utils/notificationService";
import { getCurrentUser } from "../utils/authService";
import useProtectedRoute from "../utils/useProtectedRoute";
import AppInput from "../components/AppInput";
import StatCard from "../components/StatCard";
import FloatingBottomNav from "../components/FloatingBottomNav";
import AppButton from "../components/AppButton";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const DEFAULT_BUDGET = {
    monthly_budget: 0,
    spent: 0,
    remaining: 0,
    progress: 0,
    is_exceeded: false,
};

const DEFAULT_ANALYTICS = {
    total_spent: 0,
    total_count: 0,
    average_spent: 0,
    top_category: {
        name: "None",
        amount: 0,
    },
    payment_summary: [],
    monthly_recurring_total: 0,
    recurring_vs_one_time: {
        recurring: 0,
        one_time: 0,
    },
    upcoming_recurring_payments: [],
    highest_spending_day: {
        date: null,
        amount: 0,
    },
    recent_transactions: [],
    category_trend: [],
    bank_summary: [],
    expense_by_person: [],
};

const DEFAULT_COMPARISON = {
    current_month_total: 0,
    previous_month_total: 0,
    change_amount: 0,
    change_percent: 0,
    current_month_recurring_total: 0,
    previous_month_recurring_total: 0,
    recurring_change_amount: 0,
    recurring_change_percent: 0,
    scheduled_current_month_recurring_total: 0,
    scheduled_previous_month_recurring_total: 0,
    scheduled_recurring_change_amount: 0,
    scheduled_recurring_change_percent: 0,
};

function getDueText(nextDueDate) {
    if (!nextDueDate) return "Due date unavailable";

    const today = new Date();
    const due = new Date(nextDueDate);

    if (Number.isNaN(due.getTime())) {
        return "Due date unavailable";
    }

    today.setHours(0, 0, 0, 0);
    due.setHours(0, 0, 0, 0);

    const diffMs = due.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
        return `Overdue by ${Math.abs(diffDays)} day${Math.abs(diffDays) > 1 ? "s" : ""
            }`;
    }

    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    return `Due in ${diffDays} days`;
}

function getMonthStartDate(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function isCurrentMonth(date) {
    const now = new Date();
    return (
        now.getMonth() === date.getMonth() &&
        now.getFullYear() === date.getFullYear()
    );
}

export default function DashboardScreen() {
    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();
    const { colors } = useTheme();

    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const isTablet = width >= 768 && width < 1024;

    const styles = useMemo(
        () => createStyles(colors, isMobile),
        [colors, isMobile]
    );

    const columnCount = isMobile ? 2 : isTablet ? 3 : 4;
    const bodyMaxWidth = 1100;
    const bodyWidth = width > bodyMaxWidth ? bodyMaxWidth : "100%";

    const [total, setTotal] = useState(0);
    const [expenseCount, setExpenseCount] = useState(0);
    const [budgetAmount, setBudgetAmount] = useState("");
    const [budgetLoading, setBudgetLoading] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [menuVisible, setMenuVisible] = useState(false);
    const [userName, setUserName] = useState("User");
    const [userEmail, setUserEmail] = useState("");
    const [upcomingRecurring, setUpcomingRecurring] = useState([]);
    const [reminderStatus, setReminderStatus] = useState("");
    const [dashboardWarnings, setDashboardWarnings] = useState([]);
    const [remindersInitialized, setRemindersInitialized] = useState(false);
    const [notifVisible, setNotifVisible] = useState(false);

    const [budgetData, setBudgetData] = useState(DEFAULT_BUDGET);
    const [analyticsSummary, setAnalyticsSummary] = useState(DEFAULT_ANALYTICS);
    const [comparison, setComparison] = useState(DEFAULT_COMPARISON);
    const [dashboardDate, setDashboardDate] = useState(() =>
        getMonthStartDate(new Date())
    );

    const changeMonth = (offset) => {
        setDashboardDate((prev) => {
            const newDate = new Date(prev);
            newDate.setMonth(newDate.getMonth() + offset);
            return getMonthStartDate(newDate);
        });
    };

    const scheduleDashboardReminders = async (items, forceRefresh = false) => {
        try {
            if (!Array.isArray(items) || items.length === 0) {
                setReminderStatus("No upcoming recurring reminders found");
                return;
            }

            if (forceRefresh) {
                await clearAllScheduledNotifications();
            }

            const permissionResult =
                await registerForLocalNotificationsAsync();

            if (!permissionResult?.granted) {
                setReminderStatus("Notification permission not granted");
                return;
            }

            const result = await scheduleRecurringReminderNotifications(items);

            if (result?.scheduledCount > 0) {
                setReminderStatus(`Scheduled ${result.scheduledCount} reminder(s)`);
                return;
            }

            if (result?.reason === "web-not-supported") {
                setReminderStatus("Reminders are not supported on web");
                return;
            }

            if (result?.reason === "permission-denied") {
                setReminderStatus("Notification permission not granted");
                return;
            }

            setReminderStatus("No valid upcoming reminders to schedule");
        } catch (error) {
            console.log("scheduleDashboardReminders error:", error);
            setReminderStatus(
                error?.message
                    ? `Failed to schedule reminders: ${error.message}`
                    : "Failed to schedule reminders"
            );
        }
    };

    const loadDashboardData = async () => {
        const warnings = [];

        const safeRequest = async (fn, fallback = null) => {
            try {
                return await fn();
            } catch (error) {
                return fallback;
            }
        };

        try {
            const currentMonth = dashboardDate.getMonth() + 1;
            const currentYear = dashboardDate.getFullYear();

            const [
                currentBudget,
                meResponse,
                summaryData,
                comparisonData,
                upcomingRecurringData,
            ] = await Promise.all([
                safeRequest(
                    () => getCurrentBudget(currentMonth, currentYear),
                    null
                ),
                safeRequest(() => getCurrentUser(), null),
                safeRequest(
                    () => getAnalyticsSummary("month", currentMonth, currentYear),
                    null
                ),
                safeRequest(() => getPeriodComparison(), null),
                safeRequest(() => getUpcomingRecurringExpenses(30), null),
            ]);

            if (summaryData) {
                setAnalyticsSummary(summaryData);
                setTotal(Number(summaryData.total_spent || 0));
                setExpenseCount(Number(summaryData.total_count || 0));
            } else {
                setAnalyticsSummary(DEFAULT_ANALYTICS);
                setTotal(0);
                setExpenseCount(0);
                warnings.push("Analytics summary could not be loaded");
            }

            if (currentBudget) {
                setBudgetData(currentBudget);
            } else {
                setBudgetData(DEFAULT_BUDGET);
                warnings.push("Budget data could not be loaded");
            }

            if (meResponse) {
                setIsAdmin(meResponse.role === "admin");
                setUserName(meResponse.name || "User");
                setUserEmail(meResponse.email || "");
            } else {
                setIsAdmin(false);
                setUserName("User");
                setUserEmail("");
                warnings.push("User profile could not be loaded");
            }

            if (comparisonData) {
                setComparison(comparisonData);
            } else {
                setComparison(DEFAULT_COMPARISON);
                warnings.push("Comparison data could not be loaded");
            }

            if (upcomingRecurringData) {
                const activeUpcoming = Array.isArray(upcomingRecurringData)
                    ? upcomingRecurringData.filter(
                        (item) =>
                            item?.id &&
                            item?.next_due_date &&
                            item?.is_active !== false
                    )
                    : [];

                setUpcomingRecurring(activeUpcoming);

                if (!remindersInitialized) {
                    await scheduleDashboardReminders(activeUpcoming, true);
                    setRemindersInitialized(true);
                }
            } else {
                setUpcomingRecurring([]);
                setReminderStatus("Recurring reminders unavailable");
                warnings.push("Recurring reminder data could not be loaded");
            }

            setDashboardWarnings(warnings);
        } catch (error) {
            console.log(
                "Dashboard load error:",
                error?.response?.data || error?.message || error
            );
            setDashboardWarnings(["Dashboard data could not be loaded completely"]);
            setTotal(0);
            setExpenseCount(0);
            setBudgetData(DEFAULT_BUDGET);
            setAnalyticsSummary(DEFAULT_ANALYTICS);
            setComparison(DEFAULT_COMPARISON);
            setUpcomingRecurring([]);
            setReminderStatus("Failed to schedule reminders");
        }
    };

    const handleSetBudget = async () => {
        const safeBudget = Number(String(budgetAmount || "").trim());

        if (!budgetAmount) {
            Alert.alert("Error", "Please enter budget amount");
            return;
        }

        if (safeBudget <= 0 || Number.isNaN(safeBudget)) {
            Alert.alert("Error", "Please enter a valid budget amount");
            return;
        }

        setBudgetLoading(true);

        try {
            await setBudget({
                monthly_budget: safeBudget,
                month: dashboardDate.getMonth() + 1,
                year: dashboardDate.getFullYear(),
            });

            setBudgetAmount("");
            await loadDashboardData();
            Alert.alert("Success", "Budget updated successfully");
        } catch (error) {
            Alert.alert("Error", "Failed to set budget");
        } finally {
            setBudgetLoading(false);
        }
    };

    const handleClearAll = async () => {
        Alert.alert("Clear All", "Delete all expenses?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Clear All",
                style: "destructive",
                onPress: async () => {
                    try {
                        const expenses = await getExpenses();
                        const safeExpenses = Array.isArray(expenses) ? expenses : [];

                        for (const item of safeExpenses) {
                            await deleteExpense(item.id);
                        }

                        setMenuVisible(false);
                        await loadDashboardData();
                    } catch (error) {
                        Alert.alert("Error", "Failed to clear expenses");
                    }
                },
            },
        ]);
    };

    const handleLogout = async () => {
        try {
            setMenuVisible(false);
            await clearAuthStorage();
            router.replace("/login");
        } catch (error) {
            Alert.alert("Error", "Failed to logout");
        }
    };

    const handleNavigate = (route) => {
        setMenuVisible(false);
        router.push(route);
    };

    const handleComingSoon = (title) => {
        setMenuVisible(false);
        Alert.alert(title, "This page can be added next.");
    };

    useFocusEffect(
        useCallback(() => {
            if (!isAuthenticated) return;
            loadDashboardData();
        }, [isAuthenticated, dashboardDate, remindersInitialized])
    );

    const progress = Math.min(Number(budgetData.progress || 0), 100);

    const progressGrad =
        progress >= 90
            ? [colors.danger, "#FF6B6B"]
            : progress >= 80
                ? [colors.warning, "#F59E0B"]
                : progress >= 70
                    ? [colors.warning, "#FDCB6E"]
                    : [colors.gradStart, colors.gradEnd];

    const quickCards = useMemo(() => {
        const baseItems = [
            {
                icon: "add-circle",
                label: "Add Expense",
                route: "/add-expense",
                g: [colors.gradStart, colors.gradMid, colors.gradEnd],
            },
            {
                icon: "list",
                label: "History",
                route: "/expense-history",
                g: ["#22D3EE", "#0EA5E9"],
            },
            {
                icon: "bar-chart",
                label: "Analytics",
                route: "/analytics",
                g: ["#A855F7", "#6C63FF"],
            },
            {
                icon: "document-text",
                label: "Reports",
                route: "/reports",
                g: ["#EC4899", "#F43F5E"],
            },
            {
                icon: "calendar",
                label: "Calendar",
                route: "/calendar",
                g: ["#F59E0B", "#F97316"],
            },
            {
                icon: "repeat",
                label: "Recurring",
                route: "/recurring-expenses",
                g: ["#2DD4BF", "#22C55E"],
            },
            {
                icon: "calculator",
                label: "Financial Tools",
                route: "/financial-tools",
                g: ["#14B8A6", "#0EA5E9"],
            },
        ];

        if (isAdmin) {
            baseItems.push({
                icon: "shield-checkmark",
                label: "Admin",
                route: "/admin-dashboard",
                g: ["#F59E0B", "#F97316"],
            });
        }

        return baseItems;
    }, [isAdmin, colors]);

    const primaryMenuItems = [
        {
            icon: "time",
            label: "Expense History",
            color: "#6C2EB9",
            onPress: () => handleNavigate("/expense-history"),
        },
        {
            icon: "stats-chart",
            label: "Stats",
            color: "#FF6B81",
            onPress: () => handleNavigate("/analytics"),
        },
        {
            icon: "calendar",
            label: "Calendar",
            color: "#F59E0B",
            onPress: () => handleNavigate("/calendar"),
        },
        {
            icon: "document-text",
            label: "Account Reports",
            color: "#4CAF50",
            onPress: () => handleNavigate("/reports"),
        },
        {
            icon: "grid",
            label: "Categories",
            color: "#20C9E8",
            onPress: () =>
                isAdmin
                    ? handleNavigate("/admin-categories")
                    : handleComingSoon("Categories"),
        },
    ];

    const secondaryMenuItems = [
        {
            icon: "person-circle",
            label: "Profile",
            color: "#62D26F",
            onPress: () => handleNavigate("/profile"),
        },
        {
            icon: "settings",
            label: "Configurations",
            color: "#8A2BE2",
            onPress: () => handleNavigate("/configurations"),
        },
        {
            icon: "cloud-upload",
            label: "Backup",
            color: "#E0B72E",
            onPress: () => handleNavigate("/backup"),
        },
        {
            icon: "help-circle",
            label: "Need Help?",
            color: "#2BA7F3",
            onPress: () => handleNavigate("/help"),
        },
        {
            icon: "thumbs-up",
            label: "Recommend",
            color: "#B41FA6",
            onPress: () => handleNavigate("/recommend"),
        },
        {
            icon: "chatbubble-ellipses",
            label: "My Reviews",
            color: "#14B8A6",
            onPress: () => handleNavigate("/my-reviews"),
        },
        {
            icon: "star",
            label: "Write a review",
            color: "#1E1E1E",
            onPress: () => handleNavigate("/write-review"),
        },
        {
            icon: "log-out",
            label: "Logout",
            color: "#F44336",
            onPress: handleLogout,
        },
    ];

    const comparisonPositive = Number(comparison.change_amount || 0) >= 0;

    const budgetWarningMessage = useMemo(() => {
        if (budgetData.is_exceeded) {
            return {
                icon: "warning",
                color: "#FF6B6B",
                bg: "rgba(255,107,107,0.1)",
                border: "rgba(255,107,107,0.25)",
                text: "Budget exceeded! Consider reviewing your expenses.",
            };
        }

        if (progress >= 90) {
            return {
                icon: "alert-circle",
                color: "#FF6B6B",
                bg: "rgba(255,107,107,0.1)",
                border: "rgba(255,107,107,0.25)",
                text: "You have used more than 90% of your budget.",
            };
        }

        if (progress >= 80) {
            return {
                icon: "warning-outline",
                color: "#F59E0B",
                bg: "rgba(245,158,11,0.1)",
                border: "rgba(245,158,11,0.25)",
                text: "You have crossed 80% of your monthly budget.",
            };
        }

        return null;
    }, [budgetData.is_exceeded, progress]);

    if (isCheckingAuth) {
        return (
            <View
                style={[
                    styles.loadingScreen,
                    { backgroundColor: colors.bgScreen },
                ]}
            >
                <Text
                    style={[
                        styles.loadingText,
                        { color: colors.textPrimary },
                    ]}
                >
                    Checking login...
                </Text>
            </View>
        );
    }

    return (
        <View style={[styles.screen, { backgroundColor: colors.bgScreen }]}>
            <StatusBar barStyle="light-content" />

            <Modal
                visible={menuVisible}
                animationType="fade"
                transparent
                onRequestClose={() => setMenuVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.drawer,
                            !isMobile && styles.drawerDesktop,
                            {
                                backgroundColor: colors.bgScreen,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <LinearGradient
                            colors={[colors.gradStart, colors.gradMid, colors.gradEnd]}
                            style={styles.drawerTop}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                        >
                            <View style={styles.drawerTopRow}>
                                <View style={styles.profileRow}>
                                    <View style={styles.avatarWrap}>
                                        <Ionicons
                                            name="person"
                                            size={34}
                                            color={colors.pink}
                                        />
                                    </View>
                                    <View style={styles.profileTextWrap}>
                                        <Text style={styles.profileHello}>
                                            Hello
                                        </Text>
                                        <Text style={styles.profileName}>
                                            {String(userName || "User").toLowerCase()}
                                        </Text>
                                        {userEmail ? (
                                            <Text style={styles.profileEmail}>
                                                {userEmail}
                                            </Text>
                                        ) : null}
                                    </View>
                                </View>

                                <Pressable
                                    onPress={() => setMenuVisible(false)}
                                    style={styles.closeBtn}
                                >
                                    <Ionicons
                                        name="close"
                                        size={20}
                                        color="#fff"
                                    />
                                </Pressable>
                            </View>
                        </LinearGradient>

                        <ScrollView
                            style={[
                                styles.drawerBody,
                                { backgroundColor: colors.bgScreen },
                            ]}
                            contentContainerStyle={styles.drawerBodyContent}
                            showsVerticalScrollIndicator={false}
                        >
                            <Pressable
                                style={({ pressed }) => [
                                    styles.premiumCard,
                                    pressed && { opacity: 0.9 },
                                ]}
                                onPress={() => handleComingSoon("Get Premium")}
                            >
                                <View style={styles.premiumLeft}>
                                    <Ionicons
                                        name="diamond"
                                        size={30}
                                        color="#FFD54F"
                                    />
                                </View>
                                <View style={styles.premiumTextWrap}>
                                    <Text style={styles.premiumTitle}>
                                        Get Premium
                                    </Text>
                                    <Text style={styles.premiumSub}>
                                        Remove Ads, Export Report,{"\n"}Unlimited
                                        Accounts
                                    </Text>
                                </View>
                                <Ionicons
                                    name="chevron-forward"
                                    size={22}
                                    color="#fff"
                                />
                            </Pressable>

                            <View style={styles.sectionGroup}>
                                {primaryMenuItems.map((item) => (
                                    <Pressable
                                        key={item.label}
                                        style={({ pressed }) => [
                                            styles.drawerItem,
                                            pressed && { opacity: 0.8 },
                                        ]}
                                        onPress={item.onPress}
                                    >
                                        <View
                                            style={[
                                                styles.drawerItemIcon,
                                                {
                                                    backgroundColor:
                                                        item.color,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={item.icon}
                                                size={20}
                                                color="#fff"
                                            />
                                        </View>
                                        <Text style={styles.drawerItemText}>
                                            {item.label}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>

                            <View style={styles.separator} />

                            <View style={styles.sectionGroup}>
                                {secondaryMenuItems.map((item) => (
                                    <Pressable
                                        key={item.label}
                                        style={({ pressed }) => [
                                            styles.drawerItem,
                                            pressed && { opacity: 0.8 },
                                        ]}
                                        onPress={item.onPress}
                                    >
                                        <View
                                            style={[
                                                styles.drawerItemIcon,
                                                {
                                                    backgroundColor:
                                                        item.color,
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={item.icon}
                                                size={20}
                                                color="#fff"
                                            />
                                        </View>
                                        <Text style={styles.drawerItemText}>
                                            {item.label}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>

                            <Text style={styles.privacyText}>
                                Privacy Policy
                            </Text>
                        </ScrollView>
                    </View>

                    <Pressable
                        style={styles.overlayTouch}
                        onPress={() => setMenuVisible(false)}
                    />
                </View>
            </Modal>

            <Modal
                transparent
                visible={notifVisible}
                animationType="fade"
                onRequestClose={() => setNotifVisible(false)}
            >
                <View style={styles.notifOverlay}>
                    {/* Backdrop to close modal when tapping outside */}
                    <Pressable
                        style={StyleSheet.absoluteFill}
                        onPress={() => setNotifVisible(false)}
                    />
                    
                    {/* Standard View container to prevent gesture conflicts on Android */}
                    <View style={styles.notifContainer}>
                        <View style={styles.notifHeader}>
                            <View style={styles.notifHeaderLeft}>
                                <View style={styles.notifIconWrap}>
                                    <Ionicons
                                        name="notifications"
                                        size={20}
                                        color="#6C63FF"
                                    />
                                </View>
                                <Text style={styles.notifTitle}>
                                    Notifications
                                </Text>
                            </View>

                            <Pressable
                                onPress={() => setNotifVisible(false)}
                                style={styles.notifCloseBtn}
                            >
                                <Ionicons
                                    name="close"
                                    size={24}
                                    color={colors.textSecondary}
                                />
                            </Pressable>
                        </View>

                        <ScrollView
                            style={styles.notifBody}
                            contentContainerStyle={[
                                styles.notifBodyContent,
                                { flexGrow: 1 }
                            ]}
                            showsVerticalScrollIndicator={true}
                            indicatorStyle="default"
                            scrollEnabled={true}
                            nestedScrollEnabled={true}
                        >
                            <View style={styles.notifSection}>
                                <Text style={styles.notifSectionTitle}>
                                    System Status
                                </Text>

                                <View style={styles.notifItem}>
                                    <View
                                        style={[
                                            styles.notifItemDot,
                                            { backgroundColor: "#22C55E" },
                                        ]}
                                    />
                                    <View style={styles.notifItemContent}>
                                        <Text style={styles.notifItemLabel}>
                                            App Notification
                                        </Text>
                                        <Text style={styles.notifItemText}>
                                            {reminderStatus ||
                                                "All systems operational"}
                                        </Text>
                                    </View>
                                </View>

                                {dashboardWarnings.map((warning, idx) => (
                                    <View
                                        key={idx}
                                        style={styles.notifItem}
                                    >
                                        <View
                                            style={[
                                                styles.notifItemDot,
                                                {
                                                    backgroundColor: "#F59E0B",
                                                },
                                            ]}
                                        />
                                        <View style={styles.notifItemContent}>
                                            <Text style={styles.notifItemLabel}>
                                                Warning
                                            </Text>
                                            <Text style={styles.notifItemText}>
                                                {warning}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>

                            <View
                                style={[
                                    styles.notifSection,
                                    { marginTop: spacing.sm },
                                ]}
                            >
                                <View style={styles.notifSectionHeader}>
                                    <Text style={styles.notifSectionTitle}>
                                        Upcoming Reminders
                                    </Text>
                                    <View style={styles.notifCountBadge}>
                                        <Text
                                            style={
                                                styles.notifCountBadgeText
                                            }
                                        >
                                            {upcomingRecurring.length}
                                        </Text>
                                    </View>
                                </View>

                                {upcomingRecurring.length > 0 ? (
                                    upcomingRecurring
                                        .slice(0, 10)
                                        .map((item, index) => {
                                            const dueText = getDueText(
                                                item.next_due_date
                                            );
                                            const isOverdue =
                                                dueText.startsWith("Overdue");
                                            const itemColor = isOverdue
                                                ? "#FF6B6B"
                                                : "#F59E0B";

                                            return (
                                                <View
                                                    key={index}
                                                    style={
                                                        styles.notifReminderItem
                                                    }
                                                >
                                                    <View
                                                        style={[
                                                            styles.notifReminderAccent,
                                                            {
                                                                backgroundColor:
                                                                    itemColor,
                                                            },
                                                        ]}
                                                    />
                                                    <View
                                                        style={
                                                            styles.notifReminderLeft
                                                        }
                                                    >
                                                        <Text
                                                            style={
                                                                styles.notifReminderTitle
                                                            }
                                                            numberOfLines={1}
                                                        >
                                                            {item.description ||
                                                                "Recurring Expense"}
                                                        </Text>
                                                        <Text
                                                            style={[
                                                                styles.notifReminderDue,
                                                                {
                                                                    color: itemColor,
                                                                },
                                                            ]}
                                                        >
                                                            {dueText}
                                                        </Text>
                                                    </View>
                                                    <Text
                                                        style={
                                                            styles.notifReminderAmt
                                                        }
                                                    >
                                                        Rs.
                                                        {Number(
                                                            item.amount || 0
                                                        ).toFixed(2)}
                                                    </Text>
                                                </View>
                                            );
                                        })
                                ) : (
                                    <View style={styles.notifEmpty}>
                                        <Ionicons
                                            name="notifications-off-outline"
                                            size={32}
                                            color={colors.textMuted}
                                        />
                                        <Text
                                            style={styles.notifEmptyText}
                                        >
                                            No upcoming financial reminders
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </ScrollView>

                        <View style={styles.notifFooter}>
                            <AppButton
                                title="Refresh Sync"
                                onPress={async () => {
                                    await scheduleDashboardReminders(
                                        upcomingRecurring,
                                        true
                                    );
                                    Alert.alert(
                                        "Success",
                                        "Reminders refreshed and synced"
                                    );
                                }}
                                variant="ghost"
                                iconName="refresh-outline"
                                style={styles.notifFooterBtn}
                            />
                        </View>
                    </View>
                </View>
            </Modal>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                    styles.scrollContent,
                    { backgroundColor: colors.bgScreen },
                ]}
            >
                <LinearGradient
                    colors={[colors.gradStart, colors.gradMid, colors.gradEnd]}
                    style={styles.header}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={styles.headerRow}>
                        <Pressable
                            onPress={() => setMenuVisible(true)}
                            style={styles.menuBtn}
                        >
                            <Ionicons name="menu" size={24} color="#fff" />
                        </Pressable>

                        <RNImage
                            source={
                                isMobile
                                    ? require("../assets/logo-white-mobile.png")
                                    : require("../assets/logo-white.png")
                            }
                            style={[
                                styles.logo,
                                !isMobile && {
                                    width: 200,
                                    height: 80,
                                    borderRadius: 10,
                                },
                            ]}
                        />

                        <View style={styles.headerText}>
                            <Text
                                style={styles.greeting}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                            >
                                Expense Tracker
                            </Text>

                            <View
                                style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 10,
                                }}
                            >
                                <Pressable
                                    hitSlop={10}
                                    onPress={() => changeMonth(-1)}
                                >
                                    <Ionicons
                                        name="chevron-back"
                                        size={16}
                                        color="rgba(255,255,255,0.7)"
                                    />
                                </Pressable>

                                <Text style={styles.month}>
                                    {dashboardDate.toLocaleString("default", {
                                        month: "long",
                                        year: "numeric",
                                    })}
                                </Text>

                                <Pressable
                                    hitSlop={10}
                                    onPress={() => changeMonth(1)}
                                    disabled={isCurrentMonth(dashboardDate)}
                                >
                                    <Ionicons
                                        name="chevron-forward"
                                        size={16}
                                        color={
                                            isCurrentMonth(dashboardDate)
                                                ? "rgba(255,255,255,0.2)"
                                                : "rgba(255,255,255,0.7)"
                                        }
                                    />
                                </Pressable>
                            </View>
                        </View>

                        <Pressable
                            onPress={() => setNotifVisible(true)}
                            style={({ pressed }) => [
                                styles.notifBtn,
                                pressed && { opacity: 0.7 },
                            ]}
                        >
                            <Ionicons
                                name="notifications"
                                size={24}
                                color="#fff"
                            />
                            {upcomingRecurring.length > 0 && (
                                <View style={styles.notifBadge} />
                            )}
                        </Pressable>
                    </View>

                    <View style={styles.balanceCard}>
                        <Text style={styles.balanceLabel}>TOTAL SPENT</Text>
                        <Text
                            style={styles.balanceAmt}
                            adjustsFontSizeToFit
                            numberOfLines={1}
                        >
                            Rs.{total.toLocaleString()}
                        </Text>
                        <Text style={styles.balanceSub}>
                            {expenseCount} transactions this period
                        </Text>
                    </View>
                </LinearGradient>

                <View
                    style={[
                        styles.body,
                        { width: bodyWidth, alignSelf: "center" },
                    ]}
                >
                    {dashboardWarnings.length > 0 ? (
                        <View style={styles.warningCard}>
                            <Text style={styles.warningTitle}>
                                Some data could not be loaded
                            </Text>
                            {dashboardWarnings.map((warning, index) => (
                                <Text
                                    key={`${warning}-${index}`}
                                    style={styles.warningText}
                                >
                                    • {warning}
                                </Text>
                            ))}
                        </View>
                    ) : null}

                    <View style={styles.setBudgetCardNew}>
                        <LinearGradient
                            colors={[colors.violet, "transparent"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.topAccent}
                        />
                        <LinearGradient
                            colors={[
                                "rgba(108,99,255,0.06)",
                                "transparent",
                            ]}
                            style={styles.setBudgetGrad}
                        >
                            <View style={styles.setBudgetHeader}>
                                <View style={styles.overviewIconWrap}>
                                    <LinearGradient
                                        colors={["#6C63FF", "#A855F7"]}
                                        style={styles.overviewIconGrad}
                                    >
                                        <Ionicons
                                            name="wallet"
                                            size={16}
                                            color="#fff"
                                        />
                                    </LinearGradient>
                                </View>

                                <View style={{ flex: 1 }}>
                                    <Text style={styles.setBudgetTitle}>
                                        Set Monthly Budget
                                    </Text>
                                    <Text style={styles.setBudgetSub}>
                                        Current: Rs.{budgetData.monthly_budget}
                                    </Text>
                                </View>
                            </View>

                            <View
                                style={{
                                    position: "relative",
                                    marginBottom: spacing.md,
                                    justifyContent: "center",
                                }}
                            >
                                <View
                                    style={{
                                        position: "absolute",
                                        left: 16,
                                        zIndex: 1,
                                        elevation: 1,
                                    }}
                                >
                                    <Text
                                        style={{
                                            fontSize: 16,
                                            color: colors.textMuted,
                                            fontWeight: "700",
                                        }}
                                    >
                                        Rs.
                                    </Text>
                                </View>

                                <AppInput
                                    placeholder="Enter budget amount"
                                    keyboardType="numeric"
                                    value={budgetAmount}
                                    onChangeText={setBudgetAmount}
                                    style={{ paddingLeft: 42 }}
                                    containerStyle={{ marginBottom: 0 }}
                                />
                            </View>

                            <Pressable
                                onPress={handleSetBudget}
                                disabled={budgetLoading}
                                style={({ pressed }) => [
                                    styles.setBudgetBtn,
                                    pressed && { opacity: 0.82 },
                                ]}
                            >
                                <LinearGradient
                                    colors={[
                                        "#6C63FF",
                                        "#A855F7",
                                        "#EC4899",
                                    ]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.setBudgetBtnGrad}
                                >
                                    <Ionicons
                                        name="checkmark-circle-outline"
                                        size={20}
                                        color="#fff"
                                    />
                                    <Text style={styles.setBudgetBtnText}>
                                        {budgetLoading
                                            ? "Updating..."
                                            : "Set Budget"}
                                    </Text>
                                </LinearGradient>
                            </Pressable>
                        </LinearGradient>
                    </View>

                    <View
                        style={[
                            styles.statsRow,
                            {
                                flexWrap: "wrap",
                                justifyContent: "flex-start",
                            },
                        ]}
                    >
                        <StatCard
                            label="Budget"
                            value={`Rs.${budgetData.monthly_budget}`}
                            iconName="wallet-outline"
                            gradColors={[
                                colors.gradStart,
                                colors.gradMid,
                                colors.gradEnd,
                            ]}
                            style={{
                                width: `${100 / columnCount - 2}%`,
                            }}
                        />
                        <StatCard
                            label="Remaining"
                            value={`Rs.${budgetData.remaining}`}
                            iconName="checkmark-circle-outline"
                            gradColors={["#22C55E", "#2DD4BF"]}
                            style={{
                                width: `${100 / columnCount - 2}%`,
                            }}
                        />
                        <StatCard
                            label="Average Expense"
                            value={`Rs.${analyticsSummary.average_spent || 0}`}
                            iconName="analytics-outline"
                            gradColors={["#8B5CF6", "#A855F7"]}
                            style={{
                                width: `${100 / columnCount - 2}%`,
                            }}
                        />
                        <StatCard
                            label="Top Category"
                            value={analyticsSummary.top_category?.name || "None"}
                            iconName="pricetag-outline"
                            gradColors={["#14B8A6", "#0EA5E9"]}
                            style={{
                                width: `${100 / columnCount - 2}%`,
                            }}
                        />
                        <StatCard
                            label="Monthly Recurring"
                            value={`Rs.${analyticsSummary.monthly_recurring_total || 0}`}
                            iconName="repeat-outline"
                            gradColors={["#7C3AED", "#6D28D9"]}
                            style={{
                                width: `${100 / columnCount - 2}%`,
                            }}
                        />
                        <StatCard
                            label="Upcoming Recurring"
                            value={upcomingRecurring.length || 0}
                            iconName="calendar-outline"
                            gradColors={["#F59E0B", "#F97316"]}
                            style={{
                                width: `${100 / columnCount - 2}%`,
                            }}
                        />
                    </View>

                    <View style={styles.budgetProgressCard}>
                        <View style={styles.bpHeaderRow}>
                            <View style={styles.bpTitleWrap}>
                                <View style={styles.bpIconWrap}>
                                    <LinearGradient
                                        colors={progressGrad}
                                        style={styles.bpIconGrad}
                                    >
                                        <Ionicons
                                            name="wallet"
                                            size={16}
                                            color="#fff"
                                        />
                                    </LinearGradient>
                                </View>
                                <Text style={styles.bpTitle}>
                                    Budget Progress
                                </Text>
                            </View>

                            <View
                                style={[
                                    styles.bpPctBadge,
                                    progress >= 90
                                        ? styles.bpPctBadgeDanger
                                        : progress >= 80
                                            ? styles.bpPctBadgeWarnStrong
                                            : progress >= 70
                                                ? styles.bpPctBadgeWarn
                                                : styles.bpPctBadgeOk,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.bpPctText,
                                        progress >= 90
                                            ? { color: "#FF6B6B" }
                                            : progress >= 80
                                                ? { color: "#F59E0B" }
                                                : progress >= 70
                                                    ? { color: "#FDCB6E" }
                                                    : { color: colors.violet },
                                    ]}
                                >
                                    {progress}%
                                </Text>
                            </View>
                        </View>

                        <View style={styles.bpTrack}>
                            <LinearGradient
                                colors={progressGrad}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[
                                    styles.bpFill,
                                    { width: `${progress}%` },
                                ]}
                            />
                        </View>

                        <View style={styles.bpStatsRow}>
                            <View style={styles.bpStat}>
                                <View
                                    style={[
                                        styles.bpStatDot,
                                        { backgroundColor: "#6C63FF" },
                                    ]}
                                />
                                <View>
                                    <Text style={styles.bpStatLabel}>
                                        Spent
                                    </Text>
                                    <Text style={styles.bpStatValue}>
                                        Rs.{budgetData.spent}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.bpDivider} />

                            <View style={styles.bpStat}>
                                <View
                                    style={[
                                        styles.bpStatDot,
                                        { backgroundColor: "#22C55E" },
                                    ]}
                                />
                                <View>
                                    <Text style={styles.bpStatLabel}>
                                        Remaining
                                    </Text>
                                    <Text style={styles.bpStatValue}>
                                        Rs.{budgetData.remaining}
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.bpDivider} />

                            <View style={styles.bpStat}>
                                <View
                                    style={[
                                        styles.bpStatDot,
                                        { backgroundColor: "#F59E0B" },
                                    ]}
                                />
                                <View>
                                    <Text style={styles.bpStatLabel}>
                                        Total Budget
                                    </Text>
                                    <Text style={styles.bpStatValue}>
                                        Rs.{budgetData.monthly_budget}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        {budgetWarningMessage && (
                            <View
                                style={[
                                    styles.exceededBanner,
                                    {
                                        backgroundColor:
                                            budgetWarningMessage.bg,
                                        borderColor:
                                            budgetWarningMessage.border,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={budgetWarningMessage.icon}
                                    size={14}
                                    color={budgetWarningMessage.color}
                                />
                                <Text
                                    style={[
                                        styles.exceededBannerTxt,
                                        {
                                            color:
                                                budgetWarningMessage.color,
                                        },
                                    ]}
                                >
                                    {" "}
                                    {budgetWarningMessage.text}
                                </Text>
                            </View>
                        )}
                    </View>

                    <View style={styles.overviewCard}>
                        <View style={styles.overviewHeader}>
                            <View style={styles.overviewIconWrap}>
                                <LinearGradient
                                    colors={["#EC4899", "#F43F5E"]}
                                    style={styles.overviewIconGrad}
                                >
                                    <Ionicons
                                        name="calendar"
                                        size={16}
                                        color="#fff"
                                    />
                                </LinearGradient>
                            </View>
                            <Text style={styles.overviewTitle}>
                                This Month Overview
                            </Text>
                        </View>

                        <View style={styles.overviewBoxRow}>
                            <View style={styles.overviewBox}>
                                <LinearGradient
                                    colors={[
                                        "rgba(236,72,153,0.15)",
                                        "rgba(244,63,94,0.06)",
                                    ]}
                                    style={styles.overviewBoxGrad}
                                >
                                    <Text style={styles.overviewBoxLabel}>
                                        Current Month
                                    </Text>
                                    <Text
                                        style={styles.overviewBoxValue}
                                        adjustsFontSizeToFit
                                        numberOfLines={1}
                                    >
                                        Rs.{comparison.current_month_total || 0}
                                    </Text>
                                    <View
                                        style={[
                                            styles.overviewAccent,
                                            { backgroundColor: "#EC4899" },
                                        ]}
                                    />
                                </LinearGradient>
                            </View>

                            <View style={styles.overviewBox}>
                                <LinearGradient
                                    colors={[
                                        "rgba(108,99,255,0.15)",
                                        "rgba(168,85,247,0.06)",
                                    ]}
                                    style={styles.overviewBoxGrad}
                                >
                                    <Text style={styles.overviewBoxLabel}>
                                        Previous Month
                                    </Text>
                                    <Text
                                        style={styles.overviewBoxValue}
                                        adjustsFontSizeToFit
                                        numberOfLines={1}
                                    >
                                        Rs.{comparison.previous_month_total || 0}
                                    </Text>
                                    <View
                                        style={[
                                            styles.overviewAccent,
                                            { backgroundColor: "#6C63FF" },
                                        ]}
                                    />
                                </LinearGradient>
                            </View>
                        </View>

                        <View
                            style={[
                                styles.changeChip,
                                comparisonPositive
                                    ? styles.changeChipRed
                                    : styles.changeChipGreen,
                            ]}
                        >
                            <Ionicons
                                name={
                                    comparisonPositive
                                        ? "trending-up"
                                        : "trending-down"
                                }
                                size={15}
                                color={
                                    comparisonPositive
                                        ? "#FF6B6B"
                                        : "#22C55E"
                                }
                            />
                            <Text
                                style={[
                                    styles.changeChipText,
                                    {
                                        color: comparisonPositive
                                            ? "#FF6B6B"
                                            : "#22C55E",
                                    },
                                ]}
                            >
                                Rs.{comparison.change_amount || 0} (
                                {comparison.change_percent || 0}%)
                                {comparisonPositive
                                    ? " more than last month"
                                    : " less than last month"}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.quickActionsWrap}>
                        <View style={styles.quickActionsHeader}>
                            <View style={styles.quickActionsAccentLine} />
                            <Text style={styles.quickActionsTitle}>
                                QUICK ACTIONS
                            </Text>
                            <View style={styles.quickActionsAccentLine} />
                        </View>

                        <View style={styles.navGrid}>
                            {quickCards.map((item) => (
                                <Pressable
                                    key={item.route}
                                    style={({ pressed }) => [
                                        styles.navTile,
                                        {
                                            width: `${100 /
                                                (isMobile
                                                    ? 2
                                                    : isTablet
                                                        ? 4
                                                        : 6) -
                                                2
                                                }%`,
                                        },
                                        pressed && {
                                            opacity: 0.75,
                                            transform: [{ scale: 0.97 }],
                                        },
                                    ]}
                                    onPress={() => router.push(item.route)}
                                >
                                    <LinearGradient
                                        colors={item.g}
                                        style={styles.navIconNew}
                                    >
                                        <Ionicons
                                            name={item.icon}
                                            size={20}
                                            color="#fff"
                                        />
                                    </LinearGradient>
                                    <Text style={styles.navLabel}>
                                        {item.label}
                                    </Text>
                                    <Ionicons
                                        name="chevron-forward"
                                        size={12}
                                        color={colors.textMuted}
                                        style={{ marginTop: 2 }}
                                    />
                                </Pressable>
                            ))}
                        </View>
                    </View>

                    <Pressable
                        style={({ pressed }) => [
                            styles.clearAllBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={handleClearAll}
                    >
                        <LinearGradient
                            colors={["#FF4757", "#FF6B81"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.clearAllGrad}
                        >
                            <View style={styles.clearAllIconWrap}>
                                <Ionicons
                                    name="trash-outline"
                                    size={20}
                                    color="#fff"
                                />
                            </View>
                            <View>
                                <Text style={styles.clearAllTitle}>
                                    Clear All Expenses
                                </Text>
                                <Text style={styles.clearAllSub}>
                                    This action cannot be undone
                                </Text>
                            </View>
                            <Ionicons
                                name="chevron-forward"
                                size={18}
                                color="rgba(255,255,255,0.7)"
                                style={{ marginLeft: "auto" }}
                            />
                        </LinearGradient>
                    </Pressable>
                </View>
            </ScrollView>

            <FloatingBottomNav activeTab="home" />
        </View>
    );
}

const createStyles = (colors, isMobile) =>
    StyleSheet.create({
        screen: {
            flex: 1,
            backgroundColor: colors.bgDark,
        },
        scrollContent: {
            paddingBottom: 150,
        },
        loadingScreen: {
            flex: 1,
            backgroundColor: colors.bgDark,
            justifyContent: "center",
            alignItems: "center",
        },
        loadingText: {
            color: colors.textPrimary,
            fontSize: 16,
            fontWeight: "600",
        },
        header: {
            paddingTop: 56,
            paddingBottom: 32,
            paddingHorizontal: spacing.xl,
        },
        headerRow: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: spacing.xl,
        },
        menuBtn: {
            width: 42,
            height: 42,
            borderRadius: 21,
            backgroundColor: "rgba(255,255,255,0.15)",
            alignItems: "center",
            justifyContent: "center",
            marginRight: spacing.sm,
        },
        logo: {
            width: 42,
            height: 42,
            borderRadius: 6,
            marginRight: spacing.sm,
            resizeMode: "contain",
        },
        headerText: {
            flex: 1,
        },
        greeting: {
            fontSize: 18,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -0.2,
        },
        month: {
            fontSize: 13,
            color: "rgba(255,255,255,0.65)",
            marginTop: 2,
        },
        balanceCard: {
            backgroundColor: "rgba(255,255,255,0.12)",
            borderRadius: radius.xl,
            padding: spacing.base,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.2)",
        },
        balanceLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: "rgba(255,255,255,0.65)",
            letterSpacing: 1.5,
        },
        balanceAmt: {
            fontSize: 40,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -1,
            marginVertical: 4,
            includeFontPadding: false,
        },
        balanceSub: {
            fontSize: 13,
            color: "rgba(255,255,255,0.65)",
        },
        body: {
            padding: spacing.xl,
        },
        warningCard: {
            backgroundColor: "rgba(245,158,11,0.10)",
            borderColor: "rgba(245,158,11,0.30)",
            borderWidth: 1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.base,
        },
        warningTitle: {
            color: "#F59E0B",
            fontSize: 14,
            fontWeight: "800",
            marginBottom: spacing.xs,
        },
        warningText: {
            color: colors.textSecondary,
            fontSize: 13,
            lineHeight: 20,
        },
        statsRow: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
            marginBottom: spacing.base,
            justifyContent: "flex-start",
        },
        budgetProgressCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        bpHeaderRow: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: spacing.md,
        },
        bpTitleWrap: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
        },
        bpIconWrap: {},
        bpIconGrad: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        bpTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        bpPctBadge: {
            paddingHorizontal: 12,
            paddingVertical: 4,
            borderRadius: radius.full,
            borderWidth: 1,
        },
        bpPctBadgeDanger: {
            backgroundColor: "rgba(255,107,107,0.12)",
            borderColor: "rgba(255,107,107,0.3)",
        },
        bpPctBadgeWarnStrong: {
            backgroundColor: "rgba(245,158,11,0.14)",
            borderColor: "rgba(245,158,11,0.35)",
        },
        bpPctBadgeWarn: {
            backgroundColor: "rgba(245,158,11,0.12)",
            borderColor: "rgba(245,158,11,0.3)",
        },
        bpPctBadgeOk: {
            backgroundColor: "rgba(108,99,255,0.12)",
            borderColor: "rgba(108,99,255,0.3)",
        },
        bpPctText: {
            fontSize: 14,
            fontWeight: "800",
        },
        bpTrack: {
            height: 12,
            backgroundColor: colors.surface3,
            borderRadius: radius.full,
            overflow: "hidden",
            marginBottom: spacing.lg,
        },
        bpFill: {
            height: "100%",
            borderRadius: radius.full,
        },
        bpStatsRow: {
            flexDirection: "row",
            alignItems: "center",
        },
        bpStat: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
        },
        bpStatDot: {
            width: 8,
            height: 8,
            borderRadius: 4,
        },
        bpStatLabel: {
            color: colors.textMuted,
            fontSize: 11,
        },
        bpStatValue: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "800",
            marginTop: 2,
        },
        bpDivider: {
            width: 1,
            height: 32,
            backgroundColor: colors.border,
            marginHorizontal: 8,
        },
        exceededBanner: {
            flexDirection: "row",
            alignItems: "center",
            borderWidth: 1,
            borderRadius: radius.lg,
            paddingHorizontal: spacing.md,
            paddingVertical: 8,
            marginTop: spacing.md,
        },
        exceededBannerTxt: {
            fontSize: 12,
            fontWeight: "600",
            flex: 1,
        },
        overviewCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        overviewHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        overviewIconWrap: {},
        overviewIconGrad: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        overviewTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        overviewBoxRow: {
            flexDirection: "row",
            gap: spacing.md,
            marginBottom: spacing.md,
        },
        overviewBox: {
            flex: 1,
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        overviewBoxGrad: {
            padding: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            position: "relative",
            overflow: "hidden",
        },
        overviewBoxLabel: {
            color: colors.textMuted,
            fontSize: 11,
            fontWeight: "600",
            marginBottom: 6,
        },
        overviewBoxValue: {
            color: colors.textPrimary,
            fontSize: 18,
            fontWeight: "900",
            letterSpacing: -0.5,
        },
        overviewAccent: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 3,
            borderBottomLeftRadius: radius.lg,
            borderBottomRightRadius: radius.lg,
        },
        changeChip: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 12,
            paddingVertical: 8,
            borderRadius: radius.lg,
            borderWidth: 1,
        },
        changeChipRed: {
            backgroundColor: "rgba(255,107,107,0.08)",
            borderColor: "rgba(255,107,107,0.2)",
        },
        changeChipGreen: {
            backgroundColor: "rgba(34,197,94,0.08)",
            borderColor: "rgba(34,197,94,0.2)",
        },
        changeChipText: {
            fontSize: 13,
            fontWeight: "700",
            flexShrink: 1,
            flexWrap: "wrap",
        },
        setBudgetCardNew: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            marginBottom: spacing.base,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: colors.glassBorder,
            shadowColor: "#6C63FF",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.12,
            shadowRadius: 8,
            elevation: 3,
        },
        topAccent: {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            zIndex: 1,
        },
        setBudgetGrad: {
            padding: spacing.lg,
        },
        setBudgetHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        setBudgetTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        setBudgetSub: {
            fontSize: 12,
            color: colors.textMuted,
            marginTop: 1,
        },
        setBudgetBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        setBudgetBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 15,
            borderRadius: radius.lg,
        },
        setBudgetBtnText: {
            color: "#fff",
            fontSize: 16,
            fontWeight: "800",
            letterSpacing: 0.4,
        },
        quickActionsWrap: {
            marginBottom: spacing.xl,
        },
        quickActionsHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            marginBottom: spacing.md,
        },
        quickActionsAccentLine: {
            flex: 1,
            height: 1,
            backgroundColor: colors.border,
        },
        quickActionsTitle: {
            fontSize: 11,
            fontWeight: "800",
            color: colors.textMuted,
            letterSpacing: 1.8,
        },
        navGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
        },
        navTile: {
            backgroundColor: colors.surface1,
            borderRadius: radius.lg,
            padding: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.sm,
            flexDirection: "column",
            alignItems: "flex-start",
            minWidth: 130,
        },
        navIconNew: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: spacing.sm,
        },
        navLabel: {
            fontSize: 12,
            fontWeight: "700",
            color: colors.textPrimary,
            marginBottom: 2,
        },
        clearAllBtn: {
            borderRadius: radius.xl,
            overflow: "hidden",
            marginTop: spacing.sm,
            ...appShadows.card,
        },
        clearAllGrad: {
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            gap: 14,
        },
        clearAllIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        clearAllTitle: {
            color: "#fff",
            fontSize: 15,
            fontWeight: "800",
        },
        clearAllSub: {
            color: "rgba(255,255,255,0.65)",
            fontSize: 12,
            marginTop: 1,
        },
        modalOverlay: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.35)",
            flexDirection: "row",
        },
        drawer: {
            width: "82%",
            maxWidth: 360,
            backgroundColor: colors.bgDark,
            overflow: "hidden",
            borderTopRightRadius: radius.xl,
            borderBottomRightRadius: radius.xl,
            borderRightWidth: 1,
            borderColor: colors.border,
        },
        drawerDesktop: {
            width: 360,
        },
        overlayTouch: {
            flex: 1,
        },
        drawerTop: {
            paddingTop: 54,
            paddingBottom: 24,
            paddingHorizontal: 20,
        },
        drawerTopRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
        },
        closeBtn: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: "rgba(255,255,255,0.15)",
            alignItems: "center",
            justifyContent: "center",
            marginLeft: 12,
        },
        profileRow: {
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
        },
        avatarWrap: {
            width: 62,
            height: 62,
            borderRadius: 31,
            backgroundColor: "#fff",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 14,
        },
        profileTextWrap: {
            flex: 1,
        },
        profileHello: {
            fontSize: 18,
            fontWeight: "800",
            color: "#fff",
        },
        profileName: {
            fontSize: 16,
            fontWeight: "700",
            color: "#fff",
            marginTop: 2,
            textTransform: "capitalize",
        },
        profileEmail: {
            fontSize: 12,
            color: "rgba(255,255,255,0.82)",
            marginTop: 4,
        },
        drawerBody: {
            flex: 1,
            backgroundColor: colors.bgDark,
        },
        drawerBodyContent: {
            paddingHorizontal: 18,
            paddingTop: 18,
            paddingBottom: 32,
        },
        premiumCard: {
            backgroundColor: "#000",
            borderRadius: 18,
            paddingHorizontal: 16,
            paddingVertical: 16,
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 24,
            ...appShadows.card,
        },
        premiumLeft: {
            marginRight: 12,
        },
        premiumTextWrap: {
            flex: 1,
        },
        premiumTitle: {
            fontSize: 16,
            fontWeight: "800",
            color: "#fff",
            marginBottom: 2,
        },
        premiumSub: {
            fontSize: 12,
            color: "rgba(255,255,255,0.8)",
            lineHeight: 18,
        },
        sectionGroup: {
            marginBottom: 8,
        },
        drawerItem: {
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 12,
        },
        drawerItemIcon: {
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 16,
        },
        drawerItemText: {
            fontSize: 17,
            fontWeight: "500",
            color: colors.textPrimary,
        },
        separator: {
            height: 1,
            backgroundColor: "rgba(255,255,255,0.12)",
            marginVertical: 8,
        },
        privacyText: {
            fontSize: 12,
            color: colors.textMuted,
            textAlign: "center",
            fontWeight: "600",
            marginTop: 18,
        },
        notifBtn: {
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: "rgba(255,255,255,0.15)",
            alignItems: "center",
            justifyContent: "center",
            marginLeft: spacing.sm,
        },
        notifBadge: {
            position: "absolute",
            top: 10,
            right: 10,
            width: 10,
            height: 10,
            borderRadius: 5,
            backgroundColor: "#FF6B6B",
            borderWidth: 2,
            borderColor: "#6C63FF",
        },
        notifOverlay: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.55)",
            justifyContent: isMobile ? "center" : "flex-start",
            alignItems: isMobile ? "center" : "flex-end",
            paddingHorizontal: isMobile ? 16 : 0,
        },
        notifContainer: {
            marginTop: isMobile ? 0 : spacing.xxl + 20,
            marginRight: isMobile ? 0 : spacing.lg,
            width: isMobile ? "100%" : 340,
            maxWidth: isMobile ? 500 : 340,
            height: isMobile ? "80%" : "auto",
            maxHeight: isMobile ? "90%" : "82%",
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: colors.border,
            ...appShadows.card,
            overflow: "hidden",
            flexDirection: "column",
        },
        notifHeader: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            padding: spacing.lg,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        notifHeaderLeft: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
        },
        notifIconWrap: {
            width: 36,
            height: 36,
            borderRadius: 10,
            backgroundColor: "rgba(108,99,255,0.12)",
            alignItems: "center",
            justifyContent: "center",
        },
        notifTitle: {
            fontSize: 17,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        notifCloseBtn: {
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
        },
        notifBody: {
            flex: 1,
            minHeight: isMobile ? 200 : "auto",
        },
        notifBodyContent: {
            paddingBottom: spacing.xxl + 20,
        },
        notifSection: {
            padding: spacing.lg,
        },
        notifSectionHeader: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: spacing.base,
        },
        notifSectionTitle: {
            fontSize: 13,
            fontWeight: "800",
            color: colors.textSecondary,
            textTransform: "uppercase",
            letterSpacing: 1.2,
            marginBottom: spacing.base,
        },
        notifCountBadge: {
            backgroundColor: "rgba(245,158,11,0.15)",
            borderRadius: radius.full,
            paddingHorizontal: 8,
            paddingVertical: 2,
        },
        notifCountBadgeText: {
            color: "#F59E0B",
            fontSize: 11,
            fontWeight: "800",
        },
        notifItem: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
            backgroundColor: colors.surface2,
            padding: spacing.base,
            borderRadius: radius.lg,
            marginBottom: spacing.sm,
        },
        notifItemDot: {
            width: 8,
            height: 8,
            borderRadius: 4,
            marginTop: 6,
        },
        notifItemContent: {
            flex: 1,
        },
        notifItemLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            marginBottom: 2,
        },
        notifItemText: {
            fontSize: 13,
            color: colors.textPrimary,
            lineHeight: 18,
        },
        notifReminderItem: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface2,
            padding: spacing.md,
            borderRadius: radius.lg,
            marginBottom: spacing.sm,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
            ...appShadows.sm,
        },
        notifReminderAccent: {
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 3,
        },
        notifReminderLeft: {
            flex: 1,
            marginRight: 12,
            marginLeft: 4,
        },
        notifReminderTitle: {
            fontSize: 14,
            fontWeight: "700",
            color: colors.textPrimary,
        },
        notifReminderDue: {
            fontSize: 12,
            fontWeight: "600",
            marginTop: 2,
        },
        notifReminderAmt: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        notifEmpty: {
            alignItems: "center",
            paddingVertical: spacing.xl,
            gap: 12,
        },
        notifEmptyText: {
            fontSize: 14,
            color: colors.textMuted,
            textAlign: "center",
            fontWeight: "500",
        },
        notifFooter: {
            borderTopWidth: 1,
            borderTopColor: colors.border,
            padding: spacing.md,
            backgroundColor: colors.surface1,
        },
        notifFooterBtn: {
            margin: 0,
        },
    });