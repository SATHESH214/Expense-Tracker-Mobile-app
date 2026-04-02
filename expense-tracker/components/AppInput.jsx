import { View, Text, TextInput, StyleSheet } from "react-native";
import { useState } from "react";
import { radius, spacing } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function AppInput({
    label,
    containerStyle,
    style,
    editable = true,
    multiline = false,
    onFocus,
    onBlur,
    ...props
}) {
    const [focused, setFocused] = useState(false);
    const { colors } = useTheme();

    const handleFocus = (e) => {
        setFocused(true);
        if (typeof onFocus === "function") onFocus(e);
    };

    const handleBlur = (e) => {
        setFocused(false);
        if (typeof onBlur === "function") onBlur(e);
    };

    return (
        <View style={[styles.wrapper, containerStyle]}>
            {label ? (
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                    {label}
                </Text>
            ) : null}
            <TextInput
                placeholderTextColor={colors.textMuted}
                {...props}
                editable={editable}
                multiline={multiline}
                style={[
                    styles.input,
                    {
                        backgroundColor: colors.surface2,
                        borderColor: focused && editable ? colors.violet : colors.glassBorder,
                        color: colors.textPrimary,
                    },
                    multiline && styles.multilineInput,
                    focused && editable && { backgroundColor: colors.surface3 },
                    !editable && styles.disabled,
                    style,
                ]}
                onFocus={handleFocus}
                onBlur={handleBlur}
                textAlignVertical={multiline ? "top" : "center"}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: { marginBottom: spacing.base },
    label: {
        fontSize: 12,
        fontWeight: "700",
        textTransform: "uppercase",
        letterSpacing: 0.8,
        marginBottom: 8,
    },
    input: {
        borderWidth: 1.5,
        borderRadius: radius.lg,
        paddingVertical: 14,
        paddingHorizontal: 16,
        fontSize: 15,
    },
    multilineInput: {
        minHeight: 96,
        paddingTop: 14,
        paddingBottom: 14,
    },
    disabled: {
        opacity: 0.65,
    },
});
