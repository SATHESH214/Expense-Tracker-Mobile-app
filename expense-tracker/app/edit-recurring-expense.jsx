import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    Alert,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState, useMemo, useCallback } from "react";
import { router, useLocalSearchParams } from "expo-router";

import { updateRecurringExpense } from "../utils/recurringExpenseService";
import { getCategories } from "../utils/categoryService";
import useProtectedRoute from "../utils/useProtectedRoute";
import AppInput from "../components/AppInput";
import FilterPills from "../components/FilterPills";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Platform } from "react-native";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const FREQUENCY_OPTIONS = [
    { key: "weekly", label: "Weekly" },
    { key: "monthly", label: "Monthly" },
    { key: "yearly", label: "Yearly" },
];

const REMINDER_OPTIONS = [
    { key: "0", label: "Same Day" },
    { key: "1", label: "1 Day Before" },
    { key: "3", label: "3 Days Before" },
];

const FREQ_META = {
    weekly: { icon: "today-outline", grad: ["#22C55E", "#2DD4BF"] },
    monthly: { icon: "calendar-outline", grad: ["#6C63FF", "#A855F7"] },
    yearly: { icon: "calendar-number-outline", grad: ["#F59E0B", "#F97316"] },
};

function isValidDateString(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return false;

    const [year, month, day] = value.split("-").map(Number);

    return (
        date.getFullYear() === year &&
        date.getMonth() + 1 === month &&
        date.getDate() === day
    );
}

export default function EditRecurringExpenseScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { isCheckingAuth } = useProtectedRoute();
    const params = useLocalSearchParams();

    const [amount, setAmount] = useState(params.amount ? String(params.amount) : "");
    const [description, setDescription] = useState(params.description ? String(params.description) : "");
    const [nextDueDate, setNextDueDate] = useState(
        params.next_due_date ? String(params.next_due_date) : ""
    );
    const [frequency, setFrequency] = useState(
        params.frequency ? String(params.frequency) : "monthly"
    );
    const [reminderDaysBefore, setReminderDaysBefore] = useState(
        params.reminder_days_before !== undefined
            ? String(params.reminder_days_before)
            : "1"
    );
    const [isActive, setIsActive] = useState(String(params.is_active) !== "false");
    const [category, setCategory] = useState(null);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingCategories, setLoadingCategories] = useState(true);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [dateValue, setDateValue] = useState(
        params.next_due_date ? new Date(params.next_due_date) : new Date()
    );

    const onDateChange = (event, selectedDate) => {
        if (Platform.OS === "android") {
            setShowDatePicker(false);
        }
        
        if (selectedDate) {
            setDateValue(selectedDate);
            const yyyy = selectedDate.getFullYear();
            const mm = String(selectedDate.getMonth() + 1).padStart(2, "0");
            const dd = String(selectedDate.getDate()).padStart(2, "0");
            setNextDueDate(`${yyyy}-${mm}-${dd}`);
        }
    };

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/recurring-expenses");
    };

    const loadCategories = useCallback(async () => {
        try {
            setLoadingCategories(true);
            const data = await getCategories();
            const safeData = Array.isArray(data) ? data : [];
            setCategories(safeData);

            if (params.category_id) {
                setCategory(
                    safeData.find(
                        (item) => String(item.id) === String(params.category_id)
                    ) || null
                );
            }
        } catch (error) {
            console.log("Load categories error:", error?.response?.data || error?.message || error);
            Alert.alert("Error", "Failed to load categories");
            setCategories([]);
        } finally {
            setLoadingCategories(false);
        }
    }, [params.category_id]);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    const validateForm = () => {
        const safeAmount = String(amount || "").trim();
        const safeDescription = String(description || "").trim();
        const safeDate = String(nextDueDate || "").trim();

        if (!safeAmount || !safeDescription || !safeDate || !category) {
            Alert.alert(
                "Error",
                "Amount, description, category, and next due date are required"
            );
            return false;
        }

        if (Number(safeAmount) <= 0 || Number.isNaN(Number(safeAmount))) {
            Alert.alert("Error", "Amount must be greater than 0");
            return false;
        }

        if (!isValidDateString(safeDate)) {
            Alert.alert("Error", "Next due date must be a valid date in YYYY-MM-DD format");
            return false;
        }

        if (!["0", "1", "3"].includes(String(reminderDaysBefore))) {
            Alert.alert("Error", "Invalid reminder timing");
            return false;
        }

        if (!params.id) {
            Alert.alert("Error", "Recurring expense ID is missing");
            return false;
        }

        return true;
    };

    const handleUpdate = async () => {
        if (loading) return;
        if (!validateForm()) return;

        setLoading(true);

        try {
            await updateRecurringExpense(String(params.id), {
                category_id: String(category.id),
                amount: Number(String(amount).trim()),
                description: String(description).trim(),
                frequency,
                next_due_date: String(nextDueDate).trim(),
                reminder_days_before: Number(reminderDaysBefore),
                is_active: Boolean(isActive),
            });

            Alert.alert("Success", "Recurring expense updated successfully");
            router.replace("/recurring-expenses");
        } catch (error) {
            Alert.alert(
                "Error",
                typeof error?.response?.data?.detail === "string"
                    ? error.response.data.detail
                    : "Failed to update recurring expense"
            );
        } finally {
            setLoading(false);
        }
    };

    const categoryOptions = useMemo(
        () =>
            categories.map((categoryItem) => ({
                key: String(categoryItem.id),
                label: categoryItem.category_name,
            })),
        [categories]
    );

    const freqMeta = FREQ_META[frequency] || FREQ_META.monthly;

    const categoryConfig = useMemo(() => {
        if (!category) return null;
        return colors.categories[category.category_name] || colors.categories["Other"];
    }, [category, colors]);

    if (isCheckingAuth) {
        return (
            <View style={styles.screen}>
                <View style={styles.loadingWrap}>
                    <Text style={styles.loadingText}>Checking login...</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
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

                    <Text style={styles.pageTitle}>Edit Recurring</Text>
                    <Text style={styles.pageSubtitle}>Update recurring expense details</Text>

                    <View style={styles.amountPreview}>
                        <Text style={styles.amountPreviewLabel}>AMOUNT</Text>
                        <View style={styles.amountPreviewRow}>
                            <Text style={styles.amountCurrency}>₹</Text>
                            <Text style={styles.amountPreviewVal}>{amount || "0.00"}</Text>
                        </View>

                        <View style={styles.previewChips}>
                            {category && categoryConfig && (
                                <View style={styles.previewChip}>
                                    <Ionicons
                                        name={categoryConfig.icon}
                                        size={11}
                                        color="#E9D5FF"
                                    />
                                    <Text style={styles.previewChipText}>
                                        {category.category_name}
                                    </Text>
                                </View>
                            )}

                            <View style={styles.previewChip}>
                                <Ionicons
                                    name={freqMeta.icon}
                                    size={11}
                                    color="#E9D5FF"
                                />
                                <Text style={styles.previewChipText}>{frequency}</Text>
                            </View>

                            <View
                                style={[
                                    styles.previewChip,
                                    {
                                        backgroundColor: isActive
                                            ? "rgba(34,197,94,0.25)"
                                            : "rgba(245,158,11,0.25)",
                                    },
                                ]}
                            >
                                <View
                                    style={[
                                        styles.statusDot,
                                        {
                                            backgroundColor: isActive
                                                ? "#22C55E"
                                                : "#F59E0B",
                                        },
                                    ]}
                                />
                                <Text
                                    style={[
                                        styles.previewChipText,
                                        {
                                            color: isActive
                                                ? "#BBF7D0"
                                                : "#FEF3C7",
                                        },
                                    ]}
                                >
                                    {isActive ? "Active" : "Inactive"}
                                </Text>
                            </View>
                        </View>
                    </View>
                </LinearGradient>

                <View style={styles.formBody}>
                    <View style={styles.card}>
                        <View style={styles.cardHeader}>
                            <LinearGradient
                                colors={
                                    categoryConfig
                                        ? categoryConfig.grad
                                        : ["#6C63FF", "#A855F7"]
                                }
                                style={styles.cardHeaderIcon}
                            >
                                <Ionicons
                                    name={categoryConfig ? categoryConfig.icon : "repeat-outline"}
                                    size={15}
                                    color="#fff"
                                />
                            </LinearGradient>
                            <Text style={styles.cardTitle}>Expense Details</Text>
                        </View>

                        <AppInput
                            label="Amount (₹)"
                            placeholder="0.00"
                            keyboardType="numeric"
                            value={amount}
                            onChangeText={setAmount}
                        />

                        <AppInput
                            label="Description"
                            placeholder="Ex: Recharge, Office Rent, Internet Bill"
                            value={description}
                            onChangeText={setDescription}
                        />

                        <Text style={styles.fieldLabel}>SELECT CATEGORY</Text>
                        <FilterPills
                            options={categoryOptions}
                            selected={category ? String(category.id) : null}
                            onSelect={(key) => {
                                if (loading || loadingCategories) return;
                                setCategory(
                                    categories.find(
                                        (categoryItem) => String(categoryItem.id) === key
                                    ) || null
                                );
                            }}
                        />

                        <Text style={styles.fieldLabel}>Next Due Date</Text>
                        <Pressable 
                            onPress={() => {
                                if (!loading) setShowDatePicker(true);
                            }}
                            style={({ pressed }) => [
                                styles.dateSelector,
                                {
                                    backgroundColor: colors.surface2,
                                    borderColor: colors.glassBorder,
                                },
                                pressed && { opacity: 0.7 }
                            ]}
                        >
                            <Ionicons name="calendar-outline" size={18} color={colors.violet} />
                            <Text style={[
                                styles.dateSelectorText,
                                { color: nextDueDate ? colors.textPrimary : colors.textMuted }
                            ]}>
                                {nextDueDate || "YYYY-MM-DD"}
                            </Text>
                            <Ionicons name="chevron-down" size={16} color={colors.textMuted} style={{ marginLeft: 'auto' }} />
                        </Pressable>

                        {showDatePicker && (
                            <DateTimePicker
                                value={dateValue}
                                mode="date"
                                display={Platform.OS === "ios" ? "spinner" : "default"}
                                onChange={onDateChange}
                                minimumDate={new Date()}
                            />
                        )}
                    </View>

                    <View style={styles.card}>
                        <View style={styles.cardHeader}>
                            <LinearGradient
                                colors={freqMeta.grad}
                                style={styles.cardHeaderIcon}
                            >
                                <Ionicons name={freqMeta.icon} size={15} color="#fff" />
                            </LinearGradient>
                            <Text style={styles.cardTitle}>Schedule & Reminder</Text>
                        </View>

                        <Text style={styles.fieldLabel}>FREQUENCY</Text>
                        <View style={styles.freqRow}>
                            {FREQUENCY_OPTIONS.map((option) => {
                                const meta = FREQ_META[option.key];
                                const active = frequency === option.key;

                                return (
                                    <Pressable
                                        key={option.key}
                                        style={[
                                            styles.freqTile,
                                            active && styles.freqTileActive,
                                        ]}
                                        onPress={() => {
                                            if (!loading) setFrequency(option.key);
                                        }}
                                    >
                                        <LinearGradient
                                            colors={
                                                active
                                                    ? meta.grad
                                                    : [
                                                        "rgba(255,255,255,0.06)",
                                                        "rgba(255,255,255,0.03)",
                                                    ]
                                            }
                                            style={styles.freqTileIcon}
                                        >
                                            <Ionicons
                                                name={meta.icon}
                                                size={20}
                                                color={active ? "#fff" : colors.textMuted}
                                            />
                                        </LinearGradient>
                                        <Text
                                            style={[
                                                styles.freqTileLabel,
                                                active && styles.freqTileLabelActive,
                                            ]}
                                        >
                                            {option.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </View>

                        <Text style={styles.fieldLabel}>REMIND ME</Text>
                        <FilterPills
                            options={REMINDER_OPTIONS}
                            selected={String(reminderDaysBefore)}
                            onSelect={(key) => {
                                if (!loading) setReminderDaysBefore(key);
                            }}
                        />

                        <Text style={styles.fieldLabel}>STATUS</Text>
                        <View style={styles.statusRow}>
                            <Pressable
                                style={[
                                    styles.statusTile,
                                    isActive && styles.statusTileActive,
                                ]}
                                onPress={() => {
                                    if (!loading) setIsActive(true);
                                }}
                            >
                                <View
                                    style={[
                                        styles.statusTileDot,
                                        { backgroundColor: "#22C55E" },
                                    ]}
                                />
                                <Text
                                    style={[
                                        styles.statusTileText,
                                        isActive && { color: "#22C55E" },
                                    ]}
                                >
                                    Active
                                </Text>
                            </Pressable>

                            <Pressable
                                style={[
                                    styles.statusTile,
                                    !isActive && styles.statusTileInactive,
                                ]}
                                onPress={() => {
                                    if (!loading) setIsActive(false);
                                }}
                            >
                                <View
                                    style={[
                                        styles.statusTileDot,
                                        { backgroundColor: "#F59E0B" },
                                    ]}
                                />
                                <Text
                                    style={[
                                        styles.statusTileText,
                                        !isActive && { color: "#F59E0B" },
                                    ]}
                                >
                                    Inactive
                                </Text>
                            </Pressable>
                        </View>
                    </View>

                    <Pressable
                        style={({ pressed }) => [
                            styles.updateBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleUpdate}
                        disabled={loading || loadingCategories}
                    >
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.updateBtnGrad}
                        >
                            <View style={styles.updateBtnIcon}>
                                <Ionicons
                                    name={
                                        loading || loadingCategories
                                            ? "hourglass-outline"
                                            : "create-outline"
                                    }
                                    size={20}
                                    color="#fff"
                                />
                            </View>
                            <Text style={styles.updateBtnText}>
                                {loading
                                    ? "Updating..."
                                    : loadingCategories
                                        ? "Loading Categories..."
                                        : "Update Recurring Expense"}
                            </Text>
                        </LinearGradient>
                    </Pressable>
                </View>
            </ScrollView>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },
        content: { paddingBottom: 48 },

        loadingWrap: {
            flex: 1,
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
            paddingBottom: 32,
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
            marginBottom: spacing.md,
        },

        amountPreview: {
            backgroundColor: "rgba(255,255,255,0.1)",
            borderRadius: radius.xl,
            padding: spacing.base,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.2)",
        },
        amountPreviewLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: "rgba(255,255,255,0.55)",
            letterSpacing: 1.5,
            marginBottom: 4,
        },
        amountPreviewRow: {
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 4,
        },
        amountCurrency: {
            fontSize: 24,
            fontWeight: "800",
            color: "rgba(255,255,255,0.7)",
            marginBottom: 4,
        },
        amountPreviewVal: {
            fontSize: 42,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -1,
        },
        previewChips: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
            marginTop: 10,
        },
        previewChip: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: "rgba(168,85,247,0.25)",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
        },
        previewChipText: {
            color: "#E9D5FF",
            fontSize: 12,
            fontWeight: "700",
        },
        statusDot: {
            width: 6,
            height: 6,
            borderRadius: 3,
        },

        formBody: { paddingHorizontal: spacing.xl },
        card: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.base,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        cardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
            paddingBottom: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        cardHeaderIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        cardTitle: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        fieldLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 0.8,
            marginBottom: spacing.sm,
            marginTop: spacing.base,
        },
        dateSelector: {
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 14,
            paddingHorizontal: spacing.base,
            borderRadius: radius.lg,
            borderWidth: 1.5,
            gap: 12,
            marginBottom: spacing.base,
        },
        dateSelectorText: {
            fontSize: 15,
            fontWeight: "500",
        },

        freqRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginBottom: spacing.md,
        },
        freqTile: {
            flex: 1,
            alignItems: "center",
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
            gap: 6,
        },
        freqTileActive: {
            borderColor: "#6C63FF",
            backgroundColor: "rgba(108,99,255,0.1)",
        },
        freqTileIcon: {
            width: 44,
            height: 44,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
        },
        freqTileLabel: {
            fontSize: 12,
            fontWeight: "700",
            color: colors.textMuted,
        },
        freqTileLabelActive: { color: "#6C63FF" },

        statusRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginBottom: spacing.sm,
        },
        statusTile: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 12,
            borderRadius: radius.lg,
            backgroundColor: colors.surface2,
            borderWidth: 1,
            borderColor: colors.border,
        },
        statusTileActive: {
            backgroundColor: "rgba(34,197,94,0.1)",
            borderColor: "rgba(34,197,94,0.3)",
        },
        statusTileInactive: {
            backgroundColor: "rgba(245,158,11,0.1)",
            borderColor: "rgba(245,158,11,0.3)",
        },
        statusTileDot: {
            width: 8,
            height: 8,
            borderRadius: 4,
        },
        statusTileText: {
            fontSize: 14,
            fontWeight: "700",
            color: colors.textMuted,
        },

        updateBtn: {
            borderRadius: radius.xl,
            overflow: "hidden",
            marginBottom: spacing.xl,
            ...appShadows.card,
        },
        updateBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            paddingVertical: 18,
        },
        updateBtnIcon: {
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        updateBtnText: {
            color: "#fff",
            fontSize: 16,
            fontWeight: "800",
        },
    });