import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    Alert,
    Linking,
    Pressable,
    Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, router } from "expo-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import * as DocumentPicker from "expo-document-picker";
import DateTimePicker from "@react-native-community/datetimepicker";

import { API_BASE_URL } from "../utils/api";
import { updateExpense, uploadExpenseReceipt } from "../utils/expenseService";
import { getCategories } from "../utils/categoryService";
import useProtectedRoute from "../utils/useProtectedRoute";
import AppInput from "../components/AppInput";
import FilterPills from "../components/FilterPills";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const PAYMENT_OPTIONS = [
    { key: "Cash", label: "Cash" },
    { key: "Bank Transfer", label: "Bank Transfer" },
    { key: "UPI", label: "UPI" },
    { key: "Card", label: "Card" },
];

const PAYMENT_BANK_OPTIONS = [
    { key: "HDFC", label: "HDFC" },
    { key: "ICICI", label: "ICICI" },
    { key: "SBI", label: "SBI" },
    { key: "IOB", label: "IOB" },
];

const PAYMENT_BY_OPTIONS = [
    { key: "Jegan", label: "Jegan" },
    { key: "Jones", label: "Jones" },
    { key: "Chandramohan", label: "Chandramohan" },
    { key: "Suruthi", label: "Suruthi" },
    { key: "CUSTOM", label: "Custom" },
];

const RECURRING_OPTIONS = [
    { key: "no", label: "No" },
    { key: "yes", label: "Yes" },
];

const RECURRING_FREQUENCY_OPTIONS = [
    { key: "Monthly", label: "Monthly" },
    { key: "Yearly", label: "Yearly" },
];

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const PAYMENT_META = {
    Cash: { icon: "cash-outline", grad: ["#22C55E", "#16A34A"] },
    "Bank Transfer": {
        icon: "business-outline",
        grad: ["#0EA5E9", "#2563EB"],
    },
    UPI: { icon: "phone-portrait-outline", grad: ["#A855F7", "#7C3AED"] },
    Card: { icon: "card-outline", grad: ["#F59E0B", "#F97316"] },
};

function FormSection({ icon, grad, title, children }) {
    const { colors } = useTheme();
    const sectionStyles = useMemo(() => createFS(colors), [colors]);

    return (
        <View style={sectionStyles.wrap}>
            <View style={sectionStyles.header}>
                <LinearGradient colors={grad} style={sectionStyles.icon}>
                    <Ionicons name={icon} size={15} color="#fff" />
                </LinearGradient>
                <Text style={sectionStyles.title}>{title}</Text>
            </View>
            {children}
        </View>
    );
}

const createFS = (colors) =>
    StyleSheet.create({
        wrap: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.base,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        header: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
            paddingBottom: spacing.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
        },
        icon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        title: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
        },
    });

function normalizeText(value) {
    const cleaned = String(value || "").trim();
    return cleaned || "";
}

function getFileExtension(fileName) {
    const lower = String(fileName || "").toLowerCase();
    const dotIndex = lower.lastIndexOf(".");
    return dotIndex >= 0 ? lower.slice(dotIndex) : "";
}

function isAllowedReceipt(file) {
    const mimeType = String(file?.mimeType || "").toLowerCase();
    const extension = getFileExtension(file?.name);

    if (mimeType && ALLOWED_TYPES.includes(mimeType)) {
        return true;
    }

    return ALLOWED_EXTENSIONS.includes(extension);
}

function buildReceiptUrl(receiptPath) {
    if (!receiptPath) return null;

    const safePath = String(receiptPath);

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

export default function EditExpenseScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth } = useProtectedRoute();
    const params = useLocalSearchParams();

    const initialPaymentBy =
        params.payment_by &&
            ["Jegan", "Jones", "Chandramohan", "Suruthi"].includes(
                String(params.payment_by)
            )
            ? String(params.payment_by)
            : params.payment_by
                ? "CUSTOM"
                : "Jegan";

    const [amount, setAmount] = useState(String(params.amount || ""));
    const [category, setCategory] = useState(null);
    const [vendorName, setVendorName] = useState(
        String(params.vendor_name || "")
    );
    const [paymentType, setPaymentType] = useState(
        String(params.payment_type || "Cash")
    );
    const [paymentBank, setPaymentBank] = useState(
        params.payment_bank ? String(params.payment_bank) : null
    );
    const [paymentBy, setPaymentBy] = useState(initialPaymentBy);
    const [customPaymentBy, setCustomPaymentBy] = useState(
        initialPaymentBy === "CUSTOM" ? String(params.payment_by || "") : ""
    );
    const [description, setDescription] = useState(
        String(params.description || "")
    );
    const [notes, setNotes] = useState(String(params.notes || ""));
    const [date, setDate] = useState(
        String(params.expense_date || params.date || "")
    );
    const [time, setTime] = useState(String(params.expense_time || ""));
    const [isRecurring, setIsRecurring] = useState(
        String(params.is_recurring).toLowerCase() === "true"
    );
    const [recurringFrequency, setRecurringFrequency] = useState(
        params.recurring_frequency ? String(params.recurring_frequency) : null
    );
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(false);
    const [loadingCategories, setLoadingCategories] = useState(true);

    const [receiptPath, setReceiptPath] = useState(
        String(params.receipt_path || "")
    );
    const [receiptFileName, setReceiptFileName] = useState(
        String(params.receipt_file_name || "")
    );
    const [receiptMimeType, setReceiptMimeType] = useState(
        String(params.receipt_mime_type || "")
    );
    const [newReceiptFile, setNewReceiptFile] = useState(null);
    const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);

    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);

    const handleDateChange = (event, selectedDate) => {
        setShowDatePicker(Platform.OS === "ios");
        if (selectedDate) {
            const year = selectedDate.getFullYear();
            const month = String(selectedDate.getMonth() + 1).padStart(2, "0");
            const day = String(selectedDate.getDate()).padStart(2, "0");
            setDate(`${year}-${month}-${day}`);
        }
    };

    const handleTimeChange = (event, selectedTime) => {
        setShowTimePicker(Platform.OS === "ios");
        if (selectedTime) {
            const hours = String(selectedTime.getHours()).padStart(2, "0");
            const minutes = String(selectedTime.getMinutes()).padStart(2, "0");
            setTime(`${hours}:${minutes}`);
        }
    };

    const getDateObject = (dateStr) => {
        if (!dateStr || !dateStr.includes("-")) return new Date();
        const [year, month, day] = dateStr.split("-").map(Number);
        if (!year || !month || !day) return new Date();
        return new Date(year, month - 1, day);
    };

    const getTimeObject = (timeStr) => {
        if (!timeStr || !timeStr.includes(":")) return new Date();
        const [hours, minutes] = timeStr.split(":").map(Number);
        const dateObj = new Date();
        dateObj.setHours(hours || 0, minutes || 0, 0, 0);
        return dateObj;
    };

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/expense-history");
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
                        (item) =>
                            String(item.id) === String(params.category_id)
                    ) || null
                );
            }
        } catch (error) {
            console.log(
                "Load categories error:",
                error?.response?.data || error?.message || error
            );
            Alert.alert("Error", "Failed to load categories");
            setCategories([]);
        } finally {
            setLoadingCategories(false);
        }
    }, [params.category_id]);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    useEffect(() => {
        if (paymentType === "Cash") {
            setPaymentBank(null);
        }
    }, [paymentType]);

    useEffect(() => {
        if (!isRecurring) {
            setRecurringFrequency(null);
        }
    }, [isRecurring]);

    const validateForm = () => {
        const safeAmount = String(amount || "").trim();
        const safeDate = String(date || "").trim();
        const safeTime = String(time || "").trim();

        if (!safeAmount || !category || !safeDate) {
            Alert.alert("Error", "Amount, category, and date are required");
            return false;
        }

        if (Number(safeAmount) <= 0 || Number.isNaN(Number(safeAmount))) {
            Alert.alert("Error", "Amount must be greater than 0");
            return false;
        }

        if (!isValidDateString(safeDate)) {
            Alert.alert("Error", "Date must be a valid date in YYYY-MM-DD format");
            return false;
        }

        if (safeTime && !/^([01]\d|2[0-3]):([0-5]\d)$/.test(safeTime)) {
            Alert.alert("Error", "Time must be in HH:MM format");
            return false;
        }

        if (paymentType !== "Cash" && !paymentBank) {
            Alert.alert("Error", "Please select the payment bank");
            return false;
        }

        if (paymentBy === "CUSTOM" && !customPaymentBy.trim()) {
            Alert.alert("Error", "Please enter the custom person name");
            return false;
        }

        if (isRecurring && !recurringFrequency) {
            Alert.alert("Error", "Please select recurring frequency");
            return false;
        }

        if (!params.id) {
            Alert.alert("Error", "Expense ID is missing");
            return false;
        }

        return true;
    };

    const handlePickReceipt = async () => {
        if (loading) return;

        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: ["application/pdf", "image/jpeg", "image/png"],
                copyToCacheDirectory: true,
                multiple: false,
            });

            if (result.canceled) return;

            const file = result.assets?.[0];
            if (!file) return;

            if (file.size && file.size > MAX_FILE_SIZE) {
                Alert.alert("Error", "File size must not exceed 5 MB");
                return;
            }

            if (!isAllowedReceipt(file)) {
                Alert.alert(
                    "Error",
                    "Only PDF, JPG, JPEG, and PNG files are allowed"
                );
                return;
            }

            setNewReceiptFile(file);
            setRemoveExistingReceipt(false);
        } catch (error) {
            Alert.alert("Error", "Failed to pick receipt file");
        }
    };

    const openReceipt = async () => {
        const fullUrl = buildReceiptUrl(receiptPath);

        if (!fullUrl) {
            Alert.alert("No Receipt", "No receipt is attached to this expense.");
            return;
        }

        try {
            const supported = await Linking.canOpenURL(fullUrl);

            if (!supported) {
                Alert.alert("Error", "Unable to open receipt on this device.");
                return;
            }

            await Linking.openURL(fullUrl);
        } catch (error) {
            Alert.alert("Error", "Failed to open receipt");
        }
    };

    const handleRemoveCurrentReceipt = () => {
        if (loading) return;

        setRemoveExistingReceipt(true);
        setReceiptPath("");
        setReceiptFileName("");
        setReceiptMimeType("");
        setNewReceiptFile(null);
    };

    const getFinalPaymentBy = () =>
        paymentBy === "CUSTOM"
            ? customPaymentBy.trim() || null
            : paymentBy || null;

    const handleUpdate = async () => {
        if (loading) return;
        if (!validateForm()) return;

        setLoading(true);

        try {
            await updateExpense(String(params.id), {
                category_id: String(category.id),
                amount: Number(String(amount).trim()),
                vendor_name: normalizeText(vendorName) || null,
                payment_type: paymentType,
                payment_bank: paymentType === "Cash" ? null : paymentBank,
                payment_by: getFinalPaymentBy(),
                description: normalizeText(description) || null,
                notes: normalizeText(notes) || null,
                expense_date: String(date).trim(),
                expense_time: String(time).trim() || null,
                is_recurring: Boolean(isRecurring),
                recurring_frequency: isRecurring ? recurringFrequency : null,
                receipt_path: removeExistingReceipt
                    ? null
                    : receiptPath || null,
                receipt_file_name: removeExistingReceipt
                    ? null
                    : receiptFileName || null,
                receipt_mime_type: removeExistingReceipt
                    ? null
                    : receiptMimeType || null,
            });

            if (newReceiptFile) {
                const uploaded = await uploadExpenseReceipt(
                    String(params.id),
                    newReceiptFile
                );

                setReceiptPath(uploaded?.receipt_path || "");
                setReceiptFileName(uploaded?.receipt_file_name || "");
                setReceiptMimeType(uploaded?.receipt_mime_type || "");
                setNewReceiptFile(null);
            }

            Alert.alert("Success", "Expense updated successfully");
            router.replace("/expense-history");
        } catch (error) {
            const detail = error?.response?.data?.detail;
            const userMessage =
                error?.userMessage ||
                (typeof detail === "string"
                    ? detail
                    : "Failed to update expense");

            Alert.alert("Error", userMessage);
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

    const selectedPaymentMeta =
        PAYMENT_META[paymentType] || PAYMENT_META.Cash;

    const categoryConfig = useMemo(() => {
        if (!category) return null;
        return (
            colors.categories[category.category_name] ||
            colors.categories["Other"]
        );
    }, [category, colors]);

    const receiptUrl = useMemo(
        () => buildReceiptUrl(receiptPath),
        [receiptPath]
    );

    if (isCheckingAuth || loadingCategories) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="create-outline" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading expense...</Text>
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

                    <Text style={styles.pageTitle}>Edit Expense</Text>
                    <Text style={styles.pageSubtitle}>
                        Update the details below
                    </Text>

                    <View style={styles.amountPreview}>
                        <Text style={styles.amountPreviewLabel}>AMOUNT</Text>
                        <View style={styles.amountPreviewRow}>
                            <Text style={styles.amountCurrency}>₹</Text>
                            <Text style={styles.amountPreviewVal}>
                                {amount || "0.00"}
                            </Text>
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
                                    name={selectedPaymentMeta.icon}
                                    size={11}
                                    color="#E9D5FF"
                                />
                                <Text style={styles.previewChipText}>
                                    {paymentType}
                                </Text>
                            </View>

                            {date ? (
                                <View style={styles.previewChip}>
                                    <Ionicons
                                        name="calendar-outline"
                                        size={11}
                                        color="#E9D5FF"
                                    />
                                    <Text style={styles.previewChipText}>
                                        {date}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    </View>
                </LinearGradient>

                <View style={styles.formBody}>
                    <FormSection
                        icon="wallet-outline"
                        grad={["#F59E0B", "#F97316"]}
                        title="Expense Details"
                    >
                        <AppInput
                            label="Amount (₹)"
                            placeholder="0.00"
                            keyboardType="numeric"
                            value={String(amount)}
                            onChangeText={setAmount}
                        />

                        <Text style={styles.fieldLabel}>SELECT CATEGORY</Text>
                        <FilterPills
                            options={categoryOptions}
                            selected={category ? String(category.id) : null}
                            onSelect={(key) => {
                                if (loading) return;
                                setCategory(
                                    categories.find(
                                        (item) => String(item.id) === key
                                    ) || null
                                );
                            }}
                        />

                        <AppInput
                            label="Vendor / Payee"
                            placeholder="Ex: Amazon, Office Rent"
                            value={vendorName}
                            onChangeText={setVendorName}
                        />
                    </FormSection>

                    <FormSection
                        icon={selectedPaymentMeta.icon}
                        grad={selectedPaymentMeta.grad}
                        title="Payment Details"
                    >
                        <Text style={styles.fieldLabel}>PAYMENT METHOD</Text>
                        <FilterPills
                            options={PAYMENT_OPTIONS}
                            selected={paymentType}
                            onSelect={(key) => {
                                if (!loading) setPaymentType(key);
                            }}
                        />

                        {paymentType !== "Cash" && (
                            <>
                                <Text style={styles.fieldLabel}>
                                    PAYMENT BANK
                                </Text>
                                <FilterPills
                                    options={PAYMENT_BANK_OPTIONS}
                                    selected={paymentBank}
                                    onSelect={(key) => {
                                        if (!loading) setPaymentBank(key);
                                    }}
                                />
                            </>
                        )}

                        <Text style={styles.fieldLabel}>PAYMENT BY</Text>
                        <FilterPills
                            options={PAYMENT_BY_OPTIONS}
                            selected={paymentBy}
                            onSelect={(key) => {
                                if (!loading) setPaymentBy(key);
                            }}
                        />

                        {paymentBy === "CUSTOM" && (
                            <AppInput
                                label="Custom Person Name"
                                placeholder="Enter person name"
                                value={customPaymentBy}
                                onChangeText={setCustomPaymentBy}
                            />
                        )}
                    </FormSection>

                    <FormSection
                        icon="create-outline"
                        grad={["#EC4899", "#F43F5E"]}
                        title="Additional Info"
                    >
                        <AppInput
                            label="Description (Optional)"
                            placeholder="Enter short description"
                            value={description}
                            onChangeText={setDescription}
                            multiline
                        />
                        <AppInput
                            label="Notes (Optional)"
                            placeholder="Additional notes"
                            value={notes}
                            onChangeText={setNotes}
                            multiline
                        />

                        <View style={styles.dateTimeRow}>
                            <View
                                style={{ flex: 1, marginRight: spacing.sm }}
                            >
                                {Platform.OS === "web" ? (
                                    <AppInput
                                        label="Date"
                                        placeholder="YYYY-MM-DD"
                                        value={date}
                                        onChangeText={setDate}
                                    />
                                ) : (
                                    <>
                                        <Pressable
                                            onPress={() => {
                                                if (!loading)
                                                    setShowDatePicker(true);
                                            }}
                                        >
                                            <View pointerEvents="none">
                                                <AppInput
                                                    label="Date"
                                                    placeholder="YYYY-MM-DD"
                                                    value={date}
                                                    editable={false}
                                                />
                                            </View>
                                        </Pressable>

                                        {showDatePicker && (
                                            <DateTimePicker
                                                value={getDateObject(date)}
                                                mode="date"
                                                display="default"
                                                onChange={handleDateChange}
                                            />
                                        )}
                                    </>
                                )}
                            </View>

                            <View style={{ flex: 1 }}>
                                {Platform.OS === "web" ? (
                                    <AppInput
                                        label="Time (Optional)"
                                        placeholder="HH:MM"
                                        value={time}
                                        onChangeText={setTime}
                                    />
                                ) : (
                                    <>
                                        <Pressable
                                            onPress={() => {
                                                if (!loading)
                                                    setShowTimePicker(true);
                                            }}
                                        >
                                            <View pointerEvents="none">
                                                <AppInput
                                                    label="Time (Optional)"
                                                    placeholder="HH:MM"
                                                    value={time}
                                                    editable={false}
                                                />
                                            </View>
                                        </Pressable>

                                        {showTimePicker && (
                                            <DateTimePicker
                                                value={getTimeObject(time)}
                                                mode="time"
                                                display="default"
                                                onChange={handleTimeChange}
                                            />
                                        )}
                                    </>
                                )}
                            </View>
                        </View>
                    </FormSection>

                    <FormSection
                        icon="repeat-outline"
                        grad={["#2DD4BF", "#22C55E"]}
                        title="Recurring Settings"
                    >
                        <Text style={styles.fieldLabel}>
                            RECURRING EXPENSE
                        </Text>
                        <FilterPills
                            options={RECURRING_OPTIONS}
                            selected={isRecurring ? "yes" : "no"}
                            onSelect={(key) => {
                                if (!loading) setIsRecurring(key === "yes");
                            }}
                        />

                        {isRecurring && (
                            <>
                                <Text style={styles.fieldLabel}>
                                    RECURRING FREQUENCY
                                </Text>
                                <FilterPills
                                    options={RECURRING_FREQUENCY_OPTIONS}
                                    selected={recurringFrequency}
                                    onSelect={(key) => {
                                        if (!loading)
                                            setRecurringFrequency(key);
                                    }}
                                />
                            </>
                        )}
                    </FormSection>

                    <FormSection
                        icon="attach-outline"
                        grad={["#F59E0B", "#F97316"]}
                        title="Receipt / Invoice"
                    >
                        {receiptPath ? (
                            <View style={styles.receiptCard}>
                                <LinearGradient
                                    colors={[
                                        "rgba(245,158,11,0.15)",
                                        "rgba(249,115,22,0.06)",
                                    ]}
                                    style={styles.receiptCardInner}
                                >
                                    <View style={styles.receiptCardRow}>
                                        <View style={styles.receiptFileIcon}>
                                            <Ionicons
                                                name={
                                                    receiptMimeType ===
                                                        "application/pdf"
                                                        ? "document-text-outline"
                                                        : "document-attach-outline"
                                                }
                                                size={22}
                                                color="#F59E0B"
                                            />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={styles.receiptFileName}
                                            >
                                                {receiptFileName ||
                                                    "Attached receipt"}
                                            </Text>
                                            <Text style={styles.receiptMeta}>
                                                {receiptMimeType ||
                                                    "Stored receipt"}
                                            </Text>
                                        </View>

                                        <Pressable
                                            onPress={openReceipt}
                                            style={styles.openBtn}
                                            disabled={loading}
                                        >
                                            <Ionicons
                                                name="open-outline"
                                                size={16}
                                                color="#F59E0B"
                                            />
                                            <Text style={styles.openBtnText}>
                                                Open
                                            </Text>
                                        </Pressable>
                                    </View>
                                </LinearGradient>
                            </View>
                        ) : (
                            <Text style={styles.receiptHint}>
                                No receipt attached yet.
                            </Text>
                        )}

                        {newReceiptFile ? (
                            <View
                                style={[
                                    styles.receiptCard,
                                    { marginTop: spacing.sm },
                                ]}
                            >
                                <LinearGradient
                                    colors={[
                                        "rgba(34,197,94,0.12)",
                                        "rgba(45,212,191,0.04)",
                                    ]}
                                    style={styles.receiptCardInner}
                                >
                                    <View style={styles.receiptCardRow}>
                                        <View
                                            style={[
                                                styles.receiptFileIcon,
                                                {
                                                    backgroundColor:
                                                        "rgba(34,197,94,0.15)",
                                                },
                                            ]}
                                        >
                                            <Ionicons
                                                name={
                                                    getFileExtension(
                                                        newReceiptFile.name
                                                    ) === ".pdf"
                                                        ? "document-text-outline"
                                                        : "document-attach-outline"
                                                }
                                                size={22}
                                                color="#22C55E"
                                            />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={styles.receiptFileName}
                                            >
                                                {newReceiptFile.name}
                                            </Text>
                                            <Text style={styles.receiptMeta}>
                                                {newReceiptFile.mimeType ||
                                                    "Unknown"}
                                                {newReceiptFile.size
                                                    ? ` • ${(
                                                        newReceiptFile.size /
                                                        1024
                                                    ).toFixed(1)} KB`
                                                    : ""}
                                            </Text>
                                        </View>

                                        <Pressable
                                            onPress={() => {
                                                if (!loading)
                                                    setNewReceiptFile(null);
                                            }}
                                            style={[
                                                styles.openBtn,
                                                {
                                                    borderColor:
                                                        "rgba(255,107,107,0.3)",
                                                },
                                            ]}
                                            disabled={loading}
                                        >
                                            <Ionicons
                                                name="close-circle-outline"
                                                size={16}
                                                color="#FF6B6B"
                                            />
                                            <Text
                                                style={[
                                                    styles.openBtnText,
                                                    { color: "#FF6B6B" },
                                                ]}
                                            >
                                                Remove
                                            </Text>
                                        </Pressable>
                                    </View>
                                </LinearGradient>
                            </View>
                        ) : null}

                        <View style={styles.receiptActionRow}>
                            <Pressable
                                style={({ pressed }) => [
                                    styles.uploadBox,
                                    pressed && { opacity: 0.8 },
                                ]}
                                onPress={handlePickReceipt}
                                disabled={loading}
                            >
                                <View style={styles.uploadBoxIcon}>
                                    <Ionicons
                                        name="cloud-upload-outline"
                                        size={24}
                                        color="#F59E0B"
                                    />
                                </View>
                                <Text style={styles.uploadBoxTitle}>
                                    {receiptPath
                                        ? "Replace Receipt"
                                        : "Upload Receipt"}
                                </Text>
                                <Text style={styles.uploadBoxHint}>
                                    PDF, JPG or PNG • Max 5 MB
                                </Text>
                            </Pressable>

                            {receiptPath ? (
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.removeCurrentBtn,
                                        pressed && { opacity: 0.8 },
                                    ]}
                                    onPress={handleRemoveCurrentReceipt}
                                    disabled={loading}
                                >
                                    <Ionicons
                                        name="trash-outline"
                                        size={14}
                                        color="#FF6B6B"
                                    />
                                    <Text
                                        style={styles.removeCurrentBtnText}
                                    >
                                        Remove Current Receipt
                                    </Text>
                                </Pressable>
                            ) : null}
                        </View>

                        {receiptUrl ? (
                            <Text style={styles.receiptInfoNote}>
                                Current receipt will stay unless you remove or
                                replace it.
                            </Text>
                        ) : null}
                    </FormSection>

                    <Pressable
                        style={({ pressed }) => [
                            styles.updateBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleUpdate}
                        disabled={loading}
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
                                        loading
                                            ? "hourglass-outline"
                                            : "create-outline"
                                    }
                                    size={20}
                                    color="#fff"
                                />
                            </View>
                            <Text style={styles.updateBtnText}>
                                {loading ? "Updating..." : "Update Expense"}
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

        formBody: { paddingHorizontal: spacing.xl },
        fieldLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 0.8,
            marginBottom: spacing.sm,
            marginTop: spacing.xs,
        },
        dateTimeRow: {
            flexDirection: "row",
        },

        receiptCard: {
            borderRadius: radius.lg,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.25)",
        },
        receiptCardInner: {
            padding: spacing.md,
        },
        receiptCardRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
        },
        receiptFileIcon: {
            width: 40,
            height: 40,
            borderRadius: 11,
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
        receiptHint: {
            color: colors.textMuted,
            fontSize: 12,
            marginBottom: spacing.sm,
        },

        openBtn: {
            flexDirection: "row",
            alignItems: "center",
            gap: 3,
            paddingHorizontal: 8,
            paddingVertical: 5,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.3)",
        },
        openBtnText: {
            color: "#F59E0B",
            fontSize: 11,
            fontWeight: "700",
        },

        receiptActionRow: {
            marginTop: spacing.sm,
            gap: spacing.sm,
        },
        uploadBox: {
            borderWidth: 2,
            borderStyle: "dashed",
            borderColor: "rgba(245,158,11,0.35)",
            borderRadius: radius.lg,
            paddingVertical: spacing.lg,
            alignItems: "center",
            gap: 6,
            backgroundColor: "rgba(245,158,11,0.04)",
        },
        uploadBoxIcon: {
            width: 46,
            height: 46,
            borderRadius: 13,
            backgroundColor: "rgba(245,158,11,0.12)",
            alignItems: "center",
            justifyContent: "center",
        },
        uploadBoxTitle: {
            color: colors.textPrimary,
            fontSize: 14,
            fontWeight: "700",
        },
        uploadBoxHint: {
            color: colors.textMuted,
            fontSize: 12,
        },

        removeCurrentBtn: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 11,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: "rgba(255,107,107,0.28)",
            backgroundColor: "rgba(255,107,107,0.06)",
        },
        removeCurrentBtnText: {
            color: "#FF6B6B",
            fontSize: 13,
            fontWeight: "700",
        },
        receiptInfoNote: {
            color: colors.textMuted,
            fontSize: 11,
            marginTop: spacing.sm,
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