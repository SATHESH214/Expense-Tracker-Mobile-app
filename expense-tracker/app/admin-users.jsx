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
import { useCallback, useState, useMemo } from "react";
import useProtectedRoute from "../utils/useProtectedRoute";
import {
    getAllUsers,
    toggleUserActive,
    deleteUser,
} from "../utils/adminService";
import EmptyState from "../components/EmptyState";
import AppInput from "../components/AppInput";
import FilterPills from "../components/FilterPills";
import { spacing, radius, appShadows } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

const AVATAR_GRADS = [
    ["#6C63FF", "#A855F7"],
    ["#22C55E", "#2DD4BF"],
    ["#F59E0B", "#F97316"],
    ["#EC4899", "#F43F5E"],
    ["#14B8A6", "#0EA5E9"],
];

const STATUS_OPTIONS = [
    { key: "all", label: "All" },
    { key: "active", label: "Active" },
    { key: "inactive", label: "Inactive" },
];

const ROLE_OPTIONS = [
    { key: "all", label: "All Roles" },
    { key: "admin", label: "Admin" },
    { key: "user", label: "User" },
];

export default function AdminUsersScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { isCheckingAuth, isAuthenticated } = useProtectedRoute();

    const [users, setUsers] = useState([]);
    const [searchText, setSearchText] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("all");
    const [selectedRole, setSelectedRole] = useState("all");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const safeGoBack = () => {
        try {
            if (router.canGoBack?.()) {
                router.back();
                return;
            }
        } catch { }
        router.replace("/admin-dashboard");
    };

    const buildFilters = useCallback(() => {
        const filters = { limit: 200 };

        const safeSearch = String(searchText || "").trim();

        if (safeSearch) {
            filters.search = safeSearch;
        }

        if (selectedRole !== "all") {
            filters.role = selectedRole;
        }

        if (selectedStatus === "active") {
            filters.is_active = true;
        } else if (selectedStatus === "inactive") {
            filters.is_active = false;
        }

        return filters;
    }, [searchText, selectedStatus, selectedRole]);

    const loadUsers = useCallback(
        async (showSpinner = true) => {
            try {
                if (showSpinner) {
                    setLoading(true);
                } else {
                    setRefreshing(true);
                }

                const data = await getAllUsers(buildFilters());
                setUsers(Array.isArray(data) ? data : []);
            } catch (error) {
                console.log("Load users error:", error?.response?.data || error?.message || error);
                Alert.alert("Error", "Failed to load users");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [buildFilters]
    );

    useFocusEffect(
        useCallback(() => {
            if (!isAuthenticated) return;
            loadUsers(true);
        }, [isAuthenticated, loadUsers])
    );

    const handleToggle = async (id) => {
        try {
            await toggleUserActive(String(id));
            await loadUsers(false);
        } catch (error) {
            Alert.alert("Error", "Failed to update user");
        }
    };

    const handleDelete = async (id) => {
        Alert.alert("Delete User", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await deleteUser(String(id));
                        await loadUsers(false);
                    } catch (error) {
                        Alert.alert("Error", "Failed to delete user");
                    }
                },
            },
        ]);
    };

    const handleClearFilters = () => {
        setSearchText("");
        setSelectedStatus("all");
        setSelectedRole("all");
    };

    const activeCount = useMemo(
        () => users.filter((user) => user.is_active).length,
        [users]
    );

    const adminCount = useMemo(
        () => users.filter((user) => user.role === "admin").length,
        [users]
    );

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

                <Text style={styles.pageTitle}>Manage Users</Text>
                <Text style={styles.pageSubtitle}>
                    View and control all platform users
                </Text>

                <View style={styles.statsStrip}>
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{users.length}</Text>
                        <Text style={styles.statLabel}>Total</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{activeCount}</Text>
                        <Text style={styles.statLabel}>Active</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{users.length - activeCount}</Text>
                        <Text style={styles.statLabel}>Inactive</Text>
                    </View>
                    <View style={styles.statDiv} />
                    <View style={styles.statItem}>
                        <Text style={styles.statVal}>{adminCount}</Text>
                        <Text style={styles.statLabel}>Admins</Text>
                    </View>
                </View>
            </LinearGradient>

            <View style={styles.filtersCard}>
                <View style={styles.filtersHeader}>
                    <LinearGradient
                        colors={["#14B8A6", "#0EA5E9"]}
                        style={styles.filtersHeaderIcon}
                    >
                        <Ionicons name="options-outline" size={15} color="#fff" />
                    </LinearGradient>
                    <Text style={styles.filtersTitle}>Filters</Text>
                </View>

                <AppInput
                    label="Search User"
                    placeholder="Search by name or email"
                    value={searchText}
                    onChangeText={setSearchText}
                />

                <Text style={styles.fieldLabel}>STATUS</Text>
                <FilterPills
                    options={STATUS_OPTIONS}
                    selected={selectedStatus}
                    onSelect={setSelectedStatus}
                />

                <Text style={styles.fieldLabel}>ROLE</Text>
                <FilterPills
                    options={ROLE_OPTIONS}
                    selected={selectedRole}
                    onSelect={setSelectedRole}
                />

                <View style={styles.filterActions}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.applyBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => loadUsers(false)}
                    >
                        <LinearGradient
                            colors={["#6C63FF", "#A855F7"]}
                            style={styles.applyBtnGrad}
                        >
                            <Ionicons name="search-outline" size={15} color="#fff" />
                            <Text style={styles.applyBtnText}>Apply</Text>
                        </LinearGradient>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.clearBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={handleClearFilters}
                    >
                        <Ionicons
                            name="refresh-outline"
                            size={15}
                            color={colors.textMuted}
                        />
                        <Text style={styles.clearBtnText}>Clear</Text>
                    </Pressable>
                </View>
            </View>

            <View style={styles.resultRow}>
                <View style={styles.resultDot} />
                <Text style={styles.resultText}>
                    {loading ? "Loading users..." : `${users.length} user(s)`}
                </Text>
            </View>
        </View>
    );

    const renderItem = ({ item, index }) => {
        const grad = AVATAR_GRADS[index % AVATAR_GRADS.length];
        const isAdmin = item.role === "admin";

        return (
            <View style={styles.card}>
                <View style={styles.cardTop}>
                    <LinearGradient colors={grad} style={styles.avatar}>
                        <Text style={styles.avatarTxt}>
                            {(item.name || "U")[0].toUpperCase()}
                        </Text>
                    </LinearGradient>

                    <View style={{ flex: 1 }}>
                        <View style={styles.nameRow}>
                            <Text style={styles.userName}>{item.name}</Text>
                            {isAdmin && (
                                <View style={styles.adminBadge}>
                                    <Ionicons
                                        name="shield-checkmark-outline"
                                        size={10}
                                        color="#F59E0B"
                                    />
                                    <Text style={styles.adminBadgeText}>Admin</Text>
                                </View>
                            )}
                        </View>
                        <Text style={styles.userEmail}>{item.email}</Text>
                    </View>

                    <View
                        style={[
                            styles.statusDot,
                            {
                                backgroundColor: item.is_active
                                    ? "#22C55E"
                                    : "#FF6B6B",
                            },
                        ]}
                    />
                </View>

                <View style={styles.chipRow}>
                    <View style={styles.roleChip}>
                        <Ionicons
                            name="key-outline"
                            size={11}
                            color="#6C63FF"
                        />
                        <Text style={styles.roleChipText}>{item.role}</Text>
                    </View>

                    <View
                        style={[
                            styles.statusChip,
                            item.is_active
                                ? styles.statusChipActive
                                : styles.statusChipInactive,
                        ]}
                    >
                        <Text
                            style={[
                                styles.statusChipText,
                                {
                                    color: item.is_active
                                        ? "#22C55E"
                                        : "#F59E0B",
                                },
                            ]}
                        >
                            {item.is_active ? "Active" : "Inactive"}
                        </Text>
                    </View>
                </View>

                <View style={styles.actionRow}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.actionBtn,
                            item.is_active
                                ? styles.actionBtnPause
                                : styles.actionBtnActivate,
                            pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => handleToggle(item.id)}
                    >
                        <Ionicons
                            name={item.is_active ? "pause-outline" : "play-outline"}
                            size={14}
                            color={item.is_active ? "#F59E0B" : "#22C55E"}
                        />
                        <Text
                            style={[
                                styles.actionBtnText,
                                {
                                    color: item.is_active
                                        ? "#F59E0B"
                                        : "#22C55E",
                                },
                            ]}
                        >
                            {item.is_active ? "Deactivate" : "Activate"}
                        </Text>
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.actionBtn,
                            styles.actionBtnDelete,
                            pressed && { opacity: 0.75 },
                        ]}
                        onPress={() => handleDelete(item.id)}
                    >
                        <Ionicons
                            name="trash-outline"
                            size={14}
                            color="#FF6B6B"
                        />
                        <Text
                            style={[
                                styles.actionBtnText,
                                { color: "#FF6B6B" },
                            ]}
                        >
                            Delete
                        </Text>
                    </Pressable>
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
                data={users}
                keyExtractor={(item) => String(item.id)}
                renderItem={renderItem}
                ListHeaderComponent={listHeader}
                ListEmptyComponent={
                    !loading ? (
                        <View style={styles.emptyWrap}>
                            <EmptyState
                                iconName="people-outline"
                                title="No users found"
                            />
                        </View>
                    ) : null
                }
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshing={refreshing}
                onRefresh={() => loadUsers(false)}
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
        statVal: { color: "#fff", fontSize: 15, fontWeight: "900" },
        statLabel: {
            color: "rgba(255,255,255,0.55)",
            fontSize: 10,
            marginTop: 2,
        },
        statDiv: {
            width: 1,
            height: 28,
            backgroundColor: "rgba(255,255,255,0.2)",
        },

        filtersCard: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginHorizontal: spacing.xl,
            marginBottom: spacing.base,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        filtersHeader: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            marginBottom: spacing.md,
        },
        filtersHeaderIcon: {
            width: 32,
            height: 32,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
        },
        filtersTitle: {
            fontSize: 15,
            fontWeight: "800",
            color: colors.textPrimary,
        },
        fieldLabel: {
            fontSize: 11,
            fontWeight: "700",
            color: colors.textMuted,
            textTransform: "uppercase",
            letterSpacing: 1,
            marginTop: spacing.sm,
            marginBottom: spacing.sm,
        },
        filterActions: {
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.md,
        },
        applyBtn: {
            flex: 1,
            borderRadius: radius.lg,
            overflow: "hidden",
        },
        applyBtnGrad: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            paddingVertical: 12,
        },
        applyBtnText: {
            color: "#fff",
            fontSize: 14,
            fontWeight: "700",
        },
        clearBtn: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 16,
            paddingVertical: 12,
            backgroundColor: colors.surface2,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
        },
        clearBtnText: {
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
        },

        emptyWrap: {
            paddingHorizontal: spacing.xl,
            paddingBottom: 60,
            alignItems: "center",
            justifyContent: "center",
            flex: 1,
        },

        card: {
            backgroundColor: colors.surface1,
            borderRadius: radius.xl,
            padding: spacing.lg,
            marginBottom: spacing.md,
            marginHorizontal: spacing.xl,
            borderWidth: 1,
            borderColor: colors.glassBorder,
            ...appShadows.card,
        },
        cardTop: {
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            marginBottom: spacing.sm,
        },
        avatar: {
            width: 46,
            height: 46,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
        },
        avatarTxt: {
            fontSize: 18,
            fontWeight: "900",
            color: "#fff",
        },
        nameRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
        },
        userName: {
            fontSize: 15,
            fontWeight: "700",
            color: colors.textPrimary,
        },
        adminBadge: {
            flexDirection: "row",
            alignItems: "center",
            gap: 3,
            backgroundColor: "rgba(245,158,11,0.15)",
            borderRadius: 999,
            paddingHorizontal: 6,
            paddingVertical: 2,
            borderWidth: 1,
            borderColor: "rgba(245,158,11,0.3)",
        },
        adminBadgeText: {
            color: "#F59E0B",
            fontSize: 10,
            fontWeight: "800",
        },
        userEmail: {
            fontSize: 12,
            color: colors.textMuted,
            marginTop: 2,
        },
        statusDot: {
            width: 10,
            height: 10,
            borderRadius: 5,
        },

        chipRow: {
            flexDirection: "row",
            gap: spacing.sm,
            marginBottom: spacing.md,
        },
        roleChip: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            backgroundColor: "rgba(108,99,255,0.12)",
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderWidth: 1,
            borderColor: "rgba(108,99,255,0.25)",
        },
        roleChipText: {
            color: "#6C63FF",
            fontSize: 11,
            fontWeight: "700",
        },
        statusChip: {
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderWidth: 1,
        },
        statusChipActive: {
            backgroundColor: "rgba(34,197,94,0.1)",
            borderColor: "rgba(34,197,94,0.25)",
        },
        statusChipInactive: {
            backgroundColor: "rgba(245,158,11,0.1)",
            borderColor: "rgba(245,158,11,0.25)",
        },
        statusChipText: {
            fontSize: 11,
            fontWeight: "700",
        },

        actionRow: {
            flexDirection: "row",
            gap: spacing.sm,
        },
        actionBtn: {
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            paddingVertical: 9,
            borderRadius: radius.lg,
            borderWidth: 1,
        },
        actionBtnPause: {
            backgroundColor: "rgba(245,158,11,0.08)",
            borderColor: "rgba(245,158,11,0.25)",
        },
        actionBtnActivate: {
            backgroundColor: "rgba(34,197,94,0.08)",
            borderColor: "rgba(34,197,94,0.25)",
        },
        actionBtnDelete: {
            backgroundColor: "rgba(255,107,107,0.08)",
            borderColor: "rgba(255,107,107,0.25)",
        },
        actionBtnText: {
            fontSize: 12,
            fontWeight: "700",
        },
    });