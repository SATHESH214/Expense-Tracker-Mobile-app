import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import { colors as staticColors, radius, spacing, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function FilterPills({
    options = [],
    selected,
    onSelect,
    scrollEnabled = true,
    containerStyle,
    disabled = false,
}) {
    const { colors } = useTheme();

    const content = (
        <View style={[styles.row, containerStyle]}>
            {options.map((item) => {
                const active = selected === item.key;

                return (
                    <Pressable
                        key={String(item.key)}
                        style={({ pressed }) => [
                            styles.pill,
                            {
                                backgroundColor: active ? staticColors.violet : colors.surface2,
                                borderColor: active ? staticColors.violet : colors.glassBorder,
                            },
                            disabled && styles.pillDisabled,
                            pressed && !disabled && styles.pillPressed,
                            active && appShadows.glow,
                        ]}
                        onPress={() => {
                            if (disabled) return;
                            if (typeof onSelect === "function") {
                                onSelect(item.key);
                            }
                        }}
                    >
                        <Text style={[styles.text, { color: active ? "#fff" : colors.textSecondary }]}>
                            {item.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );

    if (!scrollEnabled) {
        return <View style={{ marginBottom: spacing.base }}>{content}</View>;
    }

    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            style={{ marginBottom: spacing.base }}
        >
            {content}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    scrollContent: {
        paddingRight: spacing.base,
    },
    row: {
        flexDirection: "row",
        gap: spacing.sm,
        flexWrap: "nowrap",
    },
    pill: {
        borderWidth: 1.5,
        paddingVertical: 10,
        paddingHorizontal: 20,
        borderRadius: radius.full,
    },
    pillPressed: {
        opacity: 0.82,
    },
    pillDisabled: {
        opacity: 0.55,
    },
    text: {
        fontSize: 13,
        fontWeight: "700",
    },
});
