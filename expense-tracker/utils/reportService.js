import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import API, { API_BASE_URL } from "./api";
import { getToken } from "./storage";

function normalizeFilter(filter = "all") {
    const safeFilter = String(filter || "").trim().toLowerCase();
    return safeFilter || "all";
}

function buildReportUrl(type, filter = "all") {
    const safeFilter = normalizeFilter(filter);
    return `${API_BASE_URL}/reports/${type}?filter=${safeFilter}`;
}

function buildFilename(type, filter = "all") {
    const safeFilter = normalizeFilter(filter);
    return `expense_report_${safeFilter}.${type}`;
}

function getMimeType(filename) {
    return filename.endsWith(".pdf") ? "application/pdf" : "text/csv";
}

function getUTI(filename) {
    return filename.endsWith(".pdf")
        ? "com.adobe.pdf"
        : "public.comma-separated-values-text";
}

const getDownloadHeaders = async () => {
    const token = await getToken();

    const headers = {
        Accept: "*/*",
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
};

const downloadBlobFileWeb = async (blob, filename) => {
    if (typeof window === "undefined" || typeof document === "undefined") {
        throw new Error("Web download is not available in this environment.");
    }

    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.URL.revokeObjectURL(url);

    return {
        success: true,
        shared: false,
        filename,
    };
};

const saveAndShareMobileFile = async (url, filename) => {
    const headers = await getDownloadHeaders();

    if (!FileSystem.cacheDirectory) {
        throw new Error("Cache directory is not available on this device.");
    }

    const fileUri = `${FileSystem.cacheDirectory}${filename}`;

    const downloadResult = await FileSystem.downloadAsync(url, fileUri, {
        headers,
    });

    if (downloadResult.status && downloadResult.status >= 400) {
        throw new Error(`Download failed with status ${downloadResult.status}`);
    }

    const sharingAvailable = await Sharing.isAvailableAsync();

    if (sharingAvailable) {
        await Sharing.shareAsync(downloadResult.uri, {
            mimeType: getMimeType(filename),
            dialogTitle: "Open or share report",
            UTI: getUTI(filename),
        });

        return {
            success: true,
            uri: downloadResult.uri,
            shared: true,
            filename,
        };
    }

    return {
        success: true,
        uri: downloadResult.uri,
        shared: false,
        filename,
    };
};

export const fetchPdfReport = async (filter = "all") => {
    const safeFilter = normalizeFilter(filter);

    const response = await API.get(`/reports/pdf?filter=${safeFilter}`, {
        responseType: Platform.OS === "web" ? "blob" : "arraybuffer",
    });

    return response;
};

export const fetchCsvReport = async (filter = "all") => {
    const safeFilter = normalizeFilter(filter);

    const response = await API.get(`/reports/csv?filter=${safeFilter}`, {
        responseType: Platform.OS === "web" ? "blob" : "arraybuffer",
    });

    return response;
};

export const downloadPdfReportFile = async (filter = "all") => {
    const filename = buildFilename("pdf", filter);

    if (Platform.OS === "web") {
        const response = await fetchPdfReport(filter);
        return await downloadBlobFileWeb(response.data, filename);
    }

    const url = buildReportUrl("pdf", filter);
    return await saveAndShareMobileFile(url, filename);
};

export const downloadCsvReportFile = async (filter = "all") => {
    const filename = buildFilename("csv", filter);

    if (Platform.OS === "web") {
        const response = await fetchCsvReport(filter);
        return await downloadBlobFileWeb(response.data, filename);
    }

    const url = buildReportUrl("csv", filter);
    return await saveAndShareMobileFile(url, filename);
};