import { View, Text, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import {
    colors as staticColors,
    radius,
    spacing,
} from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function StatCard({
    label,
    value,
    subValue,
    iconName,
    gradColors,
    style,
}) {
    const { colors } = useTheme();
    const grad =
        Array.isArray(gradColors) && gradColors.length >= 2
            ? gradColors
            : [staticColors.gradStart, staticColors.gradEnd];

    const styles = createStyles(colors);

    return (
        <View style={[styles.card, style]}>
            <LinearGradient
                colors={[grad[0], "transparent"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.topAccent}
            />

            {iconName ? (
                <LinearGradient
                    colors={grad}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.iconBg}
                >
                    <Ionicons name={iconName} size={15} color="#fff" />
                </LinearGradient>
            ) : null}

            <Text
                style={styles.label}
                numberOfLines={1}
                ellipsizeMode="tail"
            >
                {label}
            </Text>

            <View style={styles.valueRow}>
                <Text
                    style={styles.value}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                >
                    {value}
                </Text>

                {subValue ? (
                    <Text
                        style={styles.subValue}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {subValue}
                    </Text>
                ) : null}
            </View>
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        card: {
            borderRadius: radius.xl,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            backgroundColor: colors.surface1,
            overflow: "hidden",
            position: "relative",
            minWidth: 130,
            justifyContent: "space-between",
            shadowColor: "#6C63FF",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.1,
            shadowRadius: 6,
            elevation: 3,
        },
        topAccent: {
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 3,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
        },
        iconBg: {
            width: 30,
            height: 30,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: spacing.xs,
        },
        label: {
            fontSize: 9,
            fontWeight: "700",
            textTransform: "uppercase",
            letterSpacing: 0.5,
            marginBottom: 3,
            color: colors.textMuted,
        },
        valueRow: {
            flexDirection: "column",
            gap: 2,
        },
        value: {
            fontSize: 15,
            fontWeight: "800",
            letterSpacing: -0.5,
            color: colors.textPrimary,
        },
        subValue: {
            fontSize: 11,
            fontWeight: "500",
            opacity: 0.8,
            color: colors.textMuted,
        },
    });