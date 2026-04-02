import {
    View,
    Text,
    StyleSheet,
    Alert,
    Share,
    ScrollView,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { useMemo } from "react";

const FEATURES = [
    {
        icon: "wallet-outline",
        grad: ["#6C63FF", "#A855F7"],
        title: "Budget Tracking",
        desc: "Set monthly budgets and get alerts before overspending.",
    },
    {
        icon: "repeat-outline",
        grad: ["#22C55E", "#2DD4BF"],
        title: "Recurring Expenses",
        desc: "Auto-track subscriptions, bills, and monthly payments.",
    },
    {
        icon: "bar-chart-outline",
        grad: ["#F59E0B", "#F97316"],
        title: "Smart Analytics",
        desc: "Visual insights into your spending patterns and habits.",
    },
    {
        icon: "document-text-outline",
        grad: ["#EC4899", "#F43F5E"],
        title: "Export Reports",
        desc: "Download PDF and CSV reports for sharing or archiving.",
    },
];

const SHARE_CHANNELS = [
    {
        icon: "logo-whatsapp",
        grad: ["#22C55E", "#16A34A"],
        label: "WhatsApp",
    },
    {
        icon: "mail-outline",
        grad: ["#6C63FF", "#A855F7"],
        label: "Email",
    },
    {
        icon: "share-outline",
        grad: ["#0EA5E9", "#2563EB"],
        label: "More",
    },
];

const SHARE_MESSAGE =
    "I am using SpendWise to manage expenses and budgets. It is simple, smart, and useful. Try it too!";

export default function RecommendScreen() {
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

    const handleRecommend = async () => {
        try {
            await Share.share({
                message: SHARE_MESSAGE,
                title: "Recommend SpendWise",
            });
        } catch (error) {
            Alert.alert("Error", "Unable to open share options");
        }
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

                    <Text style={styles.pageTitle}>Recommend</Text>
                    <Text style={styles.pageSubtitle}>
                        Share SpendWise with people you care about
                    </Text>

                    <Pressable
                        style={({ pressed }) => [
                            styles.heroShareBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleRecommend}
                    >
                        <LinearGradient
                            colors={[
                                "rgba(255,255,255,0.25)",
                                "rgba(255,255,255,0.1)",
                            ]}
                            style={styles.heroShareBtnGrad}
                        >
                            <Ionicons
                                name="share-social-outline"
                                size={18}
                                color="#fff"
                            />
                            <Text style={styles.heroShareBtnText}>
                                Share Recommendation
                            </Text>
                        </LinearGradient>
                    </Pressable>
                </LinearGradient>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#EC4899", "#F43F5E"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="heart-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Love the app?</Text>
                    </View>

                    <Text style={styles.desc}>
                        Recommend SpendWise to your friends, teammates, or family
                        so they can also manage their money easily and stress-free.
                    </Text>

                    <View style={styles.channelRow}>
                        {SHARE_CHANNELS.map((channel) => (
                            <Pressable
                                key={channel.label}
                                style={({ pressed }) => [
                                    styles.channelTile,
                                    pressed && { opacity: 0.8 },
                                ]}
                                onPress={handleRecommend}
                            >
                                <LinearGradient
                                    colors={channel.grad}
                                    style={styles.channelIcon}
                                >
                                    <Ionicons
                                        name={channel.icon}
                                        size={20}
                                        color="#fff"
                                    />
                                </LinearGradient>
                                <Text style={styles.channelLabel}>
                                    {channel.label}
                                </Text>
                            </Pressable>
                        ))}
                    </View>
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="star-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Why SpendWise?</Text>
                    </View>

                    {FEATURES.map((feature, index) => (
                        <View
                            key={index}
                            style={[
                                styles.featureRow,
                                index < FEATURES.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: colors.border,
                                },
                            ]}
                        >
                            <LinearGradient
                                colors={feature.grad}
                                style={styles.featureIcon}
                            >
                                <Ionicons
                                    name={feature.icon}
                                    size={15}
                                    color="#fff"
                                />
                            </LinearGradient>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.featureTitle}>
                                    {feature.title}
                                </Text>
                                <Text style={styles.featureDesc}>
                                    {feature.desc}
                                </Text>
                            </View>
                        </View>
                    ))}
                </View>

                <Pressable
                    style={({ pressed }) => [
                        styles.mainShareBtn,
                        pressed && { opacity: 0.88 },
                    ]}
                    onPress={handleRecommend}
                >
                    <LinearGradient
                        colors={["#6C63FF", "#A855F7"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.mainShareBtnGrad}
                    >
                        <View style={styles.mainShareBtnIcon}>
                            <Ionicons
                                name="share-social-outline"
                                size={20}
                                color="#fff"
                            />
                        </View>
                        <Text style={styles.mainShareBtnText}>
                            Share Recommendation
                        </Text>
                    </LinearGradient>
                </Pressable>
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
            paddingBottom: 28,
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
            marginBottom: spacing.lg,
        },

        heroShareBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        heroShareBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 13,
        },
        heroShareBtnText: {
            color: "#fff",
            fontSize: 15,
            fontWeight: "800",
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
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },

        desc: {
            color: colors.textSecondary,
            fontSize: 14,
            lineHeight: 22,
            marginBottom: spacing.lg,
        },

        channelRow: {
            flexDirection: "row",
            gap: spacing.md,
        },
        channelTile: {
            flex: 1,
            alignItems: "center",
            gap: 8,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
        },
        channelIcon: {
            width: 44,
            height: 44,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
        },
        channelLabel: {
            color: colors.textSecondary,
            fontSize: 12,
            fontWeight: "700",
        },

        featureRow: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
            paddingVertical: 12,
        },
        featureIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            marginTop: 2,
        },
        featureTitle: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
            marginBottom: 3,
        },
        featureDesc: {
            color: colors.textMuted,
            fontSize: 12,
            lineHeight: 18,
        },

        mainShareBtn: {
            borderRadius: radius.xl,
            overflow: "hidden",
            marginHorizontal: spacing.xl,
            ...appShadows.card,
        },
        mainShareBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            paddingVertical: 17,
        },
        mainShareBtnIcon: {
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        mainShareBtnText: {
            color: "#fff",
            fontSize: 16,
            fontWeight: "800",
        },
    });