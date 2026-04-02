import {
    View,
    Text,
    StyleSheet,
    Alert,
    Pressable,
    FlatList,
    Platform,
    Linking,
} from "react-native";
import { useEffect, useState, useMemo, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import useProtectedRoute from "../utils/useProtectedRoute";
import { getActivityLogs } from "../utils/adminService";
import { getToken } from "../utils/storage";
import FilterPills from "../components/FilterPills";
import EmptyState from "../components/EmptyState";
import AppInput from "../components/AppInput";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { API_BASE_URL } from "../utils/api";

const MODULE_OPTIONS = [
    { key: "all", label: "All Modules" },
    { key: "AUTH", label: "Auth" },
    { key: "EXPENSES", label: "Expenses" },
    { key: "REPORTS", label: "Reports" },
    { key: "ADMIN", label: "Admin" },
    { key: "RECURRING_EXPENSES", label: "Recurring" },
    { key: "BUDGETS", label: "Budgets" },
];

const ACTION_OPTIONS = [
    { key: "all", label: "All Actions" },
    { key: "USER_LOGIN", label: "Login" },
    { key: "USER_SIGNUP", label: "Signup" },
    { key: "EXPENSE_CREATED", label: "Created" },
    { key: "EXPENSE_UPDATED", label: "Updated" },
    { key: "EXPENSE_DELETED", label: "Deleted" },
    { key: "RECEIPT_UPLOADED", label: "Receipt" },
    { key: "REPORT_DOWNLOAD_CSV", label: "CSV" },
    { key: "REPORT_DOWNLOAD_PDF", label: "PDF" },
    { key: "CREATE_RECURRING_EXPENSE", label: "Recurring +" },
    { key: "UPDATE_RECURRING_EXPENSE", label: "Recurring Edit" },
    { key: "DELETE_RECURRING_EXPENSE", label: "Recurring Delete" },
    { key: "PROCESS_DUE_RECURRING_EXPENSES", label: "Process Due" },
];

const MODULE_META = {
    AUTH: {
        color: "#F59E0B",
        grad: ["#F59E0B", "#F97316"],
        icon: "lock-closed-outline",
    },
    EXPENSES: {
        color: "#6C63FF",
        grad: ["#6C63FF", "#A855F7"],
        icon: "receipt-outline",
    },
    REPORTS: {
        color: "#22C55E",
        grad: ["#22C55E", "#2DD4BF"],
        icon: "document-text-outline",
    },
    ADMIN: {
        color: "#EC4899",
        grad: ["#EC4899", "#F43F5E"],
        icon: "shield-checkmark-outline",
    },
    RECURRING_EXPENSES: {
        color: "#14B8A6",
        grad: ["#14B8A6", "#0EA5E9"],
        icon: "repeat-outline",
    },
    BUDGETS: {
        color: "#8B5CF6",
        grad: ["#8B5CF6", "#A855F7"],
        icon: "wallet-outline",
    },
};

function getModuleMeta(module, colors) {
    return (
        MODULE_META[module] || {
            color: colors.textMuted,
            grad: ["#555", "#444"],
            icon: "information-circle-outline",
        }
    );
}

function buildActivityLogsExportUrl(filters = {}) {
    const params = new URLSearchParams();

    if (filters.action) {
        params.append("action", filters.action);
    }

    if (filters.module) {
        params.append("module", filters.module);
    }

    if (filters.user_id) {
        params.append("user_id", filters.user_id);
    }

    const queryString = params.toString();
    return `${API_BASE_URL}/admin/activity-logs/export/csv${queryString ? `?${queryString}` : ""
        }`;
}

function sanitizeFilePart(value) {
    return String(value || "").replace(/[^a-zA-Z0-9_-]/g, "_");
}

export default function AdminActivityLogsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedModule, setSelectedModule] = useState("all");
    const [selectedAction, setSelectedAction] = useState("all");
    const [userId, setUserId] = useState("");
    const [exporting, setExporting] = useState(false);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/admin-dashboard");
    };

    const currentFilters = useMemo(
        () => ({
            module: selectedModule !== "all" ? selectedModule : undefined,
            action: selectedAction !== "all" ? selectedAction : undefined,
            user_id: String(userId || "").trim() || undefined,
            limit: 100,
        }),
        [selectedModule, selectedAction, userId]
    );

    const loadLogs = useCallback(
        async (showSpinner = true) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                } else {
                    setRefreshing(true);
                }

                const data = await getActivityLogs(currentFilters);
                setLogs(Array.isArray(data) ? data : []);
            } catch (error) {
                console.log(
                    "Load activity logs error:",
                    error?.response?.data || error?.message || error
                );
                Alert.alert("Error", "Failed to load activity logs");
                setLogs([]);
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [currentFilters]
    );

    useEffect(() => {
        if (!isAuthenticated) return;
        loadLogs(true);
    }, [isAuthenticated, loadLogs]);

    const clearFilters = () => {
        setSelectedModule("all");
        setSelectedAction("all");
        setUserId("");
    };

    const buildFileName = () => {
        const parts = ["admin_activity_logs"];

        if (currentFilters.module) {
            parts.push(`module_${sanitizeFilePart(currentFilters.module)}`);
        }

        if (currentFilters.action) {
            parts.push(`action_${sanitizeFilePart(currentFilters.action)}`);
        }

        if (currentFilters.user_id) {
            parts.push(`user_${sanitizeFilePart(currentFilters.user_id)}`);
        }

        parts.push(new Date().toISOString().replace(/[:.]/g, "-"));

        return `${parts.join("_")}.csv`;
    };

    const handleExport = async () => {
        try {
            setExporting(true);

            const token = await getToken();
            const url = buildActivityLogsExportUrl(currentFilters);

            if (!token) {
                Alert.alert("Error", "Login token not found");
                return;
            }

            if (Platform.OS === "web") {
                window.open(url, "_blank");
                return;
            }

            const baseDir = FileSystem.documentDirectory;
            if (!baseDir) {
                Alert.alert("Error", "Device storage directory not available");
                return;
            }

            const fileUri = `${baseDir}${buildFileName()}`;
            const result = await FileSystem.downloadAsync(url, fileUri, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const sharingAvailable = await Sharing.isAvailableAsync();

            if (sharingAvailable) {
                await Sharing.shareAsync(result.uri, {
                    mimeType: "text/csv",
                    dialogTitle: "Share activity logs export",
                    UTI: "public.comma-separated-values-text",
                });
            } else {
                await Linking.openURL(result.uri);
            }

            Alert.alert("Export Complete", "CSV file downloaded successfully.");
        } catch (error) {
            Alert.alert("Error", "Failed to export activity logs");
        } finally {
            setExporting(false);
        }
    };

    const authCount = useMemo(
        () => logs.filter((log) => log.module === "AUTH").length,
        [logs]
    );

    const expenseCount = useMemo(
        () => logs.filter((log) => log.module === "EXPENSES").length,
        [logs]
    );

    const reportCount = useMemo(
        () => logs.filter((log) => log.module === "REPORTS").length,
        [logs]
    );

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

                <Text style={styles.pageTitle}>Activity Logs</Text>
                <Text style={styles.pageSubtitle}>Track user and system actions</Text>

                <View style={styles.statsStrip}>
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{logs.length}</Text>
                        <Text style={styles.statLabel}>Total Logs</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{authCount}</Text>
                        <Text style={styles.statLabel}>Auth</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{expenseCount}</Text>
                        <Text style={styles.statLabel}>Expenses</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{reportCount}</Text>
                        <Text style={styles.statLabel}>Reports</Text>
                    </View>
                </View>
            </LinearGradient>

            <View style={styles.filtersCard}>
                <View style={styles.filtersHeader}>
                    <LinearGradient
                        colors={["#F59E0B", "#F97316"]}
                        style={styles.filtersIcon}
                    >
                        <Ionicons name="options-outline" size={15} color="#fff" />
                    </LinearGradient>
                    <Text style={styles.filtersTitle}>Filters</Text>
                </View>

                <Text style={styles.fieldLabel}>MODULE</Text>
                <FilterPills
                    options={MODULE_OPTIONS}
                    selected={selectedModule}
                    onSelect={setSelectedModule}
                />

                <Text style={styles.fieldLabel}>ACTION</Text>
                <FilterPills
                    options={ACTION_OPTIONS}
                    selected={selectedAction}
                    onSelect={setSelectedAction}
                />

                <AppInput
                    label="Filter by User ID"
                    placeholder="Enter Mongo user ID"
                    value={userId}
                    onChangeText={setUserId}
                    autoCapitalize="none"
                    autoCorrect={false}
                    containerStyle={{ marginTop: spacing.sm }}
                />

                <View style={styles.filterActions}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.applyBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => loadLogs(false)}
                    >
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.applyBtnGrad}
                        >
                            <Ionicons name="checkmark-outline" size={15} color="#fff" />
                            <Text style={styles.applyBtnText}>Apply Filters</Text>
                        </LinearGradient>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.clearBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={clearFilters}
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

            <View style={styles.exportRow}>
                <Pressable
                    style={styles.exportBtn}
                    onPress={handleExport}
                    disabled={exporting}
                >
                    <LinearGradient
                        colors={exporting ? ["#555", "#444"] : ["#22C55E", "#2DD4BF"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.exportBtnGrad}
                    >
                        <Ionicons name="download-outline" size={15} color="#fff" />
                        <Text style={styles.exportBtnText}>
                            {exporting ? "Exporting..." : "Export CSV"}
                        </Text>
                    </LinearGradient>
                </Pressable>
            </View>

            <View style={styles.resultRow}>
                <View
                    style={[
                        styles.resultDot,
                        loading && { backgroundColor: "#F59E0B" },
                    ]}
                />
                <Text style={styles.resultText}>
                    {loading ? "Loading logs..." : `${logs.length} log(s) found`}
                </Text>
            </View>
        </View>
    );

    const renderItem = ({ item }) => {
        const meta = getModuleMeta(item.module, colors);

        return (
            <View style={styles.logCard}>
                <View style={styles.logTop}>
                    <LinearGradient colors={meta.grad} style={styles.moduleIcon}>
                        <Ionicons name={meta.icon} size={14} color="#fff" />
                    </LinearGradient>

                    <View
                        style={[
                            styles.moduleBadge,
                            {
                                backgroundColor: `${meta.color}20`,
                                borderColor: `${meta.color}40`,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.moduleBadgeText,
                                { color: meta.color },
                            ]}
                        >
                            {item.module}
                        </Text>
                    </View>

                    <Text style={styles.logTime}>
                        {item.created_at
                            ? new Date(item.created_at).toLocaleString()
                            : "—"}
                    </Text>
                </View>

                <Text style={styles.actionText}>{item.action}</Text>

                <View style={styles.infoRow}>
                    <Ionicons
                        name="person-outline"
                        size={13}
                        color={colors.textMuted}
                    />
                    <Text style={styles.infoText}>
                        User ID: {item.user_id ?? "N/A"}
                    </Text>
                </View>

                {item.details ? (
                    <View style={styles.infoRow}>
                        <Ionicons
                            name="document-text-outline"
                            size={13}
                            color={colors.textMuted}
                        />
                        <Text style={styles.infoText}>{item.details}</Text>
                    </View>
                ) : null}
            </View>
        );
    };

    if (isCheckingAuth) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="time" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Checking login...</Text>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <FlatList
                data={logs}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    !loading && (
                        <View style={styles.emptyWrap}>
                            <EmptyState
                                iconName="time-outline"
                                title="No activity logs found"
                                subtitle="Try changing filters or perform some actions first"
                            />
                        </View>
                    )
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                onRefresh={() => loadLogs(false)}
                refreshing={refreshing}
            />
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
        listContent: { paddingBottom: 48 },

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

        filtersCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.sm,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        filtersHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        filtersIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        filtersTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        fieldLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 1.2,
            marginBottom: spacing.sm,
            marginTop: spacing.xs,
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

        exportRow: {
            flexDirection: "row",
            marginHorizontal: spacing.xl,
            marginBottom: spacing.sm,
        },
        exportBtn: {
            flex: 1,
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        exportBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
        },
        exportBtnText: {
            color: "#fff",
            fontSize: 13,
            fontWeight: "700",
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
            paddingHorizontal: spacing.xl,
            paddingBottom: 60,
        },

        logCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.md,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        logTop: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginBottom: spacing.sm,
        },
        moduleIcon: {
            width: 28,
            height: 28,
            borderRadius: 8,
            alignItems: "center",
            justifyContent: "center",
        },
        moduleBadge: {
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: radius.full,
            borderWidth: 1,
        },
        moduleBadgeText: {
            fontSize: 11,
            fontWeight: "800",
            letterSpacing: 0.5,
        },
        logTime: {
            flex: 1,
            color: colors.textMuted,
            fontSize: 11,
            textAlign: "right",
        },
        actionText: {
            color: colors.textPrimary,
            fontSize: 14,
            fontWeight: "700",
            marginBottom: spacing.sm,
        },
        infoRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 6,
            marginBottom: 5,
        },
        infoText: {
            color: colors.textSecondary,
            fontSize: 12,
            flex: 1,
            lineHeight: 18,
        },
    });