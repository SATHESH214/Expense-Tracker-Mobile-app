import { View, Text, StyleSheet, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { colors as staticColors, spacing, radius } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function EmptyState({
    iconName = "documents-outline",
    title = "Nothing here yet",
    subtitle,
    actionLabel,
    onAction,
}) {
    const { colors } = useTheme();

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["rgba(108,99,255,0.18)", "rgba(168,85,247,0.08)"]}
                style={[styles.iconBg, { borderColor: colors.glassBorder }]}
            >
                <Ionicons name={iconName} size={38} color={staticColors.violet} />
            </LinearGradient>

            <Text style={[styles.title, { color: colors.textSecondary }]}>{title}</Text>

            {subtitle ? (
                <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
            ) : null}

            {actionLabel && typeof onAction === "function" ? (
                <Pressable
                    style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.8 }]}
                    onPress={onAction}
                >
                    <Text style={styles.actionText}>{actionLabel}</Text>
                </Pressable>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: spacing.xxxl,
        paddingHorizontal: spacing.lg,
    },
    iconBg: {
        width: 88,
        height: 88,
        borderRadius: 44,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: spacing.lg,
    },
    title: {
        fontSize: 18,
        fontWeight: "700",
        textAlign: "center",
        marginBottom: spacing.xs,
    },
    subtitle: {
        fontSize: 14,
        textAlign: "center",
        maxWidth: 300,
        lineHeight: 21,
    },
    actionBtn: {
        marginTop: spacing.md,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: radius.full,
        borderWidth: 1,
        borderColor: staticColors.violet,
        backgroundColor: "rgba(108,99,255,0.08)",
    },
    actionText: {
        color: staticColors.violet,
        fontSize: 13,
        fontWeight: "700",
    },
});