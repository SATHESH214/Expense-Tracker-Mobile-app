import { Pressable, Text, ActivityIndicator, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { colors as staticColors, spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

/**
 * AppButton
 * variant: "gradient" | "success" | "danger" | "warning" | "ghost" | "dark"
 * size: "default" | "sm"
 */
export default function AppButton({
    title,
    onPress,
    variant = "gradient",
    size = "default",
    loading = false,
    disabled = false,
    style,
    iconName,
    iconSize,
}) {
    const { colors } = useTheme();
    const isSmall = size === "sm";
    const isDisabled = disabled || loading;
    const iconPx = iconSize || (isSmall ? 15 : 18);

    const solidColors = {
        success: staticColors.success,
        danger: staticColors.danger,
        warning: staticColors.warning,
        dark: colors.surface2,         // theme-aware
        ghost: "transparent",
    };

    const textColors = {
        gradient: "#fff",
        success: "#fff",
        danger: "#fff",
        warning: "#fff",
        dark: colors.textPrimary,      // theme-aware
        ghost: colors.violet,
    };

    const currentTextColor = textColors[variant] || "#fff";

    const handlePress = () => {
        if (isDisabled) return;
        if (typeof onPress === "function") {
            onPress();
        }
    };

    const content = (
        <View style={styles.inner}>
            {loading ? (
                <ActivityIndicator size="small" color={currentTextColor} />
            ) : (
                <>
                    {iconName ? (
                        <Ionicons
                            name={iconName}
                            size={iconPx}
                            color={currentTextColor}
                            style={styles.icon}
                        />
                    ) : null}
                    <Text
                        numberOfLines={1}
                        style={[
                            styles.text,
                            isSmall && styles.textSm,
                            { color: currentTextColor },
                        ]}
                    >
                        {title}
                    </Text>
                </>
            )}
        </View>
    );

    if (variant === "gradient") {
        return (
            <Pressable
                onPress={handlePress}
                disabled={isDisabled}
                style={({ pressed }) => [
                    styles.base,
                    isSmall ? styles.sm : styles.defaultSize,
                    (pressed || isDisabled) && styles.dimmed,
                    style,
                ]}
            >
                <LinearGradient
                    colors={[staticColors.gradStart, staticColors.gradMid, staticColors.gradEnd]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[
                        styles.gradient,
                        isSmall ? styles.sm : styles.defaultSize,
                    ]}
                >
                    {content}
                </LinearGradient>
            </Pressable>
        );
    }

    if (variant === "ghost") {
        return (
            <Pressable
                onPress={handlePress}
                disabled={isDisabled}
                style={({ pressed }) => [
                    styles.base,
                    styles.ghostBorder,
                    { borderColor: colors.glassBorder },
                    isSmall ? styles.sm : styles.defaultSize,
                    (pressed || isDisabled) && styles.dimmedGhost,
                    style,
                ]}
            >
                {content}
            </Pressable>
        );
    }

    return (
        <Pressable
            onPress={handlePress}
            disabled={isDisabled}
            style={({ pressed }) => [
                styles.base,
                isSmall ? styles.sm : styles.defaultSize,
                styles.solidButton,
                { backgroundColor: solidColors[variant] || colors.surface2 },
                (pressed || isDisabled) && styles.dimmed,
                style,
            ]}
        >
            {content}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    base: {
        borderRadius: radius.lg,
        overflow: "hidden",
        marginBottom: spacing.md,
        minHeight: 48,
        justifyContent: "center",
    },
    defaultSize: {
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: radius.lg,
    },
    sm: {
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: radius.md,
        marginBottom: 0,
        minHeight: 40,
    },
    gradient: {
        alignItems: "center",
        justifyContent: "center",
    },
    solidButton: {
        alignItems: "center",
        justifyContent: "center",
    },
    ghostBorder: {
        borderWidth: 1.5,
        backgroundColor: "rgba(255,255,255,0.03)",
        alignItems: "center",
        justifyContent: "center",
    },
    inner: {
        minHeight: 20,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
    icon: {
        marginRight: spacing.sm,
    },
    text: {
        fontSize: 15,
        fontWeight: "800",
        color: "#fff",
        letterSpacing: 0.3,
        textAlign: "center",
    },
    textSm: {
        fontSize: 13,
        fontWeight: "700",
    },
    dimmed: {
        opacity: 0.7,
    },
    dimmedGhost: {
        opacity: 0.6,
    },
});