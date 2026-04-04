"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { Html5QrcodeScanner } from "html5-qrcode";

type Branch = { id: string; name: string; is_hub?: boolean };
type Product = { id: string; brand: string; category: string; base_weight_kg: number; price_per_unit: number; barcode?: string; base_unit?: string; alt_unit?: string; alt_factor?: number };
type InventoryRow = { stock_level: number; product: Product; expiry_date?: string | null };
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
  product?: { 
    id: string; 
    brand: string; 
    category?: string; 
    price_per_unit?: number; 
    base_weight_kg?: number; 
    base_unit?: string;
    alt_unit?: string; 
    alt_factor?: number 
  } | null;
  batch_number?: string | null;
  expiry_date?: string | null;
};
type LowStockRow = {
  stock_level: number;
  branch?: { name: string } | null;
  product?: { brand: string; category?: string; price_per_unit?: number; base_weight_kg?: number; alt_unit?: string; alt_factor?: number } | null;
};
type TxLite = { type: string; quantity: number; from_branch: string | null; to_branch: string | null };
type SnapshotRow = {
  stock_level: number;
  snapshot_month: string;
  branch_id: string;
  product?: { id: string; brand: string; category?: string; price_per_unit?: number; base_weight_kg?: number; alt_unit?: string; alt_factor?: number } | null;
};
type AuditTx = {
  type: string;
  quantity: number;
  created_at: string;
  from_branch: string | null;
  to_branch: string | null;
  product?: { id: string; brand: string; category?: string; price_per_unit?: number; base_weight_kg?: number; alt_unit?: string; alt_factor?: number } | null;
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



// Layout Components
function Sidebar({ currentTab, setTab, lowStockCount, todayStr, isExpanded }: { 
  currentTab: string; 
  setTab: (t: any) => void; 
  lowStockCount: number;
  todayStr: string;
  isExpanded: boolean;
}) {
  return (
    <div className={`sidebar ${isExpanded ? "expanded" : "collapsed"}`}>
      <div className="sidebar-header">
        <div className="brand" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '32px', height: '32px', background: 'var(--primary)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', color: 'white' }}>A</div>
          {isExpanded && <div>
            <div style={{ fontSize: '18px', fontWeight: '800', lineHeight: '1' }}>AGRIHUB</div>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '2px' }}>ERP SYSTEM v1.0</div>
          </div>}
        </div>
      </div>
      
      <div className="sidebar-nav">
        <NavItem
          active={currentTab === "Inventory"}
          onClick={() => setTab("Inventory")}
          label="Inventory"
          isExpanded={isExpanded}
          icon={<><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></>}
        />
        <NavItem
          active={currentTab === "Transactions"}
          onClick={() => setTab("Transactions")}
          label="Transactions"
          isExpanded={isExpanded}
          icon={<><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></>}
        />
        <NavItem
          active={currentTab === "Audit"}
          onClick={() => setTab("Audit")}
          label="Audit"
          isExpanded={isExpanded}
          icon={<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></>}
        />
        <NavItem
          active={currentTab === "Analytics"}
          onClick={() => setTab("Analytics")}
          label="Analytics"
          isExpanded={isExpanded}
          icon={<><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></>}
        />
        <NavItem
          active={currentTab === "Low Stock"}
          onClick={() => setTab("Low Stock")}
          label="Low Stock"
          isExpanded={isExpanded}
          icon={<><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></>}
        />
      </div>

      <div style={{ marginTop: 'auto', padding: isExpanded ? '16px' : '8px' }}>
        <div className="glass-panel" style={{ padding: isExpanded ? '16px' : '8px', textAlign: 'center', borderRadius: '16px' }}>
          <div className="pulse-dot" style={{ width: '8px', height: '8px', background: 'var(--primary)', borderRadius: '50%', margin: '0 auto 8px' }}></div>
          {isExpanded && <>
            <div style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '1px' }}>SYSTEM STATUS</div>
            <div style={{ fontSize: '10px', color: 'var(--primary)', marginTop: '4px' }}>• Live Monitoring</div>
          </>}
        </div>
      </div>
    </div>
  );
}

function NavItem({ active, onClick, label, icon, isExpanded }: { active: boolean; onClick: () => void; label: string; icon: React.ReactNode; isExpanded: boolean }) {
  return (
    <div className={`nav-link ${active ? "active" : ""}`} onClick={onClick} title={!isExpanded ? label : ""}>
      <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ width: '20px', height: '20px' }}>
        {icon}
      </svg>
      {isExpanded && <span>{label}</span>}
    </div>
  );
}

interface FormFieldProps {
  label: string;
  children: React.ReactNode;
}

function FormField({ label, children }: FormFieldProps) {
  return (
    <div className="field-group">
      <div className="field-label">{label}</div>
      {children}
    </div>
  );
}

export default function Page() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [leftBranch, setLeftBranch] = useState<string>("");
  const [rightBranch, setRightBranch] = useState<string>("");
  const [leftStock, setLeftStock] = useState<InventoryRow[]>([]);
  const [rightStock, setRightStock] = useState<InventoryRow[]>([]);
  const [mode, setMode] = useState<"Sale" | "Restock" | "Transfer">("Sale");
  const [mainTab, setMainTab] = useState<"Inventory" | "Transactions" | "Analytics" | "Low Stock" | "Audit">("Inventory");
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(true);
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
  const [uomMode, setUomMode] = useState<"base" | "alt">("base");
  const [expiryDate, setExpiryDate] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [salesToday, setSalesToday] = useState(0);
  const [salesYesterday, setSalesYesterday] = useState(0);
  const [topToday, setTopToday] = useState<{ name: string; qty: number }[]>([]);
  const [hourlySales, setHourlySales] = useState<number[]>([]);
  const [branchPerf, setBranchPerf] = useState<{ name: string; qty: number }[]>([]);
  const [range, setRange] = useState<"today" | "week" | "month" | "year">("today");
  const [isScanning, setIsScanning] = useState(false);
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
      const p: Product[] = await request("/products", "select=id,brand,category,base_weight_kg,price_per_unit,barcode&order=brand.asc");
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

  const activeProduct = useMemo(() => products.find((p) => p.id === productId), [products, productId]);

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
      `select=stock_level,product:products(brand,category,base_weight_kg,price_per_unit,barcode)&branch_id=eq.${leftBranch}`
    );
    const right: InventoryRow[] = await request(
      "/inventory",
      `select=stock_level,product:products(brand,category,base_weight_kg,price_per_unit,barcode)&branch_id=eq.${rightBranch}`
    );
    setLeftStock(left);
    setRightStock(right);
  }

  async function refreshTransactions() {
    const { startToday } = getDateRanges();
    const tx: Transaction[] = await request(
      "/transactions",
      `select=id,type,quantity,created_at,status,status_reason,batch_number,from_branch,to_branch,from:branches!transactions_from_branch_fkey(name),to:branches!transactions_to_branch_fkey(name),product:products(id,brand,category,price_per_unit,base_weight_kg,base_unit,barcode)&created_at=gte.${startToday}&order=created_at.desc`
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
    const activeProduct = products.find((p) => p.id === productId);
    const finalQty = uomMode === "alt" && activeProduct?.alt_factor ? qty * activeProduct.alt_factor : qty;

    openConfirm(`Confirm ${mode}`, `Proceed with ${mode}?`, false, async () => {
      setIsSubmitting(true);
      setStatus("");
      try {
        await request("/transactions", "", "POST", {
          type: mode,
          quantity: finalQty,
          product_id: productId,
          from_branch: mode === "Restock" ? null : activeBranch,
          to_branch: mode === "Sale" ? null : mode === "Restock" ? activeBranch : toBranch,
          status_reason: notes.trim() || null,
          batch_number: batchNumber || null,
          expiry_date: expiryDate || null
        });
        setQty(1);
        setNotes("");
        setBatchNumber("");
        setExpiryDate("");
        await refreshStocks();
        await refreshTransactions();
        await refreshSalesSummary(range);
        setToast(`${mode} saved`);
        setTimeout(() => setToast(""), 2000);
      } catch (e: any) {
        setStatus(e.message || "Request failed");
      } finally {
        setIsSubmitting(false);
      }
    });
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

  async function markReceived(tx: Transaction) {
    if (!tx.id) return;
    openConfirm("Confirm Received", `Confirm that the transfer of ${tx.quantity} ${tx.product?.base_unit || 'kg'} of ${tx.product?.brand} has been received?`, false, async () => {
      await request("/transactions", `id=eq.${tx.id}`, "PATCH", {
        status: "Received",
        status_at: new Date().toISOString()
      });
      await refreshTransactions();
      setToast("Transfer marked as Received ✓");
      setTimeout(() => setToast(""), 2500);
    });
  }

  async function markNotReceived(tx: Transaction) {
    if (!tx.id) return;
    openConfirm("Mark Not Received", `Mark transfer of ${tx.product?.brand} as NOT RECEIVED? This will flag it for review.`, true, async () => {
      await request("/transactions", `id=eq.${tx.id}`, "PATCH", {
        status: "NotReceived",
        status_reason: confirmReason || null,
        status_at: new Date().toISOString()
      });
      await refreshStocks();
      await refreshTransactions();
      await refreshSalesSummary(range);
      setToast("Transfer flagged as Not Received");
      setTimeout(() => setToast(""), 2500);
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

  useEffect(() => {
    // Collapse sidebar on small screens initially
    if (window.innerWidth <= 1024) {
      setIsSidebarExpanded(false);
    }
  }, []);

  return (
    <div className="app-layout">
      {/* Mobile Backdrop */}
      <div 
        className={`mobile-backdrop ${isSidebarExpanded ? 'visible' : ''}`} 
        onClick={() => setIsSidebarExpanded(false)}
      />
      
      <Sidebar 
        currentTab={mainTab} 
        setTab={(tab) => {
          setMainTab(tab);
          if (window.innerWidth <= 1024) setIsSidebarExpanded(false);
        }} 
        lowStockCount={lowStockCount} 
        todayStr={todayStr}
        isExpanded={isSidebarExpanded}
      />

      <main className="main-content">
        <div className="top-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button 
              className="btn-icon" 
              onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
              style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '8px', cursor: 'pointer', color: 'white' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
            <div className="page-title">{mainTab}</div>
          </div>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            {status && (
              <span className="badge badge-success" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="pulse-dot" style={{ width: '8px', height: '8px', background: 'var(--primary)', borderRadius: '50%' }}></span>
                {status}
              </span>
            )}
            {toast && <div className="glass-panel" style={{ padding: '8px 16px', fontSize: '12px', border: '1px solid var(--primary)', color: 'white' }}>{toast}</div>}
            <div className="text-muted text-sm font-medium">{todayStr}</div>
          </div>
        </div>

        <div className="dashboard-grid">
          {mainTab === "Transactions" && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-panel">
                <div className="panel-header" style={{ marginBottom: '20px' }}>
                  <div className="page-title" style={{ fontSize: '18px' }}>Create Transaction</div>
                  <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
                    <button className={`btn-primary ${mode === 'Sale' ? '' : 'secondary'}`} onClick={() => setMode('Sale')}>Sale</button>
                    <button className={`btn-primary ${mode === 'Restock' ? '' : 'secondary'}`} onClick={() => setMode('Restock')}>Restock</button>
                    <button className={`btn-primary ${mode === 'Transfer' ? '' : 'secondary'}`} onClick={() => setMode('Transfer')}>Transfer</button>
                  </div>
                </div>
                
                <div className="form-grid">
                  <FormField label="Active Branch">
                    <Select value={activeBranch} onChange={setActiveBranch} options={branches} />
                  </FormField>
                  {mode === "Transfer" && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'center', margin: '-10px 0 -10px' }}>
                        <button 
                          className="btn-icon" 
                          onClick={() => {
                            const tmp = activeBranch;
                            setActiveBranch(toBranch);
                            setToBranch(tmp);
                          }}
                          style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--primary)', zIndex: 1 }}
                          title="Swap Branches"
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 3 21 8 16 13"></polyline><line x1="3" y1="8" x2="21" y2="8"></line><polyline points="8 21 3 16 8 11"></polyline><line x1="3" y1="16" x2="21" y2="16"></line></svg>
                        </button>
                      </div>
                      <FormField label="To Branch">
                        <Select value={toBranch} onChange={setToBranch} options={branches} />
                      </FormField>
                    </>
                  )}
                  <FormField label="Search Product">
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        placeholder="Type brand name..."
                        style={{ flex: 1 }}
                        value={productSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProductSearch(val);
                          const hit = products.find(p => p.brand.toLowerCase() === val.toLowerCase());
                          if (hit) setProductId(hit.id);
                          setSearch(val);
                        }}
                      />
                      <button 
                        className="btn-primary secondary" 
                        style={{ padding: '8px', width: '42px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                        title="Scan Barcode"
                        onClick={() => setIsScanning(true)}
                      >
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
                      </button>
                    </div>
                  </FormField>
                  <FormField label="Select Product">
                    <Select value={productId} onChange={setProductId} options={filteredProducts.map(p => ({id: p.id, name: p.brand}))} />
                  </FormField>
                  
                  <FormField label="Unit Mode">
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className={`btn-primary ${uomMode === "base" ? "" : "secondary"}`}
                              onClick={() => setUomMode("base")}>
                        Base ({activeProduct?.base_unit || "kg"})
                      </button>
                      <button className={`btn-primary ${uomMode === "alt" ? "" : "secondary"}`}
                              onClick={() => setUomMode("alt")}>
                        {activeProduct?.alt_unit || "Sack"} ({activeProduct?.alt_factor || 50}kg)
                      </button>
                    </div>
                  </FormField>
                  <FormField label="Quantity">
                    <input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                  </FormField>
                  <FormField label="Batch #">
                    <input type="text" value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="Optional" />
                  </FormField>
                  <FormField label="Expiry Date">
                    <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
                  </FormField>
                </div>

                <div style={{ marginTop: '20px' }}>
                  <FormField label="Notes">
                    <textarea style={{ width: '100%', minHeight: '80px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', padding: '12px', color: 'white' }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Transaction notes..." />
                  </FormField>
                </div>

                <button className="btn-primary" style={{ width: '100%', marginTop: '24px', padding: '14px', fontSize: '16px', fontWeight: '600' }} onClick={submit} disabled={isSubmitting}>
                  {isSubmitting ? "Processing..." : `Confirm ${mode}`}
                </button>
              </div>

              <div className="glass-panel">
                <div className="panel-header" style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="page-title" style={{ fontSize: '18px' }}>Today's {mode} Log</div>
                  <button
                    style={{
                      fontSize: '13px',
                      padding: '8px 18px',
                      background: 'var(--primary)',
                      border: 'none',
                      borderRadius: '10px',
                      color: 'white',
                      fontWeight: '700',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: '0 4px 14px rgba(16,185,129,0.35)',
                      transition: 'all 0.2s ease'
                    }}
                    onMouseOver={e => (e.currentTarget.style.background = 'var(--primary-hover)')}
                    onMouseOut={e => (e.currentTarget.style.background = 'var(--primary)')}
                    onClick={() => printTransactions(filterTxForActive(transactions, mode, activeBranch), activeBranch, nameFromId(branches, activeBranch), mode)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>
                    </svg>
                    Print Report
                  </button>
                </div>
                <div className="log-container" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {filterTxForActive(transactions, mode, activeBranch).length === 0 && <div className="text-muted" style={{ padding: '20px', textAlign: 'center' }}>No transactions recorded today.</div>}
                  {filterTxForActive(transactions, mode, activeBranch).map((t, i) => {
                    const isTransfer = t.type === "Transfer";
                    const isCanceled = t.status === "Canceled";
                    const isReceived = t.status === "Received";
                    const isNotReceived = t.status === "NotReceived";
                    const borderColor = isCanceled
                      ? 'rgba(244,63,94,0.2)'
                      : isReceived
                      ? 'rgba(16,185,129,0.25)'
                      : isNotReceived
                      ? 'rgba(251,191,36,0.25)'
                      : 'rgba(255,255,255,0.05)';
                    return (
                      <div key={i} style={{
                        background: isCanceled ? 'rgba(244,63,94,0.05)' : isReceived ? 'rgba(16,185,129,0.05)' : isNotReceived ? 'rgba(251,191,36,0.05)' : 'rgba(255,255,255,0.03)',
                        padding: '16px',
                        borderRadius: '12px',
                        border: `1px solid ${borderColor}`,
                        opacity: isCanceled ? 0.6 : 1,
                        transition: 'all 0.2s ease'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start', gap: '12px' }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                              <span className="font-bold text-white" style={{ fontSize: '15px' }}>{t.product?.brand}</span>
                              {isCanceled && <span className="badge badge-danger" style={{ fontSize: '10px' }}>CANCELED</span>}
                              {isReceived && <span className="badge badge-success" style={{ fontSize: '10px' }}>✓ RECEIVED</span>}
                              {isNotReceived && <span className="badge badge-warning" style={{ fontSize: '10px' }}>⚠ NOT RECEIVED</span>}
                            </div>
                            <div className="text-xs text-muted" style={{ lineHeight: '1.6' }}>
                              <span>{t.quantity} {t.product?.base_unit || 'kg'}</span>
                              <span style={{ margin: '0 6px', opacity: 0.4 }}>•</span>
                              <span>{new Date(t.created_at!).toLocaleTimeString()}</span>
                              {isTransfer && t.from?.name && t.to?.name && (
                                <span style={{ display: 'block', marginTop: '2px', color: 'var(--primary)' }}>
                                  {t.from.name} → {t.to.name}
                                </span>
                              )}
                              {t.batch_number && <span style={{ display: 'block', color: 'var(--primary)', marginTop: '2px' }}>Batch: {t.batch_number}</span>}
                              {isNotReceived && t.status_reason && <span style={{ display: 'block', color: 'var(--accent-amber)', marginTop: '2px' }}>Reason: {t.status_reason}</span>}
                            </div>
                          </div>
                          <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px', minWidth: '120px' }}>
                            <div className="font-bold text-emerald" style={{ fontSize: '16px' }}>PHP {txAmount(t).toFixed(2)}</div>
                            {!isCanceled && !isReceived && !isNotReceived && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
                                {isTransfer && (
                                  <>
                                    <button
                                      onClick={() => markReceived(t)}
                                      style={{
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid rgba(16,185,129,0.4)',
                                        background: 'rgba(16,185,129,0.1)',
                                        color: 'var(--primary)',
                                        fontSize: '12px',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                      }}
                                    >✓ Received</button>
                                    <button
                                      onClick={() => markNotReceived(t)}
                                      style={{
                                        padding: '6px 12px',
                                        borderRadius: '8px',
                                        border: '1px solid rgba(251,191,36,0.4)',
                                        background: 'rgba(251,191,36,0.08)',
                                        color: 'var(--accent-amber)',
                                        fontSize: '12px',
                                        fontWeight: '700',
                                        cursor: 'pointer',
                                        transition: 'all 0.2s'
                                      }}
                                    >✗ Not Received</button>
                                  </>
                                )}
                                <button
                                  onClick={() => cancelTransaction(t)}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    border: 'none',
                                    background: 'transparent',
                                    color: 'var(--accent-rose)',
                                    fontSize: '11px',
                                    cursor: 'pointer',
                                    opacity: 0.7
                                  }}
                                >Cancel</button>
                              </div>
                            )}
                            {(isCanceled || isReceived || isNotReceived) && (
                              <div className="text-xs text-muted" style={{ textAlign: 'right' }}>No further actions</div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {mainTab === "Inventory" && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
               <div className="glass-panel" style={{ padding: '20px' }}>
                <div className="panel-header" style={{ marginBottom: '16px' }}>
                  <div className="page-title" style={{ fontSize: '16px' }}>Stock View Filters</div>
                </div>
                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <input 
                      type="text" 
                      placeholder="Filter visible stock by name..." 
                      value={search} 
                      onChange={(e) => setSearch(e.target.value)}
                      style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'white' }}
                    />
                  </div>
                  <div style={{ width: '200px' }}>
                    <select 
                      value={category} 
                      onChange={(e) => setCategory(e.target.value)}
                      style={{ width: '100%', padding: '10px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'white' }}
                    >
                      <option value="all">All Categories</option>
                      {Array.from(new Set(products.map(p => p.category))).map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="inventory-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(450px, 1fr))', gap: '24px' }}>
                <BranchCard title={nameFromId(branches, leftBranch)} total={sumTotal(filterItems(leftStock, search, category))} items={filterItems(leftStock, search, category)} />
                <BranchCard title={nameFromId(branches, rightBranch)} total={sumTotal(filterItems(rightStock, search, category))} items={filterItems(rightStock, search, category)} />
              </div>
            </div>
          )}

          {mainTab === "Audit" && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div className="panel-header" style={{ marginBottom: '20px' }}>
                  <div className="page-title" style={{ fontSize: '20px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    Comprehensive Inventory Audit
                  </div>
                  <button 
                    onClick={() => printInventoryAudit(auditBranch, auditStart, auditEnd, auditLimit, auditProductIds)}
                    className="btn btn-primary"
                    style={{ padding: '10px 24px', fontSize: '14px', fontWeight: 'bold' }}
                  >
                    Generate Printable Report
                  </button>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                  <FormField label="Target Branch">
                    <select 
                      value={auditBranch} 
                      onChange={(e) => setAuditBranch(e.target.value)}
                      style={{ width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'white' }}
                    >
                      <option value="">All Branches</option>
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </FormField>
                  
                  <FormField label="Start Date">
                    <input 
                      type="date" 
                      value={auditStart} 
                      onChange={(e) => setAuditStart(e.target.value)}
                      style={{ width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'white' }}
                    />
                  </FormField>
                  
                  <FormField label="End Date">
                    <input 
                      type="date" 
                      value={auditEnd} 
                      onChange={(e) => setAuditEnd(e.target.value)}
                      style={{ width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'white' }}
                    />
                  </FormField>
                  
                  <FormField label="Item Search">
                    <input 
                      type="text" 
                      placeholder="e.g. Integra, Hog Feed..." 
                      value={auditProductSearch}
                      onChange={(e) => setAuditProductSearch(e.target.value)}
                      style={{ width: '100%', padding: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-light)', borderRadius: '8px', color: 'white' }}
                    />
                  </FormField>
                </div>

                <div style={{ marginTop: '24px', padding: '16px', background: 'rgba(52, 211, 153, 0.03)', border: '1px solid rgba(52, 211, 153, 0.1)', borderRadius: '12px' }}>
                  <div className="text-sm text-muted">
                    <strong>Report Tip:</strong> This audit includes all stock movements (Sales, Restocks, and Transfers) for the selected period. Use "All Branches" to see global movement.
                  </div>
                </div>
              </div>
            </div>
          )}

          {mainTab === "Analytics" && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-panel">
                <div className="panel-header" style={{ marginBottom: '24px' }}>
                  <div className="page-title" style={{ fontSize: '18px' }}>Performance Analytics</div>
                  <div style={{ display: 'flex', gap: '12px' }}>
                     <Select 
                      value={range} 
                      onChange={(v) => setRange(v as any)} 
                      options={[
                        {id: 'today', name: 'Today'},
                        {id: 'week', name: 'This Week'},
                        {id: 'month', name: 'This Month'},
                        {id: 'year', name: 'This Year'}
                      ]} 
                    />
                    <button className="btn-primary secondary" style={{ fontSize: '12px', padding: '8px 16px' }} 
                            onClick={() => printAnalyticsAudit(range, salesToday, salesYesterday, topToday, hourlySales, branchPerf, topView, topByCategory, topWeekly, topMonthly)}>
                      Print Analytics
                    </button>
                  </div>
                </div>
                
                <div className="stats-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px' }}>
                  <div className="glass-panel" style={{ padding: '24px', background: 'rgba(255,255,255,0.02)' }}>
                    <div className="stat-label mb-4" style={{ letterSpacing: '1px', color: 'var(--primary)' }}>STOCK HEALTH DISTRIBUTION</div>
                    <StockHeatmap items={[...leftStock, ...rightStock]} />
                    <div className="text-xs text-muted mt-4" style={{ textAlign: 'center' }}>Green: Healthy (&gt;30) | Yellow: Mid (10-30) | Red: Low (&lt;10)</div>
                  </div>
                  
                  <div className="glass-panel" style={{ padding: '24px', background: 'rgba(255,255,255,0.02)' }}>
                    <div className="stat-label mb-4" style={{ letterSpacing: '1px', color: 'var(--primary)' }}>SALES PERFORMANCE BY BRANCH</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {branchPerf.length === 0 && <div className="text-muted text-sm">No sales data for this period.</div>}
                      {branchPerf.map((b, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                          <div>
                            <span className="text-sm font-bold text-white">{b.name}</span>
                            <div className="text-xs text-muted">Active Branch</div>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <span className="stat-value text-emerald" style={{ fontSize: '20px' }}>{b.qty}</span>
                            <div className="text-xs text-muted">units sold</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="glass-panel" style={{ marginTop: '24px', padding: '24px', background: 'rgba(255,255,255,0.02)' }}>
                   <div className="stat-label mb-4" style={{ letterSpacing: '1px', color: 'var(--primary)' }}>TOP PERFORMING PRODUCTS</div>
                   <div className="inventory-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '16px' }}>
                      {topToday.slice(0, 4).map((t, i) => (
                        <div key={i} className="stat-card" style={{ padding: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px' }}>
                          <div className="text-xs text-muted font-bold mb-1">RANK #{i+1}</div>
                          <div className="font-bold text-white mb-2">{t.name}</div>
                          <div className="text-emerald font-bold" style={{ fontSize: '24px' }}>{t.qty} <span className="text-xs font-normal text-muted">sold</span></div>
                        </div>
                      ))}
                   </div>
                </div>
              </div>
            </div>
          )}

          {mainTab === "Low Stock" && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-panel">
                <div className="panel-header" style={{ marginBottom: '24px' }}>
                  <div className="page-title" style={{ fontSize: '18px' }}>Procurement & Restock Planning</div>
                  <button className="btn-primary" style={{ padding: '10px 20px' }} onClick={() => printLowStock(lowStockItems)}>
                    Generate Shopping List
                  </button>
                </div>
                
                <div className="inventory-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
                  {lowStockItems.length === 0 && (
                    <div className="glass-panel" style={{ gridColumn: '1/-1', padding: '40px', textAlign: 'center', background: 'rgba(52, 211, 153, 0.05)', border: '1px solid rgba(52, 211, 153, 0.2)' }}>
                      <div className="text-emerald font-bold" style={{ fontSize: '18px' }}>Perfect Stock Levels!</div>
                      <div className="text-muted text-sm mt-2">No items are currently below the critical threshold of 10 units.</div>
                    </div>
                  )}
                  {lowStockItems.map((r, i) => (
                    <div key={i} className="product-card" style={{ padding: '20px', position: 'relative', overflow: 'hidden' }}>
                      <div style={{ position: 'absolute', top: '0', right: '0', background: 'var(--rose)', color: 'white', padding: '4px 12px', fontSize: '10px', fontWeight: '800', borderRadius: '0 0 0 12px' }}>CRITICAL</div>
                      <div className="text-xs text-muted font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--primary)' }}>{r.branch?.name}</div>
                      <div className="font-bold text-white mb-1" style={{ fontSize: '16px' }}>{r.product?.brand}</div>
                      <div className="text-xs text-muted mb-4">{r.product?.category}</div>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                        <div>
                          <div className="text-rose font-bold" style={{ fontSize: '28px', lineHeight: '1' }}>{r.stock_level}</div>
                          <div className="text-xs text-muted font-bold">UNITS REMAINING</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="text-white font-bold text-sm">PHP {(r.product?.price_per_unit || 0).toFixed(2)}</div>
                          <div className="text-xs text-muted">Per Unit</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-panel" style={{ background: 'rgba(52, 211, 153, 0.03)', border: '1px solid rgba(52, 211, 153, 0.1)' }}>
                 <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <div style={{ padding: '12px', background: 'rgba(52, 211, 153, 0.1)', borderRadius: '12px' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                    </div>
                    <div>
                      <div className="font-bold text-white">Procurement Tip</div>
                      <div className="text-sm text-muted">Consider batching your restock for items in the same category to optimize delivery costs.</div>
                    </div>
                 </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {confirmOpen && (
        <div className="modal-overlay" onClick={() => setConfirmOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px', width: '90%' }}>
            <div className="modal-title" style={{ fontSize: '20px', marginBottom: '12px' }}>{confirmTitle}</div>
            <div className="modal-body" style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>{confirmMessage}</div>
            {confirmRequireReason && (
              <textarea
                className="modal-textarea"
                placeholder="Please provide a reason..."
                value={confirmReason}
                onChange={(e) => setConfirmReason(e.target.value)}
                style={{ width: '100%', marginBottom: '20px', minHeight: '100px' }}
              />
            )}
            <div className="modal-actions" style={{ display: 'flex', gap: '12px' }}>
              <button className="btn secondary" style={{ flex: 1, padding: '12px', background: 'rgba(255,255,255,0.05)', color: 'white', border: '1px solid var(--border-light)' }} onClick={() => setConfirmOpen(false)}>
                Cancel
              </button>
              <button
                className="btn-primary"
                style={{ flex: 1, padding: '12px' }}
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

      {isScanning && (
        <div className="modal-overlay" style={{ zIndex: 3000 }}>
          <div className="modal" style={{ maxWidth: '500px', width: '95%', padding: '0', overflow: 'hidden', background: '#000' }}>
            <div style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--panel-bg)', borderBottom: '1px solid var(--border-light)' }}>
              <div className="page-title" style={{ fontSize: '16px' }}>Scan Product Barcode</div>
              <button 
                className="btn secondary" 
                style={{ padding: '4px 12px', fontSize: '12px' }}
                onClick={() => setIsScanning(false)}
              >
                Close
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <Scanner 
                onResult={(result) => {
                  const hit = products.find(p => (p as any).barcode === result || p.brand.toLowerCase() === result.toLowerCase());
                  if (hit) {
                    setProductId(hit.id);
                    setProductSearch(hit.brand);
                    setIsScanning(false);
                    setToast(`Scanned: ${hit.brand} ✓`);
                    setTimeout(() => setToast(""), 2000);
                  } else {
                    setToast(`Not found: ${result}`);
                    setTimeout(() => setToast(""), 2000);
                  }
                }} 
              />
              <div style={{ position: 'absolute', bottom: '20px', left: '0', right: '0', textAlign: 'center', pointerEvents: 'none' }}>
                <div style={{ display: 'inline-block', padding: '8px 16px', background: 'rgba(0,0,0,0.6)', borderRadius: '20px', color: 'white', fontSize: '12px', border: '1px solid rgba(255,255,255,0.2)' }}>
                  Align barcode within the guide
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Scanner({ onResult }: { onResult: (res: string) => void }) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: { width: 250, height: 250 }, rememberLastUsedCamera: true },
      /* verbose= */ false
    );
    scanner.render(
      (decodedText) => {
        onResult(decodedText);
        scanner.clear();
      },
      (error) => {}
    );
    return () => {
      scanner.clear().catch(e => console.error("Failed to clear scanner", e));
    };
  }, [onResult]);

  return <div id="reader" style={{ width: '100%', minHeight: '300px', background: '#000' }}></div>;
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
    <div className="glass-panel">
      <div className="panel-header" style={{ borderBottom: '1px solid var(--border-light)', marginBottom: '16px', paddingBottom: '12px' }}>
        <div className="page-title" style={{ fontSize: '18px' }}>{title}</div>
        <div className="text-emerald font-bold">Total: PHP {total.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
      </div>
      <div className="inventory-grid" style={{ gridTemplateColumns: '1fr', gap: '12px' }}>
        {items.length === 0 && <div className="text-muted text-sm">No stock data available for this branch.</div>}
        {items.map((row, i) => {
          const unit = row.product.base_unit || (row.product.base_weight_kg >= 10 ? "bag" : "kg");
          const price = row.product.price_per_unit || 0;
          const isExpiringSoon = row.expiry_date && new Date(row.expiry_date) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          const altValue = row.product.alt_factor ? row.stock_level / row.product.alt_factor : null;

          return (
            <div key={i} className="product-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div className="font-bold text-white" style={{ fontSize: '15px' }}>
                    {row.product.brand}
                    {isExpiringSoon && <span className="badge badge-warning ml-2">EXPIRING SOON</span>}
                  </div>
                  <div className="text-muted text-xs" style={{ marginTop: '4px' }}>
                    {row.product.category} • PHP {price.toFixed(2)}/{unit}
                    {row.expiry_date && <span className="ml-2 text-rose">Exp: {row.expiry_date}</span>}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className={`font-bold ${row.stock_level < 10 ? "text-rose" : "text-emerald"}`} style={{ fontSize: '16px' }}>
                    {row.stock_level} {unit}
                  </div>
                  {altValue !== null && (
                    <div className="text-muted text-xs">
                      ({altValue.toFixed(1)} {row.product.alt_unit || "Sacks"})
                    </div>
                  )}
                  {row.stock_level < 10 && <span className="badge badge-danger" style={{ marginTop: '4px', display: 'inline-block' }}>LOW STOCK</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// FormField is defined at the top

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
  if (!branchId) return [];
  const today = new Date().toISOString().slice(0, 10);
  return list.filter((t) => {
    if (t.type !== mode) return false;
    const txDate = t.created_at ? new Date(t.created_at).toISOString().slice(0, 10) : "";
    if (txDate !== today) return false;

    if (mode === "Sale") return t.from_branch === branchId;
    if (mode === "Restock") return t.to_branch === branchId;
    return t.from_branch === branchId || t.to_branch === branchId;
  });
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
  // The snapshot month is the first day of the audit start month
  const snapshotMonth = startDate.slice(0, 7) + "-01";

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

  // Fetch last month's snapshot for opening stock
  let snapshots: SnapshotRow[] = [];
  try {
    snapshots = await request(
      "/inventory_snapshots",
      `select=stock_level,snapshot_month,branch_id,product:products(id,brand,price_per_unit)&branch_id=eq.${branchId}&snapshot_month=eq.${snapshotMonth}`
    );
  } catch { /* snapshot table may be empty */ }

  const audit = buildAuditRows(tx, lastTx, inv, branchId, snapshots)
    .sort((a, b) => b.saleQty - a.saleQty)
    .slice(0, Math.max(1, limit || 9999));

  const win = window.open("", "_blank");
  if (!win) return;

  const rows = audit.length
    ? audit.map((r) => {
        const tallies = Math.abs((r.openingStock + r.net) - r.currentStock) < 0.01;
        const rowStyle = tallies ? '' : 'background:#fff3cd';
        const discrepancy = (r.openingStock + r.net) - r.currentStock;
        const discStr = Math.abs(discrepancy) < 0.01 ? '<span style="color:green">✓ OK</span>' : `<span style="color:red">${discrepancy > 0 ? '+' : ''}${discrepancy.toFixed(2)}</span>`;
        return `<tr style="${rowStyle}"><td>${r.product}</td><td>${r.openingStock.toFixed(2)}</td><td>${r.saleQty.toFixed(2)}</td><td>${r.restockQty.toFixed(2)}</td><td>${r.transferIn.toFixed(2)}</td><td>${r.transferOut.toFixed(2)}</td><td>${r.net.toFixed(2)}</td><td>${r.currentStock.toFixed(2)}</td><td>${discStr}</td><td>${r.price.toFixed(2)}</td><td>PHP ${r.currentValue.toFixed(2)}</td></tr>`;
      }).join("")
    : "<tr><td colspan='11'>No data</td></tr>";

  win.document.write(`
    <html>
      <head>
        <title>Inventory Audit</title>
        <style>
          body{font-family:Arial, sans-serif; padding:20px;}
          h1{font-size:20px; margin-bottom:4px;}
          .meta{font-size:12px; color:#555; margin-bottom:2px;}
          .legend{margin-top:8px; font-size:11px; color:#666; padding:8px; background:#f9f9f9; border:1px solid #ddd; border-radius:4px;}
          table{width:100%;border-collapse:collapse;margin-top:12px;}
          th,td{border:1px solid #ddd;padding:7px;font-size:12px;text-align:left;}
          th{background:#e8f5e9; font-weight:700;}
          .grand{margin-top:10px; font-weight:bold; font-size:13px;}
          @media print { .no-print { display:none; } }
        </style>
      </head>
      <body>
        <h1>📋 Inventory Audit Report</h1>
        <div class="meta">Branch ID: ${branchId}</div>
        <div class="meta">Audit Period: ${startDate} → ${endDate}</div>
        <div class="meta">Opening Stock Reference: ${snapshotMonth} Snapshot</div>
        <div class="meta">Generated: ${new Date().toLocaleString()}</div>
        <div class="legend">
          <strong>Formula Check:</strong> Opening Stock + Net Change = Current Stock (✓ OK = tallied | highlighted row = discrepancy)<br/>
          Net Change = Restock + Transfer In − Sales − Transfer Out
        </div>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Opening Stock</th>
              <th>Sales (−)</th>
              <th>Restock (+)</th>
              <th>Transfer In (+)</th>
              <th>Transfer Out (−)</th>
              <th>Net Change</th>
              <th>Current Stock</th>
              <th>Tally Check</th>
              <th>Unit Price</th>
              <th>Stock Value</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="grand">Total Current Stock Value: PHP ${audit.reduce((s, r) => s + r.currentValue, 0).toFixed(2)}</div>
      </body>
    </html>
  `);
  win.document.close();
  win.focus();
  win.print();
}

function buildAuditRows(tx: AuditTx[], lastTx: AuditTx[], inv: InventoryRow[], branchId: string, snapshots: SnapshotRow[] = []) {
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

  // Build snapshot map: product_id -> opening stock level
  const snapshotMap = new Map<string, number>();
  snapshots.forEach((s) => {
    if (s.product?.id) snapshotMap.set(s.product.id, Number(s.stock_level || 0));
  });

  return Array.from(map.entries()).map(([id, v]) => {
    const currentStock = stockMap.get(id) || 0;
    const net = v.restockQty + v.transferIn - v.saleQty - v.transferOut;
    const currentValue = currentStock * v.price;
    const saleValue = v.saleQty * v.price;
    // Use snapshot if available, else calculate backwards
    const openingStock = snapshotMap.has(id) ? snapshotMap.get(id)! : currentStock - net;
    return {
      product: v.product,
      price: v.price,
      saleQty: v.saleQty,
      saleValue,
      restockQty: v.restockQty,
      transferIn: v.transferIn,
      transferOut: v.transferOut,
      net,
      openingStock,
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
