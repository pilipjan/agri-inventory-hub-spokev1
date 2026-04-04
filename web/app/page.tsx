"use client";

import { useEffect, useMemo, useState } from "react";

type Branch = { id: string; name: string; is_hub?: boolean };
type Product = { id: string; brand: string; category: string; base_weight_kg: number; price_per_unit: number };
type InventoryRow = { stock_level: number; product: Product };
type Transaction = {
  id?: string;
  type: string;
  quantity: number;
  created_at: string;
  status?: string | null;
  status_reason?: string | null;
  status_at?: string | null;
  from_branch?: string | null;
  to_branch?: string | null;
  from?: { name: string } | null;
  to?: { name: string } | null;
  product?: { id: string; brand: string; category?: string; price_per_unit?: number; base_weight_kg?: number } | null;
};
type LowStockRow = {
  stock_level: number;
  branch?: { name: string } | null;
  product?: { brand: string; category?: string; price_per_unit?: number; base_weight_kg?: number } | null;
};
type TxLite = { type: string; quantity: number; from_branch: string | null; to_branch: string | null };
type SnapshotRow = { stock_level: number; snapshot_month: string; branch_id: string; product?: { price_per_unit?: number } | null };
type AuditTx = {
  type: string;
  quantity: number;
  created_at: string;
  from_branch: string | null;
  to_branch: string | null;
  product?: { id: string; brand: string; category?: string; price_per_unit?: number; base_weight_kg?: number } | null;
};

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const REST = `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1`;

async function request(path: string, query = "", method: string = "GET", body?: object) {
  const url = query ? `${REST}${path}?${query}` : `${REST}${path}`;
  const res = await fetch(url, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
}

export default function Page() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [leftBranch, setLeftBranch] = useState<string>("");
  const [rightBranch, setRightBranch] = useState<string>("");
  const [leftStock, setLeftStock] = useState<InventoryRow[]>([]);
  const [rightStock, setRightStock] = useState<InventoryRow[]>([]);
  const [mode, setMode] = useState<"Sale" | "Restock" | "Transfer">("Sale");
  const [mainTab, setMainTab] = useState<"Inventory" | "Transactions" | "Analytics" | "Low Stock">("Inventory");
  const [qty, setQty] = useState<number>(1);
  const [productId, setProductId] = useState<string>("");
  const [productSearch, setProductSearch] = useState<string>("");
  const [activeBranch, setActiveBranch] = useState<string>("");
  const [toBranch, setToBranch] = useState<string>("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeStock, setActiveStock] = useState<{ product_id: string; stock_level: number }[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LowStockRow[]>([]);
  const [invChange, setInvChange] = useState<{ leftMonth: number; leftLastMonth: number; rightMonth: number; rightLastMonth: number }>({
    leftMonth: 0,
    leftLastMonth: 0,
    rightMonth: 0,
    rightLastMonth: 0
  });
  const [snapshotCompare, setSnapshotCompare] = useState<{
    leftNow: number;
    leftLast: number;
    rightNow: number;
    rightLast: number;
    hasData: boolean;
  }>({ leftNow: 0, leftLast: 0, rightNow: 0, rightLast: 0, hasData: false });
  const [auditBranch, setAuditBranch] = useState<string>("");
  const [auditStart, setAuditStart] = useState<string>("");
  const [auditEnd, setAuditEnd] = useState<string>("");
  const [auditLimit, setAuditLimit] = useState<number>(50);
  const [auditProductIds, setAuditProductIds] = useState<string[]>([]);
  const [auditProductSearch, setAuditProductSearch] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmMessage, setConfirmMessage] = useState("");
  const [confirmRequireReason, setConfirmRequireReason] = useState(false);
  const [confirmReason, setConfirmReason] = useState("");
  const [confirmAction, setConfirmAction] = useState<null | (() => Promise<void>)>(null);
  const [status, setStatus] = useState<string>("");
  const [toast, setToast] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [notes, setNotes] = useState("");
  const [salesToday, setSalesToday] = useState(0);
  const [salesYesterday, setSalesYesterday] = useState(0);
  const [topToday, setTopToday] = useState<{ name: string; qty: number }[]>([]);
  const [hourlySales, setHourlySales] = useState<number[]>([]);
  const [branchPerf, setBranchPerf] = useState<{ name: string; qty: number }[]>([]);
  const [range, setRange] = useState<"today" | "week" | "month" | "year">("today");
  const [topByCategory, setTopByCategory] = useState<{ category: string; name: string; qty: number }[]>([]);
  const [topWeekly, setTopWeekly] = useState<{ name: string; qty: number }[]>([]);
  const [topMonthly, setTopMonthly] = useState<{ name: string; qty: number }[]>([]);
  const [topView, setTopView] = useState<"category" | "week" | "month">("category");

  const leftTotal = useMemo(() => sumTotal(leftStock), [leftStock]);
  const rightTotal = useMemo(() => sumTotal(rightStock), [rightStock]);
  const lowStockCount = useMemo(
    () => leftStock.filter((r) => r.stock_level < 10).length + rightStock.filter((r) => r.stock_level < 10).length,
    [leftStock, rightStock]
  );
  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.brand.toLowerCase().includes(q));
  }, [products, productSearch]);

  useEffect(() => {
    const load = async () => {
      const b: Branch[] = await request("/branches", "select=id,name,is_hub&order=name.asc");
      const p: Product[] = await request("/products", "select=id,brand,category,base_weight_kg,price_per_unit&order=brand.asc");
      setBranches(b);
      setProducts(p);
      const hub = b.find((x) => x.is_hub) || b[0];
      const nonHub = b.find((x) => !x.is_hub) || b[1] || b[0];
      setLeftBranch(nonHub?.id || b[0]?.id || "");
      setRightBranch(hub?.id || b[1]?.id || b[0]?.id || "");
      setActiveBranch(nonHub?.id || b[0]?.id || "");
      setToBranch(hub?.id || b[1]?.id || b[0]?.id || "");
      setAuditBranch(nonHub?.id || b[0]?.id || "");
      const { startMonthDate, todayDate } = getDateRanges();
      setAuditStart(startMonthDate);
      setAuditEnd(todayDate);
      setAuditProductIds([]);
      setAuditProductSearch("");
      setProductId(p[0]?.id || "");
    };
    load().catch((e) => setStatus(e.message));
  }, []);

  const todayStr = useMemo(() => {
    const d = new Date();
    return d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }, []);

  useEffect(() => {
    if (!leftBranch || !rightBranch) return;
    refreshStocks();
    refreshActiveStock();
    refreshTransactions();
    refreshSalesSummary(range);
    refreshInventoryChange();
    refreshSnapshotCompare();
    if (mainTab === "Low Stock") refreshLowStock();
    const t = setInterval(() => {
      refreshStocks();
      refreshActiveStock();
      refreshTransactions();
      refreshSalesSummary(range);
      refreshInventoryChange();
      refreshSnapshotCompare();
      if (mainTab === "Low Stock") refreshLowStock();
    }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftBranch, rightBranch, range, mainTab]);

  async function refreshStocks() {
    const left: InventoryRow[] = await request(
      "/inventory",
      `select=stock_level,product:products(brand,category,base_weight_kg,price_per_unit)&branch_id=eq.${leftBranch}`
    );
    const right: InventoryRow[] = await request(
      "/inventory",
      `select=stock_level,product:products(brand,category,base_weight_kg,price_per_unit)&branch_id=eq.${rightBranch}`
    );
    setLeftStock(left);
    setRightStock(right);
  }

  async function refreshTransactions() {
    const { startToday } = getDateRanges();
    const tx: Transaction[] = await request(
      "/transactions",
      `select=id,type,quantity,created_at,status,from_branch,to_branch,from:branches!transactions_from_branch_fkey(name),to:branches!transactions_to_branch_fkey(name),product:products(id,brand,category,price_per_unit,base_weight_kg)&created_at=gte.${startToday}&order=created_at.desc`
    );
    setTransactions(tx);
  }

  async function refreshActiveStock() {
    if (!activeBranch) return;
    const rows: { product_id: string; stock_level: number }[] = await request(
      "/inventory",
      `select=product_id,stock_level&branch_id=eq.${activeBranch}`
    );
    setActiveStock(rows);
  }

  async function refreshLowStock() {
    const rows: LowStockRow[] = await request(
      "/inventory",
      "select=stock_level,branch:branches(name),product:products(brand,category,base_weight_kg,price_per_unit)&stock_level=lt.10&order=stock_level.asc"
    );
    setLowStockItems(rows);
  }

  async function refreshInventoryChange() {
    if (!leftBranch || !rightBranch) return;
    const { startMonth, startLastMonth, endToday } = getDateRanges();
    const branchFilter = `or=(from_branch.eq.${leftBranch},to_branch.eq.${leftBranch},from_branch.eq.${rightBranch},to_branch.eq.${rightBranch})`;
    const thisMonth: TxLite[] = await request(
      "/transactions",
      `select=type,quantity,from_branch,to_branch&${branchFilter}&created_at=gte.${startMonth}&created_at=lt.${endToday}`
    );
    const lastMonth: TxLite[] = await request(
      "/transactions",
      `select=type,quantity,from_branch,to_branch&${branchFilter}&created_at=gte.${startLastMonth}&created_at=lt.${startMonth}`
    );
    setInvChange({
      leftMonth: sumBranchNet(thisMonth, leftBranch),
      rightMonth: sumBranchNet(thisMonth, rightBranch),
      leftLastMonth: sumBranchNet(lastMonth, leftBranch),
      rightLastMonth: sumBranchNet(lastMonth, rightBranch)
    });
  }

  async function refreshSnapshotCompare() {
    if (!leftBranch || !rightBranch) return;
    const { startMonthDate, startLastMonthDate } = getDateRanges();
    try {
      const rows: SnapshotRow[] = await request(
        "/inventory_snapshots",
        `select=stock_level,snapshot_month,branch_id,product:products(price_per_unit)&branch_id=in.(${leftBranch},${rightBranch})&snapshot_month=in.(${startMonthDate},${startLastMonthDate})`
      );
      const leftNow = sumSnapshotValue(rows, leftBranch, startMonthDate);
      const leftLast = sumSnapshotValue(rows, leftBranch, startLastMonthDate);
      const rightNow = sumSnapshotValue(rows, rightBranch, startMonthDate);
      const rightLast = sumSnapshotValue(rows, rightBranch, startLastMonthDate);
      const hasData = rows.length > 0;
      setSnapshotCompare({ leftNow, leftLast, rightNow, rightLast, hasData });
    } catch {
      setSnapshotCompare({ leftNow: 0, leftLast: 0, rightNow: 0, rightLast: 0, hasData: false });
    }
  }

  async function refreshSalesSummary(windowRange: "today" | "week" | "month" | "year") {
    const { startToday, startYesterday, endToday, startWeek, startMonth, startYear } = getDateRanges();
    const todayTx: any[] = await request(
      "/transactions",
      `select=quantity,created_at,from:branches!transactions_from_branch_fkey(name),product:products(brand,category)&type=eq.Sale&created_at=gte.${startToday}&created_at=lt.${endToday}`
    );
    const yesterdayTx: any[] = await request(
      "/transactions",
      `select=quantity,product:products(brand,category)&type=eq.Sale&created_at=gte.${startYesterday}&created_at=lt.${startToday}`
    );
    const rangeStart =
      windowRange === "week" ? startWeek : windowRange === "month" ? startMonth : windowRange === "year" ? startYear : startToday;
    const rangeTx: any[] = await request(
      "/transactions",
      `select=quantity,created_at,from:branches!transactions_from_branch_fkey(name),product:products(brand,category)&type=eq.Sale&created_at=gte.${rangeStart}&created_at=lt.${endToday}`
    );
    const weekTx: any[] = await request(
      "/transactions",
      `select=quantity,product:products(brand,category)&type=eq.Sale&created_at=gte.${startWeek}&created_at=lt.${endToday}`
    );
    const monthTx: any[] = await request(
      "/transactions",
      `select=quantity,product:products(brand,category)&type=eq.Sale&created_at=gte.${startMonth}&created_at=lt.${endToday}`
    );
    setSalesToday(sumQty(todayTx));
    setSalesYesterday(sumQty(yesterdayTx));
    setTopToday(topProducts(todayTx));
    setHourlySales(groupByHour(todayTx));
    setBranchPerf(groupByBranch(rangeTx));
    setTopByCategory(topByCategoryToday(todayTx));
    setTopWeekly(topProducts(weekTx));
    setTopMonthly(topProducts(monthTx));
  }

  async function submit() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setStatus("");
    try {
      openConfirm(`Confirm ${mode}`, `Proceed with ${mode}?`, false, async () => {
      const payload: any = {
        type: mode,
        from_branch: mode === "Restock" ? null : activeBranch,
        to_branch: mode === "Sale" ? null : mode === "Restock" ? activeBranch : toBranch,
        product_id: productId,
        quantity: qty,
        status: "Posted",
        status_reason: notes.trim() || null
      };
      await request("/transactions", "", "POST", payload);
      setNotes("");
      await refreshStocks();
      await refreshTransactions();
      await refreshSalesSummary(range);
      setToast(`${mode} saved`);
      setTimeout(() => setToast(""), 2000);
      });
    } catch (e: any) {
      setStatus(e.message || "Request failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function cancelTransaction(tx: Transaction) {
    if (!tx.id) return;
    openConfirm("Cancel Transaction", "Cancel this transaction? This will mark it as canceled.", true, async () => {
      await request("/transactions", `id=eq.${tx.id}`, "PATCH", {
        status: "Canceled",
        status_reason: confirmReason || null,
        status_at: new Date().toISOString()
      });
      await refreshStocks();
      await refreshTransactions();
      await refreshSalesSummary(range);
    });
  }

  async function markNotReceived(tx: Transaction) {
    if (!tx.id) return;
    openConfirm("Mark Not Received", "Mark this transfer as NOT RECEIVED?", true, async () => {
      await request("/transactions", `id=eq.${tx.id}`, "PATCH", {
        status: "NotReceived",
        status_reason: confirmReason || null,
        status_at: new Date().toISOString()
      });
      await refreshStocks();
      await refreshTransactions();
      await refreshSalesSummary(range);
    });
  }

  function openConfirm(title: string, message: string, requireReason: boolean, action: () => Promise<void>) {
    setConfirmTitle(title);
    setConfirmMessage(message);
    setConfirmRequireReason(requireReason);
    setConfirmReason("");
    setConfirmAction(() => action);
    setConfirmOpen(true);
  }

  return (
    <>
      <div className="app">
      <nav className="sidebar">
        <div className="sidebar-header">
          <div className="brand">
            <span className="brand-dot" />
            Agri Inventory
          </div>
        </div>
        <div className="sidebar-content">
          <NavItem
            active={mainTab === "Inventory"}
            onClick={() => setMainTab("Inventory")}
            label="Inventory"
            icon={<path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />}
          />
          <NavItem
            active={mainTab === "Transactions"}
            onClick={() => setMainTab("Transactions")}
            label="Transactions"
            icon={<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />}
          />
          <NavItem
            active={mainTab === "Analytics"}
            onClick={() => setMainTab("Analytics")}
            label="Analytics"
            icon={<path d="M18 20V10M12 20V4M6 20v-6" />}
          />
          <NavItem
            active={mainTab === "Low Stock"}
            onClick={() => setMainTab("Low Stock")}
            label="Low Stock"
            icon={<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />}
          />
        </div>
      </nav>

      <div className="main-container">
        <div className="topbar">
          <div className="chip">Hub & Spoke</div>
          {status && <span className="chip">{status}</span>}
          {toast && <span className="toast">{toast}</span>}
          <div className="spacer" />
          <div className="toolbar">
            <span className="chip primary">{todayStr}</span>
            {lowStockCount > 0 && <span className="chip danger">Low stock: {lowStockCount}</span>}
          </div>
        </div>

        <div className="content">
          <div className="panel header">
            <div className="panel-header">
              <div className="panel-title">{mainTab} Overview</div>
              <span className="panel-sub">Auto-refresh 5s</span>
            </div>
            {mainTab === "Transactions" && (
              <div className="panel-body">
                <div className="tabs sub-tabs">
                  {(["Sale", "Restock", "Transfer"] as const).map((t) => (
                    <button key={t} className={`tab ${mode === t ? "active" : ""}`} onClick={() => setMode(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

        {mainTab === "Transactions" && (
          <>
            <div className="panel header">
          <div className="panel-header">
            <div className="panel-title">Transaction Entry</div>
          </div>
          <div className="panel-body">
            <div className="form-row">
              <Field label="Active Branch">
                <Select value={activeBranch} onChange={setActiveBranch} options={branches} />
              </Field>
              {mode === "Transfer" ? (
                <>
                  <button
                    className="icon-btn"
                    title="Swap from/to"
                    onClick={() => {
                      setActiveBranch(toBranch);
                      setToBranch(activeBranch);
                    }}
                  >
                    ⇄
                  </button>
                  <Field label="To">
                    <Select value={toBranch} onChange={setToBranch} options={branches} />
                  </Field>
                </>
              ) : null}
              <Field label="Product Search">
                <input
                  list={productSearch.trim().length > 0 ? "product-suggestions" : undefined}
                  value={productSearch}
                  onChange={(e) => {
                    const value = e.target.value;
                    setProductSearch(value);
                    const hit = products.find((p) => p.brand.toLowerCase() === value.toLowerCase());
                    if (hit) setProductId(hit.id);
                  }}
                  placeholder="Type to search..."
                />
                {productSearch.trim().length > 0 && (
                  <datalist id="product-suggestions">
                    {products.slice(0, 200).map((p) => (
                      <option key={p.id} value={p.brand} />
                    ))}
                  </datalist>
                )}
              </Field>
              <Field label="Product">
                <Select value={productId} onChange={setProductId} options={filteredProducts} labelKey="brand" />
              </Field>
              <Field label="Qty">
                <input type="number" min={0} value={qty} onChange={(e) => setQty(Number(e.target.value))} />
              </Field>
              <Field label="Notes (Optional)">
                <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. For North Field" />
              </Field>
              <button className="btn" onClick={submit} disabled={isSubmitting}>
                {mode}
              </button>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Transactions - {mode}</div>
            <div className="toolbar">
              <button
                className="btn secondary"
                onClick={() =>
                  printTransactions(
                    filterTxForActive(transactions, mode, activeBranch),
                    activeBranch,
                    nameFromId(branches, activeBranch),
                    mode
                  )
                }
              >
                Print
              </button>
            </div>
          </div>
          <div className="panel-body log">
            {filterTxForActive(transactions, mode, activeBranch).length === 0 && <div className="muted">No transactions yet</div>}
            {filterTxForActive(transactions, mode, activeBranch).map((t, i) => (
              <div key={i} className={`log-item ${t.status === "Canceled" || t.status === "NotReceived" ? "canceled" : ""}`}>
                {t.type} - {t.product?.brand || "Product"} - {txSign(t)}
                {Math.abs(Number(t.quantity || 0))} - {(t.from?.name || "") + (t.to?.name ? ` -> ${t.to?.name}` : "")} -{" "}
                {t.product?.price_per_unit ? `PHP ${t.product.price_per_unit.toFixed(2)}` : "PHP 0.00"} -{" "}
                PHP {txAmount(t).toFixed(2)} - {t.created_at ? new Date(t.created_at).toLocaleString() : ""}{" "}
                {t.product?.id ? `- Remaining: ${getRemaining(activeStock, t.product.id).toFixed(2)}` : ""}{" "}
                {t.type === "Transfer" && (
                  <span className={`status ${transferDirection(t, activeBranch) === "IN" ? "" : "warn"}`}>
                    {transferDirection(t, activeBranch)}
                  </span>
                )}
                {t.status && (
                  <span className={`status ${t.status === "Canceled" ? "cancel" : t.status === "NotReceived" ? "warn" : ""}`}>
                    {t.status}
                  </span>
                )}
                {t.status && t.status_reason ? ` (${t.status_reason})` : ""}
                {t.status !== "Canceled" && t.status !== "NotReceived" && (
                  <button className="btn secondary small" onClick={() => cancelTransaction(t)}>
                    Cancel
                  </button>
                )}
                {t.type === "Transfer" && t.status !== "NotReceived" && t.status !== "Canceled" && (
                  <button className="btn secondary small" onClick={() => markNotReceived(t)}>
                    Not Received
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
          </>
        )}

        {mainTab === "Inventory" && (
          <>
            <div className="panel header">
              <div className="panel-header">
                <div className="panel-title">Inventory Compare</div>
              </div>
              <div className="panel-body form-row">
                <Field label="Left Branch">
                  <Select value={leftBranch} onChange={setLeftBranch} options={branches} />
                </Field>
                <button
                  className="icon-btn"
                  title="Swap branches"
                  onClick={() => {
                    setLeftBranch(rightBranch);
                    setRightBranch(leftBranch);
                  }}
                >
                  ⇄
                </button>
                <Field label="Right Branch">
                  <Select value={rightBranch} onChange={setRightBranch} options={branches} />
                </Field>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Inventory Change (Transactions)</div>
                <div className="panel-sub">This Month vs Last Month</div>
              </div>
              <div className="panel-body log">
                <div className="log-item">
                  {nameFromId(branches, leftBranch)} - This Month: {invChange.leftMonth.toFixed(2)} | Last Month: {invChange.leftLastMonth.toFixed(2)}
                </div>
                <div className="log-item">
                  {nameFromId(branches, rightBranch)} - This Month: {invChange.rightMonth.toFixed(2)} | Last Month:{" "}
                  {invChange.rightLastMonth.toFixed(2)}
                </div>
                <div className="muted">Based on transactions (restock +, sale -, transfer in/out)</div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Inventory Snapshot (Monthly)</div>
                <div className="panel-sub">Actual stock values</div>
              </div>
              <div className="panel-body log">
                {!snapshotCompare.hasData && <div className="muted">No snapshot data yet. Run monthly snapshot first.</div>}
                {snapshotCompare.hasData && (
                  <>
                    <div className="log-item">
                      {nameFromId(branches, leftBranch)} - This Month: PHP {snapshotCompare.leftNow.toFixed(2)} | Last Month: PHP{" "}
                      {snapshotCompare.leftLast.toFixed(2)}
                    </div>
                    <div className="log-item">
                      {nameFromId(branches, rightBranch)} - This Month: PHP {snapshotCompare.rightNow.toFixed(2)} | Last Month: PHP{" "}
                      {snapshotCompare.rightLast.toFixed(2)}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Inventory Audit (Print)</div>
                <div className="panel-sub">Sales, restock, transfer in/out + remaining stock</div>
              </div>
              <div className="panel-body form-row">
                <Field label="Branch">
                  <Select value={auditBranch} onChange={setAuditBranch} options={branches} />
                </Field>
                <Field label="Start">
                  <input type="date" value={auditStart} onChange={(e) => setAuditStart(e.target.value)} />
                </Field>
                <Field label="End">
                  <input type="date" value={auditEnd} onChange={(e) => setAuditEnd(e.target.value)} />
                </Field>
                <Field label="Item">
                  <input
                    list={auditProductSearch.trim().length > 0 ? "audit-product-suggestions" : undefined}
                    value={auditProductSearch}
                    onChange={(e) => {
                      const value = e.target.value;
                      setAuditProductSearch(value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const hit = products.find((p) => p.brand.toLowerCase() === auditProductSearch.trim().toLowerCase());
                        if (!hit) return;
                        if (!auditProductIds.includes(hit.id)) {
                          setAuditProductIds([...auditProductIds, hit.id]);
                        }
                        setAuditProductSearch("");
                      }
                    }}
                    placeholder="Type product name..."
                  />
                  {auditProductSearch.trim().length > 0 && (
                    <datalist id="audit-product-suggestions">
                      {products.slice(0, 200).map((p) => (
                        <option key={p.id} value={p.brand} />
                      ))}
                    </datalist>
                  )}
                </Field>
                <button
                  className="btn secondary"
                  onClick={() => {
                    const hit = products.find((p) => p.brand.toLowerCase() === auditProductSearch.trim().toLowerCase());
                    if (!hit) return;
                    if (!auditProductIds.includes(hit.id)) {
                      setAuditProductIds([...auditProductIds, hit.id]);
                    }
                    setAuditProductSearch("");
                  }}
                >
                  Add Item
                </button>
                <button
                  className="btn secondary"
                  onClick={() => {
                    setAuditProductIds([]);
                    setAuditProductSearch("");
                  }}
                >
                  All Items
                </button>
                <Field label="Top N">
                  <input type="number" min={1} value={auditLimit} onChange={(e) => setAuditLimit(Number(e.target.value))} />
                </Field>
                <button
                  className="btn secondary"
                  onClick={() => printInventoryAudit(auditBranch, auditStart, auditEnd, auditLimit, auditProductIds)}
                >
                  Print Audit
                </button>
              </div>
              {auditProductIds.length > 0 && (
                <div className="chip-row">
                  <span className="chip">Selected: {auditProductIds.length}</span>
                  {auditProductIds.map((id) => (
                    <span key={id} className="chip">
                      {products.find((p) => p.id === id)?.brand || id}
                      <button className="chip-x" onClick={() => setAuditProductIds(auditProductIds.filter((x) => x !== id))}>
                        x
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid">
              <BranchCard title={nameFromId(branches, leftBranch)} total={leftTotal} items={filterItems(leftStock, search, category)} />
              <BranchCard title={nameFromId(branches, rightBranch)} total={rightTotal} items={filterItems(rightStock, search, category)} />
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Filters</div>
                <div className="panel-sub">Search + Category</div>
              </div>
              <div className="panel-body form-row">
                <Field label="Search">
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Integra..." />
                </Field>
                <Field label="Category">
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="all">All</option>
                    <option value="Feed">Feed</option>
                    <option value="Fertilizer">Fertilizer</option>
                  </select>
                </Field>
              </div>
            </div>
          </>
        )}

        {mainTab === "Analytics" && (
          <>
            <div className="panel kpi">
              <div className="kpi-card">
                <div className="kpi-title">Sales Today (Qty)</div>
                <div className="kpi-value">{salesToday.toFixed(0)}</div>
                <div className="bar">
                  <span style={{ width: pct(salesToday, salesYesterday) }} />
                </div>
              </div>
              <div className="kpi-card">
                <div className="kpi-title">Sales Yesterday (Qty)</div>
                <div className="kpi-value">{salesYesterday.toFixed(0)}</div>
                <div className="kpi-sub muted">Compare to today</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-title">Top Item Today</div>
                <div className="kpi-value">{topToday[0]?.name || "-"}</div>
                <div className="kpi-sub muted">Qty {topToday[0]?.qty || 0}</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-title">Demand Spread</div>
                <div className="kpi-value">{topToday.length}</div>
                <div className="kpi-sub muted">items sold today</div>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Advanced Analytics</div>
                <div className="toolbar">
                  <select value={range} onChange={(e) => setRange(e.target.value as any)}>
                    <option value="today">Today</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                    <option value="year">This Year</option>
                  </select>
                  <button className="btn secondary" onClick={() => printAnalyticsAudit(range, salesToday, salesYesterday, topToday, hourlySales, branchPerf, topView, topByCategory, topWeekly, topMonthly)}>
                    Print Analytics
                  </button>
                </div>
              </div>
              <div className="panel-body analytics">
                <div className="analytics-card">
                  <div className="panel-title">Stock Health Heatmap</div>
                  <StockHeatmap items={[...leftStock, ...rightStock]} />
                </div>
                <div className="analytics-card">
                  <div className="panel-title">Sales by Hour (Today)</div>
                  {hourlySales.every((v) => v === 0) ? (
                    <div className="muted">No sales today</div>
                  ) : (
                    <LineChart data={hourlySales} />
                  )}
                </div>
                <div className="analytics-card">
                  <div className="panel-title">Top 5 Items Today</div>
                  <div className="log">
                    {topToday.length === 0 && <div className="muted">No sales today</div>}
                    {topToday.map((t, i) => (
                      <div key={i} className="log-item">
                        {t.name} - {t.qty}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="analytics-card">
                  <div className="panel-title">Branch Performance ({range})</div>
                  <div className="log">
                    {branchPerf.length === 0 && <div className="muted">No sales</div>}
                    {branchPerf.map((b, i) => (
                      <div key={i} className="log-item">
                        {b.name} - {b.qty}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="analytics-card">
                  <div className="panel-title">Top Items</div>
                  <div className="segmented">
                    <button className={topView === "category" ? "active" : ""} onClick={() => setTopView("category")}>
                      Category Today
                    </button>
                    <button className={topView === "week" ? "active" : ""} onClick={() => setTopView("week")}>
                      This Week
                    </button>
                    <button className={topView === "month" ? "active" : ""} onClick={() => setTopView("month")}>
                      This Month
                    </button>
                  </div>
                  <div className="log">
                    {topView === "category" && topByCategory.length === 0 && <div className="muted">No sales today</div>}
                    {topView === "category" &&
                      topByCategory.map((t, i) => (
                        <div key={i} className="log-item">
                          {t.category}: {t.name} - {t.qty}
                        </div>
                      ))}
                    {topView === "week" && topWeekly.length === 0 && <div className="muted">No sales this week</div>}
                    {topView === "week" &&
                      topWeekly.slice(0, 5).map((t, i) => (
                        <div key={i} className="log-item">
                          {t.name} - {t.qty}
                        </div>
                      ))}
                    {topView === "month" && topMonthly.length === 0 && <div className="muted">No sales this month</div>}
                    {topView === "month" &&
                      topMonthly.slice(0, 5).map((t, i) => (
                        <div key={i} className="log-item">
                          {t.name} - {t.qty}
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {mainTab === "Low Stock" && (
          <>
            <div className="panel">
              <div className="panel-header">
                <div className="panel-title">Low Stock Planning</div>
                <div className="toolbar">
                  <span className="panel-sub">Items below 10</span>
                  <button className="btn secondary" onClick={() => printLowStock(lowStockItems)}>
                    Print Low Stock
                  </button>
                </div>
              </div>
              <div className="panel-body stock-list">
                {lowStockItems.length === 0 && <div className="muted">No low stock items</div>}
                {lowStockItems.map((r, i) => {
                  const unit = r.product?.base_weight_kg && r.product.base_weight_kg >= 10 ? "bag" : "kilo";
                  const price = r.product?.price_per_unit || 0;
                  const total = Number(r.stock_level || 0) * price;
                  return (
                    <div key={i} className="stock-row">
                      <div>
                        <div className="stock-name">{r.product?.brand || "Product"}</div>
                        <div className="stock-meta">
                          {r.branch?.name || "Branch"} - {r.product?.category || "-"} - {unit}
                        </div>
                      </div>
                      <div className="stock-qty low">
                        {r.stock_level} - PHP {total.toFixed(2)}
                        <span className="badge low">LOW</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
      </div>
      </div>
      {confirmOpen && (
        <div className="modal-overlay" onClick={() => setConfirmOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">{confirmTitle}</div>
            <div className="modal-body">{confirmMessage}</div>
            {confirmRequireReason && (
              <textarea
                className="modal-textarea"
                placeholder="Reason (required)"
                value={confirmReason}
                onChange={(e) => setConfirmReason(e.target.value)}
              />
            )}
            <div className="modal-actions">
              <button className="btn secondary" onClick={() => setConfirmOpen(false)}>
                Close
              </button>
              <button
                className="btn"
                onClick={async () => {
                  if (confirmRequireReason && !confirmReason.trim()) return;
                  const action = confirmAction;
                  setConfirmOpen(false);
                  if (!action) return;
                  try {
                    await action();
                  } catch (e: any) {
                    const msg = parseErrorMessage(e);
                    setStatus(msg);
                    setToast(msg);
                    setTimeout(() => setToast(""), 2500);
                  }
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function NavItem({ active, onClick, label, icon }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode }) {
  return (
    <div className={`nav-item ${active ? "active" : ""}`} onClick={onClick}>
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {icon}
      </svg>
      {label}
    </div>
  );
}

function StockHeatmap({ items }: { items: InventoryRow[] }) {
  return (
    <div className="heatmap">
      {items.map((it, i) => {
        const level = it.stock_level;
        let color = "high";
        if (level < 10) color = "low";
        else if (level < 30) color = "mid";
        return <div key={i} className={`heat-cell ${color}`} title={`${it.product.brand}: ${level}`} />;
      })}
    </div>
  );
}

function BranchCard({ title, total, items }: { title: string; total: number; items: InventoryRow[] }) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">{title}</div>
        <div className="total">Total: PHP {total.toFixed(2)}</div>
      </div>
      <div className="panel-body stock-list">
        {items.length === 0 && <div className="muted">No stock data</div>}
        {items.map((row, i) => {
          const unit = row.product.base_weight_kg >= 10 ? "bag" : "kilo";
          const price = row.product.price_per_unit || 0;
          const rowTotal = row.stock_level * price;
          return (
            <div key={i} className="stock-row">
              <div>
                <div className="stock-name">{row.product.brand}</div>
                <div className="stock-meta">
                  {row.product.category} - {unit} - PHP {price.toFixed(2)}/{unit}
                </div>
              </div>
              <div className={row.stock_level < 10 ? "stock-qty low" : "stock-qty"}>
                {row.stock_level} - PHP {rowTotal.toFixed(2)}
                {row.stock_level < 10 && <span className="badge low">LOW</span>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
  labelKey = "name"
}: {
  value: string;
  onChange: (v: string) => void;
  options: any[];
  labelKey?: string;
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o[labelKey]}
        </option>
      ))}
    </select>
  );
}

function nameFromId(list: Branch[], id: string) {
  return list.find((b) => b.id === id)?.name || "Branch";
}

function sumTotal(items: InventoryRow[]) {
  return items.reduce((sum, row) => sum + row.stock_level * (row.product.price_per_unit || 0), 0);
}

function filterItems(items: InventoryRow[], search: string, category: string) {
  return items.filter((i) => {
    const matchSearch = i.product.brand.toLowerCase().includes(search.toLowerCase());
    const matchCat = category === "all" || i.product.category === category;
    return matchSearch && matchCat;
  });
}

function sumQty(list: any[]) {
  return list.reduce((sum, t) => sum + Number(t.quantity || 0), 0);
}

function topProducts(list: any[]) {
  const map = new Map<string, number>();
  list.forEach((t) => {
    const name = t.product?.brand || "Product";
    map.set(name, (map.get(name) || 0) + Number(t.quantity || 0));
  });
  return Array.from(map.entries())
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
}

function topByCategoryToday(list: any[]) {
  const map = new Map<string, { name: string; qty: number }>();
  list.forEach((t) => {
    const category = t.product?.category || "Uncategorized";
    const name = t.product?.brand || "Product";
    const qty = Number(t.quantity || 0);
    const current = map.get(category);
    if (!current || qty > current.qty) {
      map.set(category, { name, qty });
    }
  });
  return Array.from(map.entries()).map(([category, v]) => ({ category, name: v.name, qty: v.qty }));
}

function pct(a: number, b: number) {
  const max = Math.max(a, b, 1);
  return `${Math.round((a / max) * 100)}%`;
}

function groupByHour(list: any[]) {
  const buckets = Array.from({ length: 24 }, () => 0);
  list.forEach((t) => {
    const d = new Date(t.created_at);
    const h = d.getHours();
    buckets[h] += Number(t.quantity || 0);
  });
  return buckets;
}

function groupByBranch(list: any[]) {
  const map = new Map<string, number>();
  list.forEach((t) => {
    const name = t.from?.name || "Branch";
    map.set(name, (map.get(name) || 0) + Number(t.quantity || 0));
  });
  return Array.from(map.entries())
    .map(([name, qty]) => ({ name, qty }))
    .sort((a, b) => b.qty - a.qty);
}

function getDateRanges() {
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startYesterday = new Date(startToday);
  startYesterday.setDate(startToday.getDate() - 1);
  const endToday = new Date(startToday);
  endToday.setDate(startToday.getDate() + 1);
  const startWeek = new Date(startToday);
  startWeek.setDate(startToday.getDate() - startToday.getDay());
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startLastMonth = new Date(startMonth);
  startLastMonth.setMonth(startMonth.getMonth() - 1);
  const startYear = new Date(now.getFullYear(), 0, 1);
  return {
    startToday: startToday.toISOString(),
    startYesterday: startYesterday.toISOString(),
    endToday: endToday.toISOString(),
    startWeek: startWeek.toISOString(),
    startMonth: startMonth.toISOString(),
    startLastMonth: startLastMonth.toISOString(),
    startMonthDate: startMonth.toISOString().slice(0, 10),
    startLastMonthDate: startLastMonth.toISOString().slice(0, 10),
    todayDate: startToday.toISOString().slice(0, 10),
    startYear: startYear.toISOString()
  };
}

function filterTxForActive(list: Transaction[], mode: "Sale" | "Restock" | "Transfer", branchId: string) {
  if (!branchId) return list;
  if (mode === "Sale") return list.filter((t) => t.type === "Sale" && t.from_branch === branchId);
  if (mode === "Restock") return list.filter((t) => t.type === "Restock" && t.to_branch === branchId);
  return list.filter((t) => t.type === "Transfer" && (t.from_branch === branchId || t.to_branch === branchId));
}

async function printTransactions(list: Transaction[], activeBranchId: string, activeBranchName: string, mode: "Sale" | "Restock" | "Transfer") {
  const win = window.open("", "_blank");
  if (!win) return;
  const totals = listTotals(list);
  const rows = list.length
    ? list
        .map((t) => {
          const from = t.from?.name || "";
          const to = t.to?.name || "-";
          const time = t.created_at ? new Date(t.created_at).toLocaleString() : "";
          const price = txUnitPrice(t);
          const amount = txAmount(t);
          const sign = txSign(t);
          const qty = Math.abs(Number(t.quantity || 0));
          const status = t.status ? `${t.status}${t.status_reason ? ` (${t.status_reason})` : ""}` : "";
          return `<tr><td>${t.type}</td><td>${t.product?.brand || ""}</td><td>${sign}${qty}</td><td>${from}</td><td>${to}</td><td>${price.toFixed(2)}</td><td>${amount.toFixed(2)}</td><td>${time}</td><td>${status}</td></tr>`;
        })
        .join("")
    : "<tr><td colspan='9'>No transactions</td></tr>";
  const saleTotals = totalsByType(list, "Sale");
  const restockTotals = totalsByType(list, "Restock");
  const transferTotals = totalsByType(list, "Transfer");
  const { startMonthDate, startLastMonthDate } = getDateRanges();
  let snapshotHtml = "<div class='section'><strong>Snapshot</strong></div><div>No snapshot data</div>";
  try {
    const snapRows: SnapshotRow[] = await request(
      "/inventory_snapshots",
      `select=stock_level,snapshot_month,branch_id,product:products(brand,base_weight_kg,price_per_unit)&branch_id=eq.${activeBranchId}&snapshot_month=in.(${startMonthDate},${startLastMonthDate})`
    );
    snapshotHtml = `
      <div class="section"><strong>Snapshot - Last Month (${startLastMonthDate})</strong></div>
      ${printSnapshotSection(activeBranchName, snapRows, startLastMonthDate)}
      <div class="section"><strong>Snapshot - This Month (${startMonthDate})</strong></div>
      ${printSnapshotSection(activeBranchName, snapRows, startMonthDate)}
    `;
  } catch {}
  win.document.write(`
    <html>
      <head>
        <title>Transactions</title>
        <style>
          body{font-family:Arial, sans-serif; padding:20px;}
          h1{font-size:18px;}
          table{width:100%;border-collapse:collapse;}
          th,td{border:1px solid #ddd;padding:8px;font-size:12px;text-align:left;}
          th{background:#f5f5f5;}
          .section{margin-top:18px}
          .totals{margin-top:8px;font-size:12px}
          tfoot td{font-weight:700;background:#fafafa}
          .grand-total{margin-top:10px;padding:10px;border:1px solid #ddd;background:#f7f7f7;font-size:13px;font-weight:700;display:inline-block}
        </style>
      </head>
      <body>
        <h1>Transactions - ${mode}</h1>
        <div class="totals">Branch: ${activeBranchName}</div>
        <div class="totals">Total Qty: ${totals.qty.toFixed(2)} | Total Amount: PHP ${totals.amount.toFixed(2)}</div>
        <div class="totals">Sales: ${saleTotals.qty.toFixed(2)} | PHP ${saleTotals.amount.toFixed(2)}</div>
        <div class="totals">Restock: ${restockTotals.qty.toFixed(2)} | PHP ${restockTotals.amount.toFixed(2)}</div>
        <div class="totals">Transfer: ${transferTotals.qty.toFixed(2)} | PHP ${transferTotals.amount.toFixed(2)}</div>
        <table>
          <thead>
            <tr><th>Type</th><th>Product</th><th>Qty</th><th>From</th><th>To</th><th>Price</th><th>Amount</th><th>Time</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
          <tfoot>
            <tr>
              <td colspan="2">Totals</td>
              <td>${totals.qty.toFixed(2)}</td>
              <td colspan="3"></td>
              <td>PHP ${totals.amount.toFixed(2)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
        <div class="grand-total">Grand Total Amount: PHP ${totals.amount.toFixed(2)}</div>

        ${snapshotHtml}
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

function listTotals(list: Transaction[]) {
  return list.reduce(
    (acc, t) => {
      const qty = Number(t.quantity || 0);
      const price = txUnitPrice(t);
      acc.qty += qty;
      acc.amount += qty * price;
      return acc;
    },
    { qty: 0, amount: 0 }
  );
}

function printInventorySection(title: string, items: InventoryRow[]) {
  const totalValue = sumTotal(items);
  const totalQty = items.reduce((sum, r) => sum + Number(r.stock_level || 0), 0);
  const rows = items
    .map((r) => {
      const unit = r.product.base_weight_kg >= 10 ? "bag" : "kilo";
      const price = r.product.price_per_unit || 0;
      const total = r.stock_level * price;
      return `<tr><td>${r.product.brand}</td><td>${r.stock_level}</td><td>${unit}</td><td>${price.toFixed(2)}</td><td>${total.toFixed(2)}</td></tr>`;
    })
    .join("");
  return `
    <div class="section"><strong>${title}</strong></div>
    <div class="totals">Total Qty: ${totalQty.toFixed(2)} | Total Value: PHP ${totalValue.toFixed(2)}</div>
    <table>
      <thead><tr><th>Product</th><th>Qty</th><th>Unit</th><th>Price</th><th>Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function printSnapshotSection(branchName: string, rows: SnapshotRow[], month: string) {
  const filtered = rows.filter((r) => r.snapshot_month === month);
  if (filtered.length === 0) return `<div class="totals">No snapshot data</div>`;
  const totalValue = filtered.reduce((sum, r) => sum + Number(r.stock_level || 0) * (r.product?.price_per_unit || 0), 0);
  const totalQty = filtered.reduce((sum, r) => sum + Number(r.stock_level || 0), 0);
  const body = filtered
    .map((r) => {
      const unit = r.product?.base_weight_kg && r.product.base_weight_kg >= 10 ? "bag" : "kilo";
      const price = r.product?.price_per_unit || 0;
      const total = Number(r.stock_level || 0) * price;
      return `<tr><td>${r.product?.brand || "-"}</td><td>${r.stock_level}</td><td>${unit}</td><td>${price.toFixed(
        2
      )}</td><td>${total.toFixed(2)}</td></tr>`;
    })
    .join("");
  return `
    <div class="totals">${branchName} - Total Qty: ${totalQty.toFixed(2)} | Total Value: PHP ${totalValue.toFixed(2)}</div>
    <table>
      <thead><tr><th>Product</th><th>Qty</th><th>Unit</th><th>Price</th><th>Total</th></tr></thead>
      <tbody>${body}</tbody>
    </table>
  `;
}

async function printInventoryAudit(branchId: string, startDate: string, endDate: string, limit: number, productIds: string[]) {
  if (!branchId || !startDate || !endDate) return;
  const startIso = dayStartISO(startDate);
  const endIso = dayAfterISO(endDate);
  const lastStartIso = dayStartISO(shiftMonth(startDate, -1));
  const lastEndIso = dayAfterISO(shiftMonth(endDate, -1));
  const productFilter = productIds.length > 0 ? `&product_id=in.(${productIds.join(",")})` : "";

  const tx: AuditTx[] = await request(
    "/transactions",
    `select=type,quantity,created_at,from_branch,to_branch,product:products(id,brand,category,price_per_unit,base_weight_kg)&or=(from_branch.eq.${branchId},to_branch.eq.${branchId})&created_at=gte.${startIso}&created_at=lt.${endIso}${productFilter}`
  );
  const lastTx: AuditTx[] = await request(
    "/transactions",
    `select=type,quantity,created_at,from_branch,to_branch,product:products(id,brand,category,price_per_unit,base_weight_kg)&or=(from_branch.eq.${branchId},to_branch.eq.${branchId})&created_at=gte.${lastStartIso}&created_at=lt.${lastEndIso}${productFilter}`
  );
  const inv: InventoryRow[] = await request(
    "/inventory",
    `select=stock_level,product:products(id,brand,category,base_weight_kg,price_per_unit)&branch_id=eq.${branchId}${productFilter}`
  );

  const audit = buildAuditRows(tx, lastTx, inv, branchId)
    .sort((a, b) => b.saleQty - a.saleQty)
    .slice(0, Math.max(1, limit || 1));

  const win = window.open("", "_blank");
  if (!win) return;
  const rows = audit.length
    ? audit
        .map(
          (r) =>
            `<tr><td>${r.product}</td><td>${r.saleQty.toFixed(2)}</td><td>PHP ${r.saleValue.toFixed(2)}</td><td>${r.restockQty.toFixed(
              2
            )}</td><td>${r.transferIn.toFixed(2)}</td><td>${r.transferOut.toFixed(2)}</td><td>${r.net.toFixed(
              2
            )}</td><td>${r.currentStock.toFixed(2)}</td><td>${r.lastMonthSale.toFixed(2)}</td><td>${r.price.toFixed(
              2
            )}</td><td>${r.currentValue.toFixed(2)}</td></tr>`
        )
        .join("")
    : "<tr><td colspan='11'>No data</td></tr>";

  win.document.write(`
    <html>
      <head>
        <title>Inventory Audit</title>
        <style>
          body{font-family:Arial, sans-serif; padding:20px;}
          h1{font-size:18px;}
          table{width:100%;border-collapse:collapse;margin-top:8px;}
          th,td{border:1px solid #ddd;padding:6px;font-size:12px;text-align:left;}
          th{background:#f5f5f5;}
          .totals{margin-top:6px;font-size:12px}
        </style>
      </head>
      <body>
        <h1>Inventory Audit</h1>
        <div class="totals">Branch: ${branchId}</div>
        <div class="totals">Items: ${productIds.length ? productIds.length : "All"}</div>
        <div class="totals">Range: ${startDate} to ${endDate}</div>
        <div class="totals">Top N: ${Math.max(1, limit || 1)}</div>
        <div class="totals">Net = Restock + Transfer In - Sale - Transfer Out (negative means stock decreased)</div>
        <div class="totals">Sales Value uses Sale Qty only (transfers not included)</div>
        <table>
          <thead>
            <tr>
              <th>Product</th><th>Sale Qty</th><th>Sales Value</th><th>Restock Qty</th><th>Transfer In</th><th>Transfer Out</th>
              <th>Net</th><th>Current Stock</th><th>Last Month Sale</th><th>Price</th><th>Current Value</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

function buildAuditRows(tx: AuditTx[], lastTx: AuditTx[], inv: InventoryRow[], branchId: string) {
  const map = new Map<
    string,
    { product: string; price: number; saleQty: number; restockQty: number; transferIn: number; transferOut: number; lastMonthSale: number }
  >();
  const ensure = (t: AuditTx) => {
    const p = t.product;
    if (!p) return null;
    if (!map.has(p.id)) {
      map.set(p.id, {
        product: p.brand,
        price: Number(p.price_per_unit || 0),
        saleQty: 0,
        restockQty: 0,
        transferIn: 0,
        transferOut: 0,
        lastMonthSale: 0
      });
    }
    return map.get(p.id)!;
  };

  tx.forEach((t) => {
    const row = ensure(t);
    if (!row) return;
    const qty = Number(t.quantity || 0);
    if (t.type === "Sale" && t.from_branch === branchId) row.saleQty += qty;
    if (t.type === "Restock" && t.to_branch === branchId) row.restockQty += qty;
    if (t.type === "Transfer") {
      if (t.to_branch === branchId) row.transferIn += qty;
      if (t.from_branch === branchId) row.transferOut += qty;
    }
  });

  lastTx.forEach((t) => {
    const row = ensure(t);
    if (!row) return;
    const qty = Number(t.quantity || 0);
    if (t.type === "Sale" && t.from_branch === branchId) row.lastMonthSale += qty;
  });

  const stockMap = new Map<string, number>();
  inv.forEach((r) => {
    stockMap.set(r.product.id, Number(r.stock_level || 0));
    if (!map.has(r.product.id)) {
      map.set(r.product.id, {
        product: r.product.brand,
        price: Number(r.product.price_per_unit || 0),
        saleQty: 0,
        restockQty: 0,
        transferIn: 0,
        transferOut: 0,
        lastMonthSale: 0
      });
    }
  });

  return Array.from(map.entries()).map(([id, v]) => {
    const currentStock = stockMap.get(id) || 0;
    const net = v.restockQty + v.transferIn - v.saleQty - v.transferOut;
    const currentValue = currentStock * v.price;
    const saleValue = v.saleQty * v.price;
    return {
      product: v.product,
      price: v.price,
      saleQty: v.saleQty,
      saleValue,
      restockQty: v.restockQty,
      transferIn: v.transferIn,
      transferOut: v.transferOut,
      net,
      currentStock,
      lastMonthSale: v.lastMonthSale,
      currentValue
    };
  });
}

function printLowStock(rows: LowStockRow[]) {
  const win = window.open("", "_blank");
  if (!win) return;
  const body =
    rows.length === 0
      ? "<tr><td colspan='6'>No low stock items</td></tr>"
      : rows
          .map((r) => {
            const unit = r.product?.base_weight_kg && r.product.base_weight_kg >= 10 ? "bag" : "kilo";
            const price = r.product?.price_per_unit || 0;
            const total = Number(r.stock_level || 0) * price;
            return `<tr><td>${r.branch?.name || "-"}</td><td>${r.product?.brand || "-"}</td><td>${r.product?.category || "-"}</td><td>${r.stock_level}</td><td>${unit}</td><td>${total.toFixed(
              2
            )}</td></tr>`;
          })
          .join("");
  win.document.write(`
    <html>
      <head>
        <title>Low Stock</title>
        <style>
          body{font-family:Arial, sans-serif; padding:20px;}
          h1{font-size:18px;}
          table{width:100%;border-collapse:collapse;margin-top:8px;}
          th,td{border:1px solid #ddd;padding:6px;font-size:12px;text-align:left;}
          th{background:#f5f5f5;}
        </style>
      </head>
      <body>
        <h1>Low Stock Planning</h1>
        <table>
          <thead>
            <tr><th>Branch</th><th>Product</th><th>Category</th><th>Qty</th><th>Unit</th><th>Value</th></tr>
          </thead>
          <tbody>${body}</tbody>
        </table>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

function printAnalyticsAudit(
  range: string,
  salesToday: number,
  salesYesterday: number,
  topToday: { name: string; qty: number }[],
  hourlySales: number[],
  branchPerf: { name: string; qty: number }[],
  topView: "category" | "week" | "month",
  topByCategory: { category: string; name: string; qty: number }[],
  topWeekly: { name: string; qty: number }[],
  topMonthly: { name: string; qty: number }[]
) {
  const win = window.open("", "_blank");
  if (!win) return;
  const topViewRows =
    topView === "category"
      ? topByCategory.map((t) => `${t.category}: ${t.name} - ${t.qty}`)
      : topView === "week"
      ? topWeekly.map((t) => `${t.name} - ${t.qty}`)
      : topMonthly.map((t) => `${t.name} - ${t.qty}`);
  const hourlyRows = hourlySales
    .map((v, i) => `<tr><td>${i}:00</td><td>${v}</td></tr>`)
    .join("");
  const branchRows = branchPerf.map((b) => `<tr><td>${b.name}</td><td>${b.qty}</td></tr>`).join("");
  win.document.write(`
    <html>
      <head>
        <title>Analytics Audit</title>
        <style>
          body{font-family:Arial, sans-serif; padding:20px;}
          h1{font-size:18px;}
          table{width:100%;border-collapse:collapse;margin-top:8px;}
          th,td{border:1px solid #ddd;padding:6px;font-size:12px;text-align:left;}
          th{background:#f5f5f5;}
          .section{margin-top:16px;}
        </style>
      </head>
      <body>
        <h1>Analytics Audit</h1>
        <div>Range: ${range}</div>
        <div>Sales Today (Qty): ${salesToday.toFixed(2)} | Sales Yesterday (Qty): ${salesYesterday.toFixed(2)}</div>

        <div class="section"><strong>Sales by Hour (Today)</strong></div>
        <table><thead><tr><th>Hour</th><th>Qty</th></tr></thead><tbody>${hourlyRows}</tbody></table>

        <div class="section"><strong>Top Items (Current View)</strong></div>
        <div>${topViewRows.length ? topViewRows.join("<br/>") : "No data"}</div>

        <div class="section"><strong>Branch Performance</strong></div>
        <table><thead><tr><th>Branch</th><th>Qty</th></tr></thead><tbody>${branchRows}</tbody></table>

        <div class="section"><strong>Top Items Today</strong></div>
        <div>${topToday.length ? topToday.map((t) => `${t.name} - ${t.qty}`).join("<br/>") : "No data"}</div>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

function LineChart({ data }: { data: number[] }) {
  const max = Math.max(...data, 1);
  const width = 320;
  const height = 90;
  const pad = 8;
  const step = (width - pad * 2) / (data.length - 1);
  const points = data
    .map((v, i) => {
      const x = pad + i * step;
      const y = height - pad - (v / max) * (height - pad * 2);
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <div className="line-chart">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="90" aria-label="Sales by hour line chart">
        <polyline fill="none" stroke="rgba(34,197,94,0.25)" strokeWidth="4" points={points} />
        <polyline fill="none" stroke="var(--green)" strokeWidth="2" points={points} />
        {data.map((v, i) => {
          const x = pad + i * step;
          const y = height - pad - (v / max) * (height - pad * 2);
          return <circle key={i} cx={x} cy={y} r="2.5" fill="var(--green)" opacity={v === 0 ? 0.2 : 1} />;
        })}
      </svg>
      <div className="line-chart-labels">
        {data.map((_, i) => (
          <span key={i}>{i % 3 === 0 ? i : ""}</span>
        ))}
      </div>
    </div>
  );
}

function txUnitPrice(t: Transaction) {
  return Number(t.product?.price_per_unit || 0);
}

function txAmount(t: Transaction) {
  return Number(t.quantity || 0) * txUnitPrice(t);
}

function txSign(t: Transaction) {
  if (t.type === "Restock") return "+";
  if (t.type === "Sale") return "-";
  return "";
}

function sumBranchNet(list: TxLite[], branchId: string) {
  return list.reduce((acc, t) => {
    const qty = Number(t.quantity || 0);
    if (t.type === "Restock" && t.to_branch === branchId) acc += qty;
    if (t.type === "Sale" && t.from_branch === branchId) acc -= qty;
    if (t.type === "Transfer") {
      if (t.from_branch === branchId) acc -= qty;
      if (t.to_branch === branchId) acc += qty;
    }
    return acc;
  }, 0);
}

function transferDirection(t: Transaction, branchId: string) {
  if (t.to_branch === branchId) return "IN";
  if (t.from_branch === branchId) return "OUT";
  return "";
}

function sumSnapshotValue(list: SnapshotRow[], branchId: string, month: string) {
  return list.reduce((acc, r) => {
    if (r.branch_id !== branchId) return acc;
    if (r.snapshot_month !== month) return acc;
    const price = r.product?.price_per_unit || 0;
    return acc + Number(r.stock_level || 0) * price;
  }, 0);
}

function getRemaining(list: { product_id: string; stock_level: number }[], productId: string) {
  return list.find((r) => r.product_id === productId)?.stock_level || 0;
}

function dayStartISO(dateStr: string) {
  return new Date(dateStr).toISOString();
}

function dayAfterISO(dateStr: string) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + 1);
  return d.toISOString();
}

function shiftMonth(dateStr: string, delta: number) {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + delta);
  return d.toISOString().slice(0, 10);
}

function parseErrorMessage(err: any) {
  const raw = (err?.message || "").toString();
  if (raw.includes("Insufficient stock for sale")) return "Not enough stock to complete this sale.";
  if (raw.includes("Insufficient stock for transfer")) return "Not enough stock to complete this transfer.";
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.message) return parsed.message;
  } catch {}
  return raw || "Request failed.";
}

function totalsByType(list: Transaction[], type: "Sale" | "Restock" | "Transfer") {
  return list.reduce(
    (acc, t) => {
      if (t.type !== type) return acc;
      const qty = Number(t.quantity || 0);
      const price = txUnitPrice(t);
      acc.qty += qty;
      acc.amount += qty * price;
      return acc;
    },
    { qty: 0, amount: 0 }
  );
}
