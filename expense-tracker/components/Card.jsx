import { View } from "react-native";
import { radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function Card({ children, style }) {
    const { colors } = useTheme();
    return (
        <View
            style={[
                {
                    backgroundColor: colors.surface1,
                    borderRadius: radius.xl,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: colors.border,
                    ...appShadows.card,
                },
                style,
            ]}
        >
            {children}
        </View>
    );
}
