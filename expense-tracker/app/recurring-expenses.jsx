import {
    View,
    Text,
    StyleSheet,
    FlatList,
    Alert,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useState, useMemo } from "react";
import { Ionicons } from "@expo/vector-icons";

import useProtectedRoute from "../utils/useProtectedRoute";
import {
    getRecurringExpenses,
    deleteRecurringExpense,
    toggleRecurringExpenseStatus,
    processDueRecurringExpenses,
} from "../utils/recurringExpenseService";
import { getCategories } from "../utils/categoryService";
import {
    getAnalyticsSummary,
    getPeriodComparison,
} from "../utils/analyticsService";
import EmptyState from "../components/EmptyState";
import FloatingBottomNav from "../components/FloatingBottomNav";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

function getReminderLabel(reminderDaysBefore) {
    if (reminderDaysBefore === 0) return "Same Day";
    if (reminderDaysBefore === 1) return "1 Day Before";
    if (reminderDaysBefore === 3) return "3 Days Before";
    return `${reminderDaysBefore} Days Before`;
}

function formatDateLabel(value) {
    if (!value) return "";
    try {
        return new Date(value).toLocaleDateString();
    } catch {
        return value;
    }
}

function getDueText(dateStr) {
    if (!dateStr) return "Unknown";

    const due = new Date(dateStr);
    const today = new Date();

    due.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return `Overdue by ${Math.abs(diffDays)}d`;
    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    return `Due in ${diffDays}d`;
}

export default function RecurringExpensesScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [upcomingRecurring, setUpcomingRecurring] = useState([]);
    const [comparison, setComparison] = useState({});

    const getCategoryDisplay = useCallback(
        (categoryName) => colors.categories[categoryName] || colors.categories["Other"],
        [colors]
    );

    const categoryMap = useMemo(() => {
        return categories.reduce((map, category) => {
            map[String(category.id)] = category.category_name;
            return map;
        }, {});
    }, [categories]);

    const safeGoBack = () => {
        try {
            if (router.canGoBack && router.canGoBack()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/dashboard");
    };

    const loadRecurringExpenses = useCallback(
        async (showSpinner = true) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                } else {
                    setRefreshing(true);
                }

                const [data, catData, summaryData, comparisonData] = await Promise.all([
                    getRecurringExpenses(false),
                    getCategories(),
                    getAnalyticsSummary("month"),
                    getPeriodComparison(),
                ]);

                setItems(data || []);
                setCategories(catData || []);
                setUpcomingRecurring(summaryData?.upcoming_recurring_payments || []);
                setComparison(comparisonData || {});
            } catch (error) {
                console.log(
                    "Recurring expenses load error:",
                    error?.response?.data || error?.message || error
                );
                Alert.alert("Error", "Failed to load recurring expenses");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        []
    );

    useFocusEffect(
        useCallback(() => {
            if (!isAuthenticated) return;
            loadRecurringExpenses(true);
        }, [isAuthenticated, loadRecurringExpenses])
    );

    const handleDelete = async (id) => {
        Alert.alert("Delete", "Remove this recurring expense?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await deleteRecurringExpense(String(id));
                        await loadRecurringExpenses(false);
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete recurring expense");
                    }
                },
            },
        ]);
    };

    const handleToggle = async (id) => {
        try {
            await toggleRecurringExpenseStatus(String(id));
            await loadRecurringExpenses(false);
        } catch (error) {
            Alert.alert("Error", "Failed to update recurring expense status");
        }
    };

    const handleProcessDue = async () => {
        try {
            const result = await processDueRecurringExpenses(true);

            Alert.alert(
                "Success",
                `Processed items: ${result.processed_items || 0}\nProcessed occurrences: ${result.processed_occurrences || 0
                }\nCreated expenses: ${result.created_expenses || 0}\nSkipped duplicates: ${result.skipped_duplicates || 0
                }`
            );

            await loadRecurringExpenses(false);
        } catch (error) {
            Alert.alert("Error", "Failed to process due recurring expenses");
        }
    };

    const handleEdit = (item) => {
        router.push({
            pathname: "/edit-recurring-expense",
            params: {
                id: String(item.id),
                category_id: String(item.category_id),
                amount: String(item.amount),
                description: item.description || "",
                frequency: item.frequency || "monthly",
                next_due_date: item.next_due_date || "",
                reminder_days_before:
                    item.reminder_days_before !== undefined
                        ? String(item.reminder_days_before)
                        : "1",
                is_active: String(Boolean(item.is_active)),
            },
        });
    };

    const activeCount = useMemo(
        () => items.filter((item) => item.is_active).length,
        [items]
    );

    const totalMonthly = useMemo(
        () =>
            items
                .filter((item) => item.is_active)
                .reduce((sum, item) => sum + Number(item.amount || 0), 0),
        [items]
    );

    const currentRecurringTotal = Number(
        comparison?.scheduled_current_month_recurring_total || 0
    );
    const previousRecurringTotal = Number(
        comparison?.scheduled_previous_month_recurring_total || 0
    );

    const recurringComparisonPositive =
        currentRecurringTotal > previousRecurringTotal;

    const recurringChangeAmount = Math.abs(
        currentRecurringTotal - previousRecurringTotal
    );

    const recurringChangeText =
        recurringChangeAmount === 0
            ? "No change in recurring budget"
            : `Rs.${recurringChangeAmount.toLocaleString()} ${recurringComparisonPositive
                ? "more than last month"
                : "less than last month"
            }`;

    const listHeader = (
        <View>
            <LinearGradient
                colors={["#6C63FF", "#A855F7", "#EC4899"]}
                style={styles.heroBg}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <Pressable onPress={safeGoBack} style={styles.backBtn}>
                    <View style={styles.backCircle}>
                        <Ionicons
                            name="chevron-back"
                            size={20}
                            color={colors.textPrimary}
                        />
                    </View>
                </Pressable>

                <View style={styles.heroTitleRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.pageTitle}>Recurring</Text>
                        <Text style={styles.pageSubtitle}>
                            Manage your repeating expenses & reminders
                        </Text>
                    </View>

                    <Pressable
                        style={({ pressed }) => [
                            styles.addBtn,
                            pressed && { opacity: 0.8 },
                        ]}
                        onPress={() => router.push("/add-recurring-expense")}
                    >
                        <LinearGradient
                            colors={["rgba(255,255,255,0.25)", "rgba(255,255,255,0.1)"]}
                            style={styles.addBtnGrad}
                        >
                            <Ionicons name="add" size={22} color="#fff" />
                        </LinearGradient>
                    </Pressable>
                </View>

                <View style={styles.statsStrip}>
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{items.length}</Text>
                        <Text style={styles.statLabel}>Total</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{activeCount}</Text>
                        <Text style={styles.statLabel}>Active</Text>
                    </View>
                    <View style={styles.statDivider} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>₹{totalMonthly.toLocaleString()}</Text>
                        <Text style={styles.statLabel}>Active Total</Text>
                    </View>
                </View>
            </LinearGradient>

            <Pressable
                style={({ pressed }) => [
                    styles.processBtn,
                    pressed && { opacity: 0.8 },
                ]}
                onPress={handleProcessDue}
            >
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.processBtnGrad}
                >
                    <View style={styles.processBtnIcon}>
                        <Ionicons name="repeat-outline" size={18} color="#fff" />
                    </View>
                    <View>
                        <Text style={styles.processBtnTitle}>Process Due Expenses</Text>
                        <Text style={styles.processBtnSub}>
                            Auto-create expenses for overdue recurring items
                        </Text>
                    </View>
                    <Ionicons
                        name="chevron-forward"
                        size={16}
                        color="rgba(255,255,255,0.7)"
                        style={{ marginLeft: "auto" }}
                    />
                </LinearGradient>
            </Pressable>

            <View style={styles.overviewCard}>
                <View style={styles.overviewHeader}>
                    <View style={styles.overviewIconWrap}>
                        <LinearGradient
                            colors={["#2DD4BF", "#22C55E"]}
                            style={styles.overviewIconGrad}
                        >
                            <Ionicons name="repeat" size={16} color="#fff" />
                        </LinearGradient>
                    </View>
                    <Text style={styles.overviewTitle}>Recurring Overview</Text>
                </View>

                <View style={styles.overviewBoxRow}>
                    <View style={styles.overviewBox}>
                        <LinearGradient
                            colors={["rgba(45,212,191,0.15)", "rgba(34,197,94,0.06)"]}
                            style={styles.overviewBoxGrad}
                        >
                            <Text style={styles.overviewBoxLabel}>Current Recurring</Text>
                            <Text
                                style={styles.overviewBoxValue}
                                adjustsFontSizeToFit
                                numberOfLines={1}
                            >
                                Rs.{currentRecurringTotal}
                            </Text>
                            <View
                                style={[
                                    styles.overviewAccent,
                                    { backgroundColor: "#2DD4BF" },
                                ]}
                            />
                        </LinearGradient>
                    </View>
                    <View style={styles.overviewBox}>
                        <LinearGradient
                            colors={["rgba(108,99,255,0.15)", "rgba(108,99,255,0.06)"]}
                            style={styles.overviewBoxGrad}
                        >
                            <Text style={styles.overviewBoxLabel}>Previous Recurring</Text>
                            <Text
                                style={styles.overviewBoxValue}
                                adjustsFontSizeToFit
                                numberOfLines={1}
                            >
                                Rs.{previousRecurringTotal}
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
                        recurringComparisonPositive
                            ? styles.changeChipRed
                            : styles.changeChipGreen,
                    ]}
                >
                    <Ionicons
                        name={recurringComparisonPositive ? "trending-up" : "trending-down"}
                        size={15}
                        color={recurringComparisonPositive ? "#FF6B6B" : "#22C55E"}
                    />
                    <Text
                        style={[
                            styles.changeChipText,
                            {
                                color: recurringComparisonPositive
                                    ? "#FF6B6B"
                                    : "#22C55E",
                            },
                        ]}
                    >
                        {recurringChangeText}
                    </Text>
                </View>
            </View>

            <View style={styles.sectionCard}>
                <View style={styles.sectionCardHeader}>
                    <View style={styles.overviewIconWrap}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.overviewIconGrad}
                        >
                            <Ionicons name="alarm" size={16} color="#fff" />
                        </LinearGradient>
                    </View>
                    <Text style={styles.sectionCardTitle}>Upcoming Reminders</Text>
                    <View style={styles.countBadge}>
                        <Text style={styles.countBadgeText}>
                            {upcomingRecurring.length}
                        </Text>
                    </View>
                </View>

                {upcomingRecurring.length ? (
                    <View style={{ marginBottom: 6 }}>
                        {upcomingRecurring.map((item, index) => {
                            const dueText = getDueText(item.next_due_date);
                            const isOverdue = dueText.startsWith("Overdue");
                            const isDueToday = dueText === "Due today";
                            const accentColor = isOverdue
                                ? "#FF6B6B"
                                : isDueToday
                                    ? "#F59E0B"
                                    : "#6C63FF";

                            return (
                                <View
                                    key={`${item.id}-${index}`}
                                    style={styles.reminderItem}
                                >
                                    <View
                                        style={[
                                            styles.reminderItemAccent,
                                            { backgroundColor: accentColor },
                                        ]}
                                    />
                                    <View
                                        style={[
                                            styles.reminderItemAccentRight,
                                            { backgroundColor: accentColor },
                                        ]}
                                    />
                                    <View style={styles.reminderItemIconWrap}>
                                        <LinearGradient
                                            colors={[`${accentColor}30`, `${accentColor}10`]}
                                            style={styles.reminderItemIconGrad}
                                        >
                                            <Ionicons
                                                name="repeat-outline"
                                                size={17}
                                                color={accentColor}
                                            />
                                        </LinearGradient>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.reminderItemName}>
                                            {item.description || "Recurring Expense"}
                                        </Text>
                                        <Text
                                            style={[
                                                styles.reminderItemDue,
                                                { color: accentColor },
                                            ]}
                                        >
                                            {dueText}
                                        </Text>
                                        <Text style={styles.reminderItemDate}>
                                            {item.next_due_date}
                                            {item.frequency ? ` • ${item.frequency}` : ""}
                                        </Text>
                                    </View>
                                    <View style={styles.reminderItemAmtWrap}>
                                        <Text style={styles.reminderItemAmt}>
                                            Rs.{Number(item.amount || 0).toFixed(2)}
                                        </Text>
                                    </View>
                                </View>
                            );
                        })}
                    </View>
                ) : (
                    <View style={styles.emptyWrapSmall}>
                        <Ionicons
                            name="checkmark-circle-outline"
                            size={32}
                            color={colors.textMuted}
                        />
                        <Text style={styles.emptyWrapSmallText}>
                            No upcoming recurring reminders
                        </Text>
                    </View>
                )}
            </View>

            <View style={styles.resultRow}>
                <View style={styles.resultDot} />
                <Text style={styles.resultText}>
                    {loading
                        ? "Loading..."
                        : `${items.length} recurring expense(s)`}
                </Text>
            </View>
        </View>
    );

    const renderItem = ({ item }) => {
        const categoryName = categoryMap[String(item.category_id)] || "Other";
        const categoryConfig = getCategoryDisplay(categoryName);

        return (
            <Pressable
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.93 }]}
                onPress={() => handleEdit(item)}
            >
                <View style={styles.cardTop}>
                    <LinearGradient colors={categoryConfig.grad} style={styles.freqIcon}>
                        <Ionicons name={categoryConfig.icon} size={20} color="#fff" />
                    </LinearGradient>

                    <View style={styles.cardMeta}>
                        <Text style={styles.cardTitle}>{item.description}</Text>
                        <Text style={styles.cardDate}>Due: {item.next_due_date}</Text>
                    </View>

                    <View style={styles.amountBadge}>
                        <Text style={styles.amountText}>
                            ₹{Number(item.amount || 0).toFixed(2)}
                        </Text>
                    </View>
                </View>

                <View style={styles.chipRow}>
                    <View
                        style={[
                            styles.chip,
                            {
                                backgroundColor: `${categoryConfig.grad[0]}25`,
                                borderColor: `${categoryConfig.grad[0]}50`,
                            },
                        ]}
                    >
                        <Ionicons
                            name="repeat-outline"
                            size={11}
                            color={categoryConfig.grad[0]}
                        />
                        <Text
                            style={[
                                styles.chipText,
                                { color: categoryConfig.grad[0] },
                            ]}
                        >
                            {item.frequency}
                        </Text>
                    </View>

                    <View
                        style={[
                            styles.chip,
                            {
                                backgroundColor: "rgba(245,158,11,0.12)",
                                borderColor: "rgba(245,158,11,0.3)",
                            },
                        ]}
                    >
                        <Ionicons
                            name="notifications-outline"
                            size={11}
                            color="#F59E0B"
                        />
                        <Text style={[styles.chipText, { color: "#F59E0B" }]}>
                            {getReminderLabel(item.reminder_days_before)}
                        </Text>
                    </View>

                    {item.next_billing_preview ? (
                        <View
                            style={[
                                styles.chip,
                                {
                                    backgroundColor: "rgba(108,99,255,0.12)",
                                    borderColor: "rgba(108,99,255,0.28)",
                                },
                            ]}
                        >
                            <Ionicons
                                name="calendar-outline"
                                size={11}
                                color="#6C63FF"
                            />
                            <Text style={[styles.chipText, { color: "#6C63FF" }]}>
                                Next: {item.next_billing_preview}
                            </Text>
                        </View>
                    ) : null}

                    <View
                        style={[
                            styles.chip,
                            item.is_active
                                ? {
                                    backgroundColor: "rgba(34,197,94,0.12)",
                                    borderColor: "rgba(34,197,94,0.3)",
                                }
                                : {
                                    backgroundColor: "rgba(245,158,11,0.12)",
                                    borderColor: "rgba(245,158,11,0.3)",
                                },
                        ]}
                    >
                        <View
                            style={[
                                styles.statusDot,
                                {
                                    backgroundColor: item.is_active
                                        ? "#22C55E"
                                        : "#F59E0B",
                                },
                            ]}
                        />
                        <Text
                            style={[
                                styles.chipText,
                                {
                                    color: item.is_active ? "#22C55E" : "#F59E0B",
                                },
                            ]}
                        >
                            {item.is_active ? "Active" : "Inactive"}
                        </Text>
                    </View>
                </View>

                {item.last_processed_date ? (
                    <Text style={styles.processedText}>
                        Last processed: {formatDateLabel(item.last_processed_date)}
                    </Text>
                ) : null}

                <View style={styles.actionRow}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.actionBtn,
                            styles.actionBtnEdit,
                            pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => handleEdit(item)}
                    >
                        <Ionicons name="create-outline" size={14} color="#22C55E" />
                        <Text style={[styles.actionBtnText, { color: "#22C55E" }]}>
                            Edit
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.actionBtn,
                            styles.actionBtnToggle,
                            pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => handleToggle(String(item.id))}
                    >
                        <Ionicons
                            name={item.is_active ? "pause-outline" : "play-outline"}
                            size={14}
                            color="#0EA5E9"
                        />
                        <Text style={[styles.actionBtnText, { color: "#0EA5E9" }]}>
                            {item.is_active ? "Pause" : "Resume"}
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.actionBtn,
                            styles.actionBtnDelete,
                            pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => handleDelete(String(item.id))}
                    >
                        <Ionicons name="trash-outline" size={14} color="#FF6B6B" />
                        <Text style={[styles.actionBtnText, { color: "#FF6B6B" }]}>
                            Delete
                        </Text>
                    </Pressable>
                </View>
            </Pressable>
        );
    };

    if (isCheckingAuth) {
        return (
            <View style={styles.screen}>
                <View style={styles.emptyWrap}>
                    <Text style={styles.resultText}>Checking login...</Text>
                </View>
                <FloatingBottomNav activeTab="home" />
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <FlatList
                data={items}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    !loading && (
                        <View style={styles.emptyWrap}>
                            <EmptyState
                                iconName="repeat-outline"
                                title="No recurring expenses"
                                subtitle="Add a recurring expense to manage reminders"
                            />
                        </View>
                    )
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                onRefresh={() => loadRecurringExpenses(false)}
                refreshing={refreshing}
            />
            <FloatingBottomNav activeTab="home" />
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },
        listContent: { paddingBottom: 150 },

        heroBg: {
            paddingTop: 52,
            paddingBottom: 28,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        backBtn: { marginBottom: spacing.md, alignSelf: "flex-start" },
        backCircle: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: colors.surface1,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            alignItems: "center",
            justifyContent: "center",
        },
        heroTitleRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            marginBottom: spacing.base,
        },
        pageTitle: {
            fontSize: 28,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -0.5,
        },
        pageSubtitle: {
            color: "rgba(255,255,255,0.85)",
            fontSize: 13,
            marginTop: 3,
        },
        addBtn: {},
        addBtnGrad: {
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },

        statsStrip: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "rgba(255,255,255,0.1)",
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.15)",
        },
        statItem: { flex: 1, alignItems: "center" },
        statVal: { color: "#fff", fontSize: 17, fontWeight: "900" },
        statLabel: {
            color: "rgba(255,255,255,0.55)",
            fontSize: 11,
            marginTop: 2,
        },
        statDivider: {
            width: 1,
            height: 28,
            backgroundColor: "rgba(255,255,255,0.2)",
        },

        processBtn: {
            marginHorizontal: spacing.xl,
            borderRadius: radius.xl,
            overflow: "hidden",
            marginBottom: spacing.base,
            ...appShadows.card,
        },
        processBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            gap: 12,
        },
        processBtnIcon: {
            width: 38,
            height: 38,
            borderRadius: 11,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        processBtnTitle: { color: "#fff", fontSize: 14, fontWeight: "800" },
        processBtnSub: {
            color: "rgba(255,255,255,0.7)",
            fontSize: 11,
            marginTop: 1,
        },

        resultRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.sm,
        },
        resultDot: {
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: "#2DD4BF",
        },
        resultText: { color: colors.textMuted, fontSize: 13 },

        emptyWrap: {
            paddingHorizontal: spacing.xl,
            paddingBottom: 110,
            alignItems: "center",
            justifyContent: "center",
            flex: 1,
        },

        card: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.md,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        cardTop: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: spacing.sm,
        },
        freqIcon: {
            width: 46,
            height: 46,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            marginRight: spacing.md,
        },
        cardMeta: { flex: 1 },
        cardTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        cardDate: {
            fontSize: 12,
            color: colors.textMuted,
            marginTop: 2,
        },
        amountBadge: {
            backgroundColor: "rgba(108,99,255,0.12)",
            borderRadius: radius.lg,
            paddingHorizontal: 10,
            paddingVertical: 5,
        },
        amountText: {
            fontSize: 15,
            fontWeight: "900",
            color: "#6C63FF",
        },

        chipRow: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: spacing.sm,
        },
        chip: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderWidth: 1,
        },
        chipText: {
            fontSize: 11,
            fontWeight: "700",
        },
        statusDot: {
            width: 6,
            height: 6,
            borderRadius: 3,
        },

        processedText: {
            fontSize: 12,
            color: colors.textMuted,
            marginBottom: spacing.xs,
        },

        actionRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.xs,
        },
        actionBtn: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            paddingVertical: 8,
            borderRadius: radius.lg,
            borderWidth: 1,
        },
        actionBtnEdit: {
            backgroundColor: "rgba(34,197,94,0.08)",
            borderColor: "rgba(34,197,94,0.25)",
        },
        actionBtnToggle: {
            backgroundColor: "rgba(14,165,233,0.08)",
            borderColor: "rgba(14,165,233,0.25)",
        },
        actionBtnDelete: {
            backgroundColor: "rgba(255,107,107,0.08)",
            borderColor: "rgba(255,107,107,0.25)",
        },
        actionBtnText: {
            fontSize: 12,
            fontWeight: "700",
        },

        overviewCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.base,
            marginHorizontal: spacing.xl,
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

        sectionCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.base,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        sectionCardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        sectionCardTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
            flex: 1,
        },
        countBadge: {
            backgroundColor: "rgba(245,158,11,0.15)",
            borderRadius: radius.full,
            paddingHorizontal: 10,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.3)",
        },
        countBadgeText: {
            color: "#F59E0B",
            fontSize: 12,
            fontWeight: "800",
        },

        reminderItem: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: spacing.sm,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
        },
        reminderItemAccent: {
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 3,
            borderTopLeftRadius: radius.lg,
            borderBottomLeftRadius: radius.lg,
        },
        reminderItemAccentRight: {
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 0,
            width: 3,
            borderTopRightRadius: radius.lg,
            borderBottomRightRadius: radius.lg,
        },
        reminderItemIconWrap: {
            marginLeft: 8,
            marginRight: 12,
        },
        reminderItemIconGrad: {
            width: 36,
            height: 36,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        reminderItemName: {
            color: colors.textPrimary,
            fontSize: 14,
            fontWeight: "700",
        },
        reminderItemDue: {
            fontSize: 12,
            fontWeight: "600",
            marginTop: 2,
        },
        reminderItemDate: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: 2,
        },
        reminderItemAmtWrap: {
            backgroundColor: "rgba(108,99,255,0.12)",
            borderRadius: radius.md,
            paddingHorizontal: 10,
            paddingVertical: 5,
        },
        reminderItemAmt: {
            color: "#6C63FF",
            fontSize: 14,
            fontWeight: "800",
        },

        emptyWrapSmall: {
            alignItems: "center",
            paddingVertical: spacing.xl,
            gap: 6,
        },
        emptyWrapSmallText: {
            color: colors.textSecondary,
            fontSize: 13,
            textAlign: "center",
        },
    });