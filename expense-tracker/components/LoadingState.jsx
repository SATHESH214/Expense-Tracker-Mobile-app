import { View, ActivityIndicator, Text, StyleSheet } from "react-native";
import { colors, spacing } from "../styles/theme";

export default function LoadingState({ label = "Loading..." }) {
    return (
        <View style={styles.container}>
            <ActivityIndicator size="large" color={colors.violet} />
            <Text style={styles.label}>{label}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: spacing.xxxl },
    label: { marginTop: spacing.md, fontSize: 14, color: colors.textMuted, fontWeight: "500" },
});
