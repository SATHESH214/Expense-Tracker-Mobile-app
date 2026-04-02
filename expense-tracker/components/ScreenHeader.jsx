import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { spacing } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function ScreenHeader({
    title,
    subtitle,
    showBack = false,
    rightIcon,
    onRightPress,
    dark = true,
    backRoute = "/dashboard",
    rightAccessibilityLabel = "Header action",
}) {
    const { colors } = useTheme();

    const handleBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch (error) {
            console.log("ScreenHeader back navigation error:", error);
        }

        router.replace(backRoute);
    };

    const titleColor = dark ? "#fff" : colors.textPrimary;
    const subtitleColor = dark
        ? "rgba(255,255,255,0.82)"
        : colors.textMuted;
    const circleBg = dark ? "rgba(255,255,255,0.18)" : colors.surface2;
    const circleBorder = dark
        ? "rgba(255,255,255,0.30)"
        : colors.glassBorder;
    const iconColor = dark ? "#fff" : colors.textPrimary;

    return (
        <View style={styles.container}>
            <View style={styles.topRow}>
                {showBack ? (
                    <Pressable
                        onPress={handleBack}
                        style={styles.iconBtn}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Go back"
                    >
                        <View
                            style={[
                                styles.circle,
                                {
                                    backgroundColor: circleBg,
                                    borderColor: circleBorder,
                                },
                            ]}
                        >
                            <Ionicons
                                name="chevron-back"
                                size={20}
                                color={iconColor}
                            />
                        </View>
                    </Pressable>
                ) : (
                    <View style={styles.placeholder} />
                )}

                {rightIcon && typeof onRightPress === "function" ? (
                    <Pressable
                        onPress={onRightPress}
                        style={styles.iconBtn}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={rightAccessibilityLabel}
                    >
                        <View
                            style={[
                                styles.circle,
                                {
                                    backgroundColor: circleBg,
                                    borderColor: circleBorder,
                                },
                            ]}
                        >
                            <Ionicons
                                name={rightIcon}
                                size={18}
                                color={iconColor}
                            />
                        </View>
                    </Pressable>
                ) : (
                    <View style={styles.placeholder} />
                )}
            </View>

            <Text
                style={[styles.title, { color: titleColor }]}
                numberOfLines={2}
            >
                {title}
            </Text>

            {subtitle ? (
                <Text
                    style={[styles.subtitle, { color: subtitleColor }]}
                    numberOfLines={3}
                >
                    {subtitle}
                </Text>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        marginBottom: spacing.xl,
    },
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: spacing.md,
    },
    iconBtn: {
        minWidth: 44,
        minHeight: 44,
        justifyContent: "center",
        alignItems: "center",
    },
    circle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    placeholder: {
        width: 44,
        height: 44,
    },
    title: {
        fontSize: 28,
        fontWeight: "800",
        letterSpacing: -0.5,
    },
    subtitle: {
        fontSize: 14,
        marginTop: 4,
        lineHeight: 20,
    },
});