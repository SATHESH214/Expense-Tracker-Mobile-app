import axios from "axios";
import { Platform } from "react-native";
import { getToken, clearAuthStorage } from "./storage";

const ENV_API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;
const FALLBACK_MOBILE_API_URL = "http://10.40.144.221:8000";
const FALLBACK_WEB_API_URL = "http://127.0.0.1:8000";

function sanitizeBaseUrl(url) {
    return String(url || "").trim().replace(/\/+$/, "");
}

function resolveApiBaseUrl() {
    const envUrl = sanitizeBaseUrl(ENV_API_BASE_URL);

    if (envUrl) {
        return envUrl;
    }

    if (Platform.OS === "web") {
        return FALLBACK_WEB_API_URL;
    }

    return FALLBACK_MOBILE_API_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

console.log("EXPO_PUBLIC_API_BASE_URL =", ENV_API_BASE_URL);
console.log("Resolved API_BASE_URL =", API_BASE_URL);

export function getApiErrorMessage(error, fallback = "Something went wrong") {
    if (!error) return fallback;

    if (error.code === "ECONNABORTED") {
        return "Request timed out. Please try again.";
    }

    if (!error.response) {
        return "Network error. Check your internet connection and backend server.";
    }

    const data = error.response?.data;
    const detail = data?.detail;

    if (Array.isArray(detail) && detail.length > 0) {
        const messages = detail
            .map((item) => item?.msg || item?.message)
            .filter(Boolean);

        if (messages.length > 0) {
            return messages.join(", ");
        }
    }

    if (typeof detail === "string" && detail.trim()) {
        return detail.trim();
    }

    if (typeof data?.message === "string" && data.message.trim()) {
        return data.message.trim();
    }

    if (typeof data?.error === "string" && data.error.trim()) {
        return data.error.trim();
    }

    if (typeof error.message === "string" && error.message.trim()) {
        return error.message.trim();
    }

    return fallback;
}

const API = axios.create({
    baseURL: API_BASE_URL,
    timeout: 20000,
    headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
    },
});

API.interceptors.request.use(
    async (config) => {
        const token = await getToken();

        config.headers = config.headers || {};

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        console.log(
            "API Request:",
            config.method?.toUpperCase(),
            `${config.baseURL}${config.url}`
        );

        return config;
    },
    (error) => Promise.reject(error)
);

API.interceptors.response.use(
    (response) => {
        console.log(
            "API Response:",
            response.status,
            `${response.config?.baseURL}${response.config?.url}`
        );
        return response;
    },
    async (error) => {
        console.log(
            "API Error:",
            error?.response?.status || "NO_RESPONSE",
            error?.config?.url,
            error?.response?.data || error?.message
        );

        if (error?.response?.status === 401) {
            try {
                await clearAuthStorage();
                // Avoid infinite redirect if already on login or landing
                const isAuthPage = error.config?.url?.includes("/auth/") || 
                                 error.config?.url?.includes("/login");
                
                if (!isAuthPage) {
                    try {
                        router.replace("/login");
                    } catch (routerError) {
                        console.log("Router replace failed in interceptor:", routerError);
                    }
                }
            } catch (clearError) {
                console.log("Failed to clear auth storage after 401:", clearError);
            }
        }

        error.userMessage = getApiErrorMessage(error);
        return Promise.reject(error);
    }
);

export function createMultipartConfig(extraHeaders = {}) {
    return {
        headers: {
            "Content-Type": "multipart/form-data",
            ...extraHeaders,
        },
    };
}

export default API;