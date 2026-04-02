import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Alert,
    Dimensions,
    Pressable,
} from "react-native";
import { useEffect, useMemo, useState, useCallback } from "react";
import { PieChart, BarChart } from "react-native-chart-kit";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import EmptyState from "../components/EmptyState";
import useProtectedRoute from "../utils/useProtectedRoute";
import {
    getAnalyticsSummary,
    getMonthlyTrend,
    getPeriodComparison,
} from "../utils/analyticsService";
import { spacing, radius, appShadows } from "../styles/theme";
import StatCard from "../components/StatCard";
import { useTheme } from "../utils/ThemeContext";

const screenWidth = Dimensions.get("window").width;

const PERIOD_OPTIONS = [
    { key: "today", label: "Today" },
    { key: "week", label: "Week" },
    { key: "month", label: "Month" },
    { key: "year", label: "Year" },
    { key: "all", label: "All Time" },
];

const PIE_COLORS = [
    "#6C63FF",
    "#22C55E",
    "#F59E0B",
    "#F43F5E",
    "#38BDF8",
    "#A855F7",
    "#2DD4BF",
    "#FF8A65",
];

const PAYMENT_META = {
    Cash: { icon: "cash-outline", grad: ["#22C55E", "#16A34A"], color: "#22C55E" },
    "Bank Transfer": { icon: "business-outline", grad: ["#0EA5E9", "#2563EB"], color: "#0EA5E9" },
    UPI: { icon: "phone-portrait-outline", grad: ["#A855F7", "#7C3AED"], color: "#A855F7" },
    Card: { icon: "card-outline", grad: ["#F59E0B", "#F97316"], color: "#F59E0B" },
};

const CATEGORY_COLORS = {
    Food: "#22C55E",
    Travel: "#F59E0B",
    Others: "#A855F7",
    Other: "#A855F7",
};

const EMPTY_HIGHEST_SPENDING_DAY = { date: null, amount: 0 };

const getCategoryColor = (name, index) => {
    if (name && CATEGORY_COLORS[name]) return CATEGORY_COLORS[name];
    return PIE_COLORS[index % PIE_COLORS.length];
};

function SectionHeader({ icon, grad, title }) {
    const { colors } = useTheme();
    const shStyles = useMemo(() => createShStyles(colors), [colors]);

    return (
        <View style={shStyles.row}>
            <LinearGradient colors={grad} style={shStyles.iconGrad}>
                <Ionicons name={icon} size={15} color="#fff" />
            </LinearGradient>
            <Text style={shStyles.title}>{title}</Text>
        </View>
    );
}

const createShStyles = (colors) =>
    StyleSheet.create({
        row: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        iconGrad: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        title: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
    });

function formatDisplayDate(value) {
    if (!value) return "—";
    try {
        return new Date(value).toLocaleDateString();
    } catch {
        return String(value);
    }
}

export default function AnalyticsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [selectedPeriod, setSelectedPeriod] = useState("month");
    const [summary, setSummary] = useState(null);
    const [monthlyTrend, setMonthlyTrend] = useState([]);
    const [comparison, setComparison] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const loadAnalytics = useCallback(async (showSpinner = true) => {
        try {
            if (showSpinner) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            const [summaryData, trendData, comparisonData] = await Promise.all([
                getAnalyticsSummary(selectedPeriod),
                getMonthlyTrend(6),
                getPeriodComparison(),
            ]);

            setSummary(summaryData);
            setMonthlyTrend(trendData || []);
            setComparison(comparisonData);
        } catch (error) {
            console.log("Analytics load error:", error?.response?.data || error?.message || error);
            Alert.alert("Error", "Failed to load analytics");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [selectedPeriod]);

    useEffect(() => {
        if (!isAuthenticated) return;
        loadAnalytics(true);
    }, [isAuthenticated, loadAnalytics]);

    const highestSpendingDay = summary?.highest_spending_day || EMPTY_HIGHEST_SPENDING_DAY;
    const recentTransactions = summary?.recent_transactions || [];
    const categoryTrend = summary?.category_trend || [];
    const bankSummary = summary?.bank_summary || [];
    const expenseByPerson = summary?.expense_by_person || [];
    const upcomingRecurringPayments = summary?.upcoming_recurring_payments || [];

    const pieData = useMemo(() => {
        if (!summary?.category_breakdown?.length) return [];

        return summary.category_breakdown.map((item, index) => ({
            name: item.category,
            amount: item.amount,
            color: getCategoryColor(item.category, index),
            legendFontColor: colors.textPrimary,
            legendFontSize: 12,
        }));
    }, [summary, colors]);

    const recurringPieData = useMemo(() => {
        const recurring = summary?.recurring_vs_one_time?.recurring || 0;
        const oneTime = summary?.recurring_vs_one_time?.one_time || 0;

        if (recurring === 0 && oneTime === 0) return [];

        return [
            {
                name: "Recurring",
                amount: recurring,
                color: "#6C63FF",
                legendFontColor: colors.textPrimary,
                legendFontSize: 12,
            },
            {
                name: "One-Time",
                amount: oneTime,
                color: "#22C55E",
                legendFontColor: colors.textPrimary,
                legendFontSize: 12,
            },
        ];
    }, [summary, colors]);

    const monthlyChartData = useMemo(
        () => ({
            labels: monthlyTrend.length
                ? monthlyTrend.map((item) => item.label.split(" ")[0])
                : ["NoData"],
            datasets: [
                {
                    data: monthlyTrend.length
                        ? monthlyTrend.map((item) => Number(item.amount || 0))
                        : [0],
                },
            ],
        }),
        [monthlyTrend]
    );

    const paymentSummaryMap = useMemo(() => {
        const map = {
            Cash: 0,
            "Bank Transfer": 0,
            UPI: 0,
            Card: 0,
        };

        if (summary?.payment_summary?.length) {
            summary.payment_summary.forEach((item) => {
                map[item.payment_type] = Number(item.amount || 0);
            });
        }

        return map;
    }, [summary]);

    const paymentModeMap = useMemo(
        () => ({
            cash: Number(summary?.payment_mode_breakdown?.cash || 0),
            bank: Number(summary?.payment_mode_breakdown?.bank || 0),
            upi: Number(summary?.payment_mode_breakdown?.upi || 0),
        }),
        [summary]
    );

    const totalPayment = useMemo(() => {
        return (
            paymentSummaryMap.Cash +
            paymentSummaryMap["Bank Transfer"] +
            paymentSummaryMap.UPI +
            paymentSummaryMap.Card
        ) || 1;
    }, [paymentSummaryMap]);

    const comparisonChangeAmount = Number(comparison?.change_amount || 0);
    const comparisonChangePercent = Number(comparison?.change_percent || 0);
    const isComparisonIncrease = comparisonChangeAmount >= 0;

    const recurringChangeAmount = Number(comparison?.recurring_change_amount || 0);
    const recurringChangePercent = Number(comparison?.recurring_change_percent || 0);
    const isRecurringIncrease = recurringChangeAmount >= 0;

    const recurringChangeText =
        recurringChangeAmount === 0
            ? "No change from last month"
            : `₹${recurringChangeAmount} (${recurringChangePercent}%)`;

    if (isCheckingAuth || loading) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient colors={["#6C63FF", "#A855F7"]} style={styles.loadingIcon}>
                    <Ionicons name="bar-chart" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading analytics...</Text>
            </View>
        );
    }

    if (!summary) {
        return (
            <View style={styles.screen}>
                <ScrollView contentContainerStyle={styles.content}>
                    <EmptyState
                        iconName="bar-chart-outline"
                        title="No analytics available"
                        subtitle="Add some expenses to view insights"
                    />
                </ScrollView>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7", "#EC4899"]}
                    style={styles.heroBg}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <Pressable
                        onPress={() => {
                            try {
                                if (router.canGoBack?.()) {
                                    router.back();
                                    return;
                                }
                            } catch { }
                            router.replace("/dashboard");
                        }}
                        style={styles.backBtn}
                    >
                        <View style={styles.backCircle}>
                            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                        </View>
                    </Pressable>

                    <View style={styles.heroTitleRow}>
                        <View>
                            <Text style={styles.pageTitle}>Analytics</Text>
                            <Text style={styles.pageSubtitle}>Track your expense insights</Text>
                        </View>
                        <Pressable
                            style={({ pressed }) => [
                                styles.refreshIconBtn,
                                pressed && { opacity: 0.75 },
                            ]}
                            onPress={() => loadAnalytics(false)}
                            disabled={refreshing}
                        >
                            <LinearGradient
                                colors={["rgba(255,255,255,0.25)", "rgba(255,255,255,0.1)"]}
                                style={styles.refreshIconGrad}
                            >
                                <Ionicons
                                    name={refreshing ? "hourglass-outline" : "refresh"}
                                    size={20}
                                    color="#fff"
                                />
                            </LinearGradient>
                        </Pressable>
                    </View>

                    <View style={styles.periodRow}>
                        {PERIOD_OPTIONS.map((opt) => (
                            <Pressable
                                key={opt.key}
                                style={[
                                    styles.periodChip,
                                    selectedPeriod === opt.key && styles.periodChipActive,
                                ]}
                                onPress={() => setSelectedPeriod(opt.key)}
                            >
                                <Text
                                    style={[
                                        styles.periodChipText,
                                        selectedPeriod === opt.key && styles.periodChipTextActive,
                                    ]}
                                >
                                    {opt.label}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </LinearGradient>

                <View style={styles.statsGrid}>
                    <StatCard
                        label="Total Spent"
                        value={`₹${summary.total_spent}`}
                        iconName="cash-outline"
                        gradColors={["#F43F5E", "#EC4899"]}
                        style={styles.statCard}
                    />
                    <StatCard
                        label="Expenses Count"
                        value={summary.total_count}
                        iconName="receipt-outline"
                        gradColors={["#22D3EE", "#0EA5E9"]}
                        style={styles.statCard}
                    />
                    <StatCard
                        label="Average Expense"
                        value={`₹${summary.average_spent}`}
                        iconName="analytics-outline"
                        gradColors={["#6C63FF", "#A855F7"]}
                        style={styles.statCard}
                    />
                    <StatCard
                        label="Top Category"
                        value={summary.top_category?.name || "None"}
                        iconName="pricetag-outline"
                        gradColors={["#22C55E", "#2DD4BF"]}
                        style={styles.statCard}
                    />
                    <StatCard
                        label="Monthly Recurring"
                        value={`₹${summary.monthly_recurring_total || 0}`}
                        iconName="repeat-outline"
                        gradColors={["#7C3AED", "#6D28D9"]}
                        style={styles.statCard}
                    />
                    <StatCard
                        label="Recurring This Period"
                        value={`₹${summary.recurring_vs_one_time?.recurring || 0}`}
                        iconName="refresh-outline"
                        gradColors={["#0EA5E9", "#2563EB"]}
                        style={styles.statCard}
                    />
                </View>

                <View style={[styles.statsGrid, { marginTop: 0 }]}>
                    <StatCard
                        label="Highest Spending Day"
                        value={`₹${highestSpendingDay.amount || 0}`}
                        subValue={formatDisplayDate(highestSpendingDay.date)}
                        iconName="flash-outline"
                        gradColors={["#F59E0B", "#F97316"]}
                        style={styles.statCard}
                    />
                    <StatCard
                        label="Category Trend"
                        value={categoryTrend[0]?.category || "None"}
                        subValue={categoryTrend[0] ? `₹${categoryTrend[0].amount}` : "No data"}
                        iconName="trending-up-outline"
                        gradColors={["#14B8A6", "#0EA5E9"]}
                        style={styles.statCard}
                    />
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="git-compare-outline"
                        grad={["#EC4899", "#F43F5E"]}
                        title="Month Comparison"
                    />

                    <View style={styles.comparisonRow}>
                        <View style={styles.comparisonBox}>
                            <LinearGradient
                                colors={["rgba(236,72,153,0.12)", "rgba(244,63,94,0.04)"]}
                                style={styles.comparisonBoxGrad}
                            >
                                <Text style={styles.comparisonLabel}>Current Month</Text>
                                <Text style={styles.comparisonValue} adjustsFontSizeToFit numberOfLines={1}>
                                    ₹{comparison?.current_month_total || 0}
                                </Text>
                                <View style={[styles.comparisonAccent, { backgroundColor: "#EC4899" }]} />
                            </LinearGradient>
                        </View>
                        <View style={styles.comparisonBox}>
                            <LinearGradient
                                colors={["rgba(108,99,255,0.12)", "rgba(168,85,247,0.04)"]}
                                style={styles.comparisonBoxGrad}
                            >
                                <Text style={styles.comparisonLabel}>Previous Month</Text>
                                <Text style={styles.comparisonValue} adjustsFontSizeToFit numberOfLines={1}>
                                    ₹{comparison?.previous_month_total || 0}
                                </Text>
                                <View style={[styles.comparisonAccent, { backgroundColor: "#6C63FF" }]} />
                            </LinearGradient>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.changeChip,
                            isComparisonIncrease ? styles.changeChipRed : styles.changeChipGreen,
                        ]}
                    >
                        <Ionicons
                            name={isComparisonIncrease ? "arrow-up-outline" : "arrow-down-outline"}
                            size={14}
                            color={isComparisonIncrease ? "#FF6B6B" : "#22C55E"}
                        />
                        <Text
                            style={[
                                styles.changeChipText,
                                { color: isComparisonIncrease ? "#FF6B6B" : "#22C55E" },
                            ]}
                        >
                            ₹{comparisonChangeAmount} ({comparisonChangePercent}%)
                        </Text>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.comparisonRow}>
                        <View style={styles.comparisonBox}>
                            <LinearGradient
                                colors={["rgba(45,212,191,0.12)", "rgba(34,197,94,0.04)"]}
                                style={styles.comparisonBoxGrad}
                            >
                                <Text style={styles.comparisonLabel}>Current Recurring</Text>
                                <Text style={styles.comparisonValue} adjustsFontSizeToFit numberOfLines={1}>
                                    ₹{comparison?.current_month_recurring_total || 0}
                                </Text>
                                <View style={[styles.comparisonAccent, { backgroundColor: "#2DD4BF" }]} />
                            </LinearGradient>
                        </View>
                        <View style={styles.comparisonBox}>
                            <LinearGradient
                                colors={["rgba(108,99,255,0.12)", "rgba(108,99,255,0.04)"]}
                                style={styles.comparisonBoxGrad}
                            >
                                <Text style={styles.comparisonLabel}>Previous Recurring</Text>
                                <Text style={styles.comparisonValue} adjustsFontSizeToFit numberOfLines={1}>
                                    ₹{comparison?.previous_month_recurring_total || 0}
                                </Text>
                                <View style={[styles.comparisonAccent, { backgroundColor: "#6C63FF" }]} />
                            </LinearGradient>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.changeChip,
                            isRecurringIncrease ? styles.changeChipRed : styles.changeChipGreen,
                        ]}
                    >
                        <Ionicons
                            name={isRecurringIncrease ? "arrow-up-outline" : "arrow-down-outline"}
                            size={14}
                            color={isRecurringIncrease ? "#FF6B6B" : "#22C55E"}
                        />
                        <Text
                            style={[
                                styles.changeChipText,
                                { color: isRecurringIncrease ? "#FF6B6B" : "#22C55E" },
                            ]}
                        >
                            {recurringChangeText}
                        </Text>
                    </View>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="card-outline"
                        grad={["#0EA5E9", "#2563EB"]}
                        title="Payment Method Summary"
                    />
                    {Object.entries(paymentSummaryMap).map(([method, amount]) => {
                        const meta = PAYMENT_META[method] || PAYMENT_META.Cash;
                        const pct = Math.round((amount / totalPayment) * 100);

                        return (
                            <View key={method} style={styles.pmRow}>
                                <LinearGradient colors={meta.grad} style={styles.pmIcon}>
                                    <Ionicons name={meta.icon} size={14} color="#fff" />
                                </LinearGradient>
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <View style={styles.pmLabelRow}>
                                        <Text style={styles.pmLabel}>{method}</Text>
                                        <Text style={styles.pmValue}>₹{amount}</Text>
                                    </View>
                                    <View style={styles.pmTrack}>
                                        <LinearGradient
                                            colors={meta.grad}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={[styles.pmFill, { width: `${pct}%` }]}
                                        />
                                    </View>
                                </View>
                                <Text style={styles.pmPct}>{pct}%</Text>
                            </View>
                        );
                    })}
                </View>

                <View style={[styles.doubleGrid, screenWidth < 400 && { flexDirection: "column" }]}>
                    <View
                        style={[
                            styles.card,
                            styles.halfCard,
                            screenWidth < 400 && { width: screenWidth - 40 },
                        ]}
                    >
                        <SectionHeader
                            icon="swap-horizontal-outline"
                            grad={["#2DD4BF", "#22C55E"]}
                            title="Cash vs Bank vs UPI"
                        />
                        {[
                            { label: "Cash", value: paymentModeMap.cash, color: "#22C55E" },
                            { label: "Bank", value: paymentModeMap.bank, color: "#0EA5E9" },
                            { label: "UPI", value: paymentModeMap.upi, color: "#A855F7" },
                        ].map((item) => (
                            <View key={item.label} style={styles.simpleRow}>
                                <View style={[styles.simpleRowDot, { backgroundColor: item.color }]} />
                                <Text style={styles.simpleRowLabel}>{item.label}</Text>
                                <Text style={styles.simpleRowValue}>₹{item.value}</Text>
                            </View>
                        ))}
                    </View>

                    <View
                        style={[
                            styles.card,
                            styles.halfCard,
                            screenWidth < 400 && { width: screenWidth - 40 },
                        ]}
                    >
                        <SectionHeader
                            icon="business-outline"
                            grad={["#F59E0B", "#F97316"]}
                            title="Bank-wise Summary"
                        />
                        {bankSummary.length ? (
                            bankSummary.map((item, index) => (
                                <View key={`${item.payment_bank}-${index}`} style={styles.simpleRow}>
                                    <View
                                        style={[
                                            styles.simpleRowDot,
                                            { backgroundColor: PIE_COLORS[index % PIE_COLORS.length] },
                                        ]}
                                    />
                                    <Text style={styles.simpleRowLabel}>{item.payment_bank}</Text>
                                    <Text style={styles.simpleRowValue}>₹{item.amount}</Text>
                                </View>
                            ))
                        ) : (
                            <Text style={styles.emptyText}>No bank-wise data available</Text>
                        )}
                    </View>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="people-outline"
                        grad={["#A855F7", "#7C3AED"]}
                        title="Expense by Person"
                    />
                    {expenseByPerson.length ? (
                        expenseByPerson.map((item, index) => (
                            <View key={`${item.payment_by}-${index}`} style={styles.personRow}>
                                <View style={styles.personAvatar}>
                                    <Text style={styles.personAvatarText}>
                                        {(item.payment_by || "?")[0].toUpperCase()}
                                    </Text>
                                </View>
                                <Text style={styles.simpleRowLabel}>{item.payment_by}</Text>
                                <View style={styles.personAmtBadge}>
                                    <Text style={styles.personAmt}>₹{item.amount}</Text>
                                </View>
                            </View>
                        ))
                    ) : (
                        <Text style={styles.emptyText}>No person-wise expense data available</Text>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="time-outline"
                        grad={["#EC4899", "#F43F5E"]}
                        title="Recent Transactions"
                    />
                    {recentTransactions.length ? (
                        recentTransactions.map((item, index) => (
                            <View key={`${item.id}-${index}`} style={styles.recentRow}>
                                <View style={styles.recentLeft}>
                                    <View style={styles.recentIconWrap}>
                                        <Ionicons
                                            name={item.is_recurring ? "repeat-outline" : "receipt-outline"}
                                            size={14}
                                            color={item.is_recurring ? "#6C63FF" : "#EC4899"}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.recentTitle}>
                                            {item.description || item.vendor_name || "Expense"}
                                        </Text>
                                        <Text style={styles.recentSub}>
                                            {item.category || "Unknown"} • {item.payment_type || "N/A"} •{" "}
                                            {formatDisplayDate(item.expense_date)}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={styles.recentAmount}>
                                    ₹{Number(item.amount || 0).toFixed(2)}
                                </Text>
                            </View>
                        ))
                    ) : (
                        <Text style={styles.emptyText}>No recent transactions</Text>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="pie-chart-outline"
                        grad={["#6C63FF", "#A855F7"]}
                        title="Category Breakdown"
                    />
                    {pieData.length > 0 ? (
                        <>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <PieChart
                                    data={pieData}
                                    width={Math.max(screenWidth - 40, 340)}
                                    height={220}
                                    accessor="amount"
                                    backgroundColor="transparent"
                                    paddingLeft="15"
                                    absolute
                                    chartConfig={{
                                        backgroundGradientFrom: colors.surface1,
                                        backgroundGradientTo: colors.surface1,
                                        color: () => "#fff",
                                        labelColor: () => "#fff",
                                    }}
                                />
                            </ScrollView>
                            <View style={styles.catList}>
                                {summary.category_breakdown.map((item, index) => (
                                    <View key={`cat-${index}`} style={styles.catListItem}>
                                        <View
                                            style={[
                                                styles.catListDot,
                                                { backgroundColor: getCategoryColor(item.category, index) },
                                            ]}
                                        />
                                        <Text style={styles.catListName}>{item.category}</Text>
                                        <Text style={styles.catListValue}>₹{item.amount}</Text>
                                    </View>
                                ))}
                            </View>
                        </>
                    ) : (
                        <EmptyState
                            iconName="pie-chart-outline"
                            title="No category data"
                            subtitle="Add expenses to see category breakdown"
                        />
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="stats-chart-outline"
                        grad={["#22C55E", "#2DD4BF"]}
                        title="Category Trend"
                    />
                    {categoryTrend.length ? (
                        categoryTrend.map((item, index) => {
                            const maxAmount = Math.max(
                                ...categoryTrend.map((c) => Number(c.amount || 0)),
                                1
                            );
                            const widthPct = Math.max(
                                8,
                                Math.round((Number(item.amount || 0) / maxAmount) * 100)
                            );

                            return (
                                <View key={`${item.category}-${index}`} style={styles.trendRow}>
                                    <View style={styles.trendLabelRow}>
                                        <Text style={styles.simpleRowLabel}>{item.category}</Text>
                                        <Text style={styles.simpleRowValue}>₹{item.amount}</Text>
                                    </View>
                                    <View style={styles.trendTrack}>
                                        <LinearGradient
                                            colors={[
                                                getCategoryColor(item.category, index),
                                                `${getCategoryColor(item.category, index)}CC`,
                                            ]}
                                            start={{ x: 0, y: 0 }}
                                            end={{ x: 1, y: 0 }}
                                            style={[styles.trendFill, { width: `${widthPct}%` }]}
                                        />
                                    </View>
                                </View>
                            );
                        })
                    ) : (
                        <Text style={styles.emptyText}>No category trend available</Text>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="repeat-outline"
                        grad={["#2DD4BF", "#22C55E"]}
                        title="Category-wise Recurring Expenses"
                    />
                    {summary?.recurring_category_breakdown?.length ? (
                        summary.recurring_category_breakdown.map((item, index) => (
                            <View key={`${item.category}-${index}`} style={styles.simpleRow}>
                                <View
                                    style={[
                                        styles.simpleRowDot,
                                        { backgroundColor: getCategoryColor(item.category, index) },
                                    ]}
                                />
                                <Text style={styles.simpleRowLabel}>{item.category}</Text>
                                <Text style={styles.simpleRowValue}>₹{item.amount}</Text>
                            </View>
                        ))
                    ) : (
                        <Text style={styles.emptyText}>No recurring category data available</Text>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="git-network-outline"
                        grad={["#7C3AED", "#6C63FF"]}
                        title="Recurring vs One-Time"
                    />
                    {recurringPieData.length > 0 ? (
                        <>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <PieChart
                                    data={recurringPieData}
                                    width={Math.max(screenWidth - 40, 340)}
                                    height={200}
                                    accessor="amount"
                                    backgroundColor="transparent"
                                    paddingLeft="15"
                                    absolute
                                    chartConfig={{
                                        backgroundGradientFrom: colors.surface1,
                                        backgroundGradientTo: colors.surface1,
                                        color: () => "#fff",
                                        labelColor: () => "#fff",
                                    }}
                                />
                            </ScrollView>
                            <View style={styles.recurringLegend}>
                                <View style={styles.recurringLegendItem}>
                                    <View style={[styles.simpleRowDot, { backgroundColor: "#6C63FF" }]} />
                                    <Text style={styles.simpleRowLabel}>Recurring</Text>
                                    <Text style={styles.simpleRowValue}>
                                        ₹{summary?.recurring_vs_one_time?.recurring || 0}
                                    </Text>
                                </View>
                                <View style={styles.recurringLegendItem}>
                                    <View style={[styles.simpleRowDot, { backgroundColor: "#22C55E" }]} />
                                    <Text style={styles.simpleRowLabel}>One-Time</Text>
                                    <Text style={styles.simpleRowValue}>
                                        ₹{summary?.recurring_vs_one_time?.one_time || 0}
                                    </Text>
                                </View>
                            </View>
                        </>
                    ) : (
                        <Text style={styles.emptyText}>No recurring expense data available</Text>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="trending-up-outline"
                        grad={["#F59E0B", "#F97316"]}
                        title="Monthly Trend"
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <BarChart
                            data={monthlyChartData}
                            width={Math.max(screenWidth - 40, 360)}
                            height={260}
                            fromZero
                            showValuesOnTopOfBars
                            chartConfig={{
                                backgroundGradientFrom: colors.surface1,
                                backgroundGradientTo: colors.surface1,
                                decimalPlaces: 0,
                                color: (opacity = 1) => `rgba(108, 99, 255, ${opacity})`,
                                labelColor: () => colors.textSecondary,
                                barPercentage: 0.55,
                                propsForBackgroundLines: { stroke: colors.border },
                                propsForLabels: { fill: colors.textSecondary },
                            }}
                            style={styles.chart}
                        />
                    </ScrollView>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="alarm-outline"
                        grad={["#F43F5E", "#EC4899"]}
                        title="Upcoming Recurring Payments"
                    />
                    {upcomingRecurringPayments.length ? (
                        upcomingRecurringPayments.map((item, index) => (
                            <View key={`${item.id}-${index}`} style={styles.upcomingItem}>
                                <View style={styles.upcomingLeft}>
                                    <LinearGradient
                                        colors={["rgba(108,99,255,0.2)", "rgba(168,85,247,0.08)"]}
                                        style={styles.upcomingIcon}
                                    >
                                        <Ionicons name="repeat-outline" size={15} color="#6C63FF" />
                                    </LinearGradient>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.upcomingTitle}>
                                        {item.vendor_name || item.description || "Recurring Expense"}
                                    </Text>
                                    <Text style={styles.upcomingMeta}>
                                        {item.category || "Other"} • {item.expense_date}
                                        {item.recurring_frequency ? ` • ${item.recurring_frequency}` : ""}
                                    </Text>
                                </View>
                                <View style={styles.upcomingAmtBadge}>
                                    <Text style={styles.upcomingAmt}>₹{item.amount}</Text>
                                </View>
                            </View>
                        ))
                    ) : (
                        <View style={styles.emptyRow}>
                            <Ionicons
                                name="checkmark-circle-outline"
                                size={24}
                                color={colors.textMuted}
                            />
                            <Text style={styles.emptyText}>No upcoming recurring payments</Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },
        content: { paddingBottom: 48 },
        loadingScreen: {
            flex: 1,
            backgroundColor: colors.bgDark,
            justifyContent: "center",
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
        loadingText: { color: colors.textPrimary, fontSize: 16, fontWeight: "600" },

        heroBg: {
            paddingTop: 52,
            paddingBottom: 24,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.sm,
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
            marginBottom: 4,
        },
        pageSubtitle: {
            color: "rgba(255,255,255,0.85)",
            fontSize: 14,
            marginBottom: spacing.sm,
        },
        refreshIconBtn: {},
        refreshIconGrad: {
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },
        periodRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.sm,
        },
        periodChip: {
            flex: 1,
            paddingVertical: 10,
            borderRadius: radius.lg,
            backgroundColor: "rgba(255,255,255,0.15)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.25)",
            alignItems: "center",
        },
        periodChipActive: {
            backgroundColor: "rgba(255,255,255,0.35)",
            borderColor: "rgba(255,255,255,0.6)",
        },
        periodChipText: {
            color: "rgba(255,255,255,0.85)",
            fontSize: 13,
            fontWeight: "700",
        },
        periodChipTextActive: { color: "#fff", fontWeight: "900" },

        statsGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
            marginBottom: spacing.base,
            paddingHorizontal: spacing.xl,
        },
        statCard: { width: "47%", minWidth: 130 },

        doubleGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        halfCard: {
            flex: 1,
            minWidth: 140,
            marginHorizontal: 0,
            marginBottom: 0,
        },

        card: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },

        comparisonRow: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.md },
        comparisonBox: { flex: 1, borderRadius: radius.lg, overflow: "hidden" },
        comparisonBoxGrad: {
            padding: spacing.md,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            position: "relative",
            overflow: "hidden",
        },
        comparisonLabel: {
            color: colors.textMuted,
            fontSize: 11,
            fontWeight: "600",
            marginBottom: 6,
        },
        comparisonValue: {
            color: colors.textPrimary,
            fontSize: 20,
            fontWeight: "900",
        },
        comparisonAccent: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 3,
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
        changeChipText: { fontSize: 13, fontWeight: "700" },
        divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },

        pmRow: { flexDirection: "row", alignItems: "center", marginBottom: spacing.md },
        pmIcon: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        pmLabelRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 5 },
        pmLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
        pmValue: { color: colors.textPrimary, fontSize: 13, fontWeight: "800" },
        pmTrack: {
            height: 5,
            backgroundColor: colors.surface3,
            borderRadius: 999,
            overflow: "hidden",
        },
        pmFill: { height: "100%", borderRadius: 999 },
        pmPct: {
            color: colors.textMuted,
            fontSize: 11,
            fontWeight: "700",
            marginLeft: 8,
            width: 32,
            textAlign: "right",
        },

        simpleRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        simpleRowDot: { width: 8, height: 8, borderRadius: 4 },
        simpleRowLabel: { flex: 1, color: colors.textSecondary, fontSize: 13 },
        simpleRowValue: { color: colors.textPrimary, fontSize: 13, fontWeight: "800" },

        personRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        personAvatar: {
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: "rgba(168,85,247,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        personAvatarText: { color: "#A855F7", fontSize: 14, fontWeight: "800" },
        personAmtBadge: {
            backgroundColor: "rgba(168,85,247,0.12)",
            borderRadius: radius.md,
            paddingHorizontal: 10,
            paddingVertical: 4,
        },
        personAmt: { color: "#A855F7", fontSize: 13, fontWeight: "800" },

        recentRow: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        recentLeft: {
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
            marginRight: 10,
        },
        recentIconWrap: {
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: colors.surface2,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 10,
            borderWidth: 1,
            borderColor: colors.border,
        },
        recentTitle: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
        },
        recentSub: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: 2,
        },
        recentAmount: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "900",
        },

        catList: { marginTop: spacing.md, gap: 8 },
        catListItem: { flexDirection: "row", alignItems: "center", gap: 8 },
        catListDot: { width: 10, height: 10, borderRadius: 5 },
        catListName: { flex: 1, color: colors.textSecondary, fontSize: 13 },
        catListValue: { color: colors.textPrimary, fontSize: 13, fontWeight: "800" },

        trendRow: {
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        trendLabelRow: {
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 8,
            gap: 8,
        },
        trendTrack: {
            height: 7,
            backgroundColor: colors.surface3,
            borderRadius: radius.full,
            overflow: "hidden",
        },
        trendFill: {
            height: "100%",
            borderRadius: radius.full,
        },

        recurringLegend: { marginTop: spacing.md, gap: 6 },
        recurringLegendItem: { flexDirection: "row", alignItems: "center", gap: 8 },

        chart: { borderRadius: radius.lg },

        upcomingItem: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            paddingVertical: spacing.sm,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        upcomingLeft: {},
        upcomingIcon: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        upcomingTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: "700" },
        upcomingMeta: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
        upcomingAmtBadge: {
            backgroundColor: "rgba(108,99,255,0.12)",
            borderRadius: radius.md,
            paddingHorizontal: 10,
            paddingVertical: 4,
        },
        upcomingAmt: { color: "#6C63FF", fontSize: 13, fontWeight: "800" },

        emptyRow: { alignItems: "center", paddingVertical: spacing.lg, gap: 8 },
        emptyText: { color: colors.textMuted, fontSize: 13 },
    });