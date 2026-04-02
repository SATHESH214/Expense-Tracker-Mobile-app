function getSafeOtherCategory(themeColors) {
    return (
        themeColors?.categories?.Other || {
            grad: ["#6C63FF", "#A855F7"],
            icon: "pricetag-outline",
            bg: "rgba(108,99,255,0.12)",
            text: "#6C63FF",
        }
    );
}

function findCaseInsensitiveCategory(name, themeColors) {
    const safeCategories = themeColors?.categories || {};
    const lowerName = String(name || "").toLowerCase();

    return Object.keys(safeCategories).find(
        (key) => key.toLowerCase() === lowerName
    );
}

function getKeywordCategory(lowerName, themeColors) {
    const safeCategories = themeColors?.categories || {};

    const keywordMap = [
        {
            keywords: ["food", "eat", "restaurant", "drink", "meal", "snack", "cafe"],
            category: "Food",
        },
        {
            keywords: ["travel", "trip", "flight", "bus", "train", "taxi", "fuel", "petrol"],
            category: "Travel",
        },
        {
            keywords: ["shop", "buy", "store", "purchase", "mall"],
            category: "Shopping",
        },
        {
            keywords: ["bill", "rent", "utility", "recharge", "electricity", "water", "internet"],
            category: "Bills",
        },
        {
            keywords: ["health", "gym", "fitness", "sport", "workout"],
            category: "Health",
        },
        {
            keywords: ["medic", "hospital", "doctor", "clinic", "pharmacy"],
            category: "Medical",
        },
        {
            keywords: ["movie", "fun", "game", "music", "party", "entertainment"],
            category: "Entertainment",
        },
        {
            keywords: ["study", "course", "book", "school", "college", "education"],
            category: "Education",
        },
    ];

    for (const item of keywordMap) {
        const matched = item.keywords.some((keyword) => lowerName.includes(keyword));
        if (matched && safeCategories[item.category]) {
            return safeCategories[item.category];
        }
    }

    return null;
}

function generateStableHash(name) {
    let hash = 0;

    for (let index = 0; index < name.length; index += 1) {
        hash = name.charCodeAt(index) + ((hash << 5) - hash);
        hash |= 0;
    }

    return Math.abs(hash);
}

function generateUniqueConfig(name) {
    const hash = generateStableHash(name);

    const icons = [
        "card-outline",
        "cart-outline",
        "gift-outline",
        "home-outline",
        "wallet-outline",
        "star-outline",
        "heart-outline",
        "flash-outline",
        "trophy-outline",
        "beaker-outline",
        "briefcase-outline",
        "calculator-outline",
        "camera-outline",
        "diamond-outline",
        "extension-puzzle-outline",
    ];

    const icon = icons[hash % icons.length];

    const hue1 = hash % 360;
    const hue2 = (hue1 + 40) % 360;

    const color1 = `hsl(${hue1}, 75%, 60%)`;
    const color2 = `hsl(${hue2}, 85%, 50%)`;
    const bg = `hsla(${hue1}, 75%, 60%, 0.15)`;

    return {
        grad: [color1, color2],
        icon,
        bg,
        text: color1,
    };
}

/**
 * Helper to get consistent icons and colors for categories.
 * Handles both predefined and dynamic categories.
 */
export const getCategoryConfig = (name, themeColors) => {
    const safeName = String(name || "").trim();
    const fallback = getSafeOtherCategory(themeColors);

    if (!safeName) {
        return fallback;
    }

    const safeCategories = themeColors?.categories || {};

    if (safeCategories[safeName]) {
        return safeCategories[safeName];
    }

    const existingKey = findCaseInsensitiveCategory(safeName, themeColors);
    if (existingKey) {
        return safeCategories[existingKey];
    }

    const lowerName = safeName.toLowerCase();
    const keywordMatch = getKeywordCategory(lowerName, themeColors);
    if (keywordMatch) {
        return keywordMatch;
    }

    return generateUniqueConfig(safeName);
};

export { generateUniqueConfig };