import React from "react";
import {
    View,
    Text,
    StyleSheet,
    Pressable,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

function formatCurrency(value) {
    const amount = Number(value || 0);
    if (Number.isNaN(amount)) return "₹0";
    return `₹${amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

function formatDate(dateValue) {
    if (!dateValue) return "-";

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return String(dateValue);

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function getCategoryLabel(expense) {
    return (
        expense?.category_name ||
        expense?.category?.name ||
        expense?.category ||
        "Uncategorized"
    );
}

function getPaymentMeta(expense) {
    const type = expense?.payment_type || "-";
    const bank = expense?.payment_bank ? ` • ${expense.payment_bank}` : "";
    return `${type}${bank}`;
}

export default function ExpenseCard({
    expense,
    onPress,
    onEdit,
    onDelete,
    showActions = false,
    style,
}) {
    if (!expense) return null;

    const categoryLabel = getCategoryLabel(expense);
    const amountText = formatCurrency(expense.amount);
    const dateText = formatDate(expense.expense_date || expense.date);
    const vendorName = expense.vendor_name || expense.vendor || "No vendor";
    const paymentMeta = getPaymentMeta(expense);
    const paidBy = expense.payment_by || null;
    const hasReceipt = Boolean(
        expense.receipt_path ||
        expense.receipt_url ||
        expense.file_name
    );
    const isRecurring = Boolean(expense.is_recurring);

    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [
                styles.card,
                pressed && onPress ? styles.cardPressed : null,
                style,
            ]}
        >
            <View style={styles.headerRow}>
                <View style={styles.leftSection}>
                    <View style={styles.iconWrap}>
                        <Ionicons name="wallet-outline" size={20} color="#4F46E5" />
                    </View>

                    <View style={styles.titleWrap}>
                        <Text style={styles.vendorText} numberOfLines={1}>
                            {vendorName}
                        </Text>
                        <Text style={styles.categoryText} numberOfLines={1}>
                            {categoryLabel}
                        </Text>
                    </View>
                </View>

                <View style={styles.amountWrap}>
                    <Text style={styles.amountText}>{amountText}</Text>
                    <Text style={styles.dateText}>{dateText}</Text>
                </View>
            </View>

            <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                    <Ionicons name="card-outline" size={14} color="#64748B" />
                    <Text style={styles.metaText} numberOfLines={1}>
                        {paymentMeta}
                    </Text>
                </View>

                {paidBy ? (
                    <View style={styles.metaItem}>
                        <Ionicons name="person-outline" size={14} color="#64748B" />
                        <Text style={styles.metaText} numberOfLines={1}>
                            {paidBy}
                        </Text>
                    </View>
                ) : null}
            </View>

            {(hasReceipt || isRecurring) ? (
                <View style={styles.badgesRow}>
                    {hasReceipt ? (
                        <View style={[styles.badge, styles.receiptBadge]}>
                            <Ionicons name="document-text-outline" size={12} color="#0369A1" />
                            <Text style={[styles.badgeText, styles.receiptBadgeText]}>
                                Receipt
                            </Text>
                        </View>
                    ) : null}

                    {isRecurring ? (
                        <View style={[styles.badge, styles.recurringBadge]}>
                            <Ionicons name="refresh-outline" size={12} color="#7C3AED" />
                            <Text style={[styles.badgeText, styles.recurringBadgeText]}>
                                Recurring
                            </Text>
                        </View>
                    ) : null}
                </View>
            ) : null}

            {showActions ? (
                <View style={styles.actionsRow}>
                    <Pressable
                        onPress={onEdit}
                        style={({ pressed }) => [
                            styles.actionButton,
                            pressed ? styles.actionPressed : null,
                        ]}
                    >
                        <Ionicons name="create-outline" size={16} color="#0F172A" />
                        <Text style={styles.actionText}>Edit</Text>
                    </Pressable>

                    <Pressable
                        onPress={onDelete}
                        style={({ pressed }) => [
                            styles.actionButton,
                            pressed ? styles.actionPressed : null,
                        ]}
                    >
                        <Ionicons name="trash-outline" size={16} color="#DC2626" />
                        <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
                    </Pressable>
                </View>
            ) : null}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    card: {
        backgroundColor: "#FFFFFF",
        borderRadius: 18,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#E2E8F0",
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 2,
    },
    cardPressed: {
        opacity: 0.92,
    },
    headerRow: {
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
    },
    leftSection: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        marginRight: 12,
    },
    iconWrap: {
        width: 42,
        height: 42,
        borderRadius: 14,
        backgroundColor: "#EEF2FF",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    titleWrap: {
        flex: 1,
    },
    vendorText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#0F172A",
    },
    categoryText: {
        marginTop: 2,
        fontSize: 13,
        color: "#64748B",
    },
    amountWrap: {
        alignItems: "flex-end",
    },
    amountText: {
        fontSize: 16,
        fontWeight: "800",
        color: "#059669",
    },
    dateText: {
        marginTop: 2,
        fontSize: 12,
        color: "#64748B",
    },
    metaRow: {
        marginTop: 14,
        gap: 8,
    },
    metaItem: {
        flexDirection: "row",
        alignItems: "center",
    },
    metaText: {
        marginLeft: 6,
        fontSize: 13,
        color: "#475569",
        flexShrink: 1,
    },
    badgesRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: 14,
    },
    badge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        marginRight: 8,
        marginBottom: 8,
    },
    receiptBadge: {
        backgroundColor: "#E0F2FE",
    },
    recurringBadge: {
        backgroundColor: "#F3E8FF",
    },
    badgeText: {
        marginLeft: 5,
        fontSize: 12,
        fontWeight: "600",
    },
    receiptBadgeText: {
        color: "#0369A1",
    },
    recurringBadgeText: {
        color: "#7C3AED",
    },
    actionsRow: {
        flexDirection: "row",
        justifyContent: "flex-end",
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#F1F5F9",
    },
    actionButton: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 8,
        marginLeft: 8,
        borderRadius: 10,
        backgroundColor: "#F8FAFC",
    },
    actionPressed: {
        opacity: 0.85,
    },
    actionText: {
        marginLeft: 6,
        fontSize: 13,
        fontWeight: "600",
        color: "#0F172A",
    },
    deleteText: {
        color: "#DC2626",
    },
});