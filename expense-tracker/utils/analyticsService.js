import API from "./api";

function toSafeNumber(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

function toSafeString(value, fallback = "") {
    const safe = String(value ?? "").trim();
    return safe || fallback;
}

export const getAnalyticsSummary = async (
    period = "month",
    month = null,
    year = null
) => {
    const params = new URLSearchParams();

    params.append("period", toSafeString(period, "month"));

    const safeMonth = toSafeNumber(month);
    const safeYear = toSafeNumber(year);

    if (safeMonth) {
        params.append("month", String(safeMonth));
    }

    if (safeYear) {
        params.append("year", String(safeYear));
    }

    const response = await API.get(`/analytics/summary?${params.toString()}`);
    return response.data;
};

export const getMonthlyTrend = async (months = 6) => {
    const safeMonths = toSafeNumber(months) || 6;

    const response = await API.get(
        `/analytics/monthly-trend?months=${safeMonths}`
    );
    return response.data;
};

export const getPeriodComparison = async (month = null, year = null) => {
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
    const url = `/analytics/comparison${queryString ? `?${queryString}` : ""}`;

    const response = await API.get(url);
    return response.data;
};