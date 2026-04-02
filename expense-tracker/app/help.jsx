import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    Linking,
    Alert,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { useMemo } from "react";

const FAQ_ITEMS = [
    {
        icon: "log-in-outline",
        grad: ["#6C63FF", "#A855F7"],
        q: "Login or signup issue",
        a: "Make sure your email and password are correct. Use Forgot Password to reset.",
    },
    {
        icon: "key-outline",
        grad: ["#F59E0B", "#F97316"],
        q: "Forgot password help",
        a: "Tap Forgot Password on the login screen and follow the email instructions.",
    },
    {
        icon: "cloud-upload-outline",
        grad: ["#0EA5E9", "#2563EB"],
        q: "Backup or export issue",
        a: "Go to Reports screen and use Download PDF or CSV to export your data.",
    },
    {
        icon: "document-text-outline",
        grad: ["#22C55E", "#2DD4BF"],
        q: "Report generation issue",
        a: "Ensure you have expenses added for the selected period before generating a report.",
    },
    {
        icon: "repeat-outline",
        grad: ["#EC4899", "#F43F5E"],
        q: "Recurring expenses not working",
        a: "Check your recurring settings and ensure the due date and frequency are correct.",
    },
    {
        icon: "notifications-outline",
        grad: ["#A855F7", "#7C3AED"],
        q: "Notifications not showing",
        a: "Go to Configurations and make sure Push Notifications are enabled.",
    },
];

const CONTACT_OPTIONS = [
    {
        icon: "mail-outline",
        grad: ["#6C63FF", "#A855F7"],
        label: "Email Support",
        sub: "support@spendwise.app",
        url: "mailto:support@spendwise.app",
    },
    {
        icon: "globe-outline",
        grad: ["#0EA5E9", "#2563EB"],
        label: "Visit Website",
        sub: "www.spendwise.app",
        url: "https://www.spendwise.app",
    },
];

export default function HelpScreen() {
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

    const handleContact = async (url) => {
        try {
            const supported = await Linking.canOpenURL(url);

            if (!supported) {
                Alert.alert("Error", "Unable to open this link");
                return;
            }

            await Linking.openURL(url);
        } catch (error) {
            Alert.alert("Error", "Unable to open link");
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

                    <Text style={styles.pageTitle}>Need Help?</Text>
                    <Text style={styles.pageSubtitle}>
                        Support and guidance for all your questions
                    </Text>
                </LinearGradient>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons
                                name="chatbubble-ellipses-outline"
                                size={15}
                                color="#fff"
                            />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>How can we help you?</Text>
                    </View>

                    <Text style={styles.helpText}>
                        If you are facing any problem with login, expenses,
                        reports, or app usage, contact support and we will help
                        you resolve it quickly.
                    </Text>
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="bulb-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Common Help Topics</Text>
                    </View>

                    {FAQ_ITEMS.map((item, index) => (
                        <View
                            key={index}
                            style={[
                                styles.faqItem,
                                index < FAQ_ITEMS.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: colors.border,
                                },
                            ]}
                        >
                            <LinearGradient
                                colors={item.grad}
                                style={styles.faqIcon}
                            >
                                <Ionicons name={item.icon} size={14} color="#fff" />
                            </LinearGradient>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.faqQ}>{item.q}</Text>
                                <Text style={styles.faqA}>{item.a}</Text>
                            </View>
                        </View>
                    ))}
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#22C55E", "#2DD4BF"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="call-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Contact Support</Text>
                    </View>

                    {CONTACT_OPTIONS.map((option, index) => (
                        <Pressable
                            key={index}
                            style={({ pressed }) => [
                                styles.contactRow,
                                index < CONTACT_OPTIONS.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: colors.border,
                                },
                                pressed && { opacity: 0.8 },
                            ]}
                            onPress={() => handleContact(option.url)}
                        >
                            <LinearGradient
                                colors={option.grad}
                                style={styles.contactIcon}
                            >
                                <Ionicons
                                    name={option.icon}
                                    size={16}
                                    color="#fff"
                                />
                            </LinearGradient>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.contactLabel}>
                                    {option.label}
                                </Text>
                                <Text style={styles.contactSub}>{option.sub}</Text>
                            </View>

                            <Ionicons
                                name="chevron-forward"
                                size={16}
                                color={colors.textMuted}
                            />
                        </Pressable>
                    ))}
                </View>

                <View style={styles.noteCard}>
                    <Ionicons
                        name="information-circle-outline"
                        size={16}
                        color="#0EA5E9"
                    />
                    <Text style={styles.noteText}>
                        Response time is typically within 24 hours on business
                        days. Include your account email when reaching out.
                    </Text>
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

        helpText: {
            color: colors.textSecondary,
            fontSize: 14,
            lineHeight: 22,
        },

        faqItem: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
            paddingVertical: 12,
        },
        faqIcon: {
            width: 30,
            height: 30,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            marginTop: 2,
        },
        faqQ: {
            color: colors.textPrimary,
            fontSize: 13,
            fontWeight: "700",
            marginBottom: 3,
        },
        faqA: {
            color: colors.textMuted,
            fontSize: 12,
            lineHeight: 18,
        },

        contactRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            paddingVertical: 14,
        },
        contactIcon: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
        },
        contactLabel: {
            color: colors.textPrimary,
            fontSize: 14,
            fontWeight: "700",
        },
        contactSub: {
            color: colors.textMuted,
            fontSize: 12,
            marginTop: 2,
        },

        noteCard: {
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 8,
            backgroundColor: "rgba(14,165,233,0.08)",
            borderWidth: 1,
            borderColor: "rgba(14,165,233,0.25)",
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
        },
        noteText: {
            flex: 1,
            color: colors.textMuted,
            fontSize: 12,
            lineHeight: 18,
        },
    });