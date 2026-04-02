import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

function getTrendColor(trend) {
    if (trend === "up") return "#DC2626";
    if (trend === "down") return "#059669";
    return "#64748B";
}

function getTrendIcon(trend) {
    if (trend === "up") return "trending-up-outline";
    if (trend === "down") return "trending-down-outline";
    return "remove-outline";
}

export default function SummaryCard({
    title,
    value,
    subtitle,
    icon = "stats-chart-outline",
    trend = null,
    trendText = "",
    colors = ["#4F46E5", "#7C3AED"],
    style,
    valueStyle,
    titleStyle,
    subtitleStyle,
}) {
    const trendColor = getTrendColor(trend);
    const trendIcon = getTrendIcon(trend);

    return (
        <LinearGradient
            colors={colors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.card, style]}
        >
            <View style={styles.topRow}>
                <View style={styles.iconWrap}>
                    <Ionicons name={icon} size={20} color="#FFFFFF" />
                </View>

                {trend ? (
                    <View style={styles.trendWrap}>
                        <Ionicons name={trendIcon} size={14} color={trendColor} />
                        <Text style={[styles.trendText, { color: trendColor }]}>
                            {trendText}
                        </Text>
                    </View>
                ) : null}
            </View>

            <Text style={[styles.title, titleStyle]} numberOfLines={1}>
                {title}
            </Text>

            <Text style={[styles.value, valueStyle]} numberOfLines={1}>
                {value}
            </Text>

            {subtitle ? (
                <Text style={[styles.subtitle, subtitleStyle]} numberOfLines={2}>
                    {subtitle}
                </Text>
            ) : null}
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    card: {
        borderRadius: 20,
        padding: 16,
        minHeight: 130,
        justifyContent: "space-between",
        shadowColor: "#000",
        shadowOpacity: 0.12,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
    },
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 12,
    },
    iconWrap: {
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: "rgba(255,255,255,0.18)",
        alignItems: "center",
        justifyContent: "center",
    },
    trendWrap: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FFFFFF",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
    },
    trendText: {
        marginLeft: 4,
        fontSize: 11,
        fontWeight: "700",
    },
    title: {
        fontSize: 13,
        fontWeight: "600",
        color: "rgba(255,255,255,0.85)",
        marginBottom: 6,
    },
    value: {
        fontSize: 24,
        fontWeight: "800",
        color: "#FFFFFF",
    },
    subtitle: {
        marginTop: 8,
        fontSize: 12,
        color: "rgba(255,255,255,0.82)",
        lineHeight: 18,
    },
});