import {
    View,
    Text,
    StyleSheet,
    Alert,
    Switch,
    ScrollView,
    Pressable,
} from "react-native";
import { useEffect, useState, useMemo, useCallback } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import useProtectedRoute from "../utils/useProtectedRoute";
import { spacing, radius, appShadows, colors as staticColors } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const SETTINGS_KEY = "app_configurations_v1";

const DEFAULT_SETTINGS = {
    notificationsEnabled: true,
    darkModeEnabled: true,
    reminderEnabled: false,
};

const SETTINGS_META = [
    {
        key: "notificationsEnabled",
        title: "Push Notifications",
        sub: "Receive important app alerts",
        icon: "notifications-outline",
        grad: ["#6C63FF", "#A855F7"],
    },
    {
        key: "darkModeEnabled",
        title: "Dark Mode",
        sub: "Switch between dark and light theme",
        icon: "moon-outline",
        grad: ["#0EA5E9", "#2563EB"],
    },
    {
        key: "reminderEnabled",
        title: "Budget Reminders",
        sub: "Get alerts before budget exceeds",
        icon: "alarm-outline",
        grad: ["#F59E0B", "#F97316"],
    },
];

async function readStoredSettings() {
    try {
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        if (!raw) return DEFAULT_SETTINGS;

        const parsed = JSON.parse(raw);
        return {
            ...DEFAULT_SETTINGS,
            ...(parsed && typeof parsed === "object" ? parsed : {}),
        };
    } catch (error) {
        console.log("Configurations read error:", error);
        return DEFAULT_SETTINGS;
    }
}

export default function ConfigurationsScreen() {
    const { isDark, isThemeReady, setThemeMode, colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/dashboard");
    };

    const loadSettings = useCallback(async () => {
        try {
            setLoading(true);
            const loadedSettings = await readStoredSettings();
            setSettings({
                ...loadedSettings,
                darkModeEnabled: isDark,
            });
        } catch (error) {
            setSettings({
                ...DEFAULT_SETTINGS,
                darkModeEnabled: isDark,
            });
            Alert.alert(
                "Warning",
                "Failed to load saved settings. Default settings were used."
            );
        } finally {
            setLoading(false);
        }
    }, [isDark]);

    useEffect(() => {
        if (!isAuthenticated || !isThemeReady) return;
        loadSettings();
    }, [isAuthenticated, isThemeReady, loadSettings]);

    const handleToggle = async (key) => {
        const next = !settings[key];

        setSettings((prev) => ({
            ...prev,
            [key]: next,
        }));

        if (key === "darkModeEnabled") {
            await setThemeMode(next);
        }
    };

    const handleSave = async () => {
        try {
            setSaving(true);

            const payload = {
                ...settings,
                darkModeEnabled: isDark,
            };

            await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
            Alert.alert("Saved", "Configuration settings updated successfully.");
        } catch (error) {
            Alert.alert("Error", "Failed to save configuration settings.");
        } finally {
            setSaving(false);
        }
    };

    const handleReset = async () => {
        Alert.alert("Reset Settings", "Restore default settings?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Reset",
                style: "destructive",
                onPress: async () => {
                    try {
                        await setThemeMode(true);

                        const resetPayload = {
                            ...DEFAULT_SETTINGS,
                            darkModeEnabled: true,
                        };

                        await AsyncStorage.setItem(
                            SETTINGS_KEY,
                            JSON.stringify(resetPayload)
                        );
                        setSettings(resetPayload);

                        Alert.alert("Reset Done", "Default settings restored.");
                    } catch (error) {
                        Alert.alert("Error", "Failed to reset settings.");
                    }
                },
            },
        ]);
    };

    useEffect(() => {
        setSettings((prev) => ({
            ...prev,
            darkModeEnabled: isDark,
        }));
    }, [isDark]);

    if (isCheckingAuth || loading || !isThemeReady) {
        return (
            <View style={[styles.loadingScreen, { backgroundColor: colors.bgScreen }]}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="settings" size={28} color="#fff" />
                </LinearGradient>
                <Text style={[styles.loadingText, { color: colors.textPrimary }]}>
                    Loading settings...
                </Text>
            </View>
        );
    }

    const activeCount = Object.values(settings).filter(Boolean).length;

    return (
        <View style={[styles.screen, { backgroundColor: colors.bgScreen }]}>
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
                            <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
                        </View>
                    </Pressable>

                    <Text style={styles.pageTitle}>Configurations</Text>
                    <Text style={styles.pageSubtitle}>
                        Manage your app preferences
                    </Text>

                    <View style={styles.statsStrip}>
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>{SETTINGS_META.length}</Text>
                            <Text style={styles.statLabel}>Settings</Text>
                        </View>
                        <View style={styles.statDiv} />
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>{activeCount}</Text>
                            <Text style={styles.statLabel}>Enabled</Text>
                        </View>
                        <View style={styles.statDiv} />
                        <View style={styles.statItem}>
                            <Text style={styles.statVal}>
                                {SETTINGS_META.length - activeCount}
                            </Text>
                            <Text style={styles.statLabel}>Disabled</Text>
                        </View>
                    </View>
                </LinearGradient>

                <View
                    style={[
                        styles.card,
                        {
                            backgroundColor: colors.surface1,
                            borderColor: colors.glassBorder,
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.cardHeader,
                            { borderBottomColor: colors.border },
                        ]}
                    >
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="options-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text
                            style={[
                                styles.cardTitle,
                                { color: colors.textPrimary },
                            ]}
                        >
                            App Preferences
                        </Text>
                    </View>

                    {SETTINGS_META.map((meta, index) => {
                        const isEnabled = !!settings[meta.key];

                        return (
                            <View
                                key={meta.key}
                                style={[
                                    styles.settingRow,
                                    { borderBottomColor: colors.border },
                                    index === SETTINGS_META.length - 1 && {
                                        borderBottomWidth: 0,
                                    },
                                ]}
                            >
                                <LinearGradient
                                    colors={
                                        isEnabled
                                            ? meta.grad
                                            : [
                                                "rgba(255,255,255,0.06)",
                                                "rgba(255,255,255,0.03)",
                                            ]
                                    }
                                    style={styles.settingIcon}
                                >
                                    <Ionicons
                                        name={meta.icon}
                                        size={18}
                                        color={isEnabled ? "#fff" : colors.textMuted}
                                    />
                                </LinearGradient>

                                <View style={styles.settingTextWrap}>
                                    <Text
                                        style={[
                                            styles.settingTitle,
                                            { color: colors.textPrimary },
                                        ]}
                                    >
                                        {meta.title}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.settingSub,
                                            { color: colors.textMuted },
                                        ]}
                                    >
                                        {meta.sub}
                                    </Text>
                                </View>

                                <View style={styles.switchWrap}>
                                    {isEnabled && <View style={styles.enabledDot} />}
                                    <Switch
                                        value={isEnabled}
                                        onValueChange={() => handleToggle(meta.key)}
                                        thumbColor="#fff"
                                        trackColor={{
                                            false: colors.surface3,
                                            true: staticColors.violet,
                                        }}
                                    />
                                </View>
                            </View>
                        );
                    })}
                </View>

                <Pressable
                    style={({ pressed }) => [
                        styles.saveBtn,
                        pressed && { opacity: 0.88 },
                    ]}
                    onPress={handleSave}
                    disabled={saving}
                >
                    <LinearGradient
                        colors={["#6C63FF", "#A855F7"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.saveBtnGrad}
                    >
                        <View style={styles.saveBtnIcon}>
                            <Ionicons
                                name={saving ? "hourglass-outline" : "save-outline"}
                                size={18}
                                color="#fff"
                            />
                        </View>
                        <Text style={styles.saveBtnText}>
                            {saving ? "Saving..." : "Save Settings"}
                        </Text>
                    </LinearGradient>
                </Pressable>

                <Pressable
                    style={({ pressed }) => [
                        styles.resetBtn,
                        pressed && { opacity: 0.75 },
                    ]}
                    onPress={handleReset}
                >
                    <Ionicons
                        name="refresh-outline"
                        size={16}
                        color="#FF6B6B"
                    />
                    <Text style={styles.resetBtnText}>Reset to Default</Text>
                </Pressable>

                <View style={styles.noteCard}>
                    <Ionicons
                        name="information-circle-outline"
                        size={16}
                        color="#0EA5E9"
                    />
                    <Text
                        style={[
                            styles.noteText,
                            { color: colors.textMuted },
                        ]}
                    >
                        Settings are saved locally on this device. The dark mode
                        toggle takes effect immediately across the entire app.
                    </Text>
                </View>
            </ScrollView>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1 },
        loadingScreen: {
            flex: 1,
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
            fontSize: 16,
            fontWeight: "600",
        },

        content: { paddingBottom: 48 },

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
        statItem: {
            flex: 1,
            alignItems: "center",
        },
        statVal: {
            color: "#fff",
            fontSize: 17,
            fontWeight: "900",
        },
        statLabel: {
            color: "rgba(255,255,255,0.55)",
            fontSize: 11,
            marginTop: 2,
        },
        statDiv: {
            width: 1,
            height: 28,
            backgroundColor: "rgba(255,255,255,0.2)",
        },

        card: {
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            ...appShadows.card,
        },
        cardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
            paddingBottom: spacing.md,
            borderBottomWidth: 1,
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
        },

        settingRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            paddingVertical: spacing.md,
            borderBottomWidth: 1,
        },
        settingIcon: {
            width: 42,
            height: 42,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
        },
        settingTextWrap: {
            flex: 1,
        },
        settingTitle: {
            fontSize: 15,
            fontWeight: "700",
        },
        settingSub: {
            fontSize: 12,
            marginTop: 3,
        },
        switchWrap: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
        },
        enabledDot: {
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: "#22C55E",
        },

        saveBtn: {
            borderRadius: radius.xl,
            overflow: "hidden",
            marginHorizontal: spacing.xl,
            marginBottom: spacing.sm,
            ...appShadows.card,
        },
        saveBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            paddingVertical: 17,
        },
        saveBtnIcon: {
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        saveBtnText: {
            color: "#fff",
            fontSize: 16,
            fontWeight: "800",
        },

        resetBtn: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 13,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderRadius: radius.xl,
            backgroundColor: "rgba(255,107,107,0.08)",
            borderWidth: 1,
            borderColor: "rgba(255,107,107,0.25)",
        },
        resetBtnText: {
            color: "#FF6B6B",
            fontSize: 14,
            fontWeight: "700",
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
            fontSize: 12,
            lineHeight: 18,
        },
    });