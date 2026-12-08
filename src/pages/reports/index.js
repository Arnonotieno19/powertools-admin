import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import ErrorState from "@/components/common/ErrorState";
import { PERMISSIONS } from "@/config/permissions";
import { reportService } from "@/services/reportService";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency } from "@/utils/format";
import { downloadCsv } from "@/utils/csv";
import { downloadXlsx, downloadPdf } from "@/utils/dataExport";
import styles from "@/styles/Reports.module.css";

const moneyKeys = new Set([
  "revenue",
  "estimatedGrossProfit",
  "averageOrderValue",
  "retailRevenue",
  "wholesaleRevenue",
  "inventoryValue",
  "cogs",
  "received",
  "averageOrder",
  "grossProductSales", "retailGrossProductSales", "wholesaleGrossProductSales", "retailDiscounts", "wholesaleDiscounts", "discounts", "netProductSales", "totalProductRevenue", "refunds", "netSalesAfterRefunds", "taxes", "deliveryCharges", "confirmedPayments", "outstandingPayments", "retailNetSales", "wholesaleNetSales",
]);
const labels = {
  revenue: "Revenue",
  orders: "Orders",
  estimatedGrossProfit: "Estimated Gross Profit",
  estimatedGrossMargin: "Estimated Gross Margin",
  averageOrderValue: "Average Order Value",
  retailRevenue: "Retail Revenue",
  wholesaleRevenue: "Wholesale Revenue",
  grossProductSales: "Gross Product Sales",
  retailGrossProductSales: "Retail Gross Sales",
  wholesaleGrossProductSales: "Wholesale Gross Sales",
  retailDiscounts: "Retail Discounts",
  wholesaleDiscounts: "Wholesale Discounts",
  discounts: "Discounts",
  netProductSales: "Net Product Sales",
  totalProductRevenue: "Total Product Revenue",
  refunds: "Refunds",
  netSalesAfterRefunds: "Net Sales After Refunds",
  taxes: "Taxes",
  deliveryCharges: "Delivery Charges",
  confirmedPayments: "Confirmed Payments",
  outstandingPayments: "Outstanding Payments",
  retailNetSales: "Retail Net Sales",
  wholesaleNetSales: "Wholesale Net Sales",
  retailOnlyOrders: "Retail Only Orders",
  wholesaleOnlyOrders: "Wholesale Only Orders",
  mixedOrders: "Mixed Orders",
  retailUnitsSold: "Retail Units Sold",
  wholesaleUnitsSold: "Wholesale Units Sold",
  inventoryValue: "Inventory Value",
  received: "Orders Received",
  pending: "Pending Orders",
  processing: "Processing",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  averageProcessing: "Average Processing Time",
  averageFulfilment: "Average Fulfilment Time",
  totalSkus: "Total SKUs",
  availableUnits: "Available Units",
  reservedUnits: "Reserved Units",
  damagedUnits: "Damaged Units",
  lowStock: "Low Stock",
  outOfStock: "Out of Stock",
  newCustomers: "New Customers",
  returningCustomers: "Returning Customers",
  retailCustomers: "Retail Customers",
  wholesaleCustomers: "Wholesale Customers",
  averageOrders: "Average Orders / Customer",
  activeAccounts: "Active Wholesale Accounts",
  pendingApplications: "Pending Applications",
  successful: "Successful Payments",
  failed: "Failed Payments",
};
const display = (key, value) =>
  moneyKeys.has(key)
    ? formatCurrency(value)
    : ["estimatedGrossMargin", "margin"].includes(
          key,
        )
      ? `${value}%`
      : typeof value === "number"
        ? value.toLocaleString("en-KE")
        : value;
const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
function reportDates(range, customFrom, customTo) {
  const end = new Date();
  end.setHours(0, 0, 0, 0);
  let start = new Date(end);
  if (range === "Last 7 Days") start.setDate(start.getDate() - 6);
  else if (range === "Last 30 Days") start.setDate(start.getDate() - 29);
  else if (range === "This Month") start = new Date(end.getFullYear(), end.getMonth(), 1);
  else if (range === "Last Month") {
    start = new Date(end.getFullYear(), end.getMonth() - 1, 1);
    end.setDate(0);
  } else if (range === "Custom") return { from: customFrom || undefined, to: customTo || undefined };
  return { from: dateKey(start), to: dateKey(end) };
}
const roleTabs = {
  OWNER: [
    "Overview",
    "Sales",
    "Profitability",
    "Orders",
    "Inventory",
    "Customers",
    "Wholesale",
    "Payments",
  ],
  INVENTORY_STAFF: ["Inventory"],
  ORDER_STAFF: ["Orders"],
  ADMIN: ["Overview", "Orders", "Inventory", "Customers", "Wholesale"],
};
const visibleData = (tab, data, financial) =>
  financial
    ? data
    : tab === "Overview"
      ? { orders: data.orders }
      : tab === "Inventory"
        ? Object.fromEntries(
            Object.entries(data).filter(([key]) => key !== "inventoryValue"),
          )
        : tab === "Wholesale"
          ? Object.fromEntries(
              Object.entries(data).filter(
                ([key]) =>
                  !["revenue", "averageOrder"].includes(key),
              ),
            )
          : data;
function Kpis({ data, exclude = [] }) {
  return (
    <section className={styles.summary}>
      {Object.entries(data)
        .filter(
          ([key, value]) =>
            !exclude.includes(key) &&
            !Array.isArray(value) &&
            typeof value !== "object",
        )
        .map(([key, value]) => (
          <article className={styles.card} key={key}>
            <small>{labels[key] || key.replaceAll(/([A-Z])/g, " $1")}</small>
            <strong>{display(key, value)}</strong>
          </article>
        ))}
    </section>
  );
}
function OperationalTable({ title, rows }) {
  return (
    <section className={styles.card}>
      <h3>{title}</h3>
      <div className={styles.list}>
        {rows.map(([label, value]) => (
          <div className={styles.row} key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
function RankedBars({ title, rows, formatter = value => Number(value).toLocaleString("en-KE") }) {
  const values = (rows || []).filter(row => Number.isFinite(Number(row.value))).slice(0, 10);
  const max = Math.max(1, ...values.map(row => Number(row.value)));
  return <section className={styles.card}><h3>{title}</h3><div className={styles.rankList}>{values.length ? values.map((row, index) => <div className={styles.rankItem} key={`${row.name}-${index}`}><div className={styles.rankLabel}><span>{row.name}</span><strong>{formatter(row.value)}</strong></div><div className={styles.rankTrack}><div className={styles.rankFill} style={{ width: `${Math.max(2, Number(row.value) / max * 100)}%` }} /></div></div>) : <p>No records for this period.</p>}</div></section>;
}
export default function Reports() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const financial = Boolean(
    user?.permissions?.includes(PERMISSIONS.REPORT_FINANCIAL),
  );
  const tabs = roleTabs[user?.role] || roleTabs.ADMIN;
  const [range, setRange] = useState("Last 30 Days");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [purchaseMode, setPurchaseMode] = useState("");
  const [orderType, setOrderType] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [data, setData] = useState(null);
  const [dataKey, setDataKey] = useState("");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const requestedTab =
    typeof router.query.tab === "string" ? router.query.tab : tabs[0];
  const effectiveTab = tabs.includes(requestedTab) ? requestedTab : tabs[0];
  const dates = reportDates(range, customFrom, customTo);
  const reportFrom = dates.from;
  const reportTo = dates.to;
  const requestKey = JSON.stringify([effectiveTab, reportFrom, reportTo, purchaseMode, orderType, paymentStatus]);
  useEffect(() => {
    let active = true;
    reportService.getReport(effectiveTab, { from: reportFrom, to: reportTo, purchaseMode, orderType, paymentStatus }).then((result) => {
      if (active) { setData(result); setDataKey(requestKey); setError(""); }
    }).catch((loadError) => { if (active) setError(loadError.message || "The report could not be loaded."); });
    return () => {
      active = false;
    };
  }, [effectiveTab, reportFrom, reportTo, purchaseMode, orderType, paymentStatus, requestKey, retry]);
  function exportRows() {
    if (!data) return;
    const reportData = visibleData(effectiveTab, data, financial);
    const rows = [["Report", "Record", "Field", "Value"], ["Wajuzi Power Tools", effectiveTab, "Period", `${dates.from || "All time"} to ${dates.to || "Today"}`], ["Wajuzi Power Tools", effectiveTab, "Purchasing mode", purchaseMode || "All"], ["Wajuzi Power Tools", effectiveTab, "Order classification", orderType || "All"], ["Wajuzi Power Tools", effectiveTab, "Payment status", paymentStatus || "All"], ["Wajuzi Power Tools", effectiveTab, "Generated", new Date().toLocaleString("en-KE")]];
    Object.entries(reportData).forEach(([section, value]) => {
      if (Array.isArray(value)) {
        value.forEach((record, index) => {
          const recordName = record?.name || record?.date || record?.id || String(index + 1);
          if (record && typeof record === "object") Object.entries(record).forEach(([field, cell]) => rows.push([labels[section] || section, recordName, labels[field] || field, cell]));
          else rows.push([labels[section] || section, recordName, "Value", record]);
        });
      } else if (value && typeof value === "object") {
        Object.entries(value).forEach(([field, cell]) => rows.push([labels[section] || section, "Summary", labels[field] || field, cell]));
      } else rows.push([effectiveTab, "Summary", labels[section] || section, value]);
    });
    return rows;
  }
  function exportCsv() { const rows = exportRows(); if (rows) downloadCsv(`wajuzi-${effectiveTab.toLowerCase()}-report.csv`, rows); }
  async function exportXlsx() { const rows = exportRows(); if (!rows) return; await downloadXlsx(`wajuzi-${effectiveTab.toLowerCase()}-report.xlsx`, "Report", [["report", "Report"], ["record", "Record"], ["field", "Field"], ["value", "Value"]], rows.slice(1).map(([report, record, field, value]) => ({ report, record, field, value })), { Period: `${dates.from || "All time"} to ${dates.to || "Today"}`, "Purchasing mode": purchaseMode || "All", "Order classification": orderType || "All", "Payment status": paymentStatus || "All", Generated: new Date().toLocaleString("en-KE") }); }
  function exportPdf() { const rows = exportRows(); if (!rows) return; downloadPdf(`wajuzi-${effectiveTab.toLowerCase()}-report.pdf`, `${effectiveTab} Report`, [["report", "Report"], ["record", "Record"], ["field", "Field"], ["value", "Value"]], rows.slice(1).map(([report, record, field, value]) => ({ report, record, field, value })), { Period: `${dates.from || "All time"} to ${dates.to || "Today"}`, "Purchasing mode": purchaseMode || "All", "Order classification": orderType || "All", "Payment status": paymentStatus || "All", Generated: new Date().toLocaleString("en-KE") }); }
  return (
    <AdminLayout permission={PERMISSIONS.REPORT_OPERATIONAL}>
      <PageHeader
        title="Reports"
        description={
          financial
            ? "Financial and operational performance for owner review."
            : "Task-specific operational reporting within your permissions."
        }
      >
        <Button variant="outline" onClick={() => window.print()}>
          Print
        </Button>
        <Button onClick={exportCsv} disabled={!data || dataKey !== requestKey}>Export CSV</Button>
        <Button variant="outline" onClick={exportXlsx} disabled={!data || dataKey !== requestKey}>Export XLSX</Button>
        <Button variant="outline" onClick={exportPdf} disabled={!data || dataKey !== requestKey}>Export PDF</Button>
      </PageHeader>
      <div className={styles.filterBar}>
        {effectiveTab !== "Inventory" && <>
          <label><span>Period</span><select value={range} onChange={(event) => setRange(event.target.value)}>
            <option>Today</option><option>Last 7 Days</option><option>Last 30 Days</option><option>This Month</option><option>Last Month</option><option>Custom</option>
          </select></label>
          {range === "Custom" && <><label><span>From</span><input type="date" value={customFrom} max={customTo || undefined} onChange={(event) => setCustomFrom(event.target.value)} /></label><label><span>To</span><input type="date" value={customTo} min={customFrom || undefined} onChange={(event) => setCustomTo(event.target.value)} /></label></>}
        </>}
        {financial && !["Inventory", "Customers"].includes(effectiveTab) && <>
          <label><span>Purchasing mode</span><select value={purchaseMode} onChange={(event) => setPurchaseMode(event.target.value)}><option value="">All modes</option><option value="RETAIL">Retail</option><option value="WHOLESALE">Wholesale</option></select></label>
          <label><span>Order classification</span><select value={orderType} onChange={(event) => setOrderType(event.target.value)}><option value="">All classifications</option>{["RETAIL", "WHOLESALE", "MIXED"].map((type) => <option key={type}>{type}</option>)}</select></label>
          <label><span>Payment status</span><select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)}><option value="">All payments</option>{["PENDING", "INITIATED", "PAID", "FAILED", "CANCELLED", "REFUNDED"].map((status) => <option key={status}>{status}</option>)}</select></label>
        </>}
      </div>
      <nav className={styles.tabs}>
        {tabs.map((item) => (
          <button
            className={`${styles.tab} ${effectiveTab === item ? styles.active : ""}`}
            onClick={() =>
              router.replace(
                { pathname: "/reports", query: { tab: item } },
                undefined,
                { shallow: true },
              )
            }
            key={item}
          >
            {item}
          </button>
        ))}
      </nav>
      {error ? <ErrorState message={error} onRetry={() => setRetry((value) => value + 1)} /> : !data || dataKey !== requestKey ? (
        <Loader label="Loading report…" />
      ) : (
        <ReportContent tab={effectiveTab} data={data} financial={financial} />
      )}
    </AdminLayout>
  );
}
function ReportContent({ tab, data, financial }) {
  if (tab === "Overview")
    return financial ? (
      <>
        <Kpis data={data} exclude={["costBasis"]} />
        <p className={styles.reportNote}>{data.costBasis}</p>
        <div className={styles.reportGrid}>
          <RankedBars title="Top Products by Paid Sales" rows={data.products} formatter={formatCurrency} />
          <RankedBars title="Sales by Category" rows={data.categories} formatter={formatCurrency} />
          <RankedBars title="Sales by Brand" rows={data.brands} formatter={formatCurrency} />
          <OperationalTable
            title="Revenue Mix"
            rows={[
              ["Retail product sales", formatCurrency(data.purchasingModeSales?.retailNetSales ?? data.retailRevenue)],
              ["Wholesale product sales", formatCurrency(data.purchasingModeSales?.wholesaleNetSales ?? data.wholesaleRevenue)],
              ["Mixed orders", data.mixedOrders || 0],
              ["Refunds", formatCurrency(data.refunds || 0)],
              ["Average Order", formatCurrency(data.averageOrderValue)],
            ]}
          />
          {data.purchasingModeSales ? <OperationalTable title="Product sales and collections" rows={[["Gross product sales", formatCurrency(data.purchasingModeSales.grossProductSales)], ["Discounts allocated", formatCurrency(data.purchasingModeSales.discounts)], ["Net product sales", formatCurrency(data.purchasingModeSales.netProductSales)], ["Taxes", formatCurrency(data.taxes)], ["Delivery charges", formatCurrency(data.deliveryCharges)], ["Confirmed payments", formatCurrency(data.confirmedPayments)], ["Outstanding payments", formatCurrency(data.outstandingPayments)], ["Net sales after refunds", formatCurrency(data.netSalesAfterRefunds)]]} /> : null}
          <OperationalTable
            title="Business Health"
            rows={[
              ["Estimated gross margin", `${data.estimatedGrossMargin}%`],
              ["Orders", data.orders],
              ["Inventory value", formatCurrency(data.inventoryValue)],
            ]}
          />
        </div>
      </>
    ) : (
      <Kpis data={{ orders: data.orders }} />
    );
  if (tab === "Sales")
    return (
      <>
        <section className={styles.card}>
          <h3>Monthly Sales Trend</h3>
          <div className={styles.chart} role="img" aria-label="Daily paid sales revenue for the selected period">
            {data.trend.map((item) => (
              <div
                className={styles.bar}
                style={{ height: `${Math.max(2, (Number(item.revenue) / Math.max(1, ...data.trend.map((point) => Number(point.revenue)))) * 100)}%` }}
                title={`${item.date}: ${formatCurrency(item.revenue)}`}
                aria-label={`${item.date}: ${formatCurrency(item.revenue)}`}
                key={item.date}
              />
            ))}
          </div>
        </section>
        <div className={styles.reportGrid}>
          <RankedBars title="Net revenue by purchasing mode" rows={[{ name: "Retail", value: data.purchasingModeSales?.retailNetSales || 0 }, { name: "Wholesale", value: data.purchasingModeSales?.wholesaleNetSales || 0 }]} formatter={formatCurrency} />
          <OperationalTable title="Units by purchasing mode" rows={[["Retail units", data.purchasingModeSales?.retailUnitsSold || 0], ["Wholesale units", data.purchasingModeSales?.wholesaleUnitsSold || 0]]} />
          <OperationalTable title="Daily mode revenue" rows={(data.purchasingModeTrend || []).slice(-10).map((row) => [row.date, `Retail ${formatCurrency(row.retailRevenue)} · Wholesale ${formatCurrency(row.wholesaleRevenue)}`])} />
          <OperationalTable
            title="Sales by Category"
            rows={data.categories.map((item) => [
              item.name,
              formatCurrency(item.value),
            ])}
          />
          <OperationalTable
            title="Sales by Brand"
            rows={data.brands.map((item) => [
              item.name,
              formatCurrency(item.value),
            ])}
          />
        </div>
      </>
    );
  if (tab === "Profitability")
    return (
      <>
        <Kpis
          data={{
            revenue: data.overview.revenue,
            cogs: data.overview.revenue - data.overview.estimatedGrossProfit,
            estimatedGrossProfit: data.overview.estimatedGrossProfit,
            estimatedGrossMargin: data.overview.estimatedGrossMargin,
          }}
        />
        <p className={styles.reportNote}>{data.overview.costBasis}</p>
        <section className={styles.card}>
          <h3>Estimated Product Profitability</h3>
          <table className={styles.reportTable}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Revenue</th>
                <th>COGS</th>
                <th>Estimated Gross Profit</th>
                <th>Estimated Margin</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((item) => (
                <tr key={item.sku}>
                  <td>{item.name}</td>
                  <td>{formatCurrency(item.revenue)}</td>
                  <td>{formatCurrency(item.cogs)}</td>
                  <td>{formatCurrency(item.grossProfit)}</td>
                  <td>{item.margin}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </>
    );
  if (tab === "Inventory") {
    const safe = financial
      ? data
      : Object.fromEntries(
          Object.entries(data).filter(([key]) => key !== "inventoryValue"),
        );
    return (
      <>
        <Kpis data={safe} />
        <div className={styles.reportGrid}>
          <OperationalTable
            title="Stock Health"
            rows={[
              ["Low stock", data.lowStock],
              ["Out of stock", data.outOfStock],
              ["Damaged", data.damagedUnits],
            ]}
          />
        </div>
      </>
    );
  }
  if (tab === "Customers")
    return (
      <>
        <Kpis data={data} />
        {data.topCustomers?.length ? <OperationalTable title="Top Customers" rows={data.topCustomers.map((name, index) => [`#${index + 1}`, name])} /> : null}
      </>
    );
  if (tab === "Wholesale") {
    const safe = financial ? data : Object.fromEntries(Object.entries(data).filter(([key]) => !["revenue", "averageOrder"].includes(key)));
    return (
      <>
        <Kpis data={safe} />
        <RankedBars title="Wholesale order status" rows={data.orderStatus || []} />
      </>
    );
  }
  if (tab === "Orders") return <><Kpis data={data} /><RankedBars title="Orders by fulfilment status" rows={Object.entries(data).filter(([key, value]) => !["received", "retailOnlyOrders", "wholesaleOnlyOrders", "mixedOrders"].includes(key) && typeof value === "number").map(([name, value]) => ({ name: labels[name] || name, value }))} /><RankedBars title="Orders by classification" rows={[{ name: "Retail", value: data.retailOnlyOrders || 0 }, { name: "Wholesale", value: data.wholesaleOnlyOrders || 0 }, { name: "Mixed", value: data.mixedOrders || 0 }]} /></>;
  if (tab === "Payments") return <><Kpis data={data} /><RankedBars title="Payment outcomes" rows={[{ name: "Successful", value: data.successful }, { name: "Pending", value: data.pending }, { name: "Failed", value: data.failed }]} /></>;
  return <Kpis data={data} />;
}
