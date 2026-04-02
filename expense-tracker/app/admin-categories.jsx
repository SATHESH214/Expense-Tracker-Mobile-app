import {
    View,
    Text,
    StyleSheet,
    FlatList,
    Alert,
    Pressable,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import useProtectedRoute from "../utils/useProtectedRoute";
import { getCategories } from "../utils/categoryService";
import {
    createCategoryAdmin,
    updateCategoryAdmin,
    deleteCategoryAdmin,
} from "../utils/adminService";
import AppInput from "../components/AppInput";
import EmptyState from "../components/EmptyState";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";
import { getCategoryConfig } from "../utils/categoryHelper";

export default function AdminCategoriesScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [categories, setCategories] = useState([]);
    const [categoryName, setCategoryName] = useState("");
    const [searchText, setSearchText] = useState("");
    const [createLoading, setCreateLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [editingCategoryId, setEditingCategoryId] = useState(null);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/admin-dashboard");
    };

    const loadCategories = useCallback(async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            }

            const data = await getCategories();
            setCategories(Array.isArray(data) ? data : []);
        } catch (error) {
            console.log(
                "Load categories error:",
                error?.response?.data || error?.message || error
            );
            Alert.alert("Error", "Failed to load categories");
            setCategories([]);
        } finally {
            setRefreshing(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            if (!isAuthenticated) return;
            loadCategories(false);
        }, [isAuthenticated, loadCategories])
    );

    const filteredCategories = useMemo(() => {
        const query = String(searchText || "").trim().toLowerCase();
        if (!query) return categories;

        return categories.filter((item) =>
            String(item.category_name || "").toLowerCase().includes(query)
        );
    }, [categories, searchText]);

    const resetForm = () => {
        setCategoryName("");
        setEditingCategoryId(null);
    };

    const handleCreateOrUpdate = async () => {
        const trimmedName = String(categoryName || "").trim();

        if (!trimmedName) {
            Alert.alert("Error", "Enter category name");
            return;
        }

        setCreateLoading(true);

        try {
            if (editingCategoryId) {
                await updateCategoryAdmin(String(editingCategoryId), {
                    category_name: trimmedName,
                });
                Alert.alert("Success", "Category updated successfully");
            } else {
                await createCategoryAdmin({
                    category_name: trimmedName,
                });
                Alert.alert("Success", "Category created successfully");
            }

            resetForm();
            await loadCategories(false);
        } catch (error) {
            const detail = error?.response?.data?.detail;
            Alert.alert(
                "Error",
                typeof detail === "string"
                    ? detail
                    : editingCategoryId
                        ? "Failed to update category"
                        : "Failed to create category"
            );
        } finally {
            setCreateLoading(false);
        }
    };

    const handleStartEdit = (item) => {
        setEditingCategoryId(String(item.id));
        setCategoryName(item.category_name || "");
    };

    const handleDelete = async (id, name) => {
        Alert.alert("Delete", `Remove "${name}"?`, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await deleteCategoryAdmin(String(id));

                        if (String(editingCategoryId) === String(id)) {
                            resetForm();
                        }

                        Alert.alert("Success", "Category deleted successfully");
                        await loadCategories(false);
                    } catch (error) {
                        const detail = error?.response?.data?.detail;
                        Alert.alert(
                            "Error",
                            typeof detail === "string"
                                ? detail
                                : "Failed to delete category"
                        );
                    }
                },
            },
        ]);
    };

    const listHeader = (
        <View>
            <LinearGradient
                colors={["#6C63FF", "#A855F7", "#EC4899"]}
                style={styles.heroBg}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <Pressable onPress={safeGoBack} style={styles.backBtn}>
                    <View style={styles.backCircle}>
                        <Ionicons
                            name="chevron-back"
                            size={20}
                            color={colors.textPrimary}
                        />
                    </View>
                </Pressable>

                <Text style={styles.pageTitle}>Categories</Text>
                <Text style={styles.pageSubtitle}>Manage expense categories</Text>

                <View style={styles.statsStrip}>
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{categories.length}</Text>
                        <Text style={styles.statLabel}>Total Categories</Text>
                    </View>
                </View>
            </LinearGradient>

            <View style={styles.createCard}>
                <View style={styles.createCardHeader}>
                    <LinearGradient
                        colors={
                            editingCategoryId
                                ? ["#F59E0B", "#F97316"]
                                : ["#22C55E", "#2DD4BF"]
                        }
                        style={styles.createCardIcon}
                    >
                        <Ionicons
                            name={
                                editingCategoryId
                                    ? "create-outline"
                                    : "add-circle-outline"
                            }
                            size={15}
                            color="#fff"
                        />
                    </LinearGradient>
                    <Text style={styles.createCardTitle}>
                        {editingCategoryId ? "Edit Category" : "Add Category"}
                    </Text>
                </View>

                <AppInput
                    placeholder={
                        editingCategoryId
                            ? "Update category name..."
                            : "Enter category name..."
                    }
                    value={categoryName}
                    onChangeText={setCategoryName}
                    containerStyle={{ marginBottom: spacing.sm }}
                />

                <AppInput
                    placeholder="Search categories..."
                    value={searchText}
                    onChangeText={setSearchText}
                    containerStyle={{ marginBottom: spacing.sm }}
                />

                <Pressable
                    style={({ pressed }) => [
                        styles.createBtn,
                        createLoading && { opacity: 0.7 },
                        pressed && { opacity: 0.85 },
                    ]}
                    onPress={handleCreateOrUpdate}
                    disabled={createLoading}
                >
                    <LinearGradient
                        colors={
                            editingCategoryId
                                ? ["#F59E0B", "#F97316"]
                                : ["#22C55E", "#2DD4BF"]
                        }
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.createBtnGrad}
                    >
                        <Ionicons
                            name={
                                createLoading
                                    ? "hourglass-outline"
                                    : editingCategoryId
                                        ? "create-outline"
                                        : "add-circle-outline"
                            }
                            size={17}
                            color="#fff"
                        />
                        <Text style={styles.createBtnText}>
                            {createLoading
                                ? editingCategoryId
                                    ? "Updating..."
                                    : "Creating..."
                                : editingCategoryId
                                    ? "Update Category"
                                    : "Create Category"}
                        </Text>
                    </LinearGradient>
                </Pressable>

                {editingCategoryId ? (
                    <Pressable
                        style={({ pressed }) => [
                            styles.cancelBtn,
                            pressed && { opacity: 0.8 },
                        ]}
                        onPress={resetForm}
                    >
                        <Ionicons
                            name="close-circle-outline"
                            size={16}
                            color={colors.textMuted}
                        />
                        <Text style={styles.cancelBtnText}>Cancel Edit</Text>
                    </Pressable>
                ) : null}
            </View>

            <View style={styles.resultRow}>
                <View style={styles.resultDot} />
                <Text style={styles.resultText}>
                    Showing {filteredCategories.length} of {categories.length} categories
                </Text>
            </View>
        </View>
    );

    const renderItem = ({ item }) => {
        const cfg = getCategoryConfig(item.category_name, colors);
        const isEditingThis = String(editingCategoryId) === String(item.id);

        return (
            <View style={styles.catCard}>
                <LinearGradient
                    colors={cfg.grad}
                    style={styles.catAccent}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                />
                <View style={styles.catCardInner}>
                    <LinearGradient colors={cfg.grad} style={styles.catIcon}>
                        <Ionicons name={cfg.icon} size={18} color="#fff" />
                    </LinearGradient>

                    <View style={{ flex: 1 }}>
                        <View style={styles.nameRow}>
                            <Text style={styles.catName}>{item.category_name}</Text>
                            {isEditingThis ? (
                                <View style={styles.editingBadge}>
                                    <Text style={styles.editingBadgeText}>Editing</Text>
                                </View>
                            ) : null}
                        </View>
                        <Text style={styles.catSub}>ID: {item.id}</Text>
                    </View>

                    <View style={styles.catActions}>
                        <Pressable
                            style={({ pressed }) => [
                                styles.catActionBtn,
                                styles.catActionEdit,
                                pressed && { opacity: 0.75 },
                            ]}
                            onPress={() => handleStartEdit(item)}
                        >
                            <Ionicons
                                name="create-outline"
                                size={14}
                                color="#22C55E"
                            />
                            <Text
                                style={[
                                    styles.catActionText,
                                    { color: "#22C55E" },
                                ]}
                            >
                                Edit
                            </Text>
                        </Pressable>

                        <Pressable
                            style={({ pressed }) => [
                                styles.catActionBtn,
                                styles.catActionDelete,
                                pressed && { opacity: 0.75 },
                            ]}
                            onPress={() =>
                                handleDelete(item.id, item.category_name)
                            }
                        >
                            <Ionicons
                                name="trash-outline"
                                size={14}
                                color="#FF6B6B"
                            />
                            <Text
                                style={[
                                    styles.catActionText,
                                    { color: "#FF6B6B" },
                                ]}
                            >
                                Del
                            </Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        );
    };

    if (isCheckingAuth) {
        return (
            <View style={styles.screen}>
                <View style={styles.emptyWrap}>
                    <Text style={styles.resultText}>Checking login...</Text>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <FlatList
                data={filteredCategories}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <EmptyState
                            iconName="pricetag-outline"
                            title={
                                String(searchText || "").trim()
                                    ? "No matching categories"
                                    : "No categories yet"
                            }
                            subtitle={
                                String(searchText || "").trim()
                                    ? "Try a different search"
                                    : "Create your first category above"
                            }
                        />
                    </View>
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                onRefresh={() => loadCategories(true)}
                refreshing={refreshing}
            />
        </View>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        screen: { flex: 1, backgroundColor: colors.bgDark },
        listContent: { paddingBottom: 48 },

        heroBg: {
            paddingTop: 52,
            paddingBottom: 28,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.base,
        },
        backBtn: { marginBottom: spacing.md, alignSelf: "flex-start" },
        backCircle: {
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: colors.surface1,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            alignItems: "center",
            justifyContent: "center",
        },
        pageTitle: {
            fontSize: 28,
            fontWeight: "900",
            color: "#fff",
            letterSpacing: -0.5,
            marginBottom: 4,
        },
        pageSubtitle: {
            color: "rgba(255,255,255,0.85)",
            fontSize: 14,
            marginBottom: spacing.md,
        },

        statsStrip: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "rgba(255,255,255,0.1)",
            borderRadius: radius.lg,
            padding: spacing.md,
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.15)",
        },
        statItem: { flex: 1, alignItems: "center" },
        statVal: { color: "#fff", fontSize: 17, fontWeight: "900" },
        statLabel: {
            color: "rgba(255,255,255,0.55)",
            fontSize: 11,
            marginTop: 2,
        },

        createCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        createCardHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        createCardIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        createCardTitle: {
            fontSize: 14,
            fontWeight: "800",
            color: colors.textPrimary,
        },

        createBtn: {
            borderRadius: radius.lg,
            overflow: "hidden",
            ...appShadows.sm,
        },
        createBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            paddingVertical: 13,
        },
        createBtnText: {
            color: "#fff",
            fontSize: 15,
            fontWeight: "800",
        },

        cancelBtn: {
            marginTop: spacing.sm,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            paddingVertical: 11,
        },
        cancelBtnText: {
            color: colors.textMuted,
            fontSize: 14,
            fontWeight: "700",
        },

        resultRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: spacing.xl,
            marginBottom: spacing.sm,
        },
        resultDot: {
            width: 7,
            height: 7,
            borderRadius: 4,
            backgroundColor: "#6C63FF",
        },
        resultText: {
            color: colors.textMuted,
            fontSize: 13,
            fontWeight: "600",
        },

        emptyWrap: {
            paddingHorizontal: spacing.xl,
            paddingBottom: 60,
            alignItems: "center",
            justifyContent: "center",
            flex: 1,
        },

        catCard: {
            flexDirection: "row",
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            marginBottom: spacing.md,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            overflow: "hidden",
            ...appShadows.card,
        },
        catAccent: { width: 4 },
        catCardInner: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            padding: spacing.lg,
            gap: 12,
        },
        catIcon: {
            width: 44,
            height: 44,
            borderRadius: 13,
            alignItems: "center",
            justifyContent: "center",
        },

        nameRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
        },
        catName: {
            fontSize: 15,
            fontWeight: "700",
            color: colors.textPrimary,
        },
        editingBadge: {
            backgroundColor: "rgba(245,158,11,0.12)",
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.28)",
        },
        editingBadgeText: {
            color: "#F59E0B",
            fontSize: 10,
            fontWeight: "800",
        },
        catSub: {
            fontSize: 11,
            color: colors.textMuted,
            marginTop: 2,
        },

        catActions: {
            flexDirection: "row",
            gap: spacing.sm,
        },
        catActionBtn: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            paddingVertical: 7,
            paddingHorizontal: 10,
            borderRadius: radius.lg,
            borderWidth: 1,
        },
        catActionEdit: {
            backgroundColor: "rgba(34,197,94,0.08)",
            borderColor: "rgba(34,197,94,0.25)",
        },
        catActionDelete: {
            backgroundColor: "rgba(255,107,107,0.08)",
            borderColor: "rgba(255,107,107,0.25)",
        },
        catActionText: {
            fontSize: 12,
            fontWeight: "700",
        },
    });