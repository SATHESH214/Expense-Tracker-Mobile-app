import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    Alert,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
    Image as RNImage,
    useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState , useMemo} from "react";
import { router } from "expo-router";
import { requestForgotPassword } from "../utils/authService";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

export default function ForgotPasswordScreen() {
    const { colors, isDark } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);

    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const cardMaxWidth = isMobile ? "100%" : 480;

    const handleRequestReset = async () => {
        const normalizedEmail = normalizeEmail(email);

        if (!normalizedEmail) {
            Alert.alert("Error", "Please enter your email address");
            return;
        }

        setLoading(true);
        try {
            await requestForgotPassword({ email: normalizedEmail });

            Alert.alert(
                "Reset Link Sent",
                "If that email exists, a password reset link has been sent.",
                [
                    {
                        text: "OK",
                        onPress: () => router.push("/reset-password"),
                    },
                ]
            );
        } catch (error) {
            console.log("Forgot password error:", error?.response?.data || error?.message || error);

            Alert.alert(
                "Notice",
                "If that email exists, a password reset link has been sent."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.screen}>
            <StatusBar barStyle="light-content" />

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
                            <Text style={styles.appName}>Expense Tracker</Text>
                            <Text style={styles.tagline}>Smart expense tracking</Text>
                        </View>

                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Forgot Password</Text>
                            <Text style={styles.cardSub}>
                                Enter your registered email to request a password reset.
                            </Text>

                            <AppInput
                                label="Email Address"
                                placeholder="you@example.com"
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                                containerStyle={{ marginTop: spacing.base }}
                            />

                            <AppButton
                                title="Send Reset Link"
                                iconName="mail-outline"
                                onPress={handleRequestReset}
                                loading={loading}
                                variant="gradient"
                                style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}
                            />

                            <AppButton
                                title="Back to Login"
                                iconName="arrow-back-outline"
                                onPress={() => router.back()}
                                variant="ghost"
                                style={{ marginBottom: 0 }}
                            />
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgDark },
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
        fontWeight: "800",
        color: colors.textPrimary,
        letterSpacing: -0.5,
        marginTop: spacing.xs,
    },
    tagline: {
        fontSize: 14,
        color: colors.textMuted,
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
        lineHeight: 20,
    },
});