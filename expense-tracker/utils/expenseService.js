import { Platform } from "react-native";
import API, { createMultipartConfig } from "./api";

function normalizeCategoryId(categoryId) {
    if (categoryId === undefined || categoryId === null) return undefined;
    return String(categoryId);
}

function normalizeExpensePayload(expense = {}) {
    const payload = { ...expense };

    if (payload.category_id !== undefined && payload.category_id !== null) {
        payload.category_id = normalizeCategoryId(payload.category_id);
    }

    if (payload.amount !== undefined && payload.amount !== null && payload.amount !== "") {
        payload.amount = Number(payload.amount);
    }

    if (payload.is_recurring !== undefined) {
        payload.is_recurring = Boolean(payload.is_recurring);
    }

    if (payload.payment_bank === "") {
        payload.payment_bank = null;
    }

    if (payload.payment_by === "") {
        payload.payment_by = null;
    }

    if (payload.description === "") {
        payload.description = null;
    }

    if (payload.notes === "") {
        payload.notes = null;
    }

    if (payload.expense_time === "") {
        payload.expense_time = null;
    }

    if (payload.recurring_frequency === "") {
        payload.recurring_frequency = null;
    }

    return payload;
}

function buildExpenseQueryParams(filters = {}) {
    const params = new URLSearchParams();

    params.append("filter", filters.filter && filters.filter !== "all" ? filters.filter : "all");

    if (filters.start_date) {
        params.append("start_date", filters.start_date);
    }

    if (filters.end_date) {
        params.append("end_date", filters.end_date);
    }

    if (filters.category_id) {
        params.append("category_id", String(filters.category_id));
    }

    if (filters.payment_type) {
        params.append("payment_type", filters.payment_type);
    }

    if (filters.payment_bank) {
        params.append("payment_bank", filters.payment_bank);
    }

    if (filters.payment_by) {
        params.append("payment_by", filters.payment_by);
    }

    if (typeof filters.is_recurring === "boolean") {
        params.append("is_recurring", String(filters.is_recurring));
    }

    if (filters.search) {
        params.append("search", String(filters.search).trim());
    }

    if (filters.page) {
        params.append("page", String(filters.page));
    }

    if (filters.limit) {
        params.append("limit", String(filters.limit));
    }

    if (filters.sort_by) {
        params.append("sort_by", filters.sort_by);
    }

    if (filters.sort_order) {
        params.append("sort_order", filters.sort_order);
    }

    return params.toString();
}

export const createExpense = async (expense) => {
    const payload = normalizeExpensePayload(expense);
    const response = await API.post("/expenses/", payload);
    return response.data;
};

export const uploadExpenseReceipt = async (expenseId, file) => {
    if (!expenseId) {
        throw new Error("Expense ID is required");
    }

    if (!file) {
        throw new Error("Receipt file is required");
    }

    const formData = new FormData();

    if (Platform.OS === "web") {
        const webFile = file?.file || file;

        formData.append("receipt", webFile, file?.name || "receipt");
    } else {
        formData.append("receipt", {
            uri: file.uri,
            name: file.name || "receipt",
            type: file.mimeType || file.type || "application/octet-stream",
        });
    }

    const response = await API.post(
        `/expenses/${String(expenseId)}/receipt`,
        formData,
        createMultipartConfig()
    );

    return response.data;
};

export const getExpenses = async (filters = {}) => {
    const queryString = buildExpenseQueryParams(filters);
    const url = `/expenses/${queryString ? `?${queryString}` : ""}`;
    const response = await API.get(url);
    return response.data;
};

export const getExpenseById = async (id) => {
    const response = await API.get(`/expenses/${String(id)}`);
    return response.data;
};

export const deleteExpense = async (id) => {
    const response = await API.delete(`/expenses/${String(id)}`);
    return response.data;
};

export const updateExpense = async (id, expense) => {
    const payload = normalizeExpensePayload(expense);
    const response = await API.put(`/expenses/${String(id)}`, payload);
    return response.data;
};

export const replaceExpenseReceipt = async (expenseId, file) => {
    return uploadExpenseReceipt(expenseId, file);
};