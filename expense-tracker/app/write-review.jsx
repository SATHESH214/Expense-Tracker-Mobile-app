import { View, Text, StyleSheet, Alert, ScrollView, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState , useMemo} from "react";
import { router } from "expo-router";
import API from "../utils/api";
import AppInput from "../components/AppInput";
import useProtectedRoute from "../utils/useProtectedRoute";
import { getCurrentUser } from "../utils/authService";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const RATING_OPTIONS = [
    { key: "1", label: "1", icon: "star-outline" },
    { key: "2", label: "2", icon: "star-outline" },
    { key: "3", label: "3", icon: "star-outline" },
    { key: "4", label: "4", icon: "star-outline" },
    { key: "5", label: "5", icon: "star-outline" },
];

const TIPS = [
    "Be honest about your experience",
    "Mention specific features you liked or disliked",
    "Keep it helpful for the development team",
];

export default function WriteReviewScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();
    const [rating, setRating] = useState("5");
    const [reviewText, setReviewText] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [userName, setUserName] = useState("User");
    const [loadingUser, setLoadingUser] = useState(true);

    const safeGoBack = () => {
        try { if (router.canGoBack?.()) { router.back(); return; } } catch { }
        router.replace("/dashboard");
    };

    useEffect(() => { if (!isAuthenticated) return; loadUser(); }, [isAuthenticated]);

    const loadUser = async () => {
        try { setLoadingUser(true); const u = await getCurrentUser(); setUserName(u?.name || "User"); }
        catch { setUserName("User"); }
        finally { setLoadingUser(false); }
    };

    const validateForm = () => {
        const trimmed = reviewText.trim();
        if (!rating) { Alert.alert("Error", "Please select a rating."); return false; }
        if (!trimmed) { Alert.alert("Error", "Please write your review."); return false; }
        if (trimmed.length < 10) { Alert.alert("Error", "Review should be at least 10 characters."); return false; }
        return true;
    };

    const handleSubmit = async () => {
        if (!validateForm()) return;
        try {
            setSubmitting(true);
            await API.post("/reviews/", { rating: Number(rating), review_text: reviewText.trim() });
            Alert.alert("Thank You", "Your review has been submitted successfully.");
            setReviewText(""); setRating("5");
        } catch (error) {
            const detail = error?.response?.data?.detail;
            Alert.alert("Error", typeof detail === "string" ? detail : "Failed to submit review.");
        } finally { setSubmitting(false); }
    };

    if (isCheckingAuth || loadingUser) {
        return (
            <View style={styles.loadingScreen}>
                <LinearGradient colors={["#6C63FF", "#A855F7"]} style={styles.loadingIcon}>
                    <Ionicons name="star" size={28} color="#fff" />
                </LinearGradient>
                <Text style={styles.loadingText}>Loading review page...</Text>
            </View>
        );
    }

    const ratingNum = Number(rating);
    const ratingColor = ratingNum >= 4 ? "#22C55E" : ratingNum >= 3 ? "#F59E0B" : "#FF6B6B";
    const ratingLabel = ratingNum >= 4 ? "Great!" : ratingNum >= 3 ? "Average" : "Poor";

    return (
        <View style={styles.screen}>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

                {/* Hero */}
                <LinearGradient colors={["#6C63FF", "#A855F7", "#EC4899"]} style={styles.heroBg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                    <Pressable onPress={safeGoBack} style={styles.backBtn}>
                        <View style={styles.backCircle}><Ionicons name="chevron-back" size={20} color={colors.textPrimary} /></View>
                    </Pressable>
                    <Text style={styles.pageTitle}>Write a Review</Text>
                    <Text style={styles.pageSubtitle}>Share your feedback with us</Text>

                    {/* Reviewing as strip */}
                    <View style={styles.reviewingAsStrip}>
                        <View style={styles.reviewingAvatar}>
                            <Text style={styles.reviewingAvatarText}>{(userName || "U")[0].toUpperCase()}</Text>
                        </View>
                        <View>
                            <Text style={styles.reviewingAsLabel}>Reviewing as</Text>
                            <Text style={styles.reviewingAsName}>{userName}</Text>
                        </View>
                    </View>
                </LinearGradient>

                {/* Rating section */}
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient colors={["#F59E0B", "#F97316"]} style={styles.cardHeaderIcon}>
                            <Ionicons name="star-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Select Rating</Text>
                        {rating && (
                            <View style={[styles.ratingResultBadge, { backgroundColor: ratingColor + "20", borderColor: ratingColor + "40" }]}>
                                <Text style={[styles.ratingResultText, { color: ratingColor }]}>{ratingLabel}</Text>
                            </View>
                        )}
                    </View>

                    {/* Star selector */}
                    <View style={styles.starSelector}>
                        {[1, 2, 3, 4, 5].map((s) => (
                            <Pressable
                                key={s}
                                style={({ pressed }) => [styles.starBtn, pressed && { opacity: 0.75 }]}
                                onPress={() => setRating(String(s))}
                            >
                                <Ionicons
                                    name={s <= ratingNum ? "star" : "star-outline"}
                                    size={36}
                                    color={s <= ratingNum ? colors.warning : colors.textMuted}
                                />
                            </Pressable>
                        ))}
                    </View>

                    <View style={styles.starLabels}>
                        <Text style={styles.starLabelText}>Poor</Text>
                        <Text style={[styles.starRatingNum, { color: ratingColor }]}>{rating} / 5</Text>
                        <Text style={styles.starLabelText}>Excellent</Text>
                    </View>
                </View>

                {/* Review text */}
                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient colors={["#6C63FF", "#A855F7"]} style={styles.cardHeaderIcon}>
                            <Ionicons name="create-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Your Review</Text>
                        <Text style={styles.charCount}>{reviewText.length} chars</Text>
                    </View>
                    <AppInput
                        placeholder="Write your review here... (min 10 characters)"
                        value={reviewText}
                        onChangeText={setReviewText}
                        multiline
                        containerStyle={{ marginBottom: spacing.sm }}
                    />
                    <Text style={styles.helpText}>Give honest feedback about your experience using the app.</Text>
                </View>

                {/* Tips */}
                <View style={styles.tipsCard}>
                    <View style={styles.tipsHeader}>
                        <LinearGradient colors={["#22C55E", "#2DD4BF"]} style={styles.cardHeaderIcon}>
                            <Ionicons name="bulb-outline" size={15} color="#fff" />
                        </LinearGradient>
                        <Text style={styles.cardTitle}>Writing Tips</Text>
                    </View>
                    {TIPS.map((tip, i) => (
                        <View key={i} style={styles.tipRow}>
                            <View style={styles.tipDot} />
                            <Text style={styles.tipText}>{tip}</Text>
                        </View>
                    ))}
                </View>

                {/* Submit */}
                <Pressable style={({ pressed }) => [styles.submitBtn, pressed && { opacity: 0.88 }]} onPress={handleSubmit} disabled={submitting}>
                    <LinearGradient colors={["#6C63FF", "#A855F7"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.submitBtnGrad}>
                        <View style={styles.submitBtnIcon}>
                            <Ionicons name={submitting ? "hourglass-outline" : "star-outline"} size={20} color="#fff" />
                        </View>
                        <Text style={styles.submitBtnText}>{submitting ? "Submitting..." : "Submit Review"}</Text>
                    </LinearGradient>
                </Pressable>

            </ScrollView>
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgDark },
    loadingScreen: { flex: 1, backgroundColor: colors.bgDark, justifyContent: "center", alignItems: "center", gap: 14 },
    loadingIcon: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    loadingText: { color: colors.textPrimary, fontSize: 16, fontWeight: "600" },
    content: { paddingBottom: 48 },
    heroBg: { paddingTop: 52, paddingBottom: 28, paddingHorizontal: spacing.xl, marginBottom: spacing.base },
    backBtn: { marginBottom: spacing.md, alignSelf: "flex-start" },
    backCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface1, borderWidth: 1, borderColor: colors.glassBorder, alignItems: "center", justifyContent: "center" },
    pageTitle: { fontSize: 28, fontWeight: "900", color: "#fff", letterSpacing: -0.5, marginBottom: 4 },
    pageSubtitle: { color: "rgba(255,255,255,0.85)", fontSize: 14, marginBottom: spacing.lg },
    reviewingAsStrip: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
    reviewingAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
    reviewingAvatarText: { color: "#fff", fontSize: 16, fontWeight: "900" },
    reviewingAsLabel: { color: "rgba(255,255,255,0.55)", fontSize: 11 },
    reviewingAsName: { color: "#fff", fontSize: 14, fontWeight: "700" },
    card: { backgroundColor: colors.surface1, borderRadius: radius.xl, padding: spacing.lg, marginHorizontal: spacing.xl, marginBottom: spacing.base, borderWidth: 1, borderColor: colors.glassBorder, ...appShadows.card },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: spacing.md, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
    cardHeaderIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    cardTitle: { flex: 1, fontSize: 15, fontWeight: "800", color: colors.textPrimary },
    ratingResultBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
    ratingResultText: { fontSize: 12, fontWeight: "800" },
    charCount: { color: colors.textMuted, fontSize: 12 },
    starSelector: { flexDirection: "row", justifyContent: "center", gap: spacing.md, marginBottom: spacing.sm },
    starBtn: { padding: 4 },
    starLabels: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 4 },
    starLabelText: { color: colors.textMuted, fontSize: 11 },
    starRatingNum: { fontSize: 16, fontWeight: "900" },
    helpText: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
    tipsCard: { backgroundColor: colors.surface1, borderRadius: radius.xl, padding: spacing.lg, marginHorizontal: spacing.xl, marginBottom: spacing.base, borderWidth: 1, borderColor: colors.glassBorder, ...appShadows.card },
    tipsHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: spacing.md },
    tipRow: { flexDirection: "row", alignItems: "flex-start", gap: 10, marginBottom: 8 },
    tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#22C55E", marginTop: 6 },
    tipText: { flex: 1, color: colors.textSecondary, fontSize: 13, lineHeight: 20 },
    submitBtn: { borderRadius: radius.xl, overflow: "hidden", marginHorizontal: spacing.xl, ...appShadows.card },
    submitBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, paddingVertical: 18 },
    submitBtnIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
    submitBtnText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});