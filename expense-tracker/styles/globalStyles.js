import { StyleSheet } from "react-native";
import { colors, spacing, radius, shadows } from "./theme";

export const globalStyles = StyleSheet.create({
    // Screen container
    screen: {
        flex: 1,
        backgroundColor: colors.bgScreen,
    },
    scrollContent: {
        flexGrow: 1,
        padding: spacing.xl,
        paddingBottom: spacing.xxxl,
    },

    // Cards — premium glass effect
    card: {
        backgroundColor: colors.surface1,
        borderRadius: radius.xl,
        padding: spacing.lg,
        marginBottom: spacing.base,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        ...shadows.card,
    },
    cardLg: {
        backgroundColor: colors.surface1,
        borderRadius: radius.xxl,
        padding: spacing.xl,
        marginBottom: spacing.base,
        borderWidth: 1,
        borderColor: colors.glassBorder,
        ...shadows.card,
    },

    // Typography
    heading: {
        fontSize: 28,
        fontWeight: "800",
        color: colors.textPrimary,
        letterSpacing: -0.5,
        marginBottom: spacing.base,
    },
    subHeading: {
        fontSize: 18,
        fontWeight: "700",
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },
    bodyText: {
        fontSize: 15,
        color: colors.textSecondary,
        lineHeight: 22,
    },
    caption: {
        fontSize: 13,
        color: colors.textMuted,
    },
    muted: {
        fontSize: 12,
        color: colors.textMuted,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: colors.textMuted,
        textTransform: "uppercase",
        letterSpacing: 1.4,
        marginBottom: spacing.sm,
    },

    // Inputs
    inputWrapper: {
        marginBottom: spacing.md,
    },
    inputLabel: {
        fontSize: 12,
        fontWeight: "600",
        color: colors.textSecondary,
        marginBottom: spacing.xs,
        textTransform: "uppercase",
        letterSpacing: 0.6,
    },
    input: {
        backgroundColor: colors.surface2,
        borderWidth: 1.5,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.base,
        fontSize: 15,
        color: colors.textPrimary,
    },

    // Buttons
    buttonBase: {
        borderRadius: radius.lg,
        paddingVertical: 16,
        paddingHorizontal: spacing.xl,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
    },
    buttonPrimary: {
        backgroundColor: colors.violet,
    },
    buttonSuccess: {
        backgroundColor: colors.success,
    },
    buttonDanger: {
        backgroundColor: colors.danger,
    },
    buttonOutline: {
        backgroundColor: "transparent",
        borderWidth: 1.5,
        borderColor: colors.violet,
    },
    buttonWarning: {
        backgroundColor: colors.warning,
    },
    buttonDark: {
        backgroundColor: colors.surface2,
    },
    buttonText: {
        color: "#fff",
        fontSize: 15,
        fontWeight: "700",
        letterSpacing: 0.3,
    },
    buttonTextOutline: {
        color: colors.violet,
        fontSize: 15,
        fontWeight: "700",
    },
    buttonSm: {
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: radius.md,
    },
    buttonTextSm: {
        fontSize: 13,
        fontWeight: "600",
        color: "#fff",
    },

    // Filter pills
    filterRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: spacing.sm,
        marginBottom: spacing.base,
    },
    pill: {
        borderWidth: 1.5,
        borderColor: colors.border,
        paddingVertical: 8,
        paddingHorizontal: 18,
        borderRadius: radius.full,
        backgroundColor: colors.surface2,
    },
    pillActive: {
        backgroundColor: colors.violet,
        borderColor: colors.violet,
    },
    pillText: {
        fontSize: 13,
        fontWeight: "600",
        color: colors.textSecondary,
    },
    pillTextActive: {
        color: "#fff",
    },

    // Rows
    row: {
        flexDirection: "row",
        alignItems: "center",
    },
    rowSpaced: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },

    // Divider
    divider: {
        height: 1,
        backgroundColor: colors.border,
        marginVertical: spacing.md,
    },

    // Badge
    badge: {
        paddingVertical: 4,
        paddingHorizontal: 10,
        borderRadius: radius.full,
        alignSelf: "flex-start",
    },
    badgeText: {
        fontSize: 12,
        fontWeight: "700",
    },

    // Progress bar
    progressTrack: {
        height: 10,
        backgroundColor: colors.surface3,
        borderRadius: radius.full,
        overflow: "hidden",
        marginVertical: spacing.sm,
    },
    progressFill: {
        height: "100%",
        borderRadius: radius.full,
        backgroundColor: colors.violet,
    },
});
