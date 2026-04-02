import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Alert,
    Linking,
    Pressable,
    Image,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useState, useCallback } from "react";

import { API_BASE_URL } from "../utils/api";
import { getExpenseById } from "../utils/expenseService";
import useProtectedRoute from "../utils/useProtectedRoute";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

function buildReceiptUrl(receiptPath) {
    if (!receiptPath) return null;

    const safePath = String(receiptPath).trim();

    if (
        safePath.startsWith("http://") ||
        safePath.startsWith("https://")
    ) {
        return safePath;
    }

    const base = String(API_BASE_URL || "").replace(/\/+$/, "");
    const path = safePath.startsWith("/") ? safePath : `/${safePath}`;

    return `${base}${path}`;
}

function isImageReceipt(mimeType, fileName, url) {
    const source = `${mimeType || ""} ${fileName || ""} ${url || ""}`.toLowerCase();

    return (
        source.includes("image/jpeg") ||
        source.includes("image/jpg") ||
        source.includes("image/png") ||
        source.endsWith(".jpg") ||
        source.endsWith(".jpeg") ||
        source.endsWith(".png")
    );
}

function isPdfReceipt(mimeType, fileName, url) {
    const source = `${mimeType || ""} ${fileName || ""} ${url || ""}`.toLowerCase();

    return (
        source.includes("application/pdf") ||
        source.endsWith(".pdf")
    );
}

function getSafeValue(...values) {
    for (const value of values) {
        const safe = String(value ?? "").trim();
        if (
            safe &&
            safe !== "null" &&
            safe !== "undefined"
        ) {
            return safe;
        }
    }
    return "";
}

export default function ExpenseDetailsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth } = useProtectedRoute();
    const params = useLocalSearchParams();

    const [expense, setExpense] = useState(null);
    const [loading, setLoading] = useState(true);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/expense-history");
    };

    const loadExpense = useCallback(async () => {
        if (!params.id) {
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            const data = await getExpenseById(String(params.id));
            setExpense(data || null);
        } catch (error) {
            console.log(
                "Load expense details error:",
                error?.response?.data || error?.message || error
            );
            Alert.alert("Error", "Failed to load expense details");
            setExpense(null);
        } finally {
            setLoading(false);
        }
    }, [params.id]);

    useEffect(() => {
        loadExpense();
    }, [loadExpense]);

    const mergedExpense = useMemo(() => {
        return {
            id: getSafeValue(expense?.id, params.id),
            amount: getSafeValue(expense?.amount, params.amount, "0"),
            category_id: getSafeValue(expense?.category_id, params.category_id),
            category_name: getSafeValue(
                expense?.category_name,
                params.category_name,
                "Other"
            ),
            expense_date: getSafeValue(
                expense?.expense_date,
                params.expense_date,
                params.date
            ),
            expense_time: getSafeValue(expense?.expense_time, params.expense_time),
            vendor_name: getSafeValue(expense?.vendor_name, params.vendor_name),
            payment_type: getSafeValue(
                expense?.payment_type,
                params.payment_type,
                "Cash"
            ),
            payment_bank: getSafeValue(
                expense?.payment_bank,
                params.payment_bank
            ),
            payment_by: getSafeValue(expense?.payment_by, params.payment_by),
            description: getSafeValue(
                expense?.description,
                params.description
            ),
            notes: getSafeValue(expense?.notes, params.notes),
            recurring_frequency: getSafeValue(
                expense?.recurring_frequency,
                params.recurring_frequency
            ),
            receipt_path: getSafeValue(
                expense?.receipt_path,
                params.receipt_path
            ),
            receipt_file_name: getSafeValue(
                expense?.receipt_file_name,
                params.receipt_file_name
            ),
            receipt_mime_type: getSafeValue(
                expense?.receipt_mime_type,
                params.receipt_mime_type
            ),
            is_recurring:
                typeof expense?.is_recurring === "boolean"
                    ? expense.is_recurring
                    : String(params.is_recurring).toLowerCase() === "true",
        };
    }, [expense, params]);

    const receiptUrl = useMemo(
        () => buildReceiptUrl(mergedExpense.receipt_path),
        [mergedExpense.receipt_path]
    );

    const receiptIsImage = useMemo(
        () =>
            isImageReceipt(
                mergedExpense.receipt_mime_type,
                mergedExpense.receipt_file_name,
                receiptUrl
            ),
        [mergedExpense.receipt_mime_type, mergedExpense.receipt_file_name, receiptUrl]
    );

    const receiptIsPdf = useMemo(
        () =>
            isPdfReceipt(
                mergedExpense.receipt_mime_type,
                mergedExpense.receipt_file_name,
                receiptUrl
            ),
        [mergedExpense.receipt_mime_type, mergedExpense.receipt_file_name, receiptUrl]
    );

    const openReceipt = async () => {
        if (!receiptUrl) {
            Alert.alert("No Receipt", "No receipt is attached to this expense.");
            return;
        }

        try {
            const supported = await Linking.canOpenURL(receiptUrl);

            if (!supported) {
                Alert.alert("Error", "Unable to open receipt on this device.");
                return;
            }

            await Linking.openURL(receiptUrl);
        } catch (error) {
            Alert.alert("Error", "Failed to open receipt");
        }
    };

    const PAYMENT_META = {
        Cash: { icon: "cash-outline", color: "#22C55E" },
        "Bank Transfer": { icon: "business-outline", color: "#0EA5E9" },
        UPI: { icon: "phone-portrait-outline", color: "#A855F7" },
        Card: { icon: "card-outline", color: "#F59E0B" },
    };

    const paymentMeta =
        PAYMENT_META[mergedExpense.payment_type] || PAYMENT_META.Cash;

    const detailFields = [
        {
            icon: "calendar-outline",
            label: "Expense Date",
            value: mergedExpense.expense_date,
        },
        {
            icon: "time-outline",
            label: "Expense Time",
            value: mergedExpense.expense_time,
        },
        {
            icon: "person-outline",
            label: "Vendor / Payee",
            value: mergedExpense.vendor_name,
        },
        {
            icon: paymentMeta.icon,
            label: "Payment Type",
            value: mergedExpense.payment_type,
            accent: paymentMeta.color,
        },
        {
            icon: "business-outline",
            label: "Payment Bank",
            value: mergedExpense.payment_bank,
        },
        {
            icon: "people-outline",
            label: "Payment By",
            value: mergedExpense.payment_by,
        },
        {
            icon: "pricetag-outline",
            label: "Category",
            value: mergedExpense.category_name,
        },
        {
            icon: "document-text-outline",
            label: "Description",
            value: mergedExpense.description,
        },
        {
            icon: "reader-outline",
            label: "Notes",
            value: mergedExpense.notes,
        },
        {
            icon: "repeat-outline",
            label: "Recurring",
            value: mergedExpense.is_recurring ? "Yes" : "No",
            accent: mergedExpense.is_recurring ? "#6C63FF" : undefined,
        },
        {
            icon: "refresh-outline",
            label: "Recurring Frequency",
            value: mergedExpense.recurring_frequency,
        },
    ];

    if (isCheckingAuth || loading) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="receipt-outline" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading expense details...</Text>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.content}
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
                            <Ionicons
                                name="chevron-back"
                                size={20}
                                color={colors.textPrimary}
                            />
                        </View>
                    </Pressable>

                    <Text style={styles.pageTitle}>Expense Details</Text>
                    <Text style={styles.pageSubtitle}>
                        View complete expense information
                    </Text>

                    <View style={styles.statsStrip}>
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>
                                ₹{Number(mergedExpense.amount || 0).toLocaleString()}
                            </Text>
                            <Text style={styles.statLabel}>Amount</Text>
                        </View>

                        <View style={styles.statDiv} />

                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>
                                {mergedExpense.payment_type}
                            </Text>
                            <Text style={styles.statLabel}>Payment</Text>
                        </View>

                        <View style={styles.statDiv} />

                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>
                                {mergedExpense.is_recurring ? "Yes" : "No"}
                            </Text>
                            <Text style={styles.statLabel}>Recurring</Text>
                        </View>
                    </View>
                </LinearGradient>

                <View style={styles.detailCard}>
                    <View style={styles.detailCardHeader}>
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.detailCardIcon}
                        >
                            <Ionicons name="list-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.detailCardTitle}>Expense Details</Text>
                    </View>

                    {detailFields.map((field, index) => {
                        if (!field.value) return null;

                        return (
                            <View
                                key={`${field.label}-${index}`}
                                style={[
                                    styles.detailRow,
                                    index < detailFields.length - 1 && {
                                        borderBottomWidth: 1,
                                        borderBottomColor: colors.border,
                                    },
                                ]}
                            >
                                <View
                                    style={[
                                        styles.detailIconWrap,
                                        field.accent && {
                                            backgroundColor: field.accent + "18",
                                            borderColor: field.accent + "35",
                                        },
                                    ]}
                                >
                                    <Ionicons
                                        name={field.icon}
                                        size={16}
                                        color={field.accent || colors.textMuted}
                                    />
                                </View>

                                <View style={styles.detailTextWrap}>
                                    <Text style={styles.detailLabel}>
                                        {field.label}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.detailValue,
                                            field.accent && {
                                                color: field.accent,
                                            },
                                        ]}
                                    >
                                        {field.value}
                                    </Text>
                                </View>
                            </View>
                        );
                    })}
                </View>

                <View style={styles.receiptCard}>
                    <View style={styles.detailCardHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.detailCardIcon}
                        >
                            <Ionicons
                                name="attach-outline"
                                size={15}
                                color="#fff"
                            />
                        </LinearGradient>
                        <Text style={styles.detailCardTitle}>
                            Receipt / Invoice
                        </Text>
                    </View>

                    {mergedExpense.receipt_path ? (
                        <>
                            <View style={styles.receiptBox}>
                                <LinearGradient
                                    colors={[
                                        "rgba(245,158,11,0.2)",
                                        "rgba(249,115,22,0.08)",
                                    ]}
                                    style={styles.receiptBoxInner}
                                >
                                    <View style={styles.receiptFileIcon}>
                                        <Ionicons
                                            name={
                                                receiptIsImage
                                                    ? "image-outline"
                                                    : receiptIsPdf
                                                        ? "document-text-outline"
                                                        : "document-attach-outline"
                                            }
                                            size={22}
                                            color="#F59E0B"
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.receiptFileName}>
                                            {mergedExpense.receipt_file_name ||
                                                "Attached file"}
                                        </Text>
                                        <Text style={styles.receiptMeta}>
                                            {mergedExpense.receipt_mime_type ||
                                                "Stored receipt"}
                                        </Text>
                                    </View>
                                </LinearGradient>
                            </View>

                            {receiptIsImage && receiptUrl ? (
                                <Pressable
                                    style={styles.previewWrap}
                                    onPress={openReceipt}
                                >
                                    <Image
                                        source={{ uri: receiptUrl }}
                                        style={styles.previewImage}
                                        resizeMode="cover"
                                    />
                                    <View style={styles.previewOverlay}>
                                        <Ionicons
                                            name="expand-outline"
                                            size={16}
                                            color="#fff"
                                        />
                                        <Text style={styles.previewOverlayText}>
                                            Tap to open full receipt
                                        </Text>
                                    </View>
                                </Pressable>
                            ) : (
                                <View style={styles.filePreviewBox}>
                                    <Ionicons
                                        name={
                                            receiptIsPdf
                                                ? "document-text-outline"
                                                : "document-outline"
                                        }
                                        size={30}
                                        color={colors.textMuted}
                                    />
                                    <Text style={styles.filePreviewText}>
                                        {receiptIsPdf
                                            ? "PDF receipt attached"
                                            : "File receipt attached"}
                                    </Text>
                                </View>
                            )}

                            <Pressable
                                style={({ pressed }) => [
                                    styles.openReceiptBtn,
                                    pressed && { opacity: 0.8 },
                                ]}
                                onPress={openReceipt}
                            >
                                <LinearGradient
                                    colors={["#F59E0B", "#F97316"]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={styles.openReceiptBtnGrad}
                                >
                                    <Ionicons
                                        name="open-outline"
                                        size={16}
                                        color="#fff"
                                    />
                                    <Text style={styles.openReceiptBtnText}>
                                        {receiptIsImage
                                            ? "Open Full Receipt"
                                            : "Open Receipt"}
                                    </Text>
                                </LinearGradient>
                            </Pressable>
                        </>
                    ) : (
                        <View style={styles.noReceiptWrap}>
                            <Ionicons
                                name="document-outline"
                                size={28}
                                color={colors.textMuted}
                            />
                            <Text style={styles.emptyText}>
                                No receipt attached for this expense.
                            </Text>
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
        loadingText: {
            color: colors.textPrimary,
            fontSize: 16,
            fontWeight: "600",
        },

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
        statVal: { color: "#fff", fontSize: 15, fontWeight: "900" },
        statLabel: {
            color: "rgba(255,255,255,0.55)",
            fontSize: 10,
            marginTop: 2,
        },
        statDiv: {
            width: 1,
            height: 28,
            backgroundColor: "rgba(255,255,255,0.2)",
        },

        detailCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        detailCardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
            paddingBottom: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        detailCardIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        detailCardTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        detailRow: {
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 12,
            gap: 12,
        },
        detailIconWrap: {
            width: 36,
            height: 36,
            borderRadius: 11,
            backgroundColor: colors.surface2,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            alignItems: "center",
            justifyContent: "center",
        },
        detailTextWrap: { flex: 1 },
        detailLabel: {
            fontSize: 11,
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginBottom: 3,
        },
        detailValue: {
            fontSize: 14,
            color: colors.textPrimary,
            fontWeight: "600",
            lineHeight: 20,
        },

        receiptCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        receiptBox: {
            borderRadius: radius.lg,
            overflow: "hidden",
            marginBottom: spacing.sm,
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.25)",
        },
        receiptBoxInner: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: spacing.md,
        },
        receiptFileIcon: {
            width: 42,
            height: 42,
            borderRadius: 12,
            backgroundColor: "rgba(245,158,11,0.15)",
            alignItems: "center",
            justifyContent: "center",
        },
        receiptFileName: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
        },
        receiptMeta: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: 2,
        },
        previewWrap: {
            borderRadius: radius.lg,
            overflow: "hidden",
            marginBottom: spacing.sm,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface2,
        },
        previewImage: {
            width: "100%",
            height: 220,
            backgroundColor: colors.surface2,
        },
        previewOverlay: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 10,
            backgroundColor: "rgba(0,0,0,0.45)",
        },
        previewOverlayText: {
            color: "#fff",
            fontSize: 12,
            fontWeight: "700",
        },
        filePreviewBox: {
            alignItems: "center",
            justifyContent: "center",
            paddingVertical: spacing.xl,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.surface2,
            gap: 8,
            marginBottom: spacing.sm,
        },
        filePreviewText: {
            color: colors.textMuted,
            fontSize: 13,
            fontWeight: "600",
        },
        openReceiptBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
            ...appShadows.sm,
        },
        openReceiptBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 13,
        },
        openReceiptBtnText: {
            color: "#fff",
            fontSize: 14,
            fontWeight: "800",
        },
        noReceiptWrap: {
            alignItems: "center",
            paddingVertical: spacing.lg,
            gap: 8,
        },
        emptyText: {
            color: colors.textMuted,
            fontSize: 13,
        },
    });