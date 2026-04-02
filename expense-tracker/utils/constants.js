export const APP_NAME = "Expense Tracker";

export const USER_ROLES = {
    ADMIN: "admin",
    USER: "user",
};

export const THEME_MODES = {
    LIGHT: "light",
    DARK: "dark",
};

export const PAYMENT_TYPES = [
    "Cash",
    "Bank Transfer",
    "UPI",
    "Card",
];

export const PAYMENT_TYPE_OPTIONS = PAYMENT_TYPES.map((item) => ({
    label: item,
    value: item,
}));

export const BANK_OPTIONS = [
    "HDFC",
    "ICICI",
    "SBI",
    "IOB",
];

export const BANK_OPTION_ITEMS = BANK_OPTIONS.map((item) => ({
    label: item,
    value: item,
}));

export const DEFAULT_PAYMENT_BY_OPTIONS = [
    "Jegan",
    "Jones",
    "Chandramohan",
    "Suruthi",
];

export const PAYMENT_BY_OPTION_ITEMS = DEFAULT_PAYMENT_BY_OPTIONS.map((item) => ({
    label: item,
    value: item,
}));

export const RECURRING_FREQUENCIES = [
    "weekly",
    "monthly",
    "yearly",
];

export const RECURRING_FREQUENCY_OPTIONS = RECURRING_FREQUENCIES.map((item) => ({
    label: item.charAt(0).toUpperCase() + item.slice(1),
    value: item,
}));

export const QUICK_FILTERS = [
    { label: "All", value: "all" },
    { label: "Today", value: "today" },
    { label: "Week", value: "week" },
    { label: "Month", value: "month" },
    { label: "Year", value: "year" },
];

export const EXPENSE_SORT_OPTIONS = [
    { label: "Newest", value: "date_desc" },
    { label: "Oldest", value: "date_asc" },
    { label: "Amount High to Low", value: "amount_desc" },
    { label: "Amount Low to High", value: "amount_asc" },
];

export const REPORT_FORMATS = {
    CSV: "csv",
    PDF: "pdf",
};

export const FILE_UPLOAD = {
    MAX_SIZE_BYTES: 5 * 1024 * 1024,
    MAX_SIZE_MB: 5,
    ALLOWED_MIME_TYPES: [
        "application/pdf",
        "image/jpeg",
        "image/jpg",
        "image/png",
    ],
    ALLOWED_EXTENSIONS: [".pdf", ".jpg", ".jpeg", ".png"],
};

export const IMAGE_MIME_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
];

export const EXPENSE_DEFAULTS = {
    payment_type: "Cash",
    payment_bank: null,
    payment_by: null,
    description: null,
    notes: null,
    expense_time: null,
    is_recurring: false,
    recurring_frequency: null,
};

export const BUDGET_DEFAULTS = {
    monthly_budget: 0,
};

export const API_TIMEOUT = 20000;

export const ROUTES = {
    INDEX: "/",
    LOGIN: "/login",
    SIGNUP: "/signup",
    FORGOT_PASSWORD: "/forgot-password",
    RESET_PASSWORD: "/reset-password",
    DASHBOARD: "/dashboard",
    ADD_EXPENSE: "/add-expense",
    EDIT_EXPENSE: "/edit-expense",
    EXPENSE_HISTORY: "/expense-history",
    EXPENSE_DETAILS: "/expense-details",
    ANALYTICS: "/analytics",
    REPORTS: "/reports",
    PROFILE: "/profile",
    CALENDAR: "/calendar",
    FINANCIAL_TOOLS: "/financial-tools",
    RECURRING_EXPENSES: "/recurring-expenses",
    ADD_RECURRING_EXPENSE: "/add-recurring-expense",
    EDIT_RECURRING_EXPENSE: "/edit-recurring-expense",
    WRITE_REVIEW: "/write-review",
    MY_REVIEWS: "/my-reviews",
    CONFIGURATIONS: "/configurations",
    HELP: "/help",
    RECOMMEND: "/recommend",
    BACKUP: "/backup",
    ADMIN_DASHBOARD: "/admin-dashboard",
    ADMIN_USERS: "/admin-users",
    ADMIN_CATEGORIES: "/admin-categories",
    ADMIN_REVIEWS: "/admin-reviews",
    ADMIN_ACTIVITY_LOGS: "/admin-activity-logs",
};

export const DATE_FILTER_VALUES = {
    ALL: "all",
    TODAY: "today",
    WEEK: "week",
    MONTH: "month",
    YEAR: "year",
};

export const ANALYTICS_PERIODS = [
    { label: "Today", value: "today" },
    { label: "Week", value: "week" },
    { label: "Month", value: "month" },
    { label: "Year", value: "year" },
];

export const NOTIFICATION_CHANNELS = {
    RECURRING_REMINDERS: "recurring-reminders",
};

export const UI_TEXT = {
    NETWORK_ERROR: "Network error. Please check your connection.",
    SOMETHING_WENT_WRONG: "Something went wrong.",
    LOADING: "Loading...",
    NO_DATA: "No data found.",
    NO_EXPENSES: "No expenses found.",
    SAVE: "Save",
    UPDATE: "Update",
    DELETE: "Delete",
    CANCEL: "Cancel",
    SUBMIT: "Submit",
};

export const CATEGORY_COLORS = [
    "#4F46E5",
    "#059669",
    "#DC2626",
    "#D97706",
    "#7C3AED",
    "#0EA5E9",
    "#65A30D",
    "#DB2777",
];

export function isCashPayment(paymentType) {
    return String(paymentType || "").toLowerCase() === "cash";
}

export function requiresBank(paymentType) {
    return !isCashPayment(paymentType);
}

export function isValidUploadType(mimeType) {
    return FILE_UPLOAD.ALLOWED_MIME_TYPES.includes(String(mimeType || "").toLowerCase());
}

export function isValidUploadExtension(filename = "") {
    const lower = String(filename).toLowerCase();
    return FILE_UPLOAD.ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}