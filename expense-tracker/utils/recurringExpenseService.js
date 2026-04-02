import API from "./api";

function normalizeId(value) {
    if (value === undefined || value === null) return "";
    return String(value).trim();
}

function normalizeRecurringPayload(payload = {}) {
    const requestBody = { ...payload };

    if (requestBody.category_id !== undefined && requestBody.category_id !== null) {
        requestBody.category_id = String(requestBody.category_id);
    }

    if (
        requestBody.amount !== undefined &&
        requestBody.amount !== null &&
        requestBody.amount !== ""
    ) {
        requestBody.amount = Number(requestBody.amount);
    }

    if (requestBody.description !== undefined) {
        requestBody.description = String(requestBody.description || "").trim();
    }

    if (requestBody.frequency !== undefined) {
        requestBody.frequency = String(requestBody.frequency || "").trim().toLowerCase();
    }

    if (requestBody.next_due_date !== undefined) {
        requestBody.next_due_date = String(requestBody.next_due_date || "").trim();
    }

    if (requestBody.reminder_days_before !== undefined) {
        requestBody.reminder_days_before = Number(requestBody.reminder_days_before);
    }

    if (requestBody.is_active !== undefined) {
        requestBody.is_active = Boolean(requestBody.is_active);
    }

    return requestBody;
}

export const getRecurringExpenses = async (activeOnly = false) => {
    const params = new URLSearchParams();

    if (activeOnly) {
        params.append("active_only", "true");
    }

    const queryString = params.toString();
    const url = `/recurring-expenses/${queryString ? `?${queryString}` : ""}`;

    const response = await API.get(url);
    return response.data;
};

export const getUpcomingRecurringExpenses = async (days = 30) => {
    const safeDays = Number(days) > 0 ? Number(days) : 30;

    const response = await API.get(
        `/recurring-expenses/upcoming?days=${safeDays}`
    );
    return response.data;
};

export const createRecurringExpense = async (payload) => {
    const requestBody = normalizeRecurringPayload(payload);

    const response = await API.post("/recurring-expenses/", requestBody);
    return response.data;
};

export const updateRecurringExpense = async (id, payload) => {
    const safeId = normalizeId(id);
    const requestBody = normalizeRecurringPayload(payload);

    const response = await API.put(
        `/recurring-expenses/${safeId}`,
        requestBody
    );
    return response.data;
};

export const toggleRecurringExpenseStatus = async (id) => {
    const safeId = normalizeId(id);

    const response = await API.patch(
        `/recurring-expenses/${safeId}/toggle`
    );
    return response.data;
};

export const deleteRecurringExpense = async (id) => {
    const safeId = normalizeId(id);

    const response = await API.delete(`/recurring-expenses/${safeId}`);
    return response.data;
};

export const processDueRecurringExpenses = async (processAllOverdue = true) => {
    const safeValue = processAllOverdue ? "true" : "false";

    const response = await API.post(
        `/recurring-expenses/process-due?process_all_overdue=${safeValue}`
    );
    return response.data;
};