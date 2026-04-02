import { View, Text, ScrollView, StyleSheet, Alert, useWindowDimensions, Pressable } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import Svg, { G, Path, Circle } from "react-native-svg";
import AppInput from "../components/AppInput";
import FilterPills from "../components/FilterPills";
import { spacing, radius, appShadows } from "../styles/theme";
import API from "../utils/api";
import { useTheme } from "../utils/ThemeContext";

const GST_OPTIONS = [
    { key: "5", label: "5%" }, { key: "12", label: "12%" },
    { key: "18", label: "18%" }, { key: "28", label: "28%" },
];
const DISTRIBUTION_FILTERS = [
    { key: "all", label: "All" }, { key: "today", label: "Today" },
    { key: "week", label: "Week" }, { key: "month", label: "Month" },
];
const PIE_COLORS = ["#6C63FF", "#22C55E", "#F59E0B", "#F43F5E", "#0EA5E9", "#A855F7", "#14B8A6", "#F97316"];
const TOOL_OPTIONS = [
    { key: "gst", label: "GST", icon: "receipt-outline", grad: ["#6C63FF", "#A855F7"] },
    { key: "inclusive", label: "Inclusive", icon: "git-branch-outline", grad: ["#0EA5E9", "#2563EB"] },
    { key: "profitloss", label: "Profit/Loss", icon: "trending-up-outline", grad: ["#22C55E", "#2DD4BF"] },
    { key: "burn", label: "Burn Rate", icon: "flame-outline", grad: ["#F43F5E", "#EC4899"] },
    { key: "runway", label: "Runway", icon: "airplane-outline", grad: ["#F59E0B", "#F97316"] },
    { key: "salary", label: "Salary", icon: "people-outline", grad: ["#A855F7", "#7C3AED"] },
    { key: "invoice", label: "Invoice", icon: "document-text-outline", grad: ["#14B8A6", "#0EA5E9"] },
    { key: "distribution", label: "Distribution", icon: "pie-chart-outline", grad: ["#8B5CF6", "#EC4899"] },
];

function polarToCartesian(cx, cy, r, angle) {
    const rad = (angle - 90) * (Math.PI / 180);
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}
function describeArc(cx, cy, r, startAngle, endAngle) {
    const s = polarToCartesian(cx, cy, r, endAngle);
    const e = polarToCartesian(cx, cy, r, startAngle);
    return [`M ${cx} ${cy}`, `L ${s.x} ${s.y}`, `A ${r} ${r} 0 ${endAngle - startAngle <= 180 ? "0" : "1"} 0 ${e.x} ${e.y}`, "Z"].join(" ");
}
function ResponsivePieChart({ data, size }) {
    const total = data.reduce((s, i) => s + i.value, 0);
    const r = size / 2 - 8, cx = size / 2, cy = size / 2;
    let cur = 0;
    return (
        <Svg width={size} height={size}><G>
            {data.map((item, idx) => {
                let sl = total > 0 ? (item.value / total) * 360 : 0;
                if (sl === 360) sl = 359.99; // SVG arc issue with 360 deg
                const s = cur; cur += sl;
                if (sl <= 0) return null;
                return <Path key={idx} d={describeArc(cx, cy, r, s, cur)} fill={item.color} />;
            })}
            <Circle cx={cx} cy={cy} r={0} fill="transparent" />
        </G></Svg>
    );
}
function RRow({ label, value, highlight, last }) {
    const { colors } = useTheme();
    const rS = useMemo(() => createRS(colors), [colors]);

    return (
        <View style={[rS.row, last && { borderBottomWidth: 0 }]}>
            <Text style={rS.label}>{label}</Text>
            <Text style={[rS.value, highlight && rS.hi]}>{value}</Text>
        </View>
    );
}
const createRS = (colors) => StyleSheet.create({
    row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
    label: { color: colors.textSecondary, fontSize: 13, flex: 1 },
    value: { color: colors.textPrimary, fontSize: 14, fontWeight: "800" },
    hi: { color: "#6C63FF", fontSize: 16 },
});

export default function FinancialToolsScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const { width } = useWindowDimensions();
    const pieSize = width < 768 ? Math.min(width - 120, 260) : Math.min(width - 180, 320);
    const [selectedTool, setSelectedTool] = useState("gst");
    const [gstAmt, setGstAmt] = useState(""); const [gstRate, setGstRate] = useState("18");
    const [inclTotal, setInclTotal] = useState(""); const [inclRate, setInclRate] = useState("18");
    const [revenue, setRevenue] = useState(""); const [totalExp, setTotalExp] = useState("");
    const [monthlyExp, setMonthlyExp] = useState("");
    const [cashInBank, setCashInBank] = useState(""); const [burnRate, setBurnRate] = useState("");
    const [baseSalary, setBaseSalary] = useState(""); const [pf, setPf] = useState("");
    const [esi, setEsi] = useState(""); const [bonus, setBonus] = useState(""); const [benefits, setBenefits] = useState("");
    const [itemPrice, setItemPrice] = useState(""); const [qty, setQty] = useState(""); const [invRate, setInvRate] = useState("18");
    const [distFilter, setDistFilter] = useState("all");
    const [distData, setDistData] = useState([]); const [distLoading, setDistLoading] = useState(false);

    const safeGoBack = () => { try { if (router.canGoBack?.()) { router.back(); return; } } catch { } router.replace("/dashboard"); };
    const toN = (v) => { const n = Number(v); return Number.isNaN(n) ? 0 : n; };
    const fmt = (v) => "Rs." + Number(v || 0).toFixed(2);

    useEffect(() => { if (selectedTool === "distribution") loadDist(); }, [selectedTool, distFilter]);
    const loadDist = async () => {
        try { setDistLoading(true); const r = await API.get("/reports/expense-distribution?filter=" + distFilter); setDistData(r.data || []); }
        catch { Alert.alert("Error", "Failed to load expense distribution"); }
        finally { setDistLoading(false); }
    };

    const gstR = useMemo(() => { const a = toN(gstAmt), r = toN(gstRate), g = (a * r) / 100; return { gstValue: g, total: a + g, cgst: g / 2, sgst: g / 2 }; }, [gstAmt, gstRate]);
    const inclR = useMemo(() => { const t = toN(inclTotal), r = toN(inclRate), d = 100 + r, b = d > 0 ? (t * 100) / d : 0, g = t - b; return { baseAmount: b, gstValue: g, cgst: g / 2, sgst: g / 2 }; }, [inclTotal, inclRate]);
    const plR = useMemo(() => { const rev = toN(revenue), exp = toN(totalExp), d = rev - exp; if (d > 0) return { type: "Profit", amount: d, percent: exp > 0 ? (d / exp) * 100 : 0 }; if (d < 0) return { type: "Loss", amount: Math.abs(d), percent: exp > 0 ? (Math.abs(d) / exp) * 100 : 0 }; return { type: "Break-even", amount: 0, percent: 0 }; }, [revenue, totalExp]);
    const burnR = useMemo(() => toN(monthlyExp), [monthlyExp]);
    const runR = useMemo(() => { const b = toN(burnRate); return b <= 0 ? 0 : toN(cashInBank) / b; }, [cashInBank, burnRate]);
    const salR = useMemo(() => toN(baseSalary) + toN(pf) + toN(esi) + toN(bonus) + toN(benefits), [baseSalary, pf, esi, bonus, benefits]);
    const invR = useMemo(() => { const s = toN(itemPrice) * toN(qty), g = (s * toN(invRate)) / 100; return { subtotal: s, gstValue: g, finalTotal: s + g }; }, [itemPrice, qty, invRate]);
    const distSum = useMemo(() => { const total = distData.reduce((s, i) => s + Number(i.total || 0), 0); return { total, rows: distData.map(i => ({ category: i.category, total: Number(i.total || 0), percent: total > 0 ? (Number(i.total || 0) / total) * 100 : 0 })) }; }, [distData]);
    const pieData = useMemo(() => distSum.rows.map((i, idx) => ({ name: i.category, value: i.total, color: PIE_COLORS[idx % PIE_COLORS.length] })), [distSum]);
    const activeTool = TOOL_OPTIONS.find(t => t.key === selectedTool) || TOOL_OPTIONS[0];

    return (
        <View style={styles.screen}>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                <LinearGradient colors={["#6C63FF", "#A855F7", "#EC4899"]} style={styles.heroBg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                    <Pressable onPress={safeGoBack} style={styles.backBtn}>
                        <View style={styles.backCircle}><Ionicons name="chevron-back" size={20} color={colors.textPrimary} /></View>
                    </Pressable>
                    <Text style={styles.pageTitle}>Financial Tools</Text>
                    <Text style={styles.pageSubtitle}>Business and finance calculators</Text>
                </LinearGradient>

                <View style={styles.toolGrid}>
                    {TOOL_OPTIONS.map((tool) => (
                        <Pressable key={tool.key} style={[styles.toolTile, selectedTool === tool.key && styles.toolTileActive]} onPress={() => setSelectedTool(tool.key)}>
                            <LinearGradient colors={selectedTool === tool.key ? tool.grad : ["rgba(255,255,255,0.06)", "rgba(255,255,255,0.03)"]} style={styles.toolTileIcon}>
                                <Ionicons name={tool.icon} size={20} color={selectedTool === tool.key ? "#fff" : colors.textMuted} />
                            </LinearGradient>
                            <Text style={[styles.toolTileLabel, selectedTool === tool.key && styles.toolTileLabelActive]}>{tool.label}</Text>
                        </Pressable>
                    ))}
                </View>

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <LinearGradient colors={activeTool.grad} style={styles.cardHeaderIcon}><Ionicons name={activeTool.icon} size={16} color="#fff" /></LinearGradient>
                        <Text style={styles.cardTitle}>{activeTool.label}</Text>
                    </View>

                    {selectedTool === "gst" && (<><AppInput label="Amount" placeholder="Enter amount" keyboardType="numeric" value={gstAmt} onChangeText={setGstAmt} /><Text style={styles.fieldLabel}>GST RATE</Text><FilterPills options={GST_OPTIONS} selected={gstRate} onSelect={setGstRate} /><View style={styles.resultCard}><RRow label="GST Amount" value={fmt(gstR.gstValue)} /><RRow label="CGST" value={fmt(gstR.cgst)} /><RRow label="SGST" value={fmt(gstR.sgst)} /><RRow label="Total with GST" value={fmt(gstR.total)} highlight last /></View></>)}
                    {selectedTool === "inclusive" && (<><AppInput label="Total Amount (GST Included)" placeholder="Enter total" keyboardType="numeric" value={inclTotal} onChangeText={setInclTotal} /><Text style={styles.fieldLabel}>GST RATE</Text><FilterPills options={GST_OPTIONS} selected={inclRate} onSelect={setInclRate} /><View style={styles.resultCard}><RRow label="Base Amount" value={fmt(inclR.baseAmount)} highlight /><RRow label="GST Amount" value={fmt(inclR.gstValue)} /><RRow label="CGST" value={fmt(inclR.cgst)} /><RRow label="SGST" value={fmt(inclR.sgst)} last /></View></>)}
                    {selectedTool === "profitloss" && (<><AppInput label="Revenue" placeholder="Enter revenue" keyboardType="numeric" value={revenue} onChangeText={setRevenue} /><AppInput label="Total Expenses" placeholder="Enter expenses" keyboardType="numeric" value={totalExp} onChangeText={setTotalExp} /><View style={styles.resultCard}><View style={[styles.plBanner, plR.type === "Profit" ? styles.plProfit : plR.type === "Loss" ? styles.plLoss : styles.plBreak]}><Ionicons name={plR.type === "Profit" ? "trending-up" : plR.type === "Loss" ? "trending-down" : "remove-outline"} size={20} color={plR.type === "Profit" ? "#22C55E" : plR.type === "Loss" ? "#FF6B6B" : "#F59E0B"} /><Text style={[styles.plText, { color: plR.type === "Profit" ? "#22C55E" : plR.type === "Loss" ? "#FF6B6B" : "#F59E0B" }]}>{plR.type}</Text></View><RRow label="Amount" value={fmt(plR.amount)} highlight /><RRow label="Percentage" value={plR.percent.toFixed(2) + "%"} last /></View></>)}
                    {selectedTool === "burn" && (<><AppInput label="Total Monthly Expenses" placeholder="Enter monthly expenses" keyboardType="numeric" value={monthlyExp} onChangeText={setMonthlyExp} /><View style={styles.resultCard}><RRow label="Monthly Burn Rate" value={fmt(burnR)} highlight last /></View></>)}
                    {selectedTool === "runway" && (<><AppInput label="Cash in Bank" placeholder="Enter cash in bank" keyboardType="numeric" value={cashInBank} onChangeText={setCashInBank} /><AppInput label="Monthly Burn Rate" placeholder="Enter burn rate" keyboardType="numeric" value={burnRate} onChangeText={setBurnRate} /><View style={styles.resultCard}><RRow label="Startup Runway" value={runR.toFixed(2) + " months"} highlight last /></View></>)}
                    {selectedTool === "salary" && (<><AppInput label="Base Salary" placeholder="Enter base salary" keyboardType="numeric" value={baseSalary} onChangeText={setBaseSalary} /><AppInput label="PF" placeholder="Enter PF" keyboardType="numeric" value={pf} onChangeText={setPf} /><AppInput label="ESI" placeholder="Enter ESI" keyboardType="numeric" value={esi} onChangeText={setEsi} /><AppInput label="Bonus" placeholder="Enter bonus" keyboardType="numeric" value={bonus} onChangeText={setBonus} /><AppInput label="Additional Benefits" placeholder="Enter benefits" keyboardType="numeric" value={benefits} onChangeText={setBenefits} /><View style={styles.resultCard}><RRow label="Total CTC" value={fmt(salR)} highlight last /></View></>)}
                    {selectedTool === "invoice" && (<><AppInput label="Item Price" placeholder="Enter item price" keyboardType="numeric" value={itemPrice} onChangeText={setItemPrice} /><AppInput label="Quantity" placeholder="Enter quantity" keyboardType="numeric" value={qty} onChangeText={setQty} /><Text style={styles.fieldLabel}>GST RATE</Text><FilterPills options={GST_OPTIONS} selected={invRate} onSelect={setInvRate} /><View style={styles.resultCard}><RRow label="Subtotal" value={fmt(invR.subtotal)} /><RRow label="GST Amount" value={fmt(invR.gstValue)} /><RRow label="Final Total" value={fmt(invR.finalTotal)} highlight last /></View></>)}
                    {selectedTool === "distribution" && (<>
                        <Text style={styles.fieldLabel}>FILTER PERIOD</Text>
                        <FilterPills options={DISTRIBUTION_FILTERS} selected={distFilter} onSelect={setDistFilter} />
                        {distLoading ? (<View style={styles.emptyBox}><Ionicons name="hourglass-outline" size={28} color={colors.textMuted} /><Text style={styles.emptyText}>Loading...</Text></View>) : distSum.rows.length === 0 ? (<View style={styles.emptyBox}><Ionicons name="pie-chart-outline" size={28} color={colors.textMuted} /><Text style={styles.emptyText}>No data for this filter</Text></View>) : (
                            <><View style={styles.resultCard}>{distSum.rows.map((item, idx) => (<View key={idx} style={styles.distRow}><View style={[styles.distDot, { backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }]} /><Text style={styles.distLabel}>{item.category}</Text><Text style={styles.distPct}>{item.percent.toFixed(1)}%</Text><Text style={styles.distVal}>{fmt(item.total)}</Text></View>))}<View style={styles.distTotal}><Text style={styles.distTotalLabel}>Total</Text><Text style={styles.distTotalVal}>{fmt(distSum.total)}</Text></View></View>
                                {pieData.length > 0 && (<View style={styles.pieCard}><View style={styles.cardHeader}><LinearGradient colors={["#8B5CF6", "#EC4899"]} style={styles.cardHeaderIcon}><Ionicons name="pie-chart-outline" size={16} color="#fff" /></LinearGradient><Text style={styles.cardTitle}>Category Pie Chart</Text></View><View style={styles.chartCenterWrap}><ResponsivePieChart data={pieData} size={pieSize} /></View><View style={styles.legendWrap}>{pieData.map((item, idx) => (<View key={idx} style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: item.color }]} /><Text style={styles.legendText}>{item.name} - {fmt(item.value)}</Text></View>))}</View></View>)}</>
                        )}
                    </>)}
                </View>
            </ScrollView>
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bgDark },
    content: { paddingBottom: 48 },
    heroBg: { paddingTop: 52, paddingBottom: 28, paddingHorizontal: spacing.xl, marginBottom: spacing.base },
    backBtn: { marginBottom: spacing.md, alignSelf: "flex-start" },
    backCircle: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface1, borderWidth: 1, borderColor: colors.glassBorder, alignItems: "center", justifyContent: "center" },
    pageTitle: { fontSize: 28, fontWeight: "900", color: "#fff", letterSpacing: -0.5, marginBottom: 4 },
    pageSubtitle: { color: "rgba(255,255,255,0.85)", fontSize: 14 },
    toolGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, paddingHorizontal: spacing.xl, marginBottom: spacing.base },
    toolTile: { width: "22%", alignItems: "center", backgroundColor: colors.surface1, borderRadius: radius.lg, padding: spacing.sm, borderWidth: 1, borderColor: colors.glassBorder, gap: 5 },
    toolTileActive: { borderColor: "#6C63FF", backgroundColor: "rgba(108,99,255,0.1)" },
    toolTileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    toolTileLabel: { fontSize: 9, fontWeight: "700", color: colors.textMuted, textAlign: "center" },
    toolTileLabelActive: { color: "#6C63FF" },
    card: { backgroundColor: colors.surface1, borderRadius: radius.xl, padding: spacing.base, marginHorizontal: spacing.xl, borderWidth: 1, borderColor: colors.glassBorder, ...appShadows.card },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: spacing.md },
    cardHeaderIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
    cardTitle: { fontSize: 15, fontWeight: "800", color: colors.textPrimary },
    fieldLabel: { fontSize: 11, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 1.2, marginBottom: spacing.sm, marginTop: spacing.xs },
    resultCard: { backgroundColor: colors.surface2, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.border },
    plBanner: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1 },
    plProfit: { backgroundColor: "rgba(34,197,94,0.1)", borderColor: "rgba(34,197,94,0.25)" },
    plLoss: { backgroundColor: "rgba(255,107,107,0.1)", borderColor: "rgba(255,107,107,0.25)" },
    plBreak: { backgroundColor: "rgba(245,158,11,0.1)", borderColor: "rgba(245,158,11,0.25)" },
    plText: { fontSize: 16, fontWeight: "900" },
    distRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
    distDot: { width: 8, height: 8, borderRadius: 4 },
    distLabel: { flex: 1, color: colors.textSecondary, fontSize: 13 },
    distPct: { color: colors.textMuted, fontSize: 12, fontWeight: "600", marginRight: 4 },
    distVal: { color: colors.textPrimary, fontSize: 13, fontWeight: "800" },
    distTotal: { flexDirection: "row", justifyContent: "space-between", paddingTop: spacing.sm, marginTop: spacing.xs },
    distTotalLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: "700" },
    distTotalVal: { color: "#6C63FF", fontSize: 15, fontWeight: "900" },
    pieCard: { backgroundColor: colors.surface2, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md, borderWidth: 1, borderColor: colors.border },
    chartCenterWrap: { width: "100%", alignItems: "center", justifyContent: "center", marginTop: spacing.sm },
    legendWrap: { width: "100%", marginTop: spacing.lg, gap: spacing.sm },
    legendItem: { flexDirection: "row", alignItems: "center" },
    legendDot: { width: 10, height: 10, borderRadius: 5, marginRight: 10 },
    legendText: { color: colors.textSecondary, fontSize: 13, flex: 1, lineHeight: 20 },
    emptyBox: { alignItems: "center", paddingVertical: spacing.xl, gap: 8 },
    emptyText: { color: colors.textMuted, fontSize: 13 },
});