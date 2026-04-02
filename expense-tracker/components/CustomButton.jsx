import React from "react";
import {
    Pressable,
    Text,
    ActivityIndicator,
    StyleSheet,
    View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const VARIANT_STYLES = {
    primary: {
        gradient: ["#4F46E5", "#7C3AED"],
        borderColor: "transparent",
        backgroundColor: null,
        textColor: "#FFFFFF",
    },
    secondary: {
        gradient: ["#0F172A", "#334155"],
        borderColor: "transparent",
        backgroundColor: null,
        textColor: "#FFFFFF",
    },
    danger: {
        gradient: ["#DC2626", "#EF4444"],
        borderColor: "transparent",
        backgroundColor: null,
        textColor: "#FFFFFF",
    },
    outline: {
        gradient: null,
        borderColor: "#CBD5E1",
        backgroundColor: "#FFFFFF",
        textColor: "#0F172A",
    },
    ghost: {
        gradient: null,
        borderColor: "transparent",
        backgroundColor: "transparent",
        textColor: "#4F46E5",
    },
};

const SIZE_STYLES = {
    sm: {
        minHeight: 40,
        paddingHorizontal: 14,
        paddingVertical: 10,
        fontSize: 14,
        borderRadius: 12,
    },
    md: {
        minHeight: 48,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 15,
        borderRadius: 14,
    },
    lg: {
        minHeight: 56,
        paddingHorizontal: 20,
        paddingVertical: 14,
        fontSize: 16,
        borderRadius: 16,
    },
};

export default function CustomButton({
    title,
    onPress,
    variant = "primary",
    size = "md",
    loading = false,
    disabled = false,
    fullWidth = true,
    leftIcon = null,
    rightIcon = null,
    style,
    textStyle,
    contentStyle,
    ...props
}) {
    const isDisabled = disabled || loading;
    const variantStyle = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
    const sizeStyle = SIZE_STYLES[size] || SIZE_STYLES.md;

    const buttonContent = (
        <View
            style={[
                styles.content,
                {
                    minHeight: sizeStyle.minHeight,
                    paddingHorizontal: sizeStyle.paddingHorizontal,
                    paddingVertical: sizeStyle.paddingVertical,
                },
                fullWidth && styles.fullWidth,
                contentStyle,
            ]}
        >
            <View style={styles.sideIcon}>
                {!loading && leftIcon ? leftIcon : null}
            </View>

            <View style={styles.labelWrap}>
                {loading ? (
                    <ActivityIndicator
                        size="small"
                        color={variantStyle.textColor}
                    />
                ) : (
                    <Text
                        style={[
                            styles.label,
                            {
                                color: variantStyle.textColor,
                                fontSize: sizeStyle.fontSize,
                            },
                            textStyle,
                        ]}
                        numberOfLines={1}
                    >
                        {title}
                    </Text>
                )}
            </View>

            <View style={styles.sideIcon}>
                {!loading && rightIcon ? rightIcon : null}
            </View>
        </View>
    );

    return (
        <Pressable
            onPress={onPress}
            disabled={isDisabled}
            style={({ pressed }) => [
                styles.pressable,
                fullWidth && styles.fullWidth,
                {
                    opacity: isDisabled ? 0.6 : pressed ? 0.9 : 1,
                },
                style,
            ]}
            {...props}
        >
            {variantStyle.gradient ? (
                <LinearGradient
                    colors={variantStyle.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                        styles.buttonBase,
                        {
                            borderRadius: sizeStyle.borderRadius,
                            borderColor: variantStyle.borderColor,
                        },
                        fullWidth && styles.fullWidth,
                    ]}
                >
                    {buttonContent}
                </LinearGradient>
            ) : (
                <View
                    style={[
                        styles.buttonBase,
                        {
                            backgroundColor: variantStyle.backgroundColor,
                            borderColor: variantStyle.borderColor,
                            borderRadius: sizeStyle.borderRadius,
                        },
                        fullWidth && styles.fullWidth,
                    ]}
                >
                    {buttonContent}
                </View>
            )}
        </Pressable>
    );
}

const styles = StyleSheet.create({
    pressable: {
        alignSelf: "flex-start",
    },
    fullWidth: {
        width: "100%",
    },
    buttonBase: {
        borderWidth: 1,
        overflow: "hidden",
    },
    content: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
    },
    labelWrap: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    label: {
        fontWeight: "700",
        textAlign: "center",
    },
    sideIcon: {
        minWidth: 24,
        alignItems: "center",
        justifyContent: "center",
    },
});