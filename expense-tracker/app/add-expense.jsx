import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    Alert,
    Pressable,
    Platform,
} from "react-native";
import { useState, useEffect, useMemo, useCallback } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { createExpense, uploadExpenseReceipt } from "../utils/expenseService";
import { getCategories } from "../utils/categoryService";
import useProtectedRoute from "../utils/useProtectedRoute";
import AppInput from "../components/AppInput";
import FilterPills from "../components/FilterPills";
import ScreenHeader from "../components/ScreenHeader";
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

const PAYMENT_ICONS = {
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
    const sectionStyles = useMemo(() => createSectionStyles(colors), [colors]);

    return (
        <View style={sectionStyles.wrap}>
            <View style={sectionStyles.header}>
                <LinearGradient colors={grad} style={sectionStyles.iconGrad}>
                    <Ionicons name={icon} size={15} color="#fff" />
                </LinearGradient>
                <Text style={sectionStyles.title}>{title}</Text>
            </View>
            {children}
        </View>
    );
}

const createSectionStyles = (colors) =>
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
        iconGrad: {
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
            letterSpacing: 0.2,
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
    const ext = getFileExtension(file?.name);

    if (mimeType && ALLOWED_TYPES.includes(mimeType)) {
        return true;
    }

    return ALLOWED_EXTENSIONS.includes(ext);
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

export default function AddExpenseScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth } = useProtectedRoute();
    const params = useLocalSearchParams();

    const [amount, setAmount] = useState("");
    const [category, setCategory] = useState(null);
    const [vendorName, setVendorName] = useState("");
    const [paymentType, setPaymentType] = useState("Cash");
    const [paymentBank, setPaymentBank] = useState(null);
    const [paymentBy, setPaymentBy] = useState("Jegan");
    const [customPaymentBy, setCustomPaymentBy] = useState("");
    const [description, setDescription] = useState("");
    const [notes, setNotes] = useState("");
    const [date, setDate] = useState(
        typeof params.date === "string" ? params.date : ""
    );
    const [time, setTime] = useState("");
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showTimePicker, setShowTimePicker] = useState(false);
    const [isRecurring, setIsRecurring] = useState(false);
    const [recurringFrequency, setRecurringFrequency] = useState(null);
    const [categories, setCategories] = useState([]);
    const [receiptFile, setReceiptFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [loadingCategories, setLoadingCategories] = useState(true);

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

    const loadCategories = useCallback(async () => {
        try {
            setLoadingCategories(true);
            const data = await getCategories();
            setCategories(Array.isArray(data) ? data : []);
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
    }, []);

    useEffect(() => {
        loadCategories();
    }, [loadCategories]);

    useEffect(() => {
        if (typeof params.date === "string" && params.date.trim()) {
            setDate(params.date.trim());
        }
    }, [params.date]);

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

        if (safeTime) {
            const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
            if (!timeRegex.test(safeTime)) {
                Alert.alert("Error", "Time must be in HH:MM format");
                return false;
            }
        }

        if (paymentType !== "Cash" && !paymentBank) {
            Alert.alert("Error", "Please select the payment bank");
            return false;
        }

        if (paymentBy === "CUSTOM" && !customPaymentBy.trim()) {
            Alert.alert(
                "Error",
                "Please enter the custom person name for Payment By"
            );
            return false;
        }

        if (isRecurring && !recurringFrequency) {
            Alert.alert("Error", "Please select recurring frequency");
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

            setReceiptFile(file);
        } catch (error) {
            Alert.alert("Error", "Failed to pick receipt file");
        }
    };

    const removeReceipt = () => {
        if (loading) return;
        setReceiptFile(null);
    };

    const resetForm = () => {
        setAmount("");
        setCategory(null);
        setVendorName("");
        setPaymentType("Cash");
        setPaymentBank(null);
        setPaymentBy("Jegan");
        setCustomPaymentBy("");
        setDescription("");
        setNotes("");
        setDate("");
        setTime("");
        setIsRecurring(false);
        setRecurringFrequency(null);
        setReceiptFile(null);
    };

    const getFinalPaymentByValue = () => {
        if (paymentBy === "CUSTOM") {
            return customPaymentBy.trim() || null;
        }

        return paymentBy || null;
    };

    const handleAddExpense = async () => {
        if (loading) return;
        if (!validateForm()) return;

        setLoading(true);

        try {
            const createdExpense = await createExpense({
                category_id: String(category.id),
                amount: Number(String(amount).trim()),
                vendor_name: normalizeText(vendorName) || null,
                payment_type: paymentType,
                payment_bank: paymentType === "Cash" ? null : paymentBank,
                payment_by: getFinalPaymentByValue(),
                description: normalizeText(description) || null,
                notes: normalizeText(notes) || null,
                expense_date: String(date).trim(),
                expense_time: String(time).trim() || null,
                is_recurring: isRecurring,
                recurring_frequency: isRecurring ? recurringFrequency : null,
            });

            if (receiptFile) {
                try {
                    await uploadExpenseReceipt(
                        String(createdExpense.id),
                        receiptFile
                    );
                } catch (uploadError) {
                    Alert.alert(
                        "Receipt Upload Failed",
                        "Expense was saved, but the receipt upload failed. You can upload it again later."
                    );
                    router.replace("/expense-history");
                    return;
                }
            }

            resetForm();
            Alert.alert("Success", "Expense added successfully");
            router.replace("/expense-history");
        } catch (error) {
            const status = error?.response?.status;
            const detail = error?.response?.data?.detail;
            const userMessage =
                error?.userMessage ||
                (typeof detail === "string"
                    ? detail
                    : "Failed to save expense");

            if (status === 409) {
                Alert.alert(
                    "Duplicate Expense",
                    "This expense was already saved a moment ago. Please wait before trying again."
                );
            } else {
                Alert.alert("Error", userMessage);
            }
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
        PAYMENT_ICONS[paymentType] || PAYMENT_ICONS.Cash;

    if (isCheckingAuth || loadingCategories) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="add-circle-outline" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading form...</Text>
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
                    <ScreenHeader
                        title="Add Expense"
                        subtitle="Record a new expense"
                        showBack
                    />

                    <View style={styles.amountPreviewCard}>
                        <Text style={styles.amountPreviewLabel}>AMOUNT</Text>
                        <View style={styles.amountPreviewRow}>
                            <Text style={styles.amountCurrency}>₹</Text>
                            <Text
                                style={styles.amountPreviewValue}
                                adjustsFontSizeToFit
                                numberOfLines={1}
                                minimumFontScale={0.5}
                            >
                                {amount || "0.00"}
                            </Text>
                        </View>

                        {category && (
                            <View style={styles.categoryPillPreview}>
                                <Ionicons
                                    name="pricetag-outline"
                                    size={12}
                                    color="#A855F7"
                                />
                                <Text style={styles.categoryPillText}>
                                    {category.category_name}
                                </Text>
                            </View>
                        )}
                    </View>
                </LinearGradient>

                <View style={styles.formBody}>
                    <FormSection
                        icon="wallet-outline"
                        grad={["#6C63FF", "#A855F7"]}
                        title="Expense Details"
                    >
                        <AppInput
                            label="Amount (₹)"
                            placeholder="0.00"
                            keyboardType="numeric"
                            value={amount}
                            onChangeText={setAmount}
                        />

                        <Text style={styles.fieldLabel}>SELECT CATEGORY</Text>
                        <FilterPills
                            options={categoryOptions}
                            selected={category ? String(category.id) : null}
                            onSelect={(key) => {
                                if (loading) return;
                                const found = categories.find(
                                    (categoryItem) =>
                                        String(categoryItem.id) === key
                                );
                                setCategory(found || null);
                            }}
                        />

                        <AppInput
                            label="Vendor / Payee"
                            placeholder="Ex: Amazon, Office Rent, Service Provider"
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
                                if (loading) return;
                                setPaymentType(key);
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
                                        if (loading) return;
                                        setPaymentBank(key);
                                    }}
                                />
                            </>
                        )}

                        <Text style={styles.fieldLabel}>PAYMENT BY</Text>
                        <FilterPills
                            options={PAYMENT_BY_OPTIONS}
                            selected={paymentBy}
                            onSelect={(key) => {
                                if (loading) return;
                                setPaymentBy(key);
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
                            placeholder="Additional notes about this expense"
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
                                if (loading) return;
                                setIsRecurring(key === "yes");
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
                                        if (loading) return;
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
                        {receiptFile ? (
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
                                                    getFileExtension(
                                                        receiptFile.name
                                                    ) === ".pdf"
                                                        ? "document-text-outline"
                                                        : "image-outline"
                                                }
                                                size={22}
                                                color="#F59E0B"
                                            />
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={styles.receiptFileName}
                                            >
                                                {receiptFile.name}
                                            </Text>
                                            <Text style={styles.receiptMeta}>
                                                {receiptFile.mimeType ||
                                                    "Supported file"}
                                                {receiptFile.size
                                                    ? ` • ${(
                                                        receiptFile.size /
                                                        1024
                                                    ).toFixed(1)} KB`
                                                    : ""}
                                            </Text>
                                        </View>

                                        <Pressable
                                            onPress={removeReceipt}
                                            style={styles.receiptRemoveBtn}
                                            disabled={loading}
                                        >
                                            <Ionicons
                                                name="close-circle"
                                                size={20}
                                                color="#FF6B6B"
                                            />
                                        </Pressable>
                                    </View>
                                </LinearGradient>
                            </View>
                        ) : (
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
                                        size={26}
                                        color="#F59E0B"
                                    />
                                </View>
                                <Text style={styles.uploadBoxTitle}>
                                    Tap to Upload Receipt
                                </Text>
                                <Text style={styles.uploadBoxHint}>
                                    PDF, JPG or PNG • Max 5 MB
                                </Text>
                            </Pressable>
                        )}

                        {receiptFile && (
                            <Pressable
                                style={({ pressed }) => [
                                    styles.changeReceiptBtn,
                                    pressed && { opacity: 0.75 },
                                ]}
                                onPress={handlePickReceipt}
                                disabled={loading}
                            >
                                <Ionicons
                                    name="swap-horizontal-outline"
                                    size={14}
                                    color="#F59E0B"
                                />
                                <Text style={styles.changeReceiptText}>
                                    Change Receipt
                                </Text>
                            </Pressable>
                        )}
                    </FormSection>

                    <Pressable
                        style={({ pressed }) => [
                            styles.saveBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleAddExpense}
                        disabled={loading}
                    >
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.saveBtnGrad}
                        >
                            {loading ? (
                                <Text style={styles.saveBtnText}>
                                    Saving...
                                </Text>
                            ) : (
                                <>
                                    <View style={styles.saveBtnIcon}>
                                        <Ionicons
                                            name="checkmark-circle"
                                            size={20}
                                            color="#fff"
                                        />
                                    </View>
                                    <Text style={styles.saveBtnText}>
                                        Save Expense
                                    </Text>
                                </>
                            )}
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
            paddingTop: 56,
            paddingBottom: 32,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        amountPreviewCard: {
            backgroundColor: "rgba(255,255,255,0.1)",
            borderRadius: radius.xl,
            padding: spacing.base,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.2)",
            marginTop: spacing.md,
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
        amountPreviewValue: {
            fontSize: 36,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -1,
            flexShrink: 1,
        },
        categoryPillPreview: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            marginTop: 8,
            alignSelf: "flex-start",
            backgroundColor: "rgba(168,85,247,0.25)",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
        },
        categoryPillText: {
            color: "#E9D5FF",
            fontSize: 12,
            fontWeight: "700",
        },

        formBody: {
            paddingHorizontal: spacing.xl,
        },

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
        receiptRemoveBtn: {
            padding: 4,
        },
        changeReceiptBtn: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            marginTop: spacing.sm,
            paddingVertical: 8,
            paddingHorizontal: 12,
            backgroundColor: "rgba(245,158,11,0.08)",
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.25)",
            alignSelf: "flex-start",
        },
        changeReceiptText: {
            color: "#F59E0B",
            fontSize: 13,
            fontWeight: "700",
        },
        uploadBox: {
            borderWidth: 2,
            borderStyle: "dashed",
            borderColor: "rgba(245,158,11,0.35)",
            borderRadius: radius.lg,
            paddingVertical: spacing.xl,
            alignItems: "center",
            gap: 8,
            backgroundColor: "rgba(245,158,11,0.04)",
        },
        uploadBoxIcon: {
            width: 50,
            height: 50,
            borderRadius: 14,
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

        saveBtn: {
            borderRadius: radius.xl,
            overflow: "hidden",
            marginTop: spacing.sm,
            marginBottom: spacing.xl,
            ...appShadows.card,
        },
        saveBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            paddingVertical: 18,
        },
        saveBtnIcon: {
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        saveBtnText: {
            color: "#fff",
            fontSize: 16,
            fontWeight: "800",
            letterSpacing: 0.3,
        },
    });