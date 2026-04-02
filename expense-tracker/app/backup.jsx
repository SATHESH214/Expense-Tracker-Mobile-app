import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Alert,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { useMemo } from "react";

const BACKUP_FEATURES = [
    {
        icon: "document-text-outline",
        grad: ["#F43F5E", "#EC4899"],
        title: "PDF Reports",
        desc: "Export full expense reports as PDF — shareable and print-ready.",
    },
    {
        icon: "grid-outline",
        grad: ["#22C55E", "#2DD4BF"],
        title: "CSV Export",
        desc: "Spreadsheet-friendly export for Excel, Google Sheets, and analysis.",
    },
    {
        icon: "cloud-upload-outline",
        grad: ["#0EA5E9", "#2563EB"],
        title: "Cloud Backup",
        desc: "Coming soon — save your data securely to cloud storage.",
    },
    {
        icon: "refresh-outline",
        grad: ["#A855F7", "#7C3AED"],
        title: "Auto Restore",
        desc: "Coming soon — restore your data from any backup point.",
    },
];

const TIPS = [
    "Export monthly reports before clearing your expenses",
    "Keep CSV backups for long-term record keeping",
    "PDF reports are great for sharing with accountants",
    "Schedule regular exports to avoid data loss",
];

export default function BackupScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/dashboard");
    };

    const handleExportBackup = () => {
        Alert.alert(
            "Backup",
            "This screen is ready for real backup integration. Right now, use Reports for PDF and CSV exports."
        );
    };

    const handleGoToReports = () => {
        router.push("/reports");
    };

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

                    <View style={styles.heroIconWrap}>
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.25)",
                                "rgba(255,255,255,0.1)",
                            ]}
                            style={styles.heroIconGrad}
                        >
                            <Ionicons name="cloud-upload-outline" size={32} color="#fff" />
                        </LinearGradient>
                    </View>

                    <Text style={styles.pageTitle}>Backup</Text>
                    <Text style={styles.pageSubtitle}>
                        Export and protect your expense data
                    </Text>
                </LinearGradient>

                <View style={styles.featureGrid}>
                    {BACKUP_FEATURES.map((feature, index) => (
                        <View key={index} style={styles.featureTile}>
                            <LinearGradient
                                colors={feature.grad}
                                style={styles.featureTileIcon}
                            >
                                <Ionicons
                                    name={feature.icon}
                                    size={20}
                                    color="#fff"
                                />
                            </LinearGradient>

                            <Text style={styles.featureTileTitle}>
                                {feature.title}
                            </Text>
                            <Text style={styles.featureTileDesc}>
                                {feature.desc}
                            </Text>
                        </View>
                    ))}
                </View>

                <View style={styles.actionCard}>
                    <View style={styles.actionCardInner}>
                        <View style={styles.actionCardHeader}>
                            <LinearGradient
                                colors={["#6C63FF", "#A855F7"]}
                                style={styles.actionCardIcon}
                            >
                                <Ionicons
                                    name="shield-checkmark-outline"
                                    size={18}
                                    color="#fff"
                                />
                            </LinearGradient>
                            <Text style={styles.actionCardTitle}>
                                Keep your data safe
                            </Text>
                        </View>

                        <Text style={styles.actionCardDesc}>
                            Export your expenses as reports and keep a secure backup
                            for future use. Access your data anytime, anywhere.
                        </Text>

                        <Pressable
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                pressed && { opacity: 0.88 },
                            ]}
                            onPress={handleGoToReports}
                        >
                            <LinearGradient
                                colors={["#6C63FF", "#A855F7"]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={styles.primaryBtnGrad}
                            >
                                <View style={styles.primaryBtnIcon}>
                                    <Ionicons
                                        name="document-text-outline"
                                        size={18}
                                        color="#fff"
                                    />
                                </View>
                                <Text style={styles.primaryBtnText}>
                                    Go to Reports
                                </Text>
                                <Ionicons
                                    name="chevron-forward"
                                    size={16}
                                    color="rgba(255,255,255,0.7)"
                                    style={{ marginLeft: "auto" }}
                                />
                            </LinearGradient>
                        </Pressable>

                        <Pressable
                            style={({ pressed }) => [
                                styles.secondaryBtn,
                                pressed && { opacity: 0.8 },
                            ]}
                            onPress={handleExportBackup}
                        >
                            <Ionicons
                                name="download-outline"
                                size={16}
                                color="#6C63FF"
                            />
                            <Text style={styles.secondaryBtnText}>
                                Export Backup
                            </Text>
                        </Pressable>
                    </View>
                </View>

                <View style={styles.tipsCard}>
                    <View style={styles.tipsHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.tipsIcon}
                        >
                            <Ionicons name="bulb-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.tipsTitle}>Pro Tips</Text>
                    </View>

                    {TIPS.map((tip, index) => (
                        <View key={index} style={styles.tipRow}>
                            <View style={styles.tipDot} />
                            <Text style={styles.tipText}>{tip}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.comingSoonCard}>
                    <View style={styles.comingSoonLeft}>
                        <LinearGradient
                            colors={["#0EA5E9", "#2563EB"]}
                            style={styles.comingSoonIcon}
                        >
                            <Ionicons name="cloud-outline" size={18} color="#fff" />
                        </LinearGradient>

                        <View>
                            <Text style={styles.comingSoonTitle}>Cloud Sync</Text>
                            <Text style={styles.comingSoonSub}>
                                Auto-backup to cloud storage
                            </Text>
                        </View>
                    </View>

                    <View style={styles.comingSoonBadge}>
                        <Text style={styles.comingSoonBadgeText}>Soon</Text>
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

        heroBg: {
            paddingTop: 52,
            paddingBottom: 32,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
            alignItems: "flex-start",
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

        heroIconWrap: {
            marginBottom: spacing.md,
        },
        heroIconGrad: {
            width: 64,
            height: 64,
            borderRadius: 20,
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
        },

        featureGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: spacing.md,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        featureTile: {
            width: "47%",
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.sm,
        },
        featureTileIcon: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: spacing.sm,
        },
        featureTileTitle: {
            fontSize: 13,
            fontWeight: "800",
            color: colors.textPrimary,
            marginBottom: 4,
        },
        featureTileDesc: {
            fontSize: 11,
            color: colors.textMuted,
            lineHeight: 16,
        },

        actionCard: {
            backgroundColor: colors.surface1,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderRadius: radius.xl,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        actionCardInner: {
            padding: spacing.lg,
        },
        actionCardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.sm,
        },
        actionCardIcon: {
            width: 34,
            height: 34,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
        },
        actionCardTitle: {
            fontSize: 16,
            fontWeight: "900",
            color: colors.textPrimary,
        },
        actionCardDesc: {
            color: colors.textSecondary,
            fontSize: 13,
            lineHeight: 20,
            marginBottom: spacing.lg,
        },

        primaryBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
            marginBottom: spacing.sm,
            ...appShadows.sm,
        },
        primaryBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 14,
            paddingHorizontal: spacing.md,
            gap: 10,
        },
        primaryBtnIcon: {
            width: 30,
            height: 30,
            borderRadius: 9,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        primaryBtnText: {
            color: "#fff",
            fontSize: 15,
            fontWeight: "800",
        },

        secondaryBtn: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 11,
            borderRadius: radius.lg,
            backgroundColor: "rgba(108,99,255,0.08)",
            borderWidth: 1,
            borderColor: "rgba(108,99,255,0.25)",
        },
        secondaryBtnText: {
            color: "#6C63FF",
            fontSize: 14,
            fontWeight: "700",
        },

        tipsCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        tipsHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        tipsIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        tipsTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        tipRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 10,
            marginBottom: 8,
        },
        tipDot: {
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: "#F59E0B",
            marginTop: 6,
        },
        tipText: {
            flex: 1,
            color: colors.textSecondary,
            fontSize: 13,
            lineHeight: 20,
        },

        comingSoonCard: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: "rgba(14,165,233,0.08)",
            borderWidth: 1,
            borderColor: "rgba(14,165,233,0.25)",
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
        },
        comingSoonLeft: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
        },
        comingSoonIcon: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
        },
        comingSoonTitle: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        comingSoonSub: {
            fontSize: 12,
            color: colors.textMuted,
            marginTop: 2,
        },
        comingSoonBadge: {
            backgroundColor: "rgba(14,165,233,0.15)",
            borderRadius: 999,
            paddingHorizontal: 12,
            paddingVertical: 5,
            borderWidth: 1,
            borderColor: "rgba(14,165,233,0.3)",
        },
        comingSoonBadgeText: {
            color: "#0EA5E9",
            fontSize: 12,
            fontWeight: "800",
        },
    });