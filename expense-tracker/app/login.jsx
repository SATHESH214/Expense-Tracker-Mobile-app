import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    Alert,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
    Pressable,
    Image as RNImage,
    useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useState, useEffect, useMemo } from "react";
import { router } from "expo-router";
import { loginUser } from "../utils/authService";
import { getToken } from "../utils/storage";
import { API_BASE_URL } from "../utils/api";
import AppInput from "../components/AppInput";
import AppButton from "../components/AppButton";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
}

export default function LoginScreen() {
    const { colors, isDark } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [checkingToken, setCheckingToken] = useState(true);

    const { width } = useWindowDimensions();
    const isMobile = width < 768;
    const cardMaxWidth = isMobile ? "100%" : 480;

    useEffect(() => {
        const checkToken = async () => {
            try {
                const token = await getToken();

                if (token) {
                    router.replace("/dashboard");
                    return;
                }
            } catch (error) {
                console.log("Token check error:", error);
            } finally {
                setCheckingToken(false);
            }
        };

        checkToken();
    }, []);

    const handleLogin = async () => {
        const normalizedEmail = normalizeEmail(email);
        const trimmedPassword = String(password || "").trim();

        if (!normalizedEmail || !trimmedPassword) {
            Alert.alert("Error", "Please enter email and password");
            return;
        }

        setLoading(true);

        try {
            console.log("Trying login with API:", API_BASE_URL);
            console.log("Login email:", normalizedEmail);

            await loginUser({
                email: normalizedEmail,
                password: trimmedPassword,
            });

            router.replace("/dashboard");
        } catch (error) {
            console.log(
                "Login error:",
                error?.response?.data || error?.message || error
            );

            const status = error?.response?.status;
            const detail = error?.response?.data?.detail;
            const userMessage =
                error?.userMessage ||
                (typeof detail === "string"
                    ? detail
                    : "Unable to login right now. Please try again.");

            if (status === 403) {
                Alert.alert(
                    "Login Failed",
                    typeof detail === "string"
                        ? detail
                        : "Your account is inactive. Please contact admin."
                );
            } else if (status === 401) {
                Alert.alert(
                    "Login Failed",
                    "Invalid email or password. Please try again."
                );
            } else {
                Alert.alert("Login Failed", userMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    if (checkingToken) {
        return (
            <View style={styles.loadingScreen}>
                <Text style={styles.loadingText}>Checking session...</Text>
            </View>
        );
    }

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
                    <View
                        style={[
                            styles.inner,
                            { maxWidth: cardMaxWidth, width: "100%" },
                        ]}
                    >
                        <View style={styles.brand}>
                            <RNImage
                                source={
                                    isDark
                                        ? isMobile
                                            ? require("../assets/logo-white-mobile.png")
                                            : require("../assets/logo-white.png")
                                        : isMobile
                                            ? require("../assets/logo-mobile.png")
                                            : require("../assets/logo.png")
                                }
                                style={[
                                    styles.logo,
                                    !isMobile && {
                                        width: 188,
                                        height: 56,
                                        marginBottom: spacing.md,
                                    },
                                ]}
                                resizeMode="contain"
                            />
                            <Text style={styles.appName}>Expense Tracker</Text>
                            <Text style={styles.tagline}>
                                Smart expense tracking
                            </Text>
                        </View>

                        <View style={styles.card}>
                            <Text style={styles.cardTitle}>Welcome back 👋</Text>
                            <Text style={styles.cardSub}>
                                Sign in to continue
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

                            <AppInput
                                label="Password"
                                placeholder="Enter your password"
                                secureTextEntry
                                value={password}
                                onChangeText={setPassword}
                            />

                            <Pressable
                                onPress={() => router.push("/forgot-password")}
                            >
                                <Text style={styles.forgotLink}>
                                    Forgot Password?
                                </Text>
                            </Pressable>

                            <AppButton
                                title="Sign In"
                                iconName="log-in-outline"
                                onPress={handleLogin}
                                loading={loading}
                                variant="gradient"
                                style={{
                                    marginTop: spacing.sm,
                                    marginBottom: spacing.sm,
                                }}
                            />

                            <View style={styles.footer}>
                                <Text style={styles.footerTxt}>
                                    Don't have an account?{" "}
                                </Text>
                                <Text
                                    style={styles.footerLink}
                                    onPress={() => router.push("/signup")}
                                >
                                    Create one
                                </Text>
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: {
            flex: 1,
            backgroundColor: colors.bgDark,
        },
        flex: {
            flex: 1,
        },
        loadingScreen: {
            flex: 1,
            backgroundColor: colors.bgDark,
            justifyContent: "center",
            alignItems: "center",
        },
        loadingText: {
            color: colors.textPrimary,
            fontSize: 16,
            fontWeight: "600",
        },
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
        brand: {
            alignItems: "center",
            marginBottom: spacing.xxl,
        },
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
        },
        forgotLink: {
            color: colors.violet,
            fontSize: 13,
            fontWeight: "700",
            textAlign: "right",
            marginTop: -4,
            marginBottom: spacing.sm,
        },
        footer: {
            flexDirection: "row",
            justifyContent: "center",
            marginTop: spacing.sm,
        },
        footerTxt: {
            fontSize: 14,
            color: colors.textMuted,
        },
        footerLink: {
            fontSize: 14,
            color: colors.violet,
            fontWeight: "700",
        },
    });