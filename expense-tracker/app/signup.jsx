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
import { signupUser } from "../utils/authService";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

function validatePassword(password) {
    if (password.length < 8) {
        return "Password must be at least 8 characters long";
    }
    if (!/[A-Z]/.test(password)) {
        return "Password must include at least one uppercase letter";
    }
    if (!/[a-z]/.test(password)) {
        return "Password must include at least one lowercase letter";
    }
    if (!/\d/.test(password)) {
        return "Password must include at least one number";
    }
    if (!/[^\w\s]/.test(password)) {
        return "Password must include at least one special character";
    }
    return null;
}

export default function SignupScreen() {
    const { colors, isDark } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const cardMaxWidth = isMobile ? "100%" : 480;

    const handleSignup = async () => {
        const trimmedName = String(name || "").trim();
        const normalizedEmail = normalizeEmail(email);
        const trimmedPassword = String(password || "");

        if (!trimmedName || !normalizedEmail || !trimmedPassword) {
            Alert.alert("Error", "Please fill all fields");
            return;
        }

        if (trimmedName.length < 2) {
            Alert.alert("Error", "Name must be at least 2 characters long");
            return;
        }

        const passwordError = validatePassword(trimmedPassword);
        if (passwordError) {
            Alert.alert("Error", passwordError);
            return;
        }

        setLoading(true);
        try {
            await signupUser({
                name: trimmedName,
                email: normalizedEmail,
                password: trimmedPassword,
            });

            Alert.alert("Success 🎉", "Your account was created successfully!");
            router.replace("/login");
        } catch (error) {
            console.log("Signup error:", error?.response?.data || error?.message || error);

            const detail = error?.response?.data?.detail;
            const userMessage =
                error?.userMessage ||
                (typeof detail === "string" ? detail : "Could not create account. Please try again.");

            if (Array.isArray(detail) && detail.length > 0) {
                Alert.alert("Error", detail[0]?.msg || "Could not create account.");
            } else {
                Alert.alert("Error", userMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <View style={styles.screen}>
            <StatusBar barStyle="light-content" />
            <LinearGradient
                colors={[colors.gradEnd, "transparent"]}
                style={styles.topBlob}
                start={{ x: 1, y: 0 }}
                end={{ x: 0, y: 1 }}
            />
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
                            <Text style={styles.appName}>Create Account</Text>
                            <Text style={styles.tagline}>Join Imaggar Expense Tracker today</Text>
                        </View>

                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Let's get started ✨</Text>
                            <Text style={styles.cardSub}>Fill in your details below</Text>

                            <AppInput
                                label="Full Name"
                                placeholder="John Doe"
                                value={name}
                                onChangeText={setName}
                                containerStyle={{ marginTop: spacing.base }}
                            />
                            <AppInput
                                label="Email Address"
                                placeholder="you@example.com"
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                            />
                            <AppInput
                                label="Password"
                                placeholder="Choose a strong password"
                                secureTextEntry
                                value={password}
                                onChangeText={setPassword}
                            />

                            <Text style={styles.passwordHint}>
                                Use 8+ characters with uppercase, lowercase, number, and special character.
                            </Text>

                            <AppButton
                                title="Create Account"
                                iconName="person-add-outline"
                                onPress={handleSignup}
                                loading={loading}
                                variant="gradient"
                                style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}
                            />

                            <View style={styles.footer}>
                                <Text style={styles.footerTxt}>Already have an account? </Text>
                                <Text style={styles.footerLink} onPress={() => router.push("/login")}>
                                    Sign in
                                </Text>
                            </View>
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
    topBlob: { position: "absolute", top: -80, right: -80, width: 300, height: 300, borderRadius: 150, opacity: 0.35 },
    content: { flexGrow: 1, padding: spacing.xl, justifyContent: "center", alignItems: "center" },
    inner: { alignSelf: "center" },
    brand: { alignItems: "center", marginBottom: spacing.xxl },
    logo: {
        width: 80,
        height: 60,
        marginBottom: spacing.sm,
    },
    appName: { fontSize: 28, fontWeight: "800", color: colors.textPrimary, letterSpacing: -0.5, marginTop: spacing.xs },
    tagline: { fontSize: 14, color: colors.textMuted, marginTop: 4 },
    card: { backgroundColor: colors.surface1, borderRadius: radius.xxl, padding: spacing.xl, borderWidth: 1, borderColor: colors.glassBorder, ...appShadows.card },
    cardTitle: { fontSize: 22, fontWeight: "800", color: colors.textPrimary, marginBottom: 4 },
    cardSub: { fontSize: 14, color: colors.textMuted, marginBottom: spacing.sm },
    passwordHint: {
        fontSize: 12,
        color: colors.textMuted,
        lineHeight: 18,
        marginTop: -2,
        marginBottom: spacing.xs,
    },
    footer: { flexDirection: "row", justifyContent: "center", marginTop: spacing.sm },
    footerTxt: { fontSize: 14, color: colors.textMuted },
    footerLink: { fontSize: 14, color: colors.violet, fontWeight: "700" },
});