import {
    View,
    Text,
    StyleSheet,
    FlatList,
    Alert,
    TextInput,
    Pressable,
    Platform,
    RefreshControl,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { getExpenses, deleteExpense } from "../utils/expenseService";
import { getCategories } from "../utils/categoryService";
import useProtectedRoute from "../utils/useProtectedRoute";
import FilterPills from "../components/FilterPills";
import EmptyState from "../components/EmptyState";
import AppInput from "../components/AppInput";
import FloatingBottomNav from "../components/FloatingBottomNav";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { getCategoryConfig } from "../utils/categoryHelper";

const PAYMENT_OPTIONS = [
    { key: "all", label: "All Payments" },
    { key: "Cash", label: "Cash" },
    { key: "Bank Transfer", label: "Bank Transfer" },
    { key: "UPI", label: "UPI" },
    { key: "Card", label: "Card" },
];

const PAYMENT_BANK_OPTIONS = [
    { key: "all", label: "All Banks" },
    { key: "HDFC", label: "HDFC" },
    { key: "ICICI", label: "ICICI" },
    { key: "SBI", label: "SBI" },
    { key: "IOB", label: "IOB" },
];

const PAYMENT_BY_OPTIONS = [
    { key: "all", label: "All Persons" },
    { key: "Jegan", label: "Jegan" },
    { key: "Jones", label: "Jones" },
    { key: "Chandramohan", label: "Chandramohan" },
    { key: "Suruthi", label: "Suruthi" },
];

const RECURRING_FILTER_OPTIONS = [
    { key: "all", label: "All Types" },
    { key: "recurring", label: "Recurring" },
    { key: "one-time", label: "One-Time" },
];

const QUICK_FILTERS = [
    { key: "all", label: "All" },
    { key: "today", label: "Today" },
    { key: "week", label: "This Week" },
    { key: "month", label: "This Month" },
];

const PAYMENT_META = {
    Cash: { icon: "cash-outline", color: "#22C55E" },
    "Bank Transfer": { icon: "business-outline", color: "#0EA5E9" },
    UPI: { icon: "phone-portrait-outline", color: "#A855F7" },
    Card: { icon: "card-outline", color: "#F59E0B" },
};

export default function ExpenseHistoryScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [expenses, setExpenses] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedFilter, setSelectedFilter] = useState("all");
    const [searchText, setSearchText] = useState("");
    const [selectedPaymentType, setSelectedPaymentType] = useState("all");
    const [selectedPaymentBank, setSelectedPaymentBank] = useState("all");
    const [selectedPaymentBy, setSelectedPaymentBy] = useState("all");
    const [selectedRecurringType, setSelectedRecurringType] = useState("all");
    const [selectedCategoryId, setSelectedCategoryId] = useState("all");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [filtersExpanded, setFiltersExpanded] = useState(false);

    const categoryMap = useMemo(() => {
        const map = {};
        categories.forEach((item) => {
            map[String(item.id)] = item.category_name;
        });
        return map;
    }, [categories]);

    const categoryOptions = useMemo(
        () => [
            { key: "all", label: "All Categories" },
            ...categories.map((category) => ({
                key: String(category.id),
                label: category.category_name,
            })),
        ],
        [categories]
    );

    const getCategoryDisplay = useCallback(
        (name) => getCategoryConfig(name, colors),
        [colors]
    );

    const buildFilters = useCallback(() => {
        return {
            filter: selectedFilter,
            search: searchText.trim() || undefined,
            payment_type:
                selectedPaymentType !== "all" ? selectedPaymentType : undefined,
            payment_bank:
                selectedPaymentBank !== "all" ? selectedPaymentBank : undefined,
            payment_by:
                selectedPaymentBy !== "all" ? selectedPaymentBy : undefined,
            is_recurring:
                selectedRecurringType === "all"
                    ? undefined
                    : selectedRecurringType === "recurring",
            category_id:
                selectedCategoryId !== "all"
                    ? String(selectedCategoryId)
                    : undefined,
            start_date: startDate.trim() || undefined,
            end_date: endDate.trim() || undefined,
        };
    }, [
        selectedFilter,
        searchText,
        selectedPaymentType,
        selectedPaymentBank,
        selectedPaymentBy,
        selectedRecurringType,
        selectedCategoryId,
        startDate,
        endDate,
    ]);

    const safeGoBack = () => {
        try {
            if (router.canGoBack && router.canGoBack()) {
                router.back();
                return;
            }
        } catch (error) { }
        router.replace("/dashboard");
    };

    const loadCategories = useCallback(async () => {
        try {
            const data = await getCategories();
            setCategories(Array.isArray(data) ? data : []);
        } catch (error) {
            console.log(
                "Load categories error:",
                error?.response?.data || error?.message || error
            );
            Alert.alert("Error", "Failed to load categories");
            setCategories([]);
        }
    }, []);

    const loadExpenses = useCallback(
        async (showSpinner = true) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                } else {
                    setRefreshing(true);
                }

                const filters = buildFilters();
                const data = await getExpenses(filters);
                setExpenses(Array.isArray(data) ? data : []);
            } catch (error) {
                console.log(
                    "Load expenses error:",
                    error?.response?.data || error?.message || error
                );
                Alert.alert("Error", "Failed to load expenses");
                setExpenses([]);
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [buildFilters]
    );

    useEffect(() => {
        if (!isAuthenticated) return;
        loadCategories();
    }, [isAuthenticated, loadCategories]);

    useFocusEffect(
        useCallback(() => {
            if (!isAuthenticated) return;
            loadExpenses(true);
        }, [isAuthenticated, loadExpenses])
    );

    const handleSearch = () => {
        if (!isAuthenticated) return;
        loadExpenses(false);
    };

    const handleClearFilters = () => {
        setSelectedFilter("all");
        setSearchText("");
        setSelectedPaymentType("all");
        setSelectedPaymentBank("all");
        setSelectedPaymentBy("all");
        setSelectedRecurringType("all");
        setSelectedCategoryId("all");
        setStartDate("");
        setEndDate("");
    };

    const handleDelete = async (id) => {
        if (Platform.OS === "web") {
            const confirmed = window.confirm("Remove this expense?");
            if (!confirmed) return;

            try {
                await deleteExpense(String(id));
                await loadExpenses(false);
            } catch (error) {
                Alert.alert("Error", "Failed to delete expense");
            }
            return;
        }

        Alert.alert("Delete", "Remove this expense?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await deleteExpense(String(id));
                        await loadExpenses(false);
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete expense");
                    }
                },
            },
        ]);
    };

    const handleEdit = (item) => {
        router.push({
            pathname: "/edit-expense",
            params: {
                id: String(item.id),
                amount: String(item.amount),
                category_id: String(item.category_id),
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

    const handleViewDetails = (item) => {
        router.push({
            pathname: "/expense-details",
            params: {
                id: String(item.id),
                amount: String(item.amount),
                category_id: String(item.category_id),
                category_name:
                    categoryMap[String(item.category_id)] || "Other",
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

    const totalAmount = useMemo(
        () =>
            expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0),
        [expenses]
    );

    const recurringCount = useMemo(
        () => expenses.filter((expense) => expense.is_recurring).length,
        [expenses]
    );

    const renderItem = ({ item }) => {
        const categoryName = categoryMap[String(item.category_id)] || "Other";
        const categoryConfig = getCategoryDisplay(categoryName);
        const paymentMeta =
            PAYMENT_META[item.payment_type] || PAYMENT_META.Cash;

        return (
            <Pressable
                style={({ pressed }) => [
                    styles.card,
                    pressed && { opacity: 0.93 },
                ]}
                onPress={() => handleViewDetails(item)}
            >
                <View style={styles.cardInner}>
                    <View style={styles.cardTop}>
                        <LinearGradient
                            colors={categoryConfig.grad}
                            style={styles.catIcon}
                        >
                            <Ionicons
                                name={categoryConfig.icon}
                                size={19}
                                color="#fff"
                            />
                        </LinearGradient>

                        <View style={styles.cardMeta}>
                            <Text style={styles.catName}>{categoryName}</Text>
                            <Text style={styles.dateText}>
                                {item.expense_date}
                                {item.expense_time
                                    ? ` • ${item.expense_time}`
                                    : ""}
                            </Text>
                        </View>

                        <View style={styles.amountWrap}>
                            <Text style={styles.amountText}>
                                ₹{Number(item.amount).toLocaleString()}
                            </Text>
                        </View>
                    </View>

                    <View style={styles.chipRow}>
                        {item.payment_type ? (
                            <View
                                style={[
                                    styles.infoBadge,
                                    {
                                        backgroundColor:
                                            paymentMeta.color + "18",
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={paymentMeta.icon}
                                    size={11}
                                    color={paymentMeta.color}
                                />
                                <Text
                                    style={[
                                        styles.infoBadgeText,
                                        { color: paymentMeta.color },
                                    ]}
                                >
                                    {item.payment_type}
                                    {item.payment_bank
                                        ? ` • ${item.payment_bank}`
                                        : ""}
                                </Text>
                            </View>
                        ) : null}

                        {item.payment_by ? (
                            <View style={styles.infoBadge}>
                                <Ionicons
                                    name="person-outline"
                                    size={11}
                                    color={colors.textMuted}
                                />
                                <Text style={styles.infoBadgeText}>
                                    {item.payment_by}
                                </Text>
                            </View>
                        ) : null}

                        {item.is_recurring ? (
                            <View
                                style={[
                                    styles.infoBadge,
                                    {
                                        backgroundColor:
                                            "rgba(108,99,255,0.15)",
                                    },
                                ]}
                            >
                                <Ionicons
                                    name="repeat-outline"
                                    size={11}
                                    color="#6C63FF"
                                />
                                <Text
                                    style={[
                                        styles.infoBadgeText,
                                        { color: "#6C63FF" },
                                    ]}
                                >
                                    Recurring
                                    {item.recurring_frequency
                                        ? ` • ${item.recurring_frequency}`
                                        : ""}
                                </Text>
                            </View>
                        ) : null}

                        {item.receipt_path ? (
                            <View
                                style={[
                                    styles.infoBadge,
                                    {
                                        backgroundColor:
                                            "rgba(168,85,247,0.12)",
                                    },
                                ]}
                            >
                                <Ionicons
                                    name="attach-outline"
                                    size={11}
                                    color="#A855F7"
                                />
                                <Text
                                    style={[
                                        styles.infoBadgeText,
                                        { color: "#A855F7" },
                                    ]}
                                >
                                    Receipt
                                </Text>
                            </View>
                        ) : null}
                    </View>

                    {item.vendor_name ? (
                        <Text style={styles.vendorText} numberOfLines={1}>
                            <Text style={{ color: colors.textMuted }}>
                                Vendor:{" "}
                            </Text>
                            {item.vendor_name}
                        </Text>
                    ) : null}

                    {item.description ? (
                        <Text style={styles.noteText} numberOfLines={1}>
                            <Text style={{ color: colors.textMuted }}>
                                Desc:{" "}
                            </Text>
                            {item.description}
                        </Text>
                    ) : null}

                    {item.notes ? (
                        <Text style={styles.noteText} numberOfLines={1}>
                            <Text style={{ color: colors.textMuted }}>
                                Notes:{" "}
                            </Text>
                            {item.notes}
                        </Text>
                    ) : null}

                    <View style={styles.actionRow}>
                        <Pressable
                            style={({ pressed }) => [
                                styles.actionBtn,
                                styles.actionBtnDetails,
                                pressed && { opacity: 0.75 },
                            ]}
                            onPress={() => handleViewDetails(item)}
                        >
                            <Ionicons
                                name="eye-outline"
                                size={14}
                                color="#0EA5E9"
                            />
                            <Text
                                style={[
                                    styles.actionBtnText,
                                    { color: "#0EA5E9" },
                                ]}
                            >
                                Details
                            </Text>
                        </Pressable>

                        <Pressable
                            style={({ pressed }) => [
                                styles.actionBtn,
                                styles.actionBtnEdit,
                                pressed && { opacity: 0.75 },
                            ]}
                            onPress={() => handleEdit(item)}
                        >
                            <Ionicons
                                name="create-outline"
                                size={14}
                                color="#22C55E"
                            />
                            <Text
                                style={[
                                    styles.actionBtnText,
                                    { color: "#22C55E" },
                                ]}
                            >
                                Edit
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
                            <Ionicons
                                name="trash-outline"
                                size={14}
                                color="#FF6B6B"
                            />
                            <Text
                                style={[
                                    styles.actionBtnText,
                                    { color: "#FF6B6B" },
                                ]}
                            >
                                Delete
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </Pressable>
        );
    };

    if (isCheckingAuth || loading) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="receipt" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading history...</Text>
            </View>
        );
    }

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
                    <View>
                        <Text style={styles.pageTitle}>Expense History</Text>
                        <Text style={styles.pageSubtitle}>
                            Browse & manage all your expenses
                        </Text>
                    </View>

                    <Pressable
                        style={styles.addNewBtn}
                        onPress={() => router.push("/add-expense")}
                    >
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.25)",
                                "rgba(255,255,255,0.1)",
                            ]}
                            style={styles.addNewGrad}
                        >
                            <Ionicons name="add" size={20} color="#fff" />
                        </LinearGradient>
                    </Pressable>
                </View>

                <View style={styles.summaryStrip}>
                    <View style={styles.summaryStripItem}>
                        <Text style={styles.summaryStripVal}>
                            {expenses.length}
                        </Text>
                        <Text style={styles.summaryStripLabel}>Expenses</Text>
                    </View>

                    <View style={styles.summaryStripDivider} />

                    <View style={styles.summaryStripItem}>
                        <Text style={styles.summaryStripVal}>
                            ₹{totalAmount.toLocaleString()}
                        </Text>
                        <Text style={styles.summaryStripLabel}>Total Spent</Text>
                    </View>

                    <View style={styles.summaryStripDivider} />

                    <View style={styles.summaryStripItem}>
                        <Text style={styles.summaryStripVal}>
                            {recurringCount}
                        </Text>
                        <Text style={styles.summaryStripLabel}>Recurring</Text>
                    </View>
                </View>
            </LinearGradient>

            <View style={styles.searchCard}>
                <View style={styles.searchRow}>
                    <View style={styles.searchBar}>
                        <Ionicons
                            name="search"
                            size={16}
                            color={colors.textMuted}
                            style={{ marginRight: 8 }}
                        />
                        <TextInput
                            placeholder="Search vendor, notes, payment by, bank..."
                            placeholderTextColor={colors.textMuted}
                            style={styles.searchInput}
                            value={searchText}
                            onChangeText={setSearchText}
                            onSubmitEditing={handleSearch}
                        />
                        {searchText.length > 0 && (
                            <Pressable onPress={() => setSearchText("")}>
                                <Ionicons
                                    name="close-circle"
                                    size={16}
                                    color={colors.textMuted}
                                />
                            </Pressable>
                        )}
                    </View>

                    <Pressable
                        style={styles.searchGoBtn}
                        onPress={handleSearch}
                    >
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.searchGoBtnGrad}
                        >
                            <Ionicons name="search" size={16} color="#fff" />
                        </LinearGradient>
                    </Pressable>
                </View>

                <View style={styles.quickFilterRow}>
                    {QUICK_FILTERS.map((filter) => (
                        <Pressable
                            key={filter.key}
                            style={[
                                styles.qfChip,
                                selectedFilter === filter.key &&
                                styles.qfChipActive,
                            ]}
                            onPress={() => setSelectedFilter(filter.key)}
                        >
                            <Text
                                style={[
                                    styles.qfChipText,
                                    selectedFilter === filter.key &&
                                    styles.qfChipTextActive,
                                ]}
                            >
                                {filter.label}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </View>

            <Pressable
                style={styles.filterToggle}
                onPress={() => setFiltersExpanded(!filtersExpanded)}
            >
                <View style={styles.filterToggleLeft}>
                    <LinearGradient
                        colors={["#F59E0B", "#F97316"]}
                        style={styles.filterToggleIcon}
                    >
                        <Ionicons
                            name="options-outline"
                            size={14}
                            color="#fff"
                        />
                    </LinearGradient>
                    <Text style={styles.filterToggleText}>
                        Advanced Filters
                    </Text>
                </View>

                <Ionicons
                    name={filtersExpanded ? "chevron-up" : "chevron-down"}
                    size={16}
                    color={colors.textMuted}
                />
            </Pressable>

            {filtersExpanded && (
                <View style={styles.filtersPanel}>
                    <Text style={styles.sectionLabel}>CATEGORY</Text>
                    <FilterPills
                        options={categoryOptions}
                        selected={selectedCategoryId}
                        onSelect={setSelectedCategoryId}
                    />

                    <Text style={styles.sectionLabel}>PAYMENT TYPE</Text>
                    <FilterPills
                        options={PAYMENT_OPTIONS}
                        selected={selectedPaymentType}
                        onSelect={setSelectedPaymentType}
                    />

                    <Text style={styles.sectionLabel}>PAYMENT BANK</Text>
                    <FilterPills
                        options={PAYMENT_BANK_OPTIONS}
                        selected={selectedPaymentBank}
                        onSelect={setSelectedPaymentBank}
                    />

                    <Text style={styles.sectionLabel}>PAYMENT BY</Text>
                    <FilterPills
                        options={PAYMENT_BY_OPTIONS}
                        selected={selectedPaymentBy}
                        onSelect={setSelectedPaymentBy}
                    />

                    <Text style={styles.sectionLabel}>EXPENSE TYPE</Text>
                    <FilterPills
                        options={RECURRING_FILTER_OPTIONS}
                        selected={selectedRecurringType}
                        onSelect={setSelectedRecurringType}
                    />

                    <View style={styles.dateRow}>
                        <View style={{ flex: 1, marginRight: spacing.sm }}>
                            <AppInput
                                label="From Date"
                                placeholder="YYYY-MM-DD"
                                value={startDate}
                                onChangeText={setStartDate}
                                keyboardType="numbers-and-punctuation"
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <AppInput
                                label="To Date"
                                placeholder="YYYY-MM-DD"
                                value={endDate}
                                onChangeText={setEndDate}
                                keyboardType="numbers-and-punctuation"
                            />
                        </View>
                    </View>

                    <View style={styles.filterActions}>
                        <Pressable
                            style={styles.applyBtn}
                            onPress={() => loadExpenses(false)}
                        >
                            <LinearGradient
                                colors={["#6C63FF", "#A855F7"]}
                                style={styles.applyBtnGrad}
                            >
                                <Ionicons
                                    name="checkmark-outline"
                                    size={15}
                                    color="#fff"
                                />
                                <Text style={styles.applyBtnText}>
                                    Apply Filters
                                </Text>
                            </LinearGradient>
                        </Pressable>

                        <Pressable
                            style={styles.clearBtn}
                            onPress={handleClearFilters}
                        >
                            <Ionicons
                                name="refresh-outline"
                                size={15}
                                color={colors.textMuted}
                            />
                            <Text style={styles.clearBtnText}>Clear</Text>
                        </Pressable>
                    </View>
                </View>
            )}

            <View style={styles.resultRow}>
                <View
                    style={[
                        styles.resultDot,
                        refreshing && { backgroundColor: "#F59E0B" },
                    ]}
                />
                <Text style={styles.resultText}>
                    {refreshing
                        ? "Refreshing expenses..."
                        : `${expenses.length} expense(s) found`}
                </Text>
            </View>
        </View>
    );

    return (
        <View style={styles.screen}>
            <FlatList
                data={expenses}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <EmptyState
                            iconName="receipt-outline"
                            title="No expenses found"
                            subtitle="Try changing filters or add a new expense"
                        />
                    </View>
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => loadExpenses(false)}
                    />
                }
            />

            <FloatingBottomNav activeTab="history" />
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
        loadingText: {
            color: colors.textPrimary,
            fontSize: 16,
            fontWeight: "600",
        },

        heroBg: {
            paddingTop: 52,
            paddingBottom: 24,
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
            color: "rgba(255,255,255,0.6)",
            fontSize: 13,
            marginTop: 3,
        },
        addNewBtn: {},
        addNewGrad: {
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },

        summaryStrip: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "rgba(255,255,255,0.1)",
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.15)",
        },
        summaryStripItem: {
            flex: 1,
            alignItems: "center",
        },
        summaryStripVal: {
            color: "#fff",
            fontSize: 17,
            fontWeight: "900",
        },
        summaryStripLabel: {
            color: "rgba(255,255,255,0.55)",
            fontSize: 11,
            marginTop: 2,
        },
        summaryStripDivider: {
            width: 1,
            height: 28,
            backgroundColor: "rgba(255,255,255,0.2)",
        },

        searchCard: {
            backgroundColor: colors.surface1,
            marginHorizontal: spacing.xl,
            borderRadius: radius.xl,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            marginBottom: spacing.sm,
            ...appShadows.card,
        },
        searchRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            marginBottom: spacing.sm,
        },
        searchBar: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: spacing.md,
            minHeight: 44,
        },
        searchInput: {
            flex: 1,
            paddingVertical: 12,
            fontSize: 14,
            color: colors.textPrimary,
            minHeight: 44,
        },
        searchGoBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        searchGoBtnGrad: {
            width: 42,
            height: 42,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: radius.lg,
        },

        quickFilterRow: {
            flexDirection: "row",
            gap: spacing.sm,
        },
        qfChip: {
            flex: 1,
            paddingVertical: 7,
            borderRadius: radius.lg,
            backgroundColor: colors.surface2,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "center",
        },
        qfChipActive: {
            backgroundColor: "rgba(108,99,255,0.2)",
            borderColor: "#6C63FF",
        },
        qfChipText: {
            color: colors.textMuted,
            fontSize: 12,
            fontWeight: "600",
        },
        qfChipTextActive: {
            color: "#6C63FF",
            fontWeight: "800",
        },

        filterToggle: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginHorizontal: spacing.xl,
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.md,
            marginBottom: spacing.sm,
            borderWidth: 1,
            borderColor: colors.glassBorder,
        },
        filterToggleLeft: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
        },
        filterToggleIcon: {
            width: 28,
            height: 28,
            borderRadius: 8,
            alignItems: "center",
            justifyContent: "center",
        },
        filterToggleText: {
            color: colors.textPrimary,
            fontSize: 14,
            fontWeight: "700",
        },

        filtersPanel: {
            marginHorizontal: spacing.xl,
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            marginBottom: spacing.sm,
        },
        sectionLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 1.4,
            marginBottom: spacing.sm,
            marginTop: spacing.xs,
        },
        dateRow: {
            flexDirection: "row",
            marginTop: spacing.sm,
        },
        filterActions: {
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.md,
        },
        applyBtn: {
            flex: 1,
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        applyBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
        },
        applyBtnText: {
            color: "#fff",
            fontSize: 14,
            fontWeight: "700",
        },
        clearBtn: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
        },
        clearBtnText: {
            color: colors.textMuted,
            fontSize: 14,
            fontWeight: "600",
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
            backgroundColor: "#22C55E",
        },
        resultText: {
            color: colors.textMuted,
            fontSize: 13,
        },

        emptyWrap: {
            flex: 1,
            paddingBottom: 110,
            paddingHorizontal: spacing.xl,
        },

        listContent: {
            paddingBottom: 150,
        },

        card: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            marginBottom: spacing.md,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            overflow: "hidden",
            ...appShadows.card,
        },
        cardInner: {
            padding: spacing.lg,
        },
        cardTop: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: spacing.sm,
        },
        catIcon: {
            width: 44,
            height: 44,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
            marginRight: spacing.md,
        },
        cardMeta: {
            flex: 1,
        },
        catName: {
            fontSize: 15,
            fontWeight: "700",
            color: colors.textPrimary,
        },
        dateText: {
            fontSize: 12,
            color: colors.textMuted,
            marginTop: 2,
        },
        amountWrap: {
            backgroundColor: "rgba(108,99,255,0.12)",
            borderRadius: radius.lg,
            paddingHorizontal: 10,
            paddingVertical: 5,
        },
        amountText: {
            fontSize: 16,
            fontWeight: "900",
            color: "#6C63FF",
        },

        chipRow: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: spacing.sm,
        },
        infoBadge: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: colors.surface2,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderWidth: 1,
            borderColor: colors.border,
        },
        infoBadgeText: {
            fontSize: 11,
            fontWeight: "600",
            color: colors.textMuted,
        },

        vendorText: {
            fontSize: 12,
            color: colors.textSecondary,
            marginBottom: 3,
        },
        noteText: {
            fontSize: 12,
            color: colors.textSecondary,
            marginBottom: 3,
        },

        actionRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.sm,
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
        actionBtnDetails: {
            backgroundColor: "rgba(14,165,233,0.08)",
            borderColor: "rgba(14,165,233,0.25)",
        },
        actionBtnEdit: {
            backgroundColor: "rgba(34,197,94,0.08)",
            borderColor: "rgba(34,197,94,0.25)",
        },
        actionBtnDelete: {
            backgroundColor: "rgba(255,107,107,0.08)",
            borderColor: "rgba(255,107,107,0.25)",
        },
        actionBtnText: {
            fontSize: 12,
            fontWeight: "700",
        },
    });