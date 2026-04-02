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
import { confirmResetPassword } from "../utils/authService";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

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

export default function ResetPasswordScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [token, setToken] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [loading, setLoading] = useState(false);

    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const cardMaxWidth = isMobile ? "100%" : 480;

    const handleResetPassword = async () => {
        const trimmedToken = String(token || "").trim();
        const trimmedPassword = String(newPassword || "");
        const trimmedConfirmPassword = String(confirmPassword || "");

        if (!trimmedToken || !trimmedPassword || !trimmedConfirmPassword) {
            Alert.alert("Error", "Please fill all fields");
            return;
        }

        if (trimmedPassword !== trimmedConfirmPassword) {
            Alert.alert("Error", "Passwords do not match");
            return;
        }

        const passwordError = validatePassword(trimmedPassword);
        if (passwordError) {
            Alert.alert("Error", passwordError);
            return;
        }

        setLoading(true);
        try {
            const response = await confirmResetPassword({
                token: trimmedToken,
                new_password: trimmedPassword,
            });

            Alert.alert(
                "Success",
                response?.message || "Password reset successful",
                [
                    {
                        text: "Go to Login",
                        onPress: () => router.replace("/login"),
                    },
                ]
            );
        } catch (error) {
            console.log("Reset password error:", error?.response?.data || error?.message || error);

            const detail = error?.response?.data?.detail;
            const userMessage =
                error?.userMessage ||
                (typeof detail === "string" ? detail : "Invalid or expired token");

            Alert.alert("Reset Failed", userMessage);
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
                                    isMobile
                                        ? require("../assets/logo-white-mobile.png")
                                        : require("../assets/logo-white.png")
                                }
                                style={[
                                    styles.logo,
                                    !isMobile && { width: 188, height: 56 },
                                ]}
                                resizeMode="contain"
                            />
                            <Text style={styles.appName}>Expense Tracker</Text>
                            <Text style={styles.tagline}>Create a new secure password</Text>
                        </View>

                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Reset Password</Text>
                            <Text style={styles.cardSub}>
                                Paste the token from your reset link and choose a strong new password.
                            </Text>

                            <AppInput
                                label="Reset Token"
                                placeholder="Paste your reset token"
                                value={token}
                                onChangeText={setToken}
                                autoCapitalize="none"
                                autoCorrect={false}
                                containerStyle={{ marginTop: spacing.base }}
                            />

                            <AppInput
                                label="New Password"
                                placeholder="Enter new password"
                                secureTextEntry
                                value={newPassword}
                                onChangeText={setNewPassword}
                            />

                            <AppInput
                                label="Confirm Password"
                                placeholder="Re-enter new password"
                                secureTextEntry
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                            />

                            <Text style={styles.passwordHint}>
                                Use 8+ characters with uppercase, lowercase, number, and special character.
                            </Text>

                            <AppButton
                                title="Reset Password"
                                iconName="key-outline"
                                onPress={handleResetPassword}
                                loading={loading}
                                variant="gradient"
                                style={{ marginTop: spacing.sm, marginBottom: spacing.sm }}
                            />

                            <AppButton
                                title="Back to Login"
                                iconName="arrow-back-outline"
                                onPress={() => router.replace("/login")}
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
    passwordHint: {
        fontSize: 12,
        color: colors.textMuted,
        lineHeight: 18,
        marginTop: -2,
        marginBottom: spacing.xs,
    },
});