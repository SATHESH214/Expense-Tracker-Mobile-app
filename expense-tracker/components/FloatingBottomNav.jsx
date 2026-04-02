import {
    View,
    Text,
    Pressable,
    StyleSheet,
    Animated,
    Easing,
} from "react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { appShadows, radius, spacing } from "../styles/theme";
import { useTheme } from "../utils/ThemeContext";

export default function FloatingBottomNav({ activeTab = "home" }) {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [quickMenuOpen, setQuickMenuOpen] = useState(false);

    const rotateAnim = useRef(new Animated.Value(0)).current;
    const overlayAnim = useRef(new Animated.Value(0)).current;
    const actionAnims = useRef([
        new Animated.Value(0),
        new Animated.Value(0),
        new Animated.Value(0),
    ]).current;

    const tabs = useMemo(
        () => [
            {
                key: "home",
                label: "Home",
                icon: "home",
                route: "/dashboard",
            },
            {
                key: "calendar",
                label: "Calendar",
                icon: "calendar-outline",
                route: "/calendar",
            },
            {
                key: "history",
                label: "History",
                icon: "receipt-outline",
                route: "/expense-history",
            },
            {
                key: "account",
                label: "Account",
                icon: "person-outline",
                route: "/profile",
            },
        ],
        []
    );

    const quickActions = useMemo(
        () => [
            {
                key: "expense",
                icon: "add-outline",
                label: "Expense",
                route: "/add-expense",
                xOffset: -86,
            },
            {
                key: "analytics",
                icon: "bar-chart-outline",
                label: "Analytics",
                route: "/analytics",
                xOffset: 0,
            },
            {
                key: "reports",
                icon: "document-text-outline",
                label: "Reports",
                route: "/reports",
                xOffset: 86,
            },
        ],
        []
    );

    useEffect(() => {
        const animations = [
            Animated.timing(rotateAnim, {
                toValue: quickMenuOpen ? 1 : 0,
                duration: 220,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
            }),
            Animated.timing(overlayAnim, {
                toValue: quickMenuOpen ? 1 : 0,
                duration: 180,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
            }),
            ...actionAnims.map((anim, index) =>
                Animated.timing(anim, {
                    toValue: quickMenuOpen ? 1 : 0,
                    duration: 220 + index * 20,
                    delay: quickMenuOpen ? index * 30 : 0,
                    easing: Easing.out(Easing.ease),
                    useNativeDriver: true,
                })
            ),
        ];

        Animated.parallel(animations).start();
    }, [quickMenuOpen, rotateAnim, overlayAnim, actionAnims]);

    const closeQuickMenu = () => {
        setQuickMenuOpen(false);
    };

    const navigateTo = (route) => {
        closeQuickMenu();
        router.push(route);
    };

    const handleTabPress = (route) => {
        closeQuickMenu();
        router.replace(route);
    };

    const fabRotate = rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "45deg"],
    });

    const createActionStyle = (anim, xOffset) => ({
        opacity: anim,
        transform: [
            {
                translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [20, 0],
                }),
            },
            {
                translateX: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, xOffset],
                }),
            },
            {
                scale: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.82, 1],
                }),
            },
        ],
    });

    return (
        <>
            <Animated.View
                pointerEvents={quickMenuOpen ? "auto" : "none"}
                style={[
                    styles.overlay,
                    {
                        opacity: overlayAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 0.12],
                        }),
                    },
                ]}
            >
                <Pressable
                    style={styles.overlayPressable}
                    onPress={closeQuickMenu}
                />
            </Animated.View>

            <View style={styles.bottomWrap}>
                <View style={styles.quickActionsLayer}>
                    {quickActions.map((action, index) => (
                        <Animated.View
                            key={action.key}
                            style={[
                                styles.quickActionItem,
                                createActionStyle(
                                    actionAnims[index],
                                    action.xOffset
                                ),
                            ]}
                        >
                            <Pressable
                                style={({ pressed }) => [
                                    styles.quickActionButton,
                                    pressed && { opacity: 0.8 },
                                ]}
                                onPress={() => navigateTo(action.route)}
                            >
                                <Ionicons
                                    name={action.icon}
                                    size={24}
                                    color={colors.violet}
                                />
                            </Pressable>
                        </Animated.View>
                    ))}
                </View>

                <LinearGradient
                    colors={["#9B6BFF", "#B06CFF", "#8B5CF6"]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.bottomBar}
                >
                    <View style={styles.tabsRow}>
                        <Pressable
                            style={styles.tabItem}
                            onPress={() => handleTabPress(tabs[0].route)}
                        >
                            <Ionicons
                                name={tabs[0].icon}
                                size={22}
                                color={
                                    activeTab === "home"
                                        ? "#fff"
                                        : "rgba(255,255,255,0.72)"
                                }
                            />
                            <Text
                                style={[
                                    styles.tabText,
                                    activeTab === "home" &&
                                    styles.tabTextActive,
                                ]}
                            >
                                {tabs[0].label}
                            </Text>
                        </Pressable>

                        <Pressable
                            style={styles.tabItem}
                            onPress={() => handleTabPress(tabs[1].route)}
                        >
                            <Ionicons
                                name={tabs[1].icon}
                                size={22}
                                color={
                                    activeTab === "calendar"
                                        ? "#fff"
                                        : "rgba(255,255,255,0.72)"
                                }
                            />
                            <Text
                                style={[
                                    styles.tabText,
                                    activeTab === "calendar" &&
                                    styles.tabTextActive,
                                ]}
                            >
                                {tabs[1].label}
                            </Text>
                        </Pressable>

                        <View style={styles.centerGap} />

                        <Pressable
                            style={styles.tabItem}
                            onPress={() => handleTabPress(tabs[2].route)}
                        >
                            <Ionicons
                                name={tabs[2].icon}
                                size={22}
                                color={
                                    activeTab === "history"
                                        ? "#fff"
                                        : "rgba(255,255,255,0.72)"
                                }
                            />
                            <Text
                                style={[
                                    styles.tabText,
                                    activeTab === "history" &&
                                    styles.tabTextActive,
                                ]}
                            >
                                {tabs[2].label}
                            </Text>
                        </Pressable>

                        <Pressable
                            style={styles.tabItem}
                            onPress={() => handleTabPress(tabs[3].route)}
                        >
                            <Ionicons
                                name={tabs[3].icon}
                                size={22}
                                color={
                                    activeTab === "account"
                                        ? "#fff"
                                        : "rgba(255,255,255,0.72)"
                                }
                            />
                            <Text
                                style={[
                                    styles.tabText,
                                    activeTab === "account" &&
                                    styles.tabTextActive,
                                ]}
                            >
                                {tabs[3].label}
                            </Text>
                        </Pressable>
                    </View>
                </LinearGradient>

                <Pressable
                    style={({ pressed }) => [
                        styles.centerButtonOuter,
                        pressed && { opacity: 0.92 },
                    ]}
                    onPress={() => setQuickMenuOpen((prev) => !prev)}
                >
                    <View style={styles.centerButtonWhite}>
                        <LinearGradient
                            colors={["#9B6BFF", "#8B5CF6"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.centerButtonInner}
                        >
                            <Animated.View
                                style={{ transform: [{ rotate: fabRotate }] }}
                            >
                                <Ionicons name="add" size={34} color="#fff" />
                            </Animated.View>
                        </LinearGradient>
                    </View>
                </Pressable>
            </View>
        </>
    );
}

const createStyles = (colors) =>
    StyleSheet.create({
        overlay: {
            ...StyleSheet.absoluteFillObject,
            backgroundColor: "#000",
            zIndex: 20,
        },
        overlayPressable: {
            flex: 1,
        },
        bottomWrap: {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "flex-end",
            paddingBottom: 12,
            zIndex: 30,
        },
        quickActionsLayer: {
            position: "absolute",
            bottom: 124,
            width: 260,
            height: 70,
            alignItems: "center",
            justifyContent: "center",
            zIndex: 35,
        },
        quickActionItem: {
            position: "absolute",
        },
        quickActionButton: {
            width: 58,
            height: 58,
            borderRadius: 29,
            backgroundColor: "#fff",
            alignItems: "center",
            justifyContent: "center",
            ...appShadows.card,
            elevation: 8,
        },
        bottomBar: {
            width: "92%",
            height: 82,
            borderRadius: 34,
            justifyContent: "center",
            paddingHorizontal: 12,
            ...appShadows.card,
        },
        tabsRow: {
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
        },
        tabItem: {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            minHeight: 54,
        },
        tabText: {
            marginTop: 4,
            fontSize: 11,
            color: "rgba(255,255,255,0.72)",
            fontWeight: "600",
        },
        tabTextActive: {
            color: "#fff",
            fontWeight: "800",
        },
        centerGap: {
            width: 88,
        },
        centerButtonOuter: {
            position: "absolute",
            top: -22,
            alignSelf: "center",
            width: 82,
            height: 82,
            borderRadius: 41,
            alignItems: "center",
            justifyContent: "center",
        },
        centerButtonWhite: {
            width: 82,
            height: 82,
            borderRadius: 41,
            backgroundColor: "#fff",
            alignItems: "center",
            justifyContent: "center",
            ...appShadows.card,
            elevation: 10,
        },
        centerButtonInner: {
            width: 62,
            height: 62,
            borderRadius: 31,
            alignItems: "center",
            justifyContent: "center",
        },
    });