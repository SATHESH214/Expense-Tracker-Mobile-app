import API, { createMultipartConfig } from "./api";
import {
    saveToken,
    removeToken,
    saveUserProfile,
    removeUserProfile,
    clearAuthStorage,
} from "./storage";

export const signupUser = async (userData) => {
    const response = await API.post("/auth/signup", userData);
    return response.data;
};

export const loginUser = async (userData) => {
    const response = await API.post("/auth/login", userData);
    const data = response.data;

    const token =
        data?.access_token ||
        data?.token ||
        data?.accessToken ||
        null;

    if (token) {
        await saveToken(token);
    }

    if (data?.user) {
        await saveUserProfile(data.user);
    }

    return data;
};

export const logoutUser = async () => {
    await clearAuthStorage();
    return true;
};

export const getCurrentUser = async (options = {}) => {
    const { cache = true } = options;

    const response = await API.get("/auth/me");
    const user = response.data;

    if (cache && user) {
        await saveUserProfile(user);
    }

    return user;
};

export const requestForgotPassword = async (payload) => {
    const response = await API.post("/auth/forgot-password/request", payload);
    return response.data;
};

export const confirmResetPassword = async (payload) => {
    const response = await API.post("/auth/forgot-password/confirm", payload);
    return response.data;
};

export const updateProfile = async (userData) => {
    const response = await API.put("/users/me", userData);
    const updatedUser = response.data;

    if (updatedUser) {
        await saveUserProfile(updatedUser);
    }

    return updatedUser;
};

export const uploadAvatar = async (formData) => {
    const response = await API.post(
        "/users/me/avatar",
        formData,
        createMultipartConfig()
    );

    const data = response.data;

    if (data?.user) {
        await saveUserProfile(data.user);
    }

    return data;
};

export const refreshCurrentUserProfile = async () => {
    const user = await getCurrentUser({ cache: true });
    return user;
};

export const clearUserSession = async () => {
    await removeToken();
    await removeUserProfile();
    return true;
};