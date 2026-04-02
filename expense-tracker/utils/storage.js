import AsyncStorage from "@react-native-async-storage/async-storage";

export const STORAGE_KEYS = {
    ACCESS_TOKEN: "access_token",
    USER_PROFILE: "user_profile",
    THEME_MODE: "theme_mode",
};

function toSafeString(value) {
    return String(value ?? "").trim();
}

export const saveToken = async (token) => {
    try {
        const safeToken = toSafeString(token);

        if (!safeToken) {
            return false;
        }

        await AsyncStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, safeToken);
        return true;
    } catch (error) {
        console.log("saveToken error:", error);
        return false;
    }
};

export const getToken = async () => {
    try {
        const token = await AsyncStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const safeToken = toSafeString(token);
        return safeToken || null;
    } catch (error) {
        console.log("getToken error:", error);
        return null;
    }
};

export const removeToken = async () => {
    try {
        await AsyncStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
        return true;
    } catch (error) {
        console.log("removeToken error:", error);
        return false;
    }
};

export const isLoggedIn = async () => {
    const token = await getToken();
    return !!token;
};

export const saveUserProfile = async (user) => {
    try {
        if (!user || typeof user !== "object") {
            return false;
        }

        await AsyncStorage.setItem(
            STORAGE_KEYS.USER_PROFILE,
            JSON.stringify(user)
        );
        return true;
    } catch (error) {
        console.log("saveUserProfile error:", error);
        return false;
    }
};

export const getUserProfile = async () => {
    try {
        const raw = await AsyncStorage.getItem(STORAGE_KEYS.USER_PROFILE);
        if (!raw) return null;

        return JSON.parse(raw);
    } catch (error) {
        console.log("getUserProfile error:", error);
        return null;
    }
};

export const removeUserProfile = async () => {
    try {
        await AsyncStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
        return true;
    } catch (error) {
        console.log("removeUserProfile error:", error);
        return false;
    }
};

export const saveThemeMode = async (mode) => {
    try {
        const safeMode = toSafeString(mode);
        if (!safeMode) return false;

        await AsyncStorage.setItem(STORAGE_KEYS.THEME_MODE, safeMode);
        return true;
    } catch (error) {
        console.log("saveThemeMode error:", error);
        return false;
    }
};

export const getThemeMode = async () => {
    try {
        const mode = await AsyncStorage.getItem(STORAGE_KEYS.THEME_MODE);
        const safeMode = toSafeString(mode);
        return safeMode || null;
    } catch (error) {
        console.log("getThemeMode error:", error);
        return null;
    }
};

export const removeThemeMode = async () => {
    try {
        await AsyncStorage.removeItem(STORAGE_KEYS.THEME_MODE);
        return true;
    } catch (error) {
        console.log("removeThemeMode error:", error);
        return false;
    }
};

export const clearAuthStorage = async () => {
    try {
        await AsyncStorage.multiRemove([
            STORAGE_KEYS.ACCESS_TOKEN,
            STORAGE_KEYS.USER_PROFILE,
        ]);
        return true;
    } catch (error) {
        console.log("clearAuthStorage error:", error);
        return false;
    }
};

export const clearAllAppStorage = async () => {
    try {
        await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
        return true;
    } catch (error) {
        console.log("clearAllAppStorage error:", error);
        return false;
    }
};