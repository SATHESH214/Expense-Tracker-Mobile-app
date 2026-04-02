import API from "./api";

function toSafeNumber(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

export const setBudget = async (budgetData = {}) => {
    const payload = {
        ...budgetData,
    };

    const safeBudget = toSafeNumber(payload.monthly_budget);
    const safeMonth = toSafeNumber(payload.month);
    const safeYear = toSafeNumber(payload.year);

    if (safeBudget !== null) {
        payload.monthly_budget = safeBudget;
    }

    if (safeMonth !== null) {
        payload.month = safeMonth;
    }

    if (safeYear !== null) {
        payload.year = safeYear;
    }

    const response = await API.post("/budgets/set", payload);
    return response.data;
};

export const getCurrentBudget = async (month = null, year = null) => {
    const params = new URLSearchParams();

    const safeMonth = toSafeNumber(month);
    const safeYear = toSafeNumber(year);

    if (safeMonth) {
        params.append("month", String(safeMonth));
    }

    if (safeYear) {
        params.append("year", String(safeYear));
    }

    const queryString = params.toString();
    const response = await API.get(
        `/budgets/current${queryString ? `?${queryString}` : ""}`
    );
    return response.data;
};