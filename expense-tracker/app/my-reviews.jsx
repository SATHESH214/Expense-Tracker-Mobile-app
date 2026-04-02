import { View, Text, StyleSheet, ScrollView, Alert, Modal, Platform, Pressable, FlatList } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState , useMemo} from "react";
import { router } from "expo-router";
import API from "../utils/api";
import useProtectedRoute from "../utils/useProtectedRoute";
import EmptyState from "../components/EmptyState";
import AppInput from "../components/AppInput";
import FilterPills from "../components/FilterPills";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const RATING_OPTIONS = [
    { key: "1", label: "1★" }, { key: "2", label: "2★" }, { key: "3", label: "3★" },
    { key: "4", label: "4★" }, { key: "5", label: "5★" },
];

export default function MyReviewsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editVisible, setEditVisible] = useState(false);
    const [editingReviewId, setEditingReviewId] = useState(null);
    const [editRating, setEditRating] = useState("5");
    const [editText, setEditText] = useState("");
    const [savingEdit, setSavingEdit] = useState(false);

    const safeGoBack = () => {
        try { if (router.canGoBack?.()) { router.back(); return; } } catch { }
        router.replace("/dashboard");
    };

    useEffect(() => { if (!isAuthenticated) return; loadReviews(); }, [isAuthenticated]);

    const loadReviews = async () => {
        try { setLoading(true); const r = await API.get("/reviews/my"); setReviews(r.data || []); }
        catch { Alert.alert("Error", "Failed to load your reviews"); }
        finally { setLoading(false); }
    };

    const openEditModal = (review) => {
        setEditingReviewId(review.id);
        setEditRating(String(review.rating));
        setEditText(review.review_text || "");
        setEditVisible(true);
    };

    const closeEditModal = () => {
        if (savingEdit) return;
        setEditVisible(false); setEditingReviewId(null); setEditRating("5"); setEditText("");
    };

    const handleUpdateReview = async () => {
        const trimmed = editText.trim();
        if (!trimmed) { Alert.alert("Error", "Please write your review."); return; }
        if (trimmed.length < 10) { Alert.alert("Error", "Review should be at least 10 characters."); return; }
        try {
            setSavingEdit(true);
            await API.put("/reviews/" + editingReviewId, { rating: Number(editRating), review_text: trimmed });
            Alert.alert("Success", "Review updated successfully.");
            closeEditModal(); loadReviews();
        } catch (error) {
            const detail = error?.response?.data?.detail;
            Alert.alert("Error", typeof detail === "string" ? detail : "Failed to update review");
        } finally { setSavingEdit(false); }
    };

    const handleDeleteReview = async (reviewId) => {
        const doDelete = async () => {
            try { await API.delete("/reviews/" + reviewId); Alert.alert("Success", "Review deleted successfully."); loadReviews(); }
            catch (error) { const d = error?.response?.data?.detail; Alert.alert("Error", typeof d === "string" ? d : "Failed to delete review"); }
        };
        if (Platform.OS === "web") { if (window.confirm("Delete your review?")) doDelete(); return; }
        Alert.alert("Delete Review", "Delete your review?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: doDelete },
        ]);
    };

    const avgRating = reviews.length > 0 ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : "—";

    const listHeader = (
        <View>
            {/* Hero */}
            <LinearGradient colors={["#6C63FF", "#A855F7", "#EC4899"]} style={styles.heroBg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Pressable onPress={safeGoBack} style={styles.backBtn}>
                    <View style={styles.backCircle}><Ionicons name="chevron-back" size={20} color={colors.textPrimary} /></View>
                </Pressable>
                <Text style={styles.pageTitle}>My Reviews</Text>
                <Text style={styles.pageSubtitle}>View, edit and delete your submitted reviews</Text>
                <View style={styles.statsStrip}>
                    <View style={styles.statItem}><Text style={styles.statVal}>{reviews.length}</Text><Text style={styles.statLabel}>Reviews</Text></View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}><Text style={styles.statVal}>{avgRating}</Text><Text style={styles.statLabel}>Avg Rating</Text></View>
                </View>
            </LinearGradient>

            {/* Refresh row */}
            <Pressable style={styles.refreshBtn} onPress={loadReviews}>
                <Ionicons name="refresh-outline" size={15} color="#6C63FF" />
                <Text style={styles.refreshBtnText}>Refresh Reviews</Text>
            </Pressable>

            {/* Result row */}
            <View style={styles.resultRow}>
                <View style={[styles.resultDot, loading && { backgroundColor: "#F59E0B" }]} />
                <Text style={styles.resultText}>{loading ? "Loading..." : reviews.length + " review(s)"}</Text>
            </View>
        </View>
    );

    const renderItem = ({ item }) => {
        const ratingColor = item.rating >= 4 ? "#22C55E" : item.rating >= 3 ? "#F59E0B" : "#FF6B6B";
        return (
            <View style={styles.card}>
                <View style={styles.cardTop}>
                    <View style={styles.cardAvatar}>
                        <Ionicons name="star" size={18} color="#6C63FF" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>Review #{item.id}</Text>
                        <Text style={styles.dateText}>{new Date(item.created_at).toLocaleString()}</Text>
                    </View>
                    <View style={[styles.ratingBadge, { backgroundColor: ratingColor + "20", borderColor: ratingColor + "40" }]}>
                        <Ionicons name="star" size={11} color={ratingColor} />
                        <Text style={[styles.ratingBadgeText, { color: ratingColor }]}>{item.rating}/5</Text>
                    </View>
                </View>

                {/* Stars */}
                <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map(s => (
                        <Ionicons key={s} name={s <= item.rating ? "star" : "star-outline"} size={16} color={s <= item.rating ? colors.warning : colors.textMuted} />
                    ))}
                </View>

                <Text style={styles.reviewText}>{item.review_text}</Text>

                <View style={styles.actionRow}>
                    <Pressable style={({ pressed }) => [styles.actionBtn, styles.actionBtnEdit, pressed && { opacity: 0.75 }]} onPress={() => openEditModal(item)}>
                        <Ionicons name="create-outline" size={14} color="#22C55E" />
                        <Text style={[styles.actionBtnText, { color: "#22C55E" }]}>Edit Review</Text>
                    </Pressable>
                    <Pressable style={({ pressed }) => [styles.actionBtn, styles.actionBtnDelete, pressed && { opacity: 0.75 }]} onPress={() => handleDeleteReview(item.id)}>
                        <Ionicons name="trash-outline" size={14} color="#FF6B6B" />
                        <Text style={[styles.actionBtnText, { color: "#FF6B6B" }]}>Delete</Text>
                    </Pressable>
                </View>
            </View>
        );
    };

    if (isCheckingAuth || loading) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient colors={["#6C63FF", "#A855F7"]} style={styles.loadingIcon}><Ionicons name="chatbubble-ellipses" size={28} color="#fff" /></LinearGradient>
                <Text style={styles.loadingText}>Loading your reviews...</Text>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            {/* Edit Modal */}
            <Modal visible={editVisible} animationType="fade" transparent onRequestClose={closeEditModal}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <View style={styles.modalHeader}>
                            <LinearGradient colors={["#6C63FF", "#A855F7"]} style={styles.modalHeaderIcon}>
                                <Ionicons name="create-outline" size={16} color="#fff" />
                            </LinearGradient>
                            <Text style={styles.modalTitle}>Edit Review</Text>
                            <Pressable onPress={closeEditModal} style={styles.modalCloseBtn}>
                                <Ionicons name="close" size={18} color={colors.textMuted} />
                            </Pressable>
                        </View>

                        <Text style={styles.modalLabel}>UPDATE RATING</Text>
                        <FilterPills options={RATING_OPTIONS} selected={editRating} onSelect={setEditRating} />

                        <AppInput
                            label="Update Review"
                            placeholder="Write your updated review..."
                            value={editText}
                            onChangeText={setEditText}
                            multiline
                            containerStyle={{ marginTop: spacing.base }}
                        />

                        <View style={styles.modalActionRow}>
                            <Pressable style={styles.modalCancelBtn} onPress={closeEditModal}>
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </Pressable>
                            <Pressable style={styles.modalSaveBtn} onPress={handleUpdateReview} disabled={savingEdit}>
                                <LinearGradient colors={["#6C63FF", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.modalSaveBtnGrad}>
                                    <Text style={styles.modalSaveText}>{savingEdit ? "Saving..." : "Save Changes"}</Text>
                                </LinearGradient>
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>

            <FlatList
                data={reviews}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <EmptyState iconName="chatbubble-ellipses-outline" title="No reviews yet" subtitle="Your submitted reviews will appear here" />
                    </View>
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
            />
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgDark },
    loadingScreen: { flex: 1, backgroundColor: colors.bgDark, justifyContent: "center", alignItems: "center", gap: 14 },
    loadingIcon: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    loadingText: { color: colors.textPrimary, fontSize: 16, fontWeight: "600" },
    listContent: { paddingBottom: 48 },
    heroBg: { paddingTop: 52, paddingBottom: 28, paddingHorizontal: spacing.xl, marginBottom: spacing.base },
    backBtn: { marginBottom: spacing.md, alignSelf: "flex-start" },
    backCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface1, borderWidth: 1, borderColor: colors.glassBorder, alignItems: "center", justifyContent: "center" },
    pageTitle: { fontSize: 28, fontWeight: "900", color: "#fff", letterSpacing: -0.5, marginBottom: 4 },
    pageSubtitle: { color: "rgba(255,255,255,0.85)", fontSize: 14, marginBottom: spacing.md },
    statsStrip: { flexDirection: "row", alignItems: "center", backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
    statItem: { flex: 1, alignItems: "center" },
    statVal: { color: "#fff", fontSize: 17, fontWeight: "900" },
    statLabel: { color: "rgba(255,255,255,0.55)", fontSize: 11, marginTop: 2 },
    statDiv: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.2)" },
    refreshBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginHorizontal: spacing.xl, marginBottom: spacing.sm, paddingVertical: 11, backgroundColor: "rgba(108,99,255,0.08)", borderRadius: radius.lg, borderWidth: 1, borderColor: "rgba(108,99,255,0.25)" },
    refreshBtnText: { color: "#6C63FF", fontSize: 13, fontWeight: "700" },
    resultRow: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.xl, marginBottom: spacing.sm },
    resultDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#22C55E" },
    resultText: { color: colors.textMuted, fontSize: 13 },
    emptyWrap: { paddingHorizontal: spacing.xl, paddingBottom: 60 },
    card: { backgroundColor: colors.surface1, borderRadius: radius.xl, padding: spacing.lg, marginBottom: spacing.md, marginHorizontal: spacing.xl, borderWidth: 1, borderColor: colors.glassBorder, ...appShadows.card },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: spacing.sm },
    cardAvatar: { width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(108,99,255,0.15)", alignItems: "center", justifyContent: "center" },
    cardTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: "800" },
    dateText: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
    ratingBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.full, borderWidth: 1 },
    ratingBadgeText: { fontSize: 12, fontWeight: "800" },
    starRow: { flexDirection: "row", alignItems: "center", gap: 3, marginBottom: spacing.sm },
    reviewText: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, marginBottom: spacing.md },
    actionRow: { flexDirection: "row", gap: spacing.sm },
    actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 9, borderRadius: radius.lg, borderWidth: 1 },
    actionBtnEdit: { backgroundColor: "rgba(34,197,94,0.08)", borderColor: "rgba(34,197,94,0.25)" },
    actionBtnDelete: { backgroundColor: "rgba(255,107,107,0.08)", borderColor: "rgba(255,107,107,0.25)" },
    actionBtnText: { fontSize: 12, fontWeight: "700" },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: spacing.xl },
    modalCard: { backgroundColor: colors.surface1, borderRadius: radius.xl, padding: spacing.xl, borderWidth: 1, borderColor: colors.glassBorder, ...appShadows.card },
    modalHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: spacing.lg },
    modalHeaderIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    modalTitle: { flex: 1, color: colors.textPrimary, fontSize: 18, fontWeight: "800" },
    modalCloseBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center" },
    modalLabel: { fontSize: 11, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: spacing.sm },
    modalActionRow: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.lg },
    modalCancelBtn: { flex: 1, paddingVertical: 12, borderRadius: radius.lg, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
    modalCancelText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
    modalSaveBtn: { flex: 1, borderRadius: radius.lg, overflow: "hidden" },
    modalSaveBtnGrad: { paddingVertical: 12, alignItems: "center" },
    modalSaveText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});