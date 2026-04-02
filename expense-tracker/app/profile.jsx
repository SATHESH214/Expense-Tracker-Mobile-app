import {
    View,
    Text,
    StyleSheet,
    Alert,
    ScrollView,
    Pressable,
    Platform,
    Modal,
} from "react-native";
import { useEffect, useState, useMemo, useCallback } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Image } from "react-native";
import * as ImagePicker from "expo-image-picker";

import useProtectedRoute from "../utils/useProtectedRoute";
import { getCurrentUser, uploadAvatar } from "../utils/authService";
import { clearAuthStorage } from "../utils/storage";
import FloatingBottomNav from "../components/FloatingBottomNav";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { API_BASE_URL } from "../utils/api";

const QUICK_ACTIONS = [
    {
        icon: "calendar-outline",
        grad: ["#F59E0B", "#F97316"],
        label: "Calendar",
        route: "/calendar",
    },
    {
        icon: "receipt-outline",
        grad: ["#6C63FF", "#A855F7"],
        label: "Expense History",
        route: "/expense-history",
    },
    {
        icon: "bar-chart-outline",
        grad: ["#22C55E", "#2DD4BF"],
        label: "Analytics",
        route: "/analytics",
    },
    {
        icon: "document-text-outline",
        grad: ["#EC4899", "#F43F5E"],
        label: "Reports",
        route: "/reports",
    },
];

function buildAvatarUrl(profilePhotoUrl) {
    const safePath = String(profilePhotoUrl || "").trim();
    if (!safePath) return null;

    if (safePath.startsWith("http://") || safePath.startsWith("https://")) {
        return safePath;
    }

    return `${API_BASE_URL}${safePath}`;
}

export default function ProfileScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [user, setUser] = useState(null);
    const [loadingProfile, setLoadingProfile] = useState(true);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [showPreview, setShowPreview] = useState(false);

    const loadProfile = useCallback(async () => {
        try {
            setLoadingProfile(true);
            const profile = await getCurrentUser();
            setUser(profile || null);
        } catch (error) {
            console.log("Load profile error:", error?.response?.data || error?.message || error);
            Alert.alert("Error", "Failed to load profile");
            setUser(null);
        } finally {
            setLoadingProfile(false);
        }
    }, []);

    useEffect(() => {
        if (!isAuthenticated) return;
        loadProfile();
    }, [isAuthenticated, loadProfile]);

    const safeGoBack = () => {
        try {
            if (router.canGoBack && router.canGoBack()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/dashboard");
    };

    const handleLogout = async () => {
        Alert.alert("Logout", "Are you sure you want to logout?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Logout",
                style: "destructive",
                onPress: async () => {
                    try {
                        await clearAuthStorage();
                        router.replace("/login");
                    } catch (error) {
                        Alert.alert("Error", "Failed to logout");
                    }
                },
            },
        ]);
    };

    const handlePickImage = async () => {
        try {
            const { status } =
                await ImagePicker.requestMediaLibraryPermissionsAsync();

            if (status !== "granted") {
                Alert.alert(
                    "Permission Required",
                    "Media library permission is needed to upload a profile photo."
                );
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ["images"],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.8,
            });

            if (!result.canceled && result.assets?.length > 0) {
                await handleUploadAvatar(result.assets[0]);
            }
        } catch (error) {
            console.log("Pick image error:", error);
            Alert.alert("Error", "Failed to pick image");
        }
    };

    const handleUploadAvatar = async (imageAsset) => {
        try {
            setUploadingAvatar(true);

            const formData = new FormData();

            formData.append("file", {
                uri: imageAsset.uri,
                name: imageAsset.fileName || `avatar_${Date.now()}.jpg`,
                type: imageAsset.mimeType || "image/jpeg",
            });

            await uploadAvatar(formData);
            await loadProfile();

            Alert.alert("Success", "Profile photo updated successfully!");
        } catch (error) {
            console.log("Upload avatar error:", error);
            Alert.alert(
                "Error",
                error?.userMessage || "Failed to upload avatar"
            );
        } finally {
            setUploadingAvatar(false);
        }
    };

    if (isCheckingAuth || loadingProfile) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="person" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading profile...</Text>
            </View>
        );
    }

    const initials = (user?.name || "U")
        .split(" ")
        .map((word) => word[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

    const isAdmin = user?.role === "admin";
    const avatarUrl = buildAvatarUrl(user?.profile_photo_url);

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

                    <Text style={styles.pageTitle}>Profile</Text>
                    <Text style={styles.pageSubtitle}>
                        View your account information
                    </Text>

                    <View style={styles.heroCenter}>
                        <View style={styles.avatarContainer}>
                            <Pressable
                                onPress={() => avatarUrl && setShowPreview(true)}
                                style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}
                            >
                                <View style={styles.avatarCircle}>
                                    {avatarUrl ? (
                                        <Image
                                            source={{ uri: avatarUrl }}
                                            style={styles.avatarImage}
                                        />
                                    ) : (
                                        <Text style={styles.avatarInitials}>
                                            {initials}
                                        </Text>
                                    )}
                                </View>
                            </Pressable>

                            <Pressable
                                style={({ pressed }) => [
                                    styles.addPhotoBtn,
                                    pressed && { transform: [{ scale: 0.92 }] },
                                ]}
                                onPress={handlePickImage}
                                disabled={uploadingAvatar}
                            >
                                <LinearGradient
                                    colors={["#6C63FF", "#A855F7"]}
                                    style={styles.addPhotoGrad}
                                >
                                    <Ionicons
                                        name={uploadingAvatar ? "hourglass-outline" : "add"}
                                        size={18}
                                        color="#fff"
                                    />
                                </LinearGradient>
                            </Pressable>
                        </View>

                        <Text style={styles.heroName}>{user?.name || "User"}</Text>
                        <Text style={styles.heroEmail}>{user?.email || "—"}</Text>

                        <View style={[styles.roleBadge, isAdmin && styles.roleBadgeAdmin]}>
                            <Ionicons
                                name={
                                    isAdmin
                                        ? "shield-checkmark-outline"
                                        : "person-outline"
                                }
                                size={11}
                                color={isAdmin ? "#FCD34D" : "rgba(255,255,255,0.9)"}
                            />
                            <Text
                                style={[
                                    styles.roleBadgeText,
                                    isAdmin && { color: "#FCD34D" },
                                ]}
                            >
                                {String(user?.role || "user").toUpperCase()}
                            </Text>
                        </View>
                    </View>
                </LinearGradient>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="person-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Account Details</Text>

                        <Pressable style={styles.refreshPill} onPress={loadProfile}>
                            <Ionicons
                                name="refresh-outline"
                                size={13}
                                color="#6C63FF"
                            />
                            <Text style={styles.refreshPillText}>Refresh</Text>
                        </Pressable>
                    </View>

                    {[
                        {
                            icon: "person-outline",
                            label: "Full Name",
                            value: user?.name || "—",
                        },
                        {
                            icon: "mail-outline",
                            label: "Email Address",
                            value: user?.email || "—",
                        },
                        {
                            icon: "shield-checkmark-outline",
                            label: "Role",
                            value: user?.role || "user",
                            accent: isAdmin ? "#F59E0B" : undefined,
                        },
                    ].map((row, index, array) => (
                        <View
                            key={index}
                            style={[
                                styles.infoRow,
                                index < array.length - 1 && {
                                    borderBottomWidth: 1,
                                    borderBottomColor: colors.border,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.infoIconWrap,
                                    row.accent && {
                                        backgroundColor: `${row.accent}18`,
                                        borderColor: `${row.accent}35`,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={row.icon}
                                    size={17}
                                    color={row.accent || "#6C63FF"}
                                />
                            </View>

                            <View style={styles.infoTextWrap}>
                                <Text style={styles.infoLabel}>{row.label}</Text>
                                <Text
                                    style={[
                                        styles.infoValue,
                                        row.accent && { color: row.accent },
                                    ]}
                                >
                                    {row.value}
                                </Text>
                            </View>
                        </View>
                    ))}
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient
                            colors={["#F59E0B", "#F97316"]}
                            style={styles.cardHeaderIcon}
                        >
                            <Ionicons name="flash-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Quick Actions</Text>
                    </View>

                    <View style={styles.quickGrid}>
                        {QUICK_ACTIONS.map((item) => (
                            <Pressable
                                key={item.route}
                                style={({ pressed }) => [
                                    styles.quickTile,
                                    pressed && { opacity: 0.8 },
                                ]}
                                onPress={() => router.push(item.route)}
                            >
                                <LinearGradient
                                    colors={item.grad}
                                    style={styles.quickTileIcon}
                                >
                                    <Ionicons name={item.icon} size={20} color="#fff" />
                                </LinearGradient>
                                <Text style={styles.quickTileLabel}>{item.label}</Text>
                                <Ionicons
                                    name="chevron-forward"
                                    size={12}
                                    color={colors.textMuted}
                                />
                            </Pressable>
                        ))}
                    </View>
                </View>

                <Pressable
                    style={({ pressed }) => [
                        styles.logoutBtn,
                        pressed && { opacity: 0.85 },
                    ]}
                    onPress={handleLogout}
                >
                    <LinearGradient
                        colors={["#FF4757", "#FF6B81"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.logoutGrad}
                    >
                        <View style={styles.logoutIconWrap}>
                            <Ionicons
                                name="log-out-outline"
                                size={20}
                                color="#fff"
                            />
                        </View>
                        <Text style={styles.logoutText}>Logout</Text>
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color="rgba(255,255,255,0.7)"
                            style={{ marginLeft: "auto" }}
                        />
                    </LinearGradient>
                </Pressable>
            </ScrollView>

            <FloatingBottomNav activeTab="account" />

            <Modal
                visible={showPreview}
                transparent
                animationType="fade"
                onRequestClose={() => setShowPreview(false)}
            >
                <View style={styles.previewContainer}>
                    <Pressable
                        style={styles.previewOverlay}
                        onPress={() => setShowPreview(false)}
                    />
                    <View style={styles.previewContent}>
                        {avatarUrl ? (
                            <Image
                                source={{ uri: avatarUrl }}
                                style={styles.previewImage}
                                resizeMode="contain"
                            />
                        ) : null}

                        <Pressable
                            style={styles.previewCloseBtn}
                            onPress={() => setShowPreview(false)}
                        >
                            <Ionicons name="close" size={28} color="#fff" />
                        </Pressable>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },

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

        content: { paddingBottom: 150 },

        heroBg: {
            paddingTop: 52,
            paddingBottom: 32,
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
            marginBottom: spacing.xl,
        },

        heroCenter: { alignItems: "center" },
        avatarContainer: {
            position: "relative",
            marginBottom: spacing.md,
        },
        avatarCircle: {
            width: 92,
            height: 92,
            borderRadius: 46,
            backgroundColor: "rgba(255,255,255,0.18)",
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.4)",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
        },
        avatarImage: {
            width: "100%",
            height: "100%",
        },
        avatarInitials: {
            fontSize: 32,
            fontWeight: "900",
            color: "#fff",
        },
        addPhotoBtn: {
            position: "absolute",
            bottom: 0,
            right: 0,
            width: 32,
            height: 32,
            borderRadius: 16,
            backgroundColor: "#fff",
            padding: 2,
            ...appShadows.sm,
        },
        addPhotoGrad: {
            width: "100%",
            height: "100%",
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },
        heroName: {
            color: "#fff",
            fontSize: 22,
            fontWeight: "800",
            textTransform: "capitalize",
        },
        heroEmail: {
            color: "rgba(255,255,255,0.75)",
            fontSize: 14,
            marginTop: 4,
            marginBottom: spacing.md,
        },

        roleBadge: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 14,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: "rgba(255,255,255,0.15)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.25)",
        },
        roleBadgeAdmin: {
            backgroundColor: "rgba(245,158,11,0.2)",
            borderColor: "rgba(245,158,11,0.4)",
        },
        roleBadgeText: {
            color: "rgba(255,255,255,0.9)",
            fontSize: 11,
            fontWeight: "800",
            letterSpacing: 0.8,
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
            flex: 1,
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        refreshPill: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: "rgba(108,99,255,0.1)",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderWidth: 1,
            borderColor: "rgba(108,99,255,0.25)",
        },
        refreshPillText: {
            color: "#6C63FF",
            fontSize: 11,
            fontWeight: "700",
        },

        infoRow: {
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 13,
            gap: 12,
        },
        infoIconWrap: {
            width: 38,
            height: 38,
            borderRadius: 11,
            backgroundColor: "rgba(108,99,255,0.1)",
            borderWidth: 1,
            borderColor: "rgba(108,99,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        infoTextWrap: { flex: 1 },
        infoLabel: {
            color: colors.textMuted,
            fontSize: 11,
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginBottom: 3,
        },
        infoValue: {
            color: colors.textPrimary,
            fontSize: 15,
            fontWeight: "700",
        },

        quickGrid: { gap: spacing.sm },
        quickTile: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.border,
        },
        quickTileIcon: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
        },
        quickTileLabel: {
            flex: 1,
            fontSize: 14,
            fontWeight: "700",
            color: colors.textPrimary,
        },

        logoutBtn: {
            borderRadius: radius.xl,
            overflow: "hidden",
            marginHorizontal: spacing.xl,
            ...appShadows.card,
        },
        logoutGrad: {
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            gap: 14,
        },
        logoutIconWrap: {
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        logoutText: {
            color: "#fff",
            fontSize: 15,
            fontWeight: "800",
        },

        previewContainer: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.9)",
            justifyContent: "center",
            alignItems: "center",
        },
        previewOverlay: {
            ...StyleSheet.absoluteFillObject,
        },
        previewContent: {
            width: "90%",
            height: "70%",
            justifyContent: "center",
            alignItems: "center",
        },
        previewImage: {
            width: "100%",
            height: "100%",
            borderRadius: radius.lg,
        },
        previewCloseBtn: {
            position: "absolute",
            top: -50,
            right: 0,
            padding: 10,
        },
    });