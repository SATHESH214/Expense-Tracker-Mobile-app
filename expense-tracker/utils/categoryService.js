import API from "./api";

export const getCategories = async (options = {}) => {
    const params = new URLSearchParams();

    if (options.activeOnly === true) {
        params.append("active_only", "true");
    }

    if (options.sortBy) {
        params.append("sort_by", String(options.sortBy).trim());
    }

    if (options.sortOrder) {
        params.append("sort_order", String(options.sortOrder).trim());
    }

    const queryString = params.toString();
    const url = `/categories/${queryString ? `?${queryString}` : ""}`;

    const response = await API.get(url);
    return response.data;
};