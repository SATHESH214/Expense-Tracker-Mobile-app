import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Alert,
    useWindowDimensions,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { BarChart } from "react-native-chart-kit";
import useProtectedRoute from "../utils/useProtectedRoute";
import { getAdminAnalytics } from "../utils/adminService";
import StatCard from "../components/StatCard";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const PAYMENT_META = {
    Cash: { icon: "cash-outline", grad: ["#22C55E", "#16A34A"], color: "#22C55E" },
    "Bank Transfer": { icon: "business-outline", grad: ["#0EA5E9", "#2563EB"], color: "#0EA5E9" },
    UPI: { icon: "phone-portrait-outline", grad: ["#A855F7", "#7C3AED"], color: "#A855F7" },
    Card: { icon: "card-outline", grad: ["#F59E0B", "#F97316"], color: "#F59E0B" },
};

const DEFAULT_ANALYTICS = {
    total_users: 0,
    active_users: 0,
    total_expenses: 0,
    total_spending: 0,
    average_expense_amount: 0,
    top_expense_category: { category: "None", count: 0, amount: 0 },
    payment_summary: [],
    total_reviews: 0,
    average_review_rating: 0,
    category_usage: [],
    rating_distribution: [],
    recent_activity_summary: {
        logins: 0,
        expense_created: 0,
        expense_updated: 0,
        expense_deleted: 0,
        report_downloads: 0,
        receipt_uploads: 0,
    },
    monthly_expense_trend: [],
    recent_users: [],
};

function SectionHeader({ icon, grad, title, count }) {
    const { colors } = useTheme();
    const shS = useMemo(() => createShS(colors), [colors]);

    return (
        <View style={shS.row}>
            <LinearGradient colors={grad} style={shS.icon}>
                <Ionicons name={icon} size={15} color="#fff" />
            </LinearGradient>
            <Text style={shS.title}>{title}</Text>
            {count !== undefined && (
                <View style={shS.badge}>
                    <Text style={shS.badgeText}>{count}</Text>
                </View>
            )}
        </View>
    );
}

const createShS = (colors) =>
    StyleSheet.create({
        row: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: spacing.md },
        icon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
        title: { fontSize: 15, fontWeight: "800", color: colors.textPrimary, flex: 1 },
        badge: {
            backgroundColor: "rgba(108,99,255,0.15)",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: "rgba(108,99,255,0.3)",
        },
        badgeText: { color: "#6C63FF", fontSize: 11, fontWeight: "800" },
    });

function formatDateLabel(value) {
    if (!value) return "—";
    try {
        return new Date(value).toLocaleDateString();
    } catch {
        return String(value);
    }
}

export default function AdminDashboardScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();
    const { width } = useWindowDimensions();

    const isMobile = width < 768;
    const isTablet = width >= 768 && width < 1024;
    const bodyMaxWidth = 1100;
    const bodyWidth = width > bodyMaxWidth ? bodyMaxWidth : "100%";
    const columnCount = isMobile ? 2 : isTablet ? 3 : 4;
    const screenWidth = width;

    const [analytics, setAnalytics] = useState(DEFAULT_ANALYTICS);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/dashboard");
    };

    const loadAnalytics = useCallback(async (showSpinner = true) => {
        try {
            if (showSpinner) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }

            const data = await getAdminAnalytics();
            setAnalytics(data || DEFAULT_ANALYTICS);
        } catch (error) {
            console.log("Admin analytics load error:", error?.response?.data || error?.message || error);
            Alert.alert("Error", "Failed to load admin analytics");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            if (!isAuthenticated) return;
            loadAnalytics(true);
        }, [isAuthenticated, loadAnalytics])
    );

    const paymentSummaryMap = useMemo(() => {
        const map = { Cash: 0, "Bank Transfer": 0, UPI: 0, Card: 0 };

        analytics.payment_summary?.forEach((item) => {
            map[item.payment_type] = Number(item.amount || 0);
        });

        return map;
    }, [analytics.payment_summary]);

    const totalPayment = useMemo(
        () =>
            (paymentSummaryMap.Cash +
                paymentSummaryMap["Bank Transfer"] +
                paymentSummaryMap.UPI +
                paymentSummaryMap.Card) || 1,
        [paymentSummaryMap]
    );

    const ratingChartData = useMemo(
        () => ({
            labels: ["1★", "2★", "3★", "4★", "5★"],
            datasets: [
                {
                    data:
                        analytics.rating_distribution?.length > 0
                            ? analytics.rating_distribution.map((item) => Number(item.count || 0))
                            : [0, 0, 0, 0, 0],
                },
            ],
        }),
        [analytics.rating_distribution]
    );

    const catChartData = useMemo(() => {
        const categories = analytics.category_usage?.slice(0, 6) || [];

        return {
            labels:
                categories.length > 0
                    ? categories.map((item) =>
                        item.category.length > 6 ? item.category.slice(0, 6) : item.category
                    )
                    : ["NoData"],
            datasets: [
                {
                    data:
                        categories.length > 0
                            ? categories.map((item) => Number(item.amount || 0))
                            : [0],
                },
            ],
        };
    }, [analytics.category_usage]);

    const trendChartData = useMemo(() => {
        const trend = analytics.monthly_expense_trend || [];

        return {
            labels:
                trend.length > 0
                    ? trend.map((item) => {
                        const part = item.label?.split(" ")[0] || "";
                        return part.length > 3 ? part.slice(0, 3) : part;
                    })
                    : ["NoData"],
            datasets: [
                {
                    data:
                        trend.length > 0
                            ? trend.map((item) => Number(item.amount || 0))
                            : [0],
                },
            ],
        };
    }, [analytics.monthly_expense_trend]);

    const activityCards = useMemo(
        () => [
            {
                label: "Logins",
                value: analytics.recent_activity_summary?.logins || 0,
                iconName: "log-in-outline",
                gradColors: ["#6C63FF", "#A855F7"],
            },
            {
                label: "Created",
                value: analytics.recent_activity_summary?.expense_created || 0,
                iconName: "add-circle-outline",
                gradColors: ["#22C55E", "#2DD4BF"],
            },
            {
                label: "Updated",
                value: analytics.recent_activity_summary?.expense_updated || 0,
                iconName: "create-outline",
                gradColors: ["#F59E0B", "#F97316"],
            },
            {
                label: "Deleted",
                value: analytics.recent_activity_summary?.expense_deleted || 0,
                iconName: "trash-outline",
                gradColors: ["#F43F5E", "#EC4899"],
            },
            {
                label: "Reports",
                value: analytics.recent_activity_summary?.report_downloads || 0,
                iconName: "document-text-outline",
                gradColors: ["#14B8A6", "#0EA5E9"],
            },
            {
                label: "Receipts",
                value: analytics.recent_activity_summary?.receipt_uploads || 0,
                iconName: "attach-outline",
                gradColors: ["#8B5CF6", "#EC4899"],
            },
        ],
        [analytics.recent_activity_summary]
    );

    const manageItems = [
        {
            title: "Manage Users",
            icon: "people-outline",
            grad: ["#6C63FF", "#A855F7"],
            route: "/admin-users",
        },
        {
            title: "Manage Categories",
            icon: "pricetag-outline",
            grad: ["#22C55E", "#2DD4BF"],
            route: "/admin-categories",
        },
        {
            title: "Activity Logs",
            icon: "time-outline",
            grad: ["#F59E0B", "#F97316"],
            route: "/admin-activity-logs",
        },
        {
            title: "Submitted Reviews",
            icon: "chatbubble-ellipses-outline",
            grad: ["#EC4899", "#F43F5E"],
            route: "/admin-reviews",
        },
    ];

    if (isCheckingAuth || loading) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient colors={["#6C63FF", "#A855F7"]} style={styles.loadingIcon}>
                    <Ionicons name="shield-checkmark" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading admin dashboard...</Text>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={[
                    styles.content,
                    { width: bodyWidth, alignSelf: "center" },
                ]}
                showsVerticalScrollIndicator={false}
            >
                <LinearGradient
                    colors={["#6C63FF", "#A855F7", "#EC4899"]}
                    style={styles.heroBg}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <Pressable onPress={safeGoBack} style={styles.backBtn}>
                        <View style={styles.backCircle}>
                            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                        </View>
                    </Pressable>

                    <View style={styles.heroRow}>
                        <View style={styles.heroIconWrap}>
                            <LinearGradient
                                colors={["rgba(255,255,255,0.25)", "rgba(255,255,255,0.1)"]}
                                style={styles.heroIconGrad}
                            >
                                <Ionicons name="shield-checkmark" size={28} color="#fff" />
                            </LinearGradient>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.pageTitle}>Admin Panel</Text>
                            <Text style={styles.pageSubtitle}>Platform overview and controls</Text>
                        </View>
                        <Pressable
                            style={({ pressed }) => [
                                styles.refreshBtn,
                                pressed && { opacity: 0.8 },
                            ]}
                            onPress={() => loadAnalytics(false)}
                            disabled={refreshing}
                        >
                            <Ionicons
                                name={refreshing ? "hourglass-outline" : "refresh-outline"}
                                size={18}
                                color="rgba(255,255,255,0.8)"
                            />
                        </Pressable>
                    </View>

                    <View style={styles.statsStrip}>
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>{analytics.total_users}</Text>
                            <Text style={styles.statLabel}>Users</Text>
                        </View>
                        <View style={styles.statDiv} />
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>{analytics.active_users}</Text>
                            <Text style={styles.statLabel}>Active</Text>
                        </View>
                        <View style={styles.statDiv} />
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>{analytics.total_expenses}</Text>
                            <Text style={styles.statLabel}>Expenses</Text>
                        </View>
                        <View style={styles.statDiv} />
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>Rs.{analytics.total_spending}</Text>
                            <Text style={styles.statLabel}>Spending</Text>
                        </View>
                    </View>
                </LinearGradient>

                <View
                    style={[
                        styles.statsGrid,
                        {
                            flexWrap: "wrap",
                            justifyContent: "flex-start",
                            paddingHorizontal: spacing.xl,
                        },
                    ]}
                >
                    <StatCard
                        label="Total Users"
                        value={analytics.total_users}
                        iconName="people-outline"
                        gradColors={["#6C63FF", "#A855F7"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Active Users"
                        value={analytics.active_users}
                        iconName="person-circle-outline"
                        gradColors={["#22C55E", "#2DD4BF"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Total Expenses"
                        value={analytics.total_expenses}
                        iconName="receipt-outline"
                        gradColors={["#F59E0B", "#F97316"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Total Spending"
                        value={`Rs.${analytics.total_spending}`}
                        iconName="cash-outline"
                        gradColors={["#F43F5E", "#EC4899"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Avg Expense"
                        value={`Rs.${analytics.average_expense_amount}`}
                        iconName="analytics-outline"
                        gradColors={["#14B8A6", "#0EA5E9"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Top Category"
                        value={analytics.top_expense_category?.category || "None"}
                        iconName="pricetag-outline"
                        gradColors={["#8B5CF6", "#EC4899"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Total Reviews"
                        value={analytics.total_reviews}
                        iconName="chatbubble-ellipses-outline"
                        gradColors={["#14B8A6", "#0EA5E9"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                    <StatCard
                        label="Avg Rating"
                        value={analytics.average_review_rating}
                        iconName="star-outline"
                        gradColors={["#8B5CF6", "#EC4899"]}
                        style={{ width: `${100 / columnCount - 2}%` }}
                    />
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="trophy-outline"
                        grad={["#F59E0B", "#F97316"]}
                        title="Top Expense Category"
                    />
                    <View style={styles.topCatRow}>
                        <View style={styles.topCatLeft}>
                            <LinearGradient
                                colors={
                                    colors.categories[analytics.top_expense_category?.category]?.grad || [
                                        "#6C63FF",
                                        "#A855F7",
                                    ]
                                }
                                style={styles.topCatIcon}
                            >
                                <Ionicons
                                    name={
                                        colors.categories[analytics.top_expense_category?.category]
                                            ?.icon || "pricetag-outline"
                                    }
                                    size={22}
                                    color="#fff"
                                />
                            </LinearGradient>
                            <View>
                                <Text style={styles.topCatName}>
                                    {analytics.top_expense_category?.category || "None"}
                                </Text>
                                <Text style={styles.topCatMeta}>
                                    {analytics.top_expense_category?.count || 0} expense(s)
                                </Text>
                            </View>
                        </View>
                        <View style={styles.topCatAmtBadge}>
                            <Text style={styles.topCatAmt}>
                                Rs.{analytics.top_expense_category?.amount || 0}
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="card-outline"
                        grad={["#0EA5E9", "#2563EB"]}
                        title="Payment Summary"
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
                                        <Text style={styles.pmValue}>Rs.{amount}</Text>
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

                <View style={styles.card}>
                    <SectionHeader
                        icon="grid-outline"
                        grad={["#A855F7", "#7C3AED"]}
                        title="Category Usage"
                        count={analytics.category_usage.length}
                    />
                    {analytics.category_usage.length === 0 ? (
                        <View style={styles.emptyRow}>
                            <Ionicons name="folder-open-outline" size={24} color={colors.textMuted} />
                            <Text style={styles.emptyText}>No data available</Text>
                        </View>
                    ) : (
                        <ScrollView
                            style={styles.catListScroll}
                            showsVerticalScrollIndicator={false}
                            nestedScrollEnabled
                        >
                            {analytics.category_usage.map((item, index) => {
                                const cfg = colors.categories[item.category] || colors.categories.Other;

                                return (
                                    <View
                                        key={index}
                                        style={[
                                            styles.tableRow,
                                            index < analytics.category_usage.length - 1 && styles.rowBorder,
                                        ]}
                                    >
                                        <View style={styles.catRowLeft}>
                                            <LinearGradient colors={cfg.grad} style={styles.catRowIcon}>
                                                <Ionicons name={cfg.icon} size={13} color="#fff" />
                                            </LinearGradient>
                                            <View>
                                                <Text style={styles.rowCat}>{item.category}</Text>
                                                <Text style={styles.rowSub}>{item.count} expense(s)</Text>
                                            </View>
                                        </View>
                                        <View style={styles.amtBadge}>
                                            <Text style={styles.amtBadgeText}>Rs.{item.amount}</Text>
                                        </View>
                                    </View>
                                );
                            })}
                        </ScrollView>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="bar-chart-outline"
                        grad={["#22C55E", "#2DD4BF"]}
                        title="Expense Category Chart"
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <BarChart
                            data={catChartData}
                            width={Math.max(screenWidth - 80, 360)}
                            height={260}
                            fromZero
                            showValuesOnTopOfBars
                            withInnerLines={false}
                            yAxisLabel=""
                            yAxisSuffix=""
                            chartConfig={{
                                backgroundGradientFrom: colors.surface1,
                                backgroundGradientTo: colors.surface1,
                                decimalPlaces: 0,
                                color: (opacity = 1) => `rgba(34,197,94,${opacity})`,
                                labelColor: () => colors.textSecondary,
                                barPercentage: 0.55,
                                propsForBackgroundLines: { stroke: "transparent" },
                                propsForLabels: { fill: colors.textSecondary },
                            }}
                            style={styles.chart}
                        />
                    </ScrollView>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="trending-up-outline"
                        grad={["#F59E0B", "#F97316"]}
                        title="Monthly Expense Trend"
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <BarChart
                            data={trendChartData}
                            width={Math.max(screenWidth - 80, 380)}
                            height={260}
                            fromZero
                            showValuesOnTopOfBars
                            withInnerLines={false}
                            yAxisLabel=""
                            yAxisSuffix=""
                            chartConfig={{
                                backgroundGradientFrom: colors.surface1,
                                backgroundGradientTo: colors.surface1,
                                decimalPlaces: 0,
                                color: (opacity = 1) => `rgba(245,158,11,${opacity})`,
                                labelColor: () => colors.textSecondary,
                                barPercentage: 0.55,
                                propsForBackgroundLines: { stroke: "transparent" },
                                propsForLabels: { fill: colors.textSecondary },
                            }}
                            style={styles.chart}
                        />
                    </ScrollView>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="pulse-outline"
                        grad={["#6C63FF", "#A855F7"]}
                        title="Recent Activity Summary"
                    />
                    <View style={styles.activityGrid}>
                        {activityCards.map((item) => (
                            <View key={item.label} style={styles.activityTile}>
                                <LinearGradient colors={item.gradColors} style={styles.activityTileIcon}>
                                    <Ionicons name={item.iconName} size={22} color="#fff" />
                                </LinearGradient>
                                <Text style={styles.activityTileLabel}>{item.label}</Text>
                                <Text style={styles.activityTileValue}>{item.value}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="people-outline"
                        grad={["#14B8A6", "#0EA5E9"]}
                        title="Recent Users"
                        count={analytics.recent_users?.length || 0}
                    />
                    {analytics.recent_users?.length ? (
                        analytics.recent_users.map((item, index) => (
                            <View
                                key={item.id || index}
                                style={[
                                    styles.manageRow,
                                    index < analytics.recent_users.length - 1 && styles.rowBorder,
                                ]}
                            >
                                <LinearGradient colors={["#14B8A6", "#0EA5E9"]} style={styles.manageIcon}>
                                    <Ionicons name="person-outline" size={16} color="#fff" />
                                </LinearGradient>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.manageLabel}>{item.name || "Unknown User"}</Text>
                                    <Text style={styles.rowSub}>
                                        {item.email || "No email"} • {formatDateLabel(item.created_at)}
                                    </Text>
                                </View>
                                <View
                                    style={[
                                        styles.statusPill,
                                        item.is_active ? styles.statusActive : styles.statusInactive,
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.statusPillText,
                                            { color: item.is_active ? "#22C55E" : "#F59E0B" },
                                        ]}
                                    >
                                        {item.is_active ? "Active" : "Inactive"}
                                    </Text>
                                </View>
                            </View>
                        ))
                    ) : (
                        <View style={styles.emptyRow}>
                            <Ionicons name="people-outline" size={24} color={colors.textMuted} />
                            <Text style={styles.emptyText}>No recent users</Text>
                        </View>
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="star-outline"
                        grad={["#F59E0B", "#F97316"]}
                        title="Review Rating Distribution"
                    />
                    {analytics.rating_distribution.length === 0 ? (
                        <View style={styles.emptyRow}>
                            <Ionicons name="star-outline" size={24} color={colors.textMuted} />
                            <Text style={styles.emptyText}>No review data available</Text>
                        </View>
                    ) : (
                        analytics.rating_distribution.map((item, index) => (
                            <View
                                key={index}
                                style={[
                                    styles.tableRow,
                                    index < analytics.rating_distribution.length - 1 && styles.rowBorder,
                                ]}
                            >
                                <View style={styles.ratingLeft}>
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <Ionicons
                                            key={star}
                                            name={star <= item.rating ? "star" : "star-outline"}
                                            size={13}
                                            color={star <= item.rating ? colors.warning : colors.textMuted}
                                        />
                                    ))}
                                    <Text style={styles.rowCat}> {item.rating} Star</Text>
                                </View>
                                <View style={styles.amtBadge}>
                                    <Text style={styles.amtBadgeText}>{item.count}</Text>
                                </View>
                            </View>
                        ))
                    )}
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="stats-chart-outline"
                        grad={["#6C63FF", "#A855F7"]}
                        title="Review Statistics Chart"
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        <BarChart
                            data={ratingChartData}
                            width={Math.max(screenWidth - 80, 320)}
                            height={240}
                            fromZero
                            showValuesOnTopOfBars
                            withInnerLines={false}
                            yAxisLabel=""
                            yAxisSuffix=""
                            chartConfig={{
                                backgroundGradientFrom: colors.surface1,
                                backgroundGradientTo: colors.surface1,
                                decimalPlaces: 0,
                                color: (opacity = 1) => `rgba(108,99,255,${opacity})`,
                                labelColor: () => colors.textSecondary,
                                barPercentage: 0.6,
                                propsForBackgroundLines: { stroke: "transparent" },
                                propsForLabels: { fill: colors.textSecondary },
                            }}
                            style={styles.chart}
                        />
                    </ScrollView>
                </View>

                <View style={styles.card}>
                    <SectionHeader
                        icon="settings-outline"
                        grad={["#F43F5E", "#EC4899"]}
                        title="Manage"
                    />
                    {manageItems.map((item, index) => (
                        <Pressable
                            key={item.route}
                            style={({ pressed }) => [
                                styles.manageRow,
                                index < manageItems.length - 1 && styles.rowBorder,
                                pressed && { opacity: 0.8 },
                            ]}
                            onPress={() => router.push(item.route)}
                        >
                            <LinearGradient colors={item.grad} style={styles.manageIcon}>
                                <Ionicons name={item.icon} size={16} color="#fff" />
                            </LinearGradient>
                            <Text style={styles.manageLabel}>{item.title}</Text>
                            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                        </Pressable>
                    ))}
                </View>
            </ScrollView>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },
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
        content: { paddingBottom: 48 },

        heroBg: {
            paddingTop: 52,
            paddingBottom: 24,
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
        heroRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            marginBottom: spacing.base,
        },
        heroIconWrap: {},
        heroIconGrad: {
            width: 52,
            height: 52,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
        },
        pageTitle: {
            fontSize: 24,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -0.5,
        },
        pageSubtitle: {
            color: "rgba(255,255,255,0.7)",
            fontSize: 13,
            marginTop: 2,
        },
        refreshBtn: {
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.15)",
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
        statVal: { color: "#fff", fontSize: 14, fontWeight: "900" },
        statLabel: { color: "rgba(255,255,255,0.55)", fontSize: 10, marginTop: 2 },
        statDiv: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.2)" },

        statsGrid: { flexDirection: "row", gap: spacing.md, marginBottom: spacing.base },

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

        topCatRow: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
        },
        topCatLeft: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            flex: 1,
        },
        topCatIcon: {
            width: 46,
            height: 46,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },
        topCatName: { fontSize: 17, fontWeight: "800", color: colors.textPrimary },
        topCatMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
        topCatAmtBadge: {
            backgroundColor: "rgba(34,197,94,0.12)",
            borderRadius: radius.lg,
            paddingHorizontal: 12,
            paddingVertical: 6,
        },
        topCatAmt: { color: "#22C55E", fontSize: 15, fontWeight: "900" },

        pmRow: { flexDirection: "row", alignItems: "center", marginBottom: spacing.md },
        pmIcon: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        pmLabelRow: {
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 5,
        },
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
            width: 30,
            textAlign: "right",
        },

        tableRow: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingVertical: 12,
        },
        rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
        catRowLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
        catRowIcon: {
            width: 30,
            height: 30,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            marginRight: spacing.md,
        },
        rowCat: { fontSize: 14, fontWeight: "600", color: colors.textSecondary },
        rowSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },

        amtBadge: {
            backgroundColor: colors.surface3,
            borderRadius: radius.full,
            paddingVertical: 4,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderColor: colors.border,
        },
        amtBadgeText: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },

        ratingLeft: { flexDirection: "row", alignItems: "center", gap: 2, flex: 1 },
        chart: { marginTop: spacing.sm, borderRadius: radius.lg },

        manageRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 14,
        },
        manageIcon: {
            width: 36,
            height: 36,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        manageLabel: {
            flex: 1,
            fontSize: 15,
            fontWeight: "700",
            color: colors.textPrimary,
        },

        statusPill: {
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderWidth: 1,
        },
        statusActive: {
            backgroundColor: "rgba(34,197,94,0.12)",
            borderColor: "rgba(34,197,94,0.25)",
        },
        statusInactive: {
            backgroundColor: "rgba(245,158,11,0.12)",
            borderColor: "rgba(245,158,11,0.25)",
        },
        statusPillText: {
            fontSize: 11,
            fontWeight: "800",
        },

        emptyRow: { alignItems: "center", paddingVertical: spacing.lg, gap: 8 },
        emptyText: { color: colors.textMuted, fontSize: 13 },

        catListScroll: { maxHeight: 300 },

        activityGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
        },
        activityTile: {
            width: "47%",
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "flex-start",
            gap: 6,
        },
        activityTileIcon: {
            width: 46,
            height: 46,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },
        activityTileLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 0.8,
        },
        activityTileValue: {
            fontSize: 26,
            fontWeight: "900",
            color: colors.textPrimary,
            letterSpacing: -0.5,
        },
    });