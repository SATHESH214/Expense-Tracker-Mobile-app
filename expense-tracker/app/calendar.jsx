import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Pressable,
    Alert,
    RefreshControl,
} from "react-native";
import { useEffect, useMemo, useState, useCallback } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import useProtectedRoute from "../utils/useProtectedRoute";
import FloatingBottomNav from "../components/FloatingBottomNav";
import { getExpenses } from "../utils/expenseService";
import { getAnalyticsSummary } from "../utils/analyticsService";
import { getUpcomingRecurringExpenses } from "../utils/recurringExpenseService";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const EVENT_COLORS = {
    expense: "#22C55E",
    recurring: "#A855F7",
    vendor_due: "#F59E0B",
    salary: "#38BDF8",
    alert: "#F43F5E",
};

function formatDateKey(year, monthIndex, day) {
    const month = String(monthIndex + 1).padStart(2, "0");
    const date = String(day).padStart(2, "0");
    return `${year}-${month}-${date}`;
}

function getMonthLabel(dateObj) {
    return dateObj.toLocaleString("default", {
        month: "long",
        year: "numeric",
    });
}

function getMonthStart(dateObj) {
    return new Date(dateObj.getFullYear(), dateObj.getMonth(), 1);
}

function getMonthEnd(dateObj) {
    return new Date(dateObj.getFullYear(), dateObj.getMonth() + 1, 0);
}

function getCalendarDays(dateObj) {
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);
    const firstWeekday = firstDayOfMonth.getDay();
    const totalDays = lastDayOfMonth.getDate();

    const days = [];

    for (let i = 0; i < firstWeekday; i += 1) {
        days.push(null);
    }

    for (let day = 1; day <= totalDays; day += 1) {
        days.push(day);
    }

    while (days.length % 7 !== 0) {
        days.push(null);
    }

    return days;
}

function isSameDate(a, b) {
    return (
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate()
    );
}

function getCategoryLabel(item) {
    return item.category_name || item.category || "Expense";
}

function getExpenseDisplayTitle(item) {
    return item.vendor_name || item.description || "Expense";
}

function getTimelineLabel(item) {
    if (item.is_recurring) return "Recurring Payment";
    if (item.vendor_name) return "Vendor Payment";
    return "Expense Recorded";
}

export default function CalendarScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();
    const today = useMemo(() => new Date(), []);

    const [currentMonth, setCurrentMonth] = useState(
        new Date(today.getFullYear(), today.getMonth(), 1)
    );
    const [selectedDate, setSelectedDate] = useState(today);
    const [expenses, setExpenses] = useState([]);
    const [summary, setSummary] = useState(null);
    const [upcomingRecurring, setUpcomingRecurring] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const safeGoBack = () => {
        try {
            if (router.canGoBack && router.canGoBack()) {
                router.back();
                return;
            }
        } catch (error) { }
        router.replace("/dashboard");
    };

    const loadCalendarData = useCallback(
        async (showSpinner = true) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                } else {
                    setRefreshing(true);
                }

                const start = getMonthStart(currentMonth);
                const end = getMonthEnd(currentMonth);

                const startDate = formatDateKey(
                    start.getFullYear(),
                    start.getMonth(),
                    start.getDate()
                );
                const endDate = formatDateKey(
                    end.getFullYear(),
                    end.getMonth(),
                    end.getDate()
                );

                const [expensesData, summaryData, recurringData] =
                    await Promise.all([
                        getExpenses({
                            filter: "all",
                            start_date: startDate,
                            end_date: endDate,
                        }),
                        getAnalyticsSummary("month"),
                        getUpcomingRecurringExpenses(60),
                    ]);

                setExpenses(Array.isArray(expensesData) ? expensesData : []);
                setSummary(summaryData || null);
                setUpcomingRecurring(Array.isArray(recurringData) ? recurringData : []);
            } catch (error) {
                console.log(
                    "Calendar load error:",
                    error?.response?.data || error?.message || error
                );
                Alert.alert("Error", "Failed to load calendar data");
                setExpenses([]);
                setSummary(null);
                setUpcomingRecurring([]);
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [currentMonth]
    );

    useEffect(() => {
        if (!isAuthenticated) return;
        loadCalendarData(true);
    }, [isAuthenticated, loadCalendarData]);

    const groupedByDate = useMemo(() => {
        const map = {};

        expenses.forEach((item) => {
            const key = item.expense_date;
            if (!key) return;

            if (!map[key]) {
                map[key] = [];
            }

            map[key].push(item);
        });

        return map;
    }, [expenses]);

    const recurringMapByDate = useMemo(() => {
        const map = {};

        upcomingRecurring.forEach((item) => {
            const key = item.next_due_date;
            if (!key) return;

            if (!map[key]) {
                map[key] = [];
            }

            map[key].push(item);
        });

        return map;
    }, [upcomingRecurring]);

    const selectedDateKey = useMemo(() => {
        return formatDateKey(
            selectedDate.getFullYear(),
            selectedDate.getMonth(),
            selectedDate.getDate()
        );
    }, [selectedDate]);

    const selectedDateExpenses = useMemo(
        () => groupedByDate[selectedDateKey] || [],
        [groupedByDate, selectedDateKey]
    );

    const selectedDateRecurring = useMemo(
        () => recurringMapByDate[selectedDateKey] || [],
        [recurringMapByDate, selectedDateKey]
    );

    const calendarDays = useMemo(
        () => getCalendarDays(currentMonth),
        [currentMonth]
    );

    const monthlyOverview = useMemo(() => {
        const totalSpent = expenses.reduce(
            (sum, item) => sum + Number(item.amount || 0),
            0
        );

        const recurringEntries = expenses.filter((item) => item.is_recurring);

        const recurringCount = recurringEntries.length;
        const recurringTotal = recurringEntries.reduce(
            (sum, item) => sum + Number(item.amount || 0),
            0
        );

        const dailySpendMap = {};

        expenses.forEach((item) => {
            const key = item.expense_date;
            if (!key) return;

            dailySpendMap[key] = (dailySpendMap[key] || 0) + Number(item.amount || 0);
        });

        let highestDay = null;
        let highestAmount = 0;

        Object.entries(dailySpendMap).forEach(([dateKey, amount]) => {
            if (amount > highestAmount) {
                highestAmount = amount;
                highestDay = dateKey;
            }
        });

        const activeDays = Object.keys(dailySpendMap).length;

        return {
            totalSpent,
            recurringCount,
            recurringTotal,
            highestDay,
            highestAmount,
            averageDailySpend: activeDays > 0 ? totalSpent / activeDays : 0,
        };
    }, [expenses]);

    const timelineEvents = useMemo(() => {
        const merged = [
            ...expenses.map((item) => ({
                id: `expense-${item.id}`,
                date: item.expense_date,
                amount: Number(item.amount || 0),
                title: getExpenseDisplayTitle(item),
                subtitle: getTimelineLabel(item),
                color: item.is_recurring
                    ? EVENT_COLORS.recurring
                    : EVENT_COLORS.expense,
            })),
            ...upcomingRecurring.map((item) => ({
                id: `recurring-${item.id}`,
                date: item.next_due_date,
                amount: Number(item.amount || 0),
                title: item.description || "Recurring Payment",
                subtitle: "Upcoming Payment Due",
                color: EVENT_COLORS.vendor_due,
            })),
        ];

        merged.sort((a, b) => {
            if (a.date === b.date) {
                return b.amount - a.amount;
            }
            return a.date < b.date ? -1 : 1;
        });

        return merged.slice(0, 10);
    }, [expenses, upcomingRecurring]);

    const getDayEvents = useCallback(
        (day) => {
            if (!day) return [];
            const key = formatDateKey(
                currentMonth.getFullYear(),
                currentMonth.getMonth(),
                day
            );
            return groupedByDate[key] || [];
        },
        [currentMonth, groupedByDate]
    );

    const getRecurringEventsByDay = useCallback(
        (day) => {
            if (!day) return [];
            const key = formatDateKey(
                currentMonth.getFullYear(),
                currentMonth.getMonth(),
                day
            );
            return recurringMapByDate[key] || [];
        },
        [currentMonth, recurringMapByDate]
    );

    const getDayMeta = useCallback(
        (day) => {
            const events = getDayEvents(day);
            const recurringDueItems = getRecurringEventsByDay(day);

            const hasRecurringExpense = events.some((item) => item.is_recurring);
            const hasNormalExpense = events.some((item) => !item.is_recurring);
            const hasVendorPayment = events.some((item) => Boolean(item.vendor_name));
            const hasRecurringDue = recurringDueItems.length > 0;

            const total = events.reduce(
                (sum, item) => sum + Number(item.amount || 0),
                0
            );

            const dayKey = formatDateKey(
                currentMonth.getFullYear(),
                currentMonth.getMonth(),
                day
            );

            const budgetAlertDay =
                monthlyOverview.highestDay === dayKey && total > 0;

            const salaryDay = day === 10;

            return {
                count: events.length,
                total,
                hasRecurringExpense,
                hasNormalExpense,
                hasVendorPayment,
                hasRecurringDue,
                hasSalaryDay: salaryDay,
                budgetAlertDay,
            };
        },
        [currentMonth, getDayEvents, getRecurringEventsByDay, monthlyOverview.highestDay]
    );

    const handlePreviousMonth = () => {
        setCurrentMonth(
            new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
        );
    };

    const handleNextMonth = () => {
        setCurrentMonth(
            new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
        );
    };

    const handleSelectDay = (day) => {
        if (!day) return;
        setSelectedDate(
            new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day)
        );
    };

    const handleQuickAdd = () => {
        router.push({
            pathname: "/add-expense",
            params: { date: selectedDateKey },
        });
    };

    const handleOpenExpense = (item) => {
        router.push({
            pathname: "/expense-details",
            params: {
                id: String(item.id),
                amount: String(item.amount),
                category_id: String(item.category_id),
                category_name: item.category_name || "",
                vendor_name: item.vendor_name || "",
                payment_type: item.payment_type || "Cash",
                payment_bank: item.payment_bank || "",
                payment_by: item.payment_by || "",
                notes: item.notes || "",
                description: item.description || "",
                expense_date: item.expense_date || "",
                expense_time: item.expense_time || "",
                is_recurring: String(Boolean(item.is_recurring)),
                recurring_frequency: item.recurring_frequency || "",
                receipt_path: item.receipt_path || "",
                receipt_file_name: item.receipt_file_name || "",
                receipt_mime_type: item.receipt_mime_type || "",
            },
        });
    };

    const OVERVIEW_STATS = useMemo(
        () => [
            {
                label: "Total Spent",
                value: `₹${monthlyOverview.totalSpent.toFixed(2)}`,
                icon: "wallet-outline",
                grad: ["#6C63FF", "#A855F7"],
            },
            {
                label: "Recurring Total",
                value: `₹${monthlyOverview.recurringTotal.toFixed(2)}`,
                icon: "repeat-outline",
                grad: ["#2DD4BF", "#22C55E"],
            },
            {
                label: "Recurring Entries",
                value: String(monthlyOverview.recurringCount),
                icon: "list-outline",
                grad: ["#F59E0B", "#F97316"],
            },
            {
                label: "Avg Active Day",
                value: `₹${monthlyOverview.averageDailySpend.toFixed(2)}`,
                icon: "analytics-outline",
                grad: ["#EC4899", "#F43F5E"],
            },
        ],
        [monthlyOverview]
    );

    if (isCheckingAuth || loading) {
        return (
            <View style={styles.loadingScreen}>
                <View style={styles.loadingInner}>
                    <LinearGradient
                        colors={["#6C63FF", "#A855F7"]}
                        style={styles.loadingIcon}
                    >
                        <Ionicons name="calendar" size={28} color="#fff" />
                    </LinearGradient>
                    <Text style={styles.loadingText}>Loading calendar...</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => loadCalendarData(false)}
                    />
                }
            >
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
                    <Text style={styles.pageTitle}>Calendar</Text>
                    <Text style={styles.pageSubtitle}>
                        Track expenses, recurring reminders, dues & monthly activity
                    </Text>
                </LinearGradient>

                <View style={styles.calendarCard}>
                    <View style={styles.monthHeader}>
                        <Pressable
                            style={styles.monthNavBtn}
                            onPress={handlePreviousMonth}
                        >
                            <Ionicons
                                name="chevron-back"
                                size={18}
                                color={colors.textPrimary}
                            />
                        </Pressable>

                        <View style={styles.monthTitleWrap}>
                            <Text style={styles.monthTitle}>
                                {getMonthLabel(currentMonth)}
                            </Text>
                        </View>

                        <Pressable
                            style={styles.monthNavBtn}
                            onPress={handleNextMonth}
                        >
                            <Ionicons
                                name="chevron-forward"
                                size={18}
                                color={colors.textPrimary}
                            />
                        </Pressable>
                    </View>

                    <View style={styles.weekHeader}>
                        {WEEK_DAYS.map((day) => (
                            <Text key={day} style={styles.weekDayText}>
                                {day}
                            </Text>
                        ))}
                    </View>

                    <View style={styles.calendarGrid}>
                        {calendarDays.map((day, index) => {
                            const meta = day ? getDayMeta(day) : null;
                            const cellDate = day
                                ? new Date(
                                    currentMonth.getFullYear(),
                                    currentMonth.getMonth(),
                                    day
                                )
                                : null;

                            const selected =
                                day &&
                                selectedDate.getFullYear() ===
                                currentMonth.getFullYear() &&
                                selectedDate.getMonth() === currentMonth.getMonth() &&
                                selectedDate.getDate() === day;

                            const isTodayCell =
                                day && cellDate ? isSameDate(cellDate, today) : false;

                            return (
                                <Pressable
                                    key={`${day ?? "empty"}-${index}`}
                                    style={[
                                        styles.dayCell,
                                        !day && styles.emptyDayCell,
                                        selected && styles.selectedDayCell,
                                        isTodayCell &&
                                        !selected &&
                                        styles.todayDayCell,
                                    ]}
                                    onPress={() => handleSelectDay(day)}
                                    disabled={!day}
                                >
                                    {day ? (
                                        <>
                                            {selected ? (
                                                <LinearGradient
                                                    colors={["#6C63FF", "#A855F7"]}
                                                    style={styles.selectedDayGrad}
                                                >
                                                    <Text
                                                        style={
                                                            styles.selectedDayNumber
                                                        }
                                                    >
                                                        {day}
                                                    </Text>
                                                </LinearGradient>
                                            ) : (
                                                <Text
                                                    style={[
                                                        styles.dayNumber,
                                                        isTodayCell &&
                                                        styles.todayDayNumber,
                                                    ]}
                                                >
                                                    {day}
                                                </Text>
                                            )}

                                            <View style={styles.dotRow}>
                                                {meta?.hasNormalExpense ? (
                                                    <View
                                                        style={[
                                                            styles.eventDot,
                                                            {
                                                                backgroundColor:
                                                                    EVENT_COLORS.expense,
                                                            },
                                                        ]}
                                                    />
                                                ) : null}

                                                {meta?.hasRecurringExpense ||
                                                    meta?.hasRecurringDue ? (
                                                    <View
                                                        style={[
                                                            styles.eventDot,
                                                            {
                                                                backgroundColor:
                                                                    EVENT_COLORS.recurring,
                                                            },
                                                        ]}
                                                    />
                                                ) : null}

                                                {meta?.hasVendorPayment ? (
                                                    <View
                                                        style={[
                                                            styles.eventDot,
                                                            {
                                                                backgroundColor:
                                                                    EVENT_COLORS.vendor_due,
                                                            },
                                                        ]}
                                                    />
                                                ) : null}

                                                {meta?.hasSalaryDay ? (
                                                    <View
                                                        style={[
                                                            styles.eventDot,
                                                            {
                                                                backgroundColor:
                                                                    EVENT_COLORS.salary,
                                                            },
                                                        ]}
                                                    />
                                                ) : null}

                                                {meta?.budgetAlertDay ? (
                                                    <View
                                                        style={[
                                                            styles.eventDot,
                                                            {
                                                                backgroundColor:
                                                                    EVENT_COLORS.alert,
                                                            },
                                                        ]}
                                                    />
                                                ) : null}
                                            </View>

                                            {meta?.count ? (
                                                <Text style={styles.dayAmountText}>
                                                    ₹{Math.round(meta.total)}
                                                </Text>
                                            ) : meta?.hasSalaryDay ? (
                                                <Text style={styles.specialDayText}>
                                                    Salary
                                                </Text>
                                            ) : null}
                                        </>
                                    ) : null}
                                </Pressable>
                            );
                        })}
                    </View>

                    <View style={styles.legendWrap}>
                        {[
                            {
                                color: EVENT_COLORS.expense,
                                label: "Expense recorded",
                            },
                            {
                                color: EVENT_COLORS.recurring,
                                label: "Recurring payment",
                            },
                            {
                                color: EVENT_COLORS.vendor_due,
                                label: "Vendor due",
                            },
                            {
                                color: EVENT_COLORS.salary,
                                label: "Salary day",
                            },
                            {
                                color: EVENT_COLORS.alert,
                                label: "High spending",
                            },
                        ].map((legend) => (
                            <View key={legend.label} style={styles.legendItem}>
                                <View
                                    style={[
                                        styles.legendDot,
                                        { backgroundColor: legend.color },
                                    ]}
                                />
                                <Text style={styles.legendText}>
                                    {legend.label}
                                </Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeader}>
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.sectionIconGrad}
                        >
                            <Ionicons name="stats-chart" size={16} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.sectionTitle}>
                            Monthly Financial Overview
                        </Text>
                    </View>

                    <View style={styles.overviewGrid}>
                        {OVERVIEW_STATS.map((stat) => (
                            <View key={stat.label} style={styles.overviewBox}>
                                <LinearGradient
                                    colors={stat.grad}
                                    style={styles.overviewBoxIcon}
                                >
                                    <Ionicons
                                        name={stat.icon}
                                        size={14}
                                        color="#fff"
                                    />
                                </LinearGradient>
                                <Text style={styles.overviewLabel}>
                                    {stat.label}
                                </Text>
                                <Text style={styles.overviewValue}>
                                    {stat.value}
                                </Text>
                            </View>
                        ))}
                    </View>

                    {monthlyOverview.highestDay ? (
                        <View style={styles.highestDayBanner}>
                            <Ionicons
                                name="flame-outline"
                                size={14}
                                color="#F43F5E"
                            />
                            <Text style={styles.highestDayText}>
                                Highest day: {monthlyOverview.highestDay} — ₹
                                {monthlyOverview.highestAmount.toFixed(2)}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.highestDayBanner}>
                            <Ionicons
                                name="information-circle-outline"
                                size={14}
                                color={colors.textMuted}
                            />
                            <Text style={styles.highestDayText}>
                                No spending activity recorded yet.
                            </Text>
                        </View>
                    )}
                </View>

                <View style={styles.sectionCard}>
                    <View style={styles.dayHeaderRow}>
                        <View style={{ flex: 1 }}>
                            <View style={styles.sectionHeader}>
                                <LinearGradient
                                    colors={["#EC4899", "#F43F5E"]}
                                    style={styles.sectionIconGrad}
                                >
                                    <Ionicons name="today" size={16} color="#fff" />
                                </LinearGradient>
                                <Text style={styles.sectionTitle}>
                                    Events on {selectedDateKey}
                                </Text>
                            </View>
                            <Text style={styles.sectionSub}>
                                Tap a date to view its expenses & reminders
                            </Text>
                        </View>

                        <Pressable
                            style={styles.quickAddBtn}
                            onPress={handleQuickAdd}
                        >
                            <LinearGradient
                                colors={["#6C63FF", "#A855F7"]}
                                style={styles.quickAddGrad}
                            >
                                <Ionicons name="add" size={16} color="#fff" />
                                <Text style={styles.quickAddText}>Quick Add</Text>
                            </LinearGradient>
                        </Pressable>
                    </View>

                    {selectedDateExpenses.length === 0 &&
                        selectedDateRecurring.length === 0 &&
                        selectedDate.getDate() !== 10 ? (
                        <View style={styles.emptyDayState}>
                            <LinearGradient
                                colors={[
                                    "rgba(108,99,255,0.15)",
                                    "rgba(108,99,255,0.05)",
                                ]}
                                style={styles.emptyIconWrap}
                            >
                                <Ionicons
                                    name="calendar-outline"
                                    size={28}
                                    color="#6C63FF"
                                />
                            </LinearGradient>
                            <Text style={styles.emptyDayTitle}>
                                No events on this date
                            </Text>
                            <Text style={styles.emptyDayText}>
                                Use Quick Add to record an expense for this day.
                            </Text>
                        </View>
                    ) : (
                        <>
                            {selectedDate.getDate() === 10 && (
                                <View
                                    style={[
                                        styles.eventItem,
                                        { borderLeftColor: EVENT_COLORS.salary },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.eventIconWrap,
                                            {
                                                backgroundColor:
                                                    EVENT_COLORS.salary + "25",
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name="cash-outline"
                                            size={16}
                                            color={EVENT_COLORS.salary}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.eventTitle}>
                                            Salary Day
                                        </Text>
                                        <Text style={styles.eventMeta}>
                                            Monthly payment tracking marker
                                        </Text>
                                    </View>
                                </View>
                            )}

                            {selectedDateRecurring.map((item, index) => (
                                <View
                                    key={`due-${item.id}-${index}`}
                                    style={[
                                        styles.eventItem,
                                        {
                                            borderLeftColor:
                                                EVENT_COLORS.vendor_due,
                                        },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.eventIconWrap,
                                            {
                                                backgroundColor:
                                                    EVENT_COLORS.vendor_due +
                                                    "25",
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name="time-outline"
                                            size={16}
                                            color={EVENT_COLORS.vendor_due}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.eventTitle}>
                                            {item.description ||
                                                "Recurring Payment Due"}
                                        </Text>
                                        <Text style={styles.eventMeta}>
                                            Due payment •{" "}
                                            {item.frequency || "Recurring"}
                                        </Text>
                                    </View>
                                    <View style={styles.eventAmtBadge}>
                                        <Text style={styles.eventAmt}>
                                            ₹
                                            {Number(item.amount || 0).toFixed(2)}
                                        </Text>
                                    </View>
                                </View>
                            ))}

                            {selectedDateExpenses.map((item, index) => (
                                <Pressable
                                    key={`${item.id}-${index}`}
                                    style={({ pressed }) => [
                                        styles.eventItem,
                                        {
                                            borderLeftColor: item.is_recurring
                                                ? EVENT_COLORS.recurring
                                                : EVENT_COLORS.expense,
                                        },
                                        pressed && { opacity: 0.8 },
                                    ]}
                                    onPress={() => handleOpenExpense(item)}
                                >
                                    <View
                                        style={[
                                            styles.eventIconWrap,
                                            {
                                                backgroundColor:
                                                    (item.is_recurring
                                                        ? EVENT_COLORS.recurring
                                                        : EVENT_COLORS.expense) +
                                                    "25",
                                            },
                                        ]}
                                    >
                                        <Ionicons
                                            name={
                                                item.is_recurring
                                                    ? "repeat-outline"
                                                    : "receipt-outline"
                                            }
                                            size={16}
                                            color={
                                                item.is_recurring
                                                    ? EVENT_COLORS.recurring
                                                    : EVENT_COLORS.expense
                                            }
                                        />
                                    </View>

                                    <View
                                        style={{
                                            flex: 1,
                                            paddingRight: spacing.sm,
                                        }}
                                    >
                                        <Text style={styles.eventTitle}>
                                            {getExpenseDisplayTitle(item)}
                                        </Text>

                                        <View style={styles.chipRow}>
                                            <View
                                                style={[
                                                    styles.chip,
                                                    {
                                                        backgroundColor:
                                                            (item.is_recurring
                                                                ? EVENT_COLORS.recurring
                                                                : EVENT_COLORS.expense) +
                                                            "30",
                                                    },
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        styles.chipText,
                                                        {
                                                            color: item.is_recurring
                                                                ? EVENT_COLORS.recurring
                                                                : EVENT_COLORS.expense,
                                                        },
                                                    ]}
                                                >
                                                    {item.is_recurring
                                                        ? "Recurring"
                                                        : "Expense"}
                                                </Text>
                                            </View>

                                            {item.vendor_name ? (
                                                <View
                                                    style={[
                                                        styles.chip,
                                                        {
                                                            backgroundColor:
                                                                EVENT_COLORS.vendor_due +
                                                                "30",
                                                        },
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.chipText,
                                                            {
                                                                color: EVENT_COLORS.vendor_due,
                                                            },
                                                        ]}
                                                    >
                                                        Vendor
                                                    </Text>
                                                </View>
                                            ) : null}
                                        </View>

                                        <Text style={styles.eventMeta}>
                                            {getCategoryLabel(item)} •{" "}
                                            {item.payment_type || "Cash"}
                                        </Text>

                                        {item.notes ? (
                                            <Text style={styles.eventMeta}>
                                                Notes: {item.notes}
                                            </Text>
                                        ) : null}
                                    </View>

                                    <View style={styles.eventAmtBadge}>
                                        <Text style={styles.eventAmt}>
                                            ₹{Number(item.amount).toFixed(2)}
                                        </Text>
                                    </View>
                                </Pressable>
                            ))}
                        </>
                    )}
                </View>

                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.sectionIconGrad}
                        >
                            <Ionicons
                                name="git-branch-outline"
                                size={16}
                                color="#fff"
                            />
                        </LinearGradient>
                        <Text style={styles.sectionTitle}>Expense Timeline</Text>
                    </View>

                    {timelineEvents.length ? (
                        <ScrollView
                            style={{ maxHeight: 340 }}
                            showsVerticalScrollIndicator={false}
                            nestedScrollEnabled
                        >
                            {timelineEvents.map((item, index) => (
                                <View
                                    key={`${item.id}-${index}`}
                                    style={styles.timelineRow}
                                >
                                    <View style={styles.timelineLeft}>
                                        <View
                                            style={[
                                                styles.timelineDot,
                                                {
                                                    backgroundColor: item.color,
                                                },
                                            ]}
                                        />
                                        {index < timelineEvents.length - 1 && (
                                            <View style={styles.timelineLine} />
                                        )}
                                    </View>

                                    <View style={styles.timelineBody}>
                                        <Text style={styles.timelineTitle}>
                                            {item.title}
                                        </Text>
                                        <Text style={styles.timelineMeta}>
                                            {item.date} • {item.subtitle}
                                        </Text>
                                    </View>

                                    <View
                                        style={[
                                            styles.timelineAmtBadge,
                                            {
                                                backgroundColor:
                                                    item.color + "20",
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.timelineAmt,
                                                { color: item.color },
                                            ]}
                                        >
                                            ₹
                                            {Number(item.amount || 0).toFixed(2)}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>
                    ) : (
                        <View style={styles.emptyRow}>
                            <Ionicons
                                name="git-branch-outline"
                                size={24}
                                color={colors.textMuted}
                            />
                            <Text style={styles.emptyText}>
                                No timeline activity for this month
                            </Text>
                        </View>
                    )}
                </View>

                <View style={[styles.sectionCard, { marginBottom: 0 }]}>
                    <View style={styles.sectionHeader}>
                        <LinearGradient
                            colors={["#2DD4BF", "#22C55E"]}
                            style={styles.sectionIconGrad}
                        >
                            <Ionicons name="repeat" size={16} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.sectionTitle}>
                            Upcoming Recurring Payments
                        </Text>
                        <View style={styles.countPill}>
                            <Text style={styles.countPillText}>
                                {upcomingRecurring.length}
                            </Text>
                        </View>
                    </View>

                    {upcomingRecurring.length ? (
                        <ScrollView
                            style={{ maxHeight: 380 }}
                            showsVerticalScrollIndicator={false}
                            nestedScrollEnabled
                        >
                            {upcomingRecurring.slice(0, 8).map((item, index) => (
                                <View
                                    key={`${item.id}-${index}`}
                                    style={[
                                        styles.upcomingItem,
                                        index ===
                                        Math.min(
                                            upcomingRecurring.length,
                                            8
                                        ) -
                                        1 && {
                                            borderBottomWidth: 0,
                                        },
                                    ]}
                                >
                                    <View style={styles.upcomingIconWrap}>
                                        <LinearGradient
                                            colors={[
                                                "rgba(45,212,191,0.2)",
                                                "rgba(34,197,94,0.1)",
                                            ]}
                                            style={styles.upcomingIconGrad}
                                        >
                                            <Ionicons
                                                name="repeat-outline"
                                                size={15}
                                                color="#2DD4BF"
                                            />
                                        </LinearGradient>
                                    </View>

                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.upcomingTitle}>
                                            {item.description ||
                                                "Recurring Expense"}
                                        </Text>
                                        <Text style={styles.upcomingMeta}>
                                            {item.next_due_date}
                                            {item.frequency
                                                ? ` • ${item.frequency}`
                                                : ""}
                                        </Text>
                                        {typeof item.reminder_days_before ===
                                            "number" ? (
                                            <Text style={styles.upcomingMeta}>
                                                Reminder:{" "}
                                                {item.reminder_days_before} day(s)
                                                before
                                            </Text>
                                        ) : null}
                                    </View>

                                    <View style={styles.upcomingAmtWrap}>
                                        <Text style={styles.upcomingAmt}>
                                            ₹{Number(item.amount).toFixed(2)}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </ScrollView>
                    ) : (
                        <View style={styles.emptyRow}>
                            <Ionicons
                                name="checkmark-circle-outline"
                                size={24}
                                color={colors.textMuted}
                            />
                            <Text style={styles.emptyText}>
                                No upcoming recurring payments
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            <FloatingBottomNav activeTab="calendar" />
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },
        content: { paddingBottom: 150 },

        loadingScreen: {
            flex: 1,
            backgroundColor: colors.bgDark,
            justifyContent: "center",
            alignItems: "center",
        },
        loadingInner: {
            alignItems: "center",
            gap: 14,
        },
        loadingIcon: {
            width: 60,
            height: 60,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
        },
        loadingText: {
            color: colors.textPrimary,
            fontSize: 16,
            fontWeight: "600",
        },

        heroBg: {
            paddingTop: 56,
            paddingBottom: 32,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        backBtn: {
            marginBottom: spacing.md,
            alignSelf: "flex-start",
        },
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
        pageTitle: {
            fontSize: 30,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -0.5,
            marginBottom: spacing.xs,
        },
        pageSubtitle: {
            color: "rgba(255,255,255,0.65)",
            fontSize: 13,
            lineHeight: 20,
        },

        calendarCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.base,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        monthHeader: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: spacing.md,
        },
        monthNavBtn: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: colors.surface2,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            alignItems: "center",
            justifyContent: "center",
        },
        monthTitleWrap: {
            alignItems: "center",
        },
        monthTitle: {
            color: colors.textPrimary,
            fontSize: 18,
            fontWeight: "800",
        },
        weekHeader: {
            flexDirection: "row",
            marginBottom: spacing.sm,
        },
        weekDayText: {
            flex: 1,
            textAlign: "center",
            color: colors.textMuted,
            fontSize: 11,
            fontWeight: "800",
            letterSpacing: 0.5,
        },
        calendarGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
        },
        dayCell: {
            width: "14.285%",
            minHeight: 64,
            backgroundColor: colors.surface2,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
            paddingVertical: 5,
            paddingHorizontal: 2,
            alignItems: "center",
            justifyContent: "flex-start",
        },
        emptyDayCell: {
            backgroundColor: "transparent",
            borderWidth: 0,
        },
        selectedDayCell: {
            borderColor: "transparent",
            overflow: "hidden",
        },
        todayDayCell: {
            borderColor: "#22C55E",
            borderWidth: 1.5,
        },
        selectedDayGrad: {
            width: 26,
            height: 26,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 2,
        },
        dayNumber: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
            marginBottom: 2,
        },
        todayDayNumber: {
            color: "#22C55E",
            fontWeight: "900",
        },
        selectedDayNumber: {
            color: "#fff",
            fontSize: 13,
            fontWeight: "800",
        },
        dotRow: {
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 3,
            marginTop: 3,
            minHeight: 10,
        },
        eventDot: {
            width: 6,
            height: 6,
            borderRadius: 3,
        },
        dayAmountText: {
            color: colors.textMuted,
            fontSize: 9,
            fontWeight: "700",
            marginTop: 2,
            textAlign: "center",
        },
        specialDayText: {
            color: EVENT_COLORS.salary,
            fontSize: 8,
            fontWeight: "800",
            marginTop: 3,
            textAlign: "center",
        },

        legendWrap: {
            marginTop: spacing.md,
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.sm,
        },
        legendItem: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            width: "48%",
        },
        legendDot: {
            width: 8,
            height: 8,
            borderRadius: 4,
        },
        legendText: {
            color: colors.textSecondary,
            fontSize: 11,
        },

        sectionCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.base,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        sectionHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        sectionIconGrad: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        sectionTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
            flex: 1,
        },
        sectionSub: {
            color: colors.textMuted,
            fontSize: 12,
            marginBottom: spacing.md,
            marginLeft: 44,
        },

        overviewGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
            marginBottom: spacing.md,
        },
        overviewBox: {
            width: "47%",
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
        },
        overviewBoxIcon: {
            width: 28,
            height: 28,
            borderRadius: 8,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 8,
        },
        overviewLabel: {
            color: colors.textMuted,
            fontSize: 11,
            marginBottom: 4,
        },
        overviewValue: {
            color: colors.textPrimary,
            fontSize: 16,
            fontWeight: "900",
        },
        highestDayBanner: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            backgroundColor: "rgba(244,63,94,0.08)",
            borderWidth: 1,
            borderColor: "rgba(244,63,94,0.2)",
            borderRadius: radius.lg,
            paddingHorizontal: 12,
            paddingVertical: 8,
        },
        highestDayText: {
            color: colors.textSecondary,
            fontSize: 12,
            fontWeight: "600",
            flex: 1,
        },

        dayHeaderRow: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: spacing.md,
            marginBottom: spacing.xs,
        },
        quickAddBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        quickAddGrad: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 12,
            paddingVertical: 8,
        },
        quickAddText: {
            color: "#fff",
            fontSize: 13,
            fontWeight: "700",
        },

        emptyDayState: {
            alignItems: "center",
            paddingVertical: spacing.xl,
            gap: 10,
        },
        emptyIconWrap: {
            width: 60,
            height: 60,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
        },
        emptyDayTitle: {
            color: colors.textPrimary,
            fontSize: 15,
            fontWeight: "700",
        },
        emptyDayText: {
            color: colors.textMuted,
            fontSize: 13,
            textAlign: "center",
            lineHeight: 20,
        },

        eventItem: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            borderLeftWidth: 3,
            padding: spacing.md,
            marginBottom: spacing.sm,
            gap: 10,
        },
        eventIconWrap: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        eventTitle: {
            color: colors.textPrimary,
            fontSize: 14,
            fontWeight: "700",
            marginBottom: 2,
        },
        eventMeta: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: 1,
        },
        chipRow: {
            flexDirection: "row",
            gap: 6,
            marginVertical: 4,
        },
        chip: {
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
        },
        chipText: {
            fontSize: 10,
            fontWeight: "700",
        },
        eventAmtBadge: {
            backgroundColor: "rgba(108,99,255,0.12)",
            borderRadius: radius.md,
            paddingHorizontal: 10,
            paddingVertical: 5,
        },
        eventAmt: {
            color: "#6C63FF",
            fontSize: 13,
            fontWeight: "800",
        },

        timelineRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            marginBottom: 6,
        },
        timelineLeft: {
            width: 24,
            alignItems: "center",
            marginRight: 10,
        },
        timelineDot: {
            width: 12,
            height: 12,
            borderRadius: 6,
            marginTop: 4,
        },
        timelineLine: {
            width: 2,
            flex: 1,
            backgroundColor: colors.border,
            marginTop: 4,
            minHeight: 28,
        },
        timelineBody: {
            flex: 1,
            paddingRight: spacing.sm,
            paddingVertical: 2,
        },
        timelineTitle: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
        },
        timelineMeta: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: 2,
        },
        timelineAmtBadge: {
            borderRadius: radius.md,
            paddingHorizontal: 8,
            paddingVertical: 4,
            alignSelf: "flex-start",
            marginTop: 4,
        },
        timelineAmt: {
            fontSize: 12,
            fontWeight: "800",
        },

        countPill: {
            backgroundColor: "rgba(45,212,191,0.15)",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: "rgba(45,212,191,0.3)",
        },
        countPillText: {
            color: "#2DD4BF",
            fontSize: 11,
            fontWeight: "800",
        },
        upcomingItem: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        upcomingIconWrap: {},
        upcomingIconGrad: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        upcomingTitle: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
        },
        upcomingMeta: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: 2,
        },
        upcomingAmtWrap: {
            backgroundColor: "rgba(45,212,191,0.1)",
            borderRadius: radius.md,
            paddingHorizontal: 10,
            paddingVertical: 5,
        },
        upcomingAmt: {
            color: "#2DD4BF",
            fontSize: 13,
            fontWeight: "800",
        },

        emptyRow: {
            alignItems: "center",
            paddingVertical: spacing.lg,
            gap: 8,
        },
        emptyText: {
            color: colors.textMuted,
            fontSize: 13,
        },
    });