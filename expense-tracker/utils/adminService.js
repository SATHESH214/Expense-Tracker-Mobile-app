import API, { API_BASE_URL } from "./api";

function normalizeId(value) {
    if (value === undefined || value === null) return "";
    return String(value).trim();
}

function appendIfPresent(params, key, value) {
    if (value === undefined || value === null) return;

    const safeValue = String(value).trim();
    if (!safeValue) return;

    params.append(key, safeValue);
}

function buildQueryString(filters = {}) {
    const params = new URLSearchParams();

    appendIfPresent(params, "action", filters.action);
    appendIfPresent(params, "module", filters.module);
    appendIfPresent(params, "user_id", filters.user_id);
    appendIfPresent(params, "rating", filters.rating);
    appendIfPresent(params, "search", filters.search);
    appendIfPresent(params, "limit", filters.limit);

    const queryString = params.toString();
    return queryString ? `?${queryString}` : "";
}

export const getAdminAnalytics = async () => {
    const response = await API.get("/admin/analytics");
    return response.data;
};

export const getAllUsers = async (filters = {}) => {
    const queryString = buildQueryString(filters);
    const response = await API.get(`/admin/users${queryString}`);
    return response.data;
};

export const toggleUserActive = async (userId) => {
    const safeUserId = normalizeId(userId);
    const response = await API.put(`/admin/users/${safeUserId}/toggle-active`);
    return response.data;
};

export const deleteUser = async (userId) => {
    const safeUserId = normalizeId(userId);
    const response = await API.delete(`/admin/users/${safeUserId}`);
    return response.data;
};

export const getActivityLogs = async (filters = {}) => {
    const queryString = buildQueryString(filters);
    const response = await API.get(`/admin/activity-logs${queryString}`);
    return response.data;
};

export const getAdminReviews = async (filters = {}) => {
    const queryString = buildQueryString(filters);
    const response = await API.get(`/admin/reviews${queryString}`);
    return response.data;
};

export const deleteAdminReview = async (reviewId) => {
    const safeReviewId = normalizeId(reviewId);
    const response = await API.delete(`/admin/reviews/${safeReviewId}`);
    return response.data;
};

export const getAdminReviewsExportUrl = (type, filters = {}) => {
    const safeType = normalizeId(type);
    const queryString = buildQueryString(filters);
    return `${API_BASE_URL}/admin/reviews/export/${safeType}${queryString}`;
};

export const createCategoryAdmin = async (data = {}) => {
    const response = await API.post("/categories/", data);
    return response.data;
};

export const updateCategoryAdmin = async (id, data = {}) => {
    const safeId = normalizeId(id);
    const response = await API.put(`/categories/${safeId}`, data);
    return response.data;
};

export const deleteCategoryAdmin = async (id) => {
    const safeId = normalizeId(id);
    const response = await API.delete(`/categories/${safeId}`);
    return response.data;
};