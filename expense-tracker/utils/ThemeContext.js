import React, {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getThemeColors } from "../styles/theme";

const SETTINGS_KEY = "app_configurations_v1";

const ThemeContext = createContext({
    isDark: true,
    isThemeReady: false,
    toggleTheme: async () => { },
    setThemeMode: async () => { },
    colors: getThemeColors(true),
});

async function readStoredSettings() {
    try {
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        if (!raw) return {};

        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
        console.log("Theme settings read error:", error);
        return {};
    }
}

async function writeStoredSettings(nextSettings) {
    try {
        await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(nextSettings));
        return true;
    } catch (error) {
        console.log("Theme settings write error:", error);
        return false;
    }
}

export function ThemeProvider({ children }) {
    const [isDark, setIsDark] = useState(true);
    const [isThemeReady, setIsThemeReady] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const loadThemePreference = async () => {
            try {
                const stored = await readStoredSettings();

                if (!isMounted) return;

                if (typeof stored.darkModeEnabled === "boolean") {
                    setIsDark(stored.darkModeEnabled);
                }
            } finally {
                if (isMounted) {
                    setIsThemeReady(true);
                }
            }
        };

        loadThemePreference();

        return () => {
            isMounted = false;
        };
    }, []);

    const setThemeMode = async (nextIsDark) => {
        const safeValue = Boolean(nextIsDark);
        setIsDark(safeValue);

        const existing = await readStoredSettings();
        await writeStoredSettings({
            ...existing,
            darkModeEnabled: safeValue,
        });
    };

    const toggleTheme = async () => {
        await setThemeMode(!isDark);
    };

    const value = useMemo(
        () => ({
            isDark,
            isThemeReady,
            toggleTheme,
            setThemeMode,
            colors: getThemeColors(isDark),
        }),
        [isDark, isThemeReady]
    );

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useTheme() {
    return useContext(ThemeContext);
}

export default ThemeContext;
