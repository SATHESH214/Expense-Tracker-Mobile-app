import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
    Image as RNImage,
    useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo } from "react";
import { router } from "expo-router";
import { getToken } from "../utils/storage";
import AppButton from "../components/AppButton";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function HomeScreen() {
    const { colors, isDark } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const cardMaxWidth = isMobile ? "100%" : 480;

    useEffect(() => {
        const checkToken = async () => {
            try {
                const token = await getToken();
                if (token) {
                    router.replace("/dashboard");
                }
            } catch (error) {
                console.log("Token check error:", error);
            }
        };
        checkToken();
    }, []);

    return (
        <View style={styles.screen}>
            <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

            <LinearGradient
                colors={[colors.gradStart, colors.gradMid, "transparent"]}
                style={styles.topBlob}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            />

            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={[styles.inner, { maxWidth: cardMaxWidth, width: "100%" }]}>
                        <View style={styles.brand}>
                            <RNImage
                                source={
                                    isDark
                                        ? (isMobile ? require("../assets/logo-white-mobile.png") : require("../assets/logo-white.png"))
                                        : (isMobile ? require("../assets/logo-mobile.png") : require("../assets/logo.png"))
                                }
                                style={[
                                    styles.logo,
                                    !isMobile && { width: 188, height: 56, marginBottom: spacing.md },
                                ]}
                                resizeMode="contain"
                            />
                            <Text style={styles.appName}>SpendWise</Text>
                            <Text style={styles.tagline}>Take control of your finances</Text>
                        </View>

                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Welcome 👋</Text>
                            <Text style={styles.cardSub}>Empower your financial journey</Text>

                            <AppButton 
                                title="Sign In" 
                                iconName="log-in-outline" 
                                onPress={() => router.push("/login")}
                                variant="gradient"
                                style={{ marginTop: spacing.md, marginBottom: spacing.md }}
                            />
                            
                            <AppButton 
                                title="Create Account" 
                                iconName="person-add-outline" 
                                onPress={() => router.push("/signup")}
                                variant="ghost"
                                style={{ marginBottom: spacing.sm }}
                            />

                            <Text style={styles.versionText}>v1.0.0 — Premium Edition</Text>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgScreen },
    flex: { flex: 1 },
    topBlob: {
        position: "absolute",
        top: -80,
        left: -80,
        width: 340,
        height: 340,
        borderRadius: 170,
        opacity: 0.35,
    },
    content: {
        flexGrow: 1,
        padding: spacing.xl,
        justifyContent: "center",
        alignItems: "center",
    },
    inner: {
        alignSelf: "center",
    },
    brand: { alignItems: "center", marginBottom: spacing.xxl },
    logo: {
        width: 80,
        height: 60,
        marginBottom: spacing.sm,
    },
    appName: {
        fontSize: 28,
        fontWeight: "900",
        color: colors.textPrimary,
        letterSpacing: -0.5,
        marginTop: spacing.xs,
    },
    tagline: {
        fontSize: 14,
        color: colors.textSecondary,
        marginTop: 4,
    },
    card: {
        backgroundColor: colors.surface1,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        ...appShadows.card,
    },
    cardTitle: {
        fontSize: 24,
        fontWeight: "800",
        color: colors.textPrimary,
        marginBottom: 4,
    },
    cardSub: {
        fontSize: 14,
        color: colors.textMuted,
        marginBottom: spacing.sm,
    },
    versionText: {
        fontSize: 12,
        color: colors.textMuted,
        marginTop: spacing.xl,
        fontWeight: "600",
        letterSpacing: 1,
        textTransform: "uppercase",
        textAlign: "center",
    },
});