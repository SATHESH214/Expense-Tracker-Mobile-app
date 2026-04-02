import {
    View,
    Text,
    StyleSheet,
    Alert,
    Platform,
    ScrollView,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, useMemo } from "react";

import useProtectedRoute from "../utils/useProtectedRoute";
import {
    downloadCsvReportFile,
    downloadPdfReportFile,
} from "../utils/reportService";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const FILTERS = [
    { key: "all", label: "All" },
    { key: "today", label: "Today" },
    { key: "week", label: "This Week" },
    { key: "month", label: "This Month" },
];

const INCLUDES = [
    "Date, time, category, amount, vendor / payee",
    "Payment method, payment bank, payment by",
    "Description, notes, and receipt status",
    "Recurring yes/no and recurring frequency",
    "Total spending, recurring total, one-time total",
    "Bank-wise summary and person-wise spending",
];

export default function ReportsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { isCheckingAuth } = useProtectedRoute();

    const [selectedFilter, setSelectedFilter] = useState("all");
    const [downloadingPdf, setDownloadingPdf] = useState(false);
    const [downloadingCsv, setDownloadingCsv] = useState(false);

    const isDownloading = downloadingPdf || downloadingCsv;

    const safeGoBack = () => {
        try {
            if (router.canGoBack && router.canGoBack()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/dashboard");
    };

    const handlePDF = async () => {
        if (isDownloading) return;

        try {
            setDownloadingPdf(true);

            const result = await downloadPdfReportFile(selectedFilter);

            if (Platform.OS === "web") {
                Alert.alert("Success", "PDF report downloaded successfully");
            } else {
                Alert.alert(
                    "Success",
                    result?.shared
                        ? "PDF report downloaded and share sheet opened"
                        : "PDF report downloaded successfully"
                );
            }
        } catch (error) {
            console.log("PDF download error:", error);
            Alert.alert("Error", "Failed to download PDF report");
        } finally {
            setDownloadingPdf(false);
        }
    };

    const handleCSV = async () => {
        if (isDownloading) return;

        try {
            setDownloadingCsv(true);

            const result = await downloadCsvReportFile(selectedFilter);

            if (Platform.OS === "web") {
                Alert.alert("Success", "CSV report downloaded successfully");
            } else {
                Alert.alert(
                    "Success",
                    result?.shared
                        ? "CSV report downloaded and share sheet opened"
                        : "CSV report downloaded successfully"
                );
            }
        } catch (error) {
            console.log("CSV download error:", error);
            Alert.alert("Error", "Failed to download CSV report");
        } finally {
            setDownloadingCsv(false);
        }
    };

    if (isCheckingAuth) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="document-text-outline" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Checking login...</Text>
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

                    <Text style={styles.pageTitle}>Reports</Text>
                    <Text style={styles.pageSubtitle}>
                        Export your expense data and summaries
                    </Text>

                    <View style={styles.periodRow}>
                        {FILTERS.map((filter) => (
                            <Pressable
                                key={filter.key}
                                style={[
                                    styles.periodChip,
                                    selectedFilter === filter.key &&
                                    styles.periodChipActive,
                                ]}
                                onPress={() => setSelectedFilter(filter.key)}
                                disabled={isDownloading}
                            >
                                <Text
                                    style={[
                                        styles.periodChipText,
                                        selectedFilter === filter.key &&
                                        styles.periodChipTextActive,
                                    ]}
                                >
                                    {filter.label}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </LinearGradient>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="list-outline" size={16} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>
                            What your reports include
                        </Text>
                    </View>

                    {INCLUDES.map((text, index) => (
                        <View key={index} style={styles.includeRow}>
                            <View style={styles.includeDot} />
                            <Text style={styles.includeText}>{text}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons
                                name="help-circle-outline"
                                size={16}
                                color="#fff"
                            />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Best format to use</Text>
                    </View>

                    <View style={styles.formatRow}>
                        <View style={styles.formatBox}>
                            <LinearGradient
                                colors={["#F43F5E", "#EC4899"]}
                                style={styles.formatIcon}
                            >
                                <Ionicons
                                    name="document-text-outline"
                                    size={20}
                                    color="#fff"
                                />
                            </LinearGradient>
                            <Text style={styles.formatTitle}>PDF</Text>
                            <Text style={styles.formatText}>
                                Good for sharing, printing, client reporting, and
                                archiving
                            </Text>
                        </View>

                        <View style={styles.formatBox}>
                            <LinearGradient
                                colors={["#22C55E", "#2DD4BF"]}
                                style={styles.formatIcon}
                            >
                                <Ionicons
                                    name="grid-outline"
                                    size={20}
                                    color="#fff"
                                />
                            </LinearGradient>
                            <Text style={styles.formatTitle}>CSV</Text>
                            <Text style={styles.formatText}>
                                Good for Excel, Google Sheets, filtering, and extra
                                analysis
                            </Text>
                        </View>
                    </View>
                </View>

                <View style={styles.noteCard}>
                    <View style={styles.noteIconWrap}>
                        <LinearGradient
                            colors={["#0EA5E9", "#2563EB"]}
                            style={styles.noteIcon}
                        >
                            <Ionicons
                                name="phone-portrait-outline"
                                size={16}
                                color="#fff"
                            />
                        </LinearGradient>
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.noteTitle}>Mobile Support</Text>
                        <Text style={styles.noteText}>
                            Reports are downloaded locally and opened using the
                            device share sheet — save, send, or open with any
                            supported app.
                        </Text>
                    </View>
                </View>

                <View style={styles.downloadCard}>
                    <View style={styles.downloadCardGrad}>
                        <View style={styles.downloadCardTop}>
                            <LinearGradient
                                colors={["#F43F5E", "#EC4899"]}
                                style={styles.downloadIcon}
                            >
                                <Ionicons
                                    name="document-text"
                                    size={26}
                                    color="#fff"
                                />
                            </LinearGradient>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.downloadTitle}>PDF Report</Text>
                                <Text style={styles.downloadDesc}>
                                    Detailed rows, payment info, recurring data,
                                    totals, bank-wise & person-wise summaries.
                                </Text>
                            </View>
                        </View>

                        <Pressable
                            style={({ pressed }) => [
                                styles.downloadBtn,
                                isDownloading && styles.downloadBtnDisabled,
                                pressed && { opacity: 0.8 },
                            ]}
                            onPress={handlePDF}
                            disabled={isDownloading}
                        >
                            <LinearGradient
                                colors={
                                    isDownloading
                                        ? ["#555", "#444"]
                                        : ["#F43F5E", "#EC4899"]
                                }
                                style={styles.downloadBtnGrad}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Ionicons
                                    name={
                                        downloadingPdf
                                            ? "hourglass-outline"
                                            : "download-outline"
                                    }
                                    size={18}
                                    color="#fff"
                                />
                                <Text style={styles.downloadBtnText}>
                                    {downloadingPdf
                                        ? "Generating PDF..."
                                        : "Download PDF"}
                                </Text>
                            </LinearGradient>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.downloadCard}>
                    <View style={styles.downloadCardGrad}>
                        <View style={styles.downloadCardTop}>
                            <LinearGradient
                                colors={["#22C55E", "#2DD4BF"]}
                                style={styles.downloadIcon}
                            >
                                <Ionicons name="grid" size={26} color="#fff" />
                            </LinearGradient>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.downloadTitle}>CSV Report</Text>
                                <Text style={styles.downloadDesc}>
                                    Spreadsheet-friendly export with full expense
                                    fields, recurring totals, bank & person summaries.
                                </Text>
                            </View>
                        </View>

                        <Pressable
                            style={({ pressed }) => [
                                styles.downloadBtn,
                                isDownloading && styles.downloadBtnDisabled,
                                pressed && { opacity: 0.8 },
                            ]}
                            onPress={handleCSV}
                            disabled={isDownloading}
                        >
                            <LinearGradient
                                colors={
                                    isDownloading
                                        ? ["#555", "#444"]
                                        : ["#22C55E", "#2DD4BF"]
                                }
                                style={styles.downloadBtnGrad}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                            >
                                <Ionicons
                                    name={
                                        downloadingCsv
                                            ? "hourglass-outline"
                                            : "download-outline"
                                    }
                                    size={18}
                                    color="#fff"
                                />
                                <Text style={styles.downloadBtnText}>
                                    {downloadingCsv
                                        ? "Generating CSV..."
                                        : "Download CSV"}
                                </Text>
                            </LinearGradient>
                        </Pressable>
                    </View>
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
        periodRow: {
            flexDirection: "row",
            gap: spacing.sm,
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
        periodChipTextActive: {
            color: "#fff",
            fontWeight: "900",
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
        cardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        cardHeaderIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        cardTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },

        includeRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            marginBottom: 8,
        },
        includeDot: {
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: "#22C55E",
            marginTop: 6,
        },
        includeText: {
            flex: 1,
            fontSize: 13,
            color: colors.textSecondary,
            lineHeight: 20,
        },

        formatRow: {
            flexDirection: "row",
            gap: spacing.md,
        },
        formatBox: {
            flex: 1,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
            alignItems: "flex-start",
            gap: 6,
        },
        formatIcon: {
            width: 38,
            height: 38,
            borderRadius: 11,
            alignItems: "center",
            justifyContent: "center",
        },
        formatTitle: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        formatText: {
            fontSize: 12,
            color: colors.textMuted,
            lineHeight: 18,
        },

        noteCard: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
            backgroundColor: "rgba(14,165,233,0.08)",
            borderWidth: 1,
            borderColor: "rgba(14,165,233,0.25)",
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        noteIconWrap: {},
        noteIcon: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        noteTitle: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
            marginBottom: 4,
        },
        noteText: {
            fontSize: 13,
            color: colors.textMuted,
            lineHeight: 20,
        },

        downloadCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        downloadCardGrad: {
            padding: spacing.lg,
        },
        downloadCardTop: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 14,
            marginBottom: spacing.base,
        },
        downloadIcon: {
            width: 54,
            height: 54,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
        },
        downloadTitle: {
            fontSize: 18,
            fontWeight: "900",
            color: colors.textPrimary,
            marginBottom: 4,
        },
        downloadDesc: {
            fontSize: 13,
            color: colors.textMuted,
            lineHeight: 20,
        },
        downloadBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        downloadBtnDisabled: {
            opacity: 0.6,
        },
        downloadBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 14,
        },
        downloadBtnText: {
            color: "#fff",
            fontSize: 15,
            fontWeight: "800",
        },
    });