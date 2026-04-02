import {
    View,
    Text,
    StyleSheet,
    Alert,
    Platform,
    Linking,
    Pressable,
    FlatList,
} from "react-native";
import { useEffect, useState, useMemo, useCallback } from "react";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import useProtectedRoute from "../utils/useProtectedRoute";
import {
    getAdminReviews,
    deleteAdminReview,
    getAdminReviewsExportUrl,
} from "../utils/adminService";
import { getToken } from "../utils/storage";
import FilterPills from "../components/FilterPills";
import EmptyState from "../components/EmptyState";
import AppInput from "../components/AppInput";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const RATING_OPTIONS = [
    { key: "all", label: "All" },
    { key: "1", label: "1★" },
    { key: "2", label: "2★" },
    { key: "3", label: "3★" },
    { key: "4", label: "4★" },
    { key: "5", label: "5★" },
];

export default function AdminReviewsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedRating, setSelectedRating] = useState("all");
    const [userId, setUserId] = useState("");
    const [searchText, setSearchText] = useState("");
    const [exportingType, setExportingType] = useState(null);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/admin-dashboard");
    };

    const currentFilters = useMemo(
        () => ({
            rating: selectedRating !== "all" ? Number(selectedRating) : undefined,
            user_id: String(userId || "").trim() || undefined,
            search: String(searchText || "").trim() || undefined,
            limit: 100,
        }),
        [selectedRating, userId, searchText]
    );

    const loadReviews = useCallback(
        async (showSpinner = true) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                } else {
                    setRefreshing(true);
                }

                const data = await getAdminReviews(currentFilters);
                setReviews(Array.isArray(data) ? data : []);
            } catch (error) {
                console.log("Load reviews error:", error?.response?.data || error?.message || error);
                Alert.alert("Error", "Failed to load reviews");
                setReviews([]);
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [currentFilters]
    );

    useEffect(() => {
        if (!isAuthenticated) return;
        loadReviews(true);
    }, [isAuthenticated, loadReviews]);

    const clearFilters = () => {
        setSelectedRating("all");
        setUserId("");
        setSearchText("");
    };

    const handleDeleteReview = async (reviewId) => {
        if (Platform.OS === "web") {
            if (!window.confirm("Delete this review?")) return;

            try {
                await deleteAdminReview(String(reviewId));
                Alert.alert("Success", "Review deleted");
                await loadReviews(false);
            } catch (error) {
                Alert.alert("Error", "Failed to delete review");
            }
            return;
        }

        Alert.alert("Delete Review", "Delete this review?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await deleteAdminReview(String(reviewId));
                        Alert.alert("Success", "Review deleted");
                        await loadReviews(false);
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete review");
                    }
                },
            },
        ]);
    };

    const sanitizeFilePart = (value) =>
        String(value || "").replace(/[^a-zA-Z0-9_-]/g, "_");

    const buildFileName = (type) => {
        const parts = ["admin_reviews"];

        if (currentFilters.rating) {
            parts.push(`rating_${currentFilters.rating}`);
        }

        if (currentFilters.user_id) {
            parts.push(`user_${sanitizeFilePart(currentFilters.user_id)}`);
        }

        if (currentFilters.search) {
            parts.push(`search_${sanitizeFilePart(currentFilters.search)}`);
        }

        parts.push(new Date().toISOString().replace(/[:.]/g, "-"));

        return `${parts.join("_")}.${type}`;
    };

    const handleExport = async (type) => {
        try {
            setExportingType(type);

            const token = await getToken();
            const url = getAdminReviewsExportUrl(type, currentFilters);

            if (!token) {
                Alert.alert("Error", "Login token not found");
                return;
            }

            if (Platform.OS === "web") {
                window.open(url, "_blank");
                return;
            }

            const baseDir = FileSystem.documentDirectory;
            if (!baseDir) {
                Alert.alert("Error", "Device storage directory not available");
                return;
            }

            const fileUri = `${baseDir}${buildFileName(type)}`;
            const result = await FileSystem.downloadAsync(url, fileUri, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const mimeType = type === "csv" ? "text/csv" : "application/pdf";
            const sharingAvailable = await Sharing.isAvailableAsync();

            if (sharingAvailable) {
                await Sharing.shareAsync(result.uri, {
                    mimeType,
                    dialogTitle: `Share ${type.toUpperCase()} export`,
                    UTI:
                        type === "csv"
                            ? "public.comma-separated-values-text"
                            : ".pdf",
                });
            } else {
                await Linking.openURL(result.uri);
            }

            Alert.alert(
                "Export Complete",
                `${type.toUpperCase()} file downloaded successfully.`
            );
        } catch (error) {
            Alert.alert("Error", `Failed to export ${type.toUpperCase()}`);
        } finally {
            setExportingType(null);
        }
    };

    const avgRating = useMemo(() => {
        if (reviews.length === 0) return "—";
        return (
            reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) /
            reviews.length
        ).toFixed(1);
    }, [reviews]);

    const fiveStarCount = useMemo(
        () => reviews.filter((review) => Number(review.rating) === 5).length,
        [reviews]
    );

    const listHeader = (
        <View>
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

                <Text style={styles.pageTitle}>Admin Reviews</Text>
                <Text style={styles.pageSubtitle}>
                    View, manage and export submitted reviews
                </Text>

                <View style={styles.statsStrip}>
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{reviews.length}</Text>
                        <Text style={styles.statLabel}>Total</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{avgRating}</Text>
                        <Text style={styles.statLabel}>Avg Rating</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{fiveStarCount}</Text>
                        <Text style={styles.statLabel}>5 Stars</Text>
                    </View>
                </View>
            </LinearGradient>

            <View style={styles.filtersCard}>
                <View style={styles.cardHeader}>
                    <LinearGradient
                        colors={["#F59E0B", "#F97316"]}
                        style={styles.cardHeaderIcon}
                    >
                        <Ionicons name="options-outline" size={15} color="#fff" />
                    </LinearGradient>
                    <Text style={styles.cardTitle}>Filters</Text>
                </View>

                <AppInput
                    label="Search by Name or Email"
                    placeholder="Enter user name or email"
                    value={searchText}
                    onChangeText={setSearchText}
                />

                <Text style={styles.fieldLabel}>RATING</Text>
                <FilterPills
                    options={RATING_OPTIONS}
                    selected={selectedRating}
                    onSelect={setSelectedRating}
                />

                <AppInput
                    label="Filter by User ID"
                    placeholder="Enter Mongo user ID"
                    value={userId}
                    onChangeText={setUserId}
                    containerStyle={{ marginTop: spacing.sm }}
                    autoCapitalize="none"
                    autoCorrect={false}
                />

                <View style={styles.filterActions}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.applyBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => loadReviews(false)}
                    >
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.applyBtnGrad}
                        >
                            <Ionicons name="checkmark-outline" size={15} color="#fff" />
                            <Text style={styles.applyBtnText}>Apply</Text>
                        </LinearGradient>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.clearBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={clearFilters}
                    >
                        <Ionicons
                            name="refresh-outline"
                            size={15}
                            color={colors.textMuted}
                        />
                        <Text style={styles.clearBtnText}>Clear</Text>
                    </Pressable>
                </View>
            </View>

            <View style={styles.exportRow}>
                <Pressable
                    style={styles.exportBtn}
                    onPress={() => handleExport("csv")}
                    disabled={!!exportingType}
                >
                    <LinearGradient
                        colors={
                            exportingType
                                ? ["#555", "#444"]
                                : ["#22C55E", "#2DD4BF"]
                        }
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.exportBtnGrad}
                    >
                        <Ionicons name="download-outline" size={15} color="#fff" />
                        <Text style={styles.exportBtnText}>
                            {exportingType === "csv" ? "Exporting..." : "Export CSV"}
                        </Text>
                    </LinearGradient>
                </Pressable>

                <Pressable
                    style={styles.exportBtn}
                    onPress={() => handleExport("pdf")}
                    disabled={!!exportingType}
                >
                    <LinearGradient
                        colors={
                            exportingType
                                ? ["#555", "#444"]
                                : ["#F43F5E", "#EC4899"]
                        }
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.exportBtnGrad}
                    >
                        <Ionicons
                            name="document-text-outline"
                            size={15}
                            color="#fff"
                        />
                        <Text style={styles.exportBtnText}>
                            {exportingType === "pdf" ? "Exporting..." : "Export PDF"}
                        </Text>
                    </LinearGradient>
                </Pressable>
            </View>

            <View style={styles.resultRow}>
                <View
                    style={[
                        styles.resultDot,
                        loading && { backgroundColor: "#F59E0B" },
                    ]}
                />
                <Text style={styles.resultText}>
                    {loading
                        ? "Loading reviews..."
                        : `${reviews.length} review(s) found`}
                </Text>
            </View>
        </View>
    );

    const renderItem = ({ item }) => {
        const ratingColor =
            item.rating >= 4
                ? "#22C55E"
                : item.rating >= 3
                    ? "#F59E0B"
                    : "#FF6B6B";

        return (
            <View style={styles.card}>
                <View style={styles.reviewCardTop}>
                    <View style={styles.reviewAvatar}>
                        <Text style={styles.reviewAvatarText}>
                            {(item.user_name || "U")[0].toUpperCase()}
                        </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                        <Text style={styles.userName}>{item.user_name}</Text>
                        <Text style={styles.userEmail}>{item.user_email}</Text>
                    </View>

                    <View
                        style={[
                            styles.ratingBadge,
                            {
                                backgroundColor: `${ratingColor}20`,
                                borderColor: `${ratingColor}40`,
                            },
                        ]}
                    >
                        <Ionicons name="star" size={11} color={ratingColor} />
                        <Text
                            style={[
                                styles.ratingBadgeText,
                                { color: ratingColor },
                            ]}
                        >
                            {item.rating}/5
                        </Text>
                    </View>
                </View>

                <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                        <Ionicons
                            key={star}
                            name={star <= item.rating ? "star" : "star-outline"}
                            size={15}
                            color={
                                star <= item.rating
                                    ? colors.warning
                                    : colors.textMuted
                            }
                        />
                    ))}
                </View>

                <Text style={styles.reviewText}>{item.review_text}</Text>

                <View style={styles.reviewMeta}>
                    <View style={styles.infoChip}>
                        <Ionicons
                            name="person-outline"
                            size={11}
                            color={colors.textMuted}
                        />
                        <Text style={styles.infoChipText}>ID: {item.user_id}</Text>
                    </View>
                    <View style={styles.infoChip}>
                        <Ionicons
                            name="time-outline"
                            size={11}
                            color={colors.textMuted}
                        />
                        <Text style={styles.infoChipText}>
                            {new Date(item.created_at).toLocaleDateString()}
                        </Text>
                    </View>
                </View>

                <Pressable
                    style={({ pressed }) => [
                        styles.deleteBtn,
                        pressed && { opacity: 0.75 },
                    ]}
                    onPress={() => handleDeleteReview(String(item.id))}
                >
                    <Ionicons name="trash-outline" size={14} color="#FF6B6B" />
                    <Text style={styles.deleteBtnText}>Delete Review</Text>
                </Pressable>
            </View>
        );
    };

    if (isCheckingAuth) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient
                    colors={["#6C63FF", "#A855F7"]}
                    style={styles.loadingIcon}
                >
                    <Ionicons name="chatbubble-ellipses" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Checking login...</Text>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <FlatList
                data={reviews}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    !loading && (
                        <View style={styles.emptyWrap}>
                            <EmptyState
                                iconName="chatbubble-ellipses-outline"
                                title="No reviews found"
                                subtitle="Try changing filters or ask users to submit reviews"
                            />
                        </View>
                    )
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshing={refreshing}
                onRefresh={() => loadReviews(false)}
            />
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

        listContent: { paddingBottom: 48 },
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
        statItem: { flex: 1, alignItems: "center" },
        statVal: { color: "#fff", fontSize: 17, fontWeight: "900" },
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

        filtersCard: {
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
        fieldLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 1.2,
            marginBottom: spacing.sm,
            marginTop: spacing.xs,
        },

        filterActions: {
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.md,
        },
        applyBtn: {
            flex: 1,
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        applyBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
        },
        applyBtnText: {
            color: "#fff",
            fontSize: 14,
            fontWeight: "700",
        },
        clearBtn: {
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
        },
        clearBtnText: {
            color: colors.textMuted,
            fontSize: 14,
            fontWeight: "600",
        },

        exportRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.sm,
        },
        exportBtn: {
            flex: 1,
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        exportBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
        },
        exportBtnText: {
            color: "#fff",
            fontSize: 13,
            fontWeight: "700",
        },

        resultRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.sm,
        },
        resultDot: {
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: "#22C55E",
        },
        resultText: {
            color: colors.textMuted,
            fontSize: 13,
        },

        emptyWrap: {
            paddingHorizontal: spacing.xl,
            paddingBottom: 60,
        },

        card: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.md,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        reviewCardTop: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: spacing.sm,
        },
        reviewAvatar: {
            width: 44,
            height: 44,
            borderRadius: 13,
            backgroundColor: "rgba(108,99,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
        },
        reviewAvatarText: {
            fontSize: 18,
            fontWeight: "900",
            color: "#6C63FF",
        },
        userName: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        userEmail: {
            fontSize: 12,
            color: colors.textMuted,
            marginTop: 2,
        },

        ratingBadge: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: radius.full,
            borderWidth: 1,
        },
        ratingBadgeText: {
            fontSize: 12,
            fontWeight: "800",
        },

        starRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 2,
            marginBottom: spacing.sm,
        },
        reviewText: {
            color: colors.textSecondary,
            fontSize: 14,
            lineHeight: 22,
            marginBottom: spacing.sm,
        },

        reviewMeta: {
            flexDirection: "row",
            gap: spacing.sm,
            marginBottom: spacing.md,
            flexWrap: "wrap",
        },
        infoChip: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: colors.surface2,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderWidth: 1,
            borderColor: colors.border,
        },
        infoChipText: {
            color: colors.textMuted,
            fontSize: 11,
            fontWeight: "600",
        },

        deleteBtn: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            paddingVertical: 9,
            borderRadius: radius.lg,
            backgroundColor: "rgba(255,107,107,0.08)",
            borderWidth: 1,
            borderColor: "rgba(255,107,107,0.25)",
        },
        deleteBtnText: {
            color: "#FF6B6B",
            fontSize: 13,
            fontWeight: "700",
        },
    });