import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function CustomInput({
    label,
    value,
    onChangeText,
    placeholder,
    error,
    secureTextEntry = false,
    keyboardType = "default",
    autoCapitalize = "none",
    multiline = false,
    numberOfLines = 1,
    editable = true,
    leftIcon = null,
    rightIcon = null,
    onRightIconPress,
    containerStyle,
    inputContainerStyle,
    inputStyle,
    labelStyle,
    errorStyle,
    helperText,
    helperStyle,
    maxLength,
    ...props
}) {
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = secureTextEntry;
    const shouldHideText = isPassword && !showPassword;

    const renderRightSection = () => {
        if (isPassword) {
            return (
                <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.iconButton}
                    hitSlop={8}
                >
                    <Ionicons
                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                        size={20}
                        color="#64748B"
                    />
                </Pressable>
            );
        }

        if (rightIcon) {
            if (onRightIconPress) {
                return (
                    <Pressable
                        onPress={onRightIconPress}
                        style={styles.iconButton}
                        hitSlop={8}
                    >
                        {rightIcon}
                    </Pressable>
                );
            }

            return <View style={styles.iconButton}>{rightIcon}</View>;
        }

        return null;
    };

    return (
        <View style={[styles.container, containerStyle]}>
            {label ? (
                <Text style={[styles.label, labelStyle]}>
                    {label}
                </Text>
            ) : null}

            <View
                style={[
                    styles.inputContainer,
                    multiline && styles.multilineContainer,
                    error ? styles.inputContainerError : null,
                    !editable ? styles.inputContainerDisabled : null,
                    inputContainerStyle,
                ]}
            >
                {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}

                <TextInput
                    value={value}
                    onChangeText={onChangeText}
                    placeholder={placeholder}
                    placeholderTextColor="#94A3B8"
                    secureTextEntry={shouldHideText}
                    keyboardType={keyboardType}
                    autoCapitalize={autoCapitalize}
                    multiline={multiline}
                    numberOfLines={numberOfLines}
                    editable={editable}
                    maxLength={maxLength}
                    style={[
                        styles.input,
                        multiline && styles.multilineInput,
                        !editable ? styles.inputDisabled : null,
                        inputStyle,
                    ]}
                    {...props}
                />

                {renderRightSection()}
            </View>

            {error ? (
                <Text style={[styles.errorText, errorStyle]}>
                    {error}
                </Text>
            ) : helperText ? (
                <Text style={[styles.helperText, helperStyle]}>
                    {helperText}
                </Text>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        width: "100%",
        marginBottom: 16,
    },
    label: {
        fontSize: 14,
        fontWeight: "600",
        color: "#0F172A",
        marginBottom: 8,
    },
    inputContainer: {
        minHeight: 50,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 14,
        backgroundColor: "#FFFFFF",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
    },
    multilineContainer: {
        alignItems: "flex-start",
        paddingTop: 12,
        paddingBottom: 12,
    },
    inputContainerError: {
        borderColor: "#DC2626",
    },
    inputContainerDisabled: {
        backgroundColor: "#F8FAFC",
    },
    leftIcon: {
        marginRight: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    iconButton: {
        marginLeft: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    input: {
        flex: 1,
        fontSize: 15,
        color: "#0F172A",
        paddingVertical: 12,
    },
    multilineInput: {
        minHeight: 96,
        textAlignVertical: "top",
        paddingVertical: 0,
    },
    inputDisabled: {
        color: "#64748B",
    },
    errorText: {
        marginTop: 6,
        fontSize: 12,
        color: "#DC2626",
    },
    helperText: {
        marginTop: 6,
        fontSize: 12,
        color: "#64748B",
    },
});