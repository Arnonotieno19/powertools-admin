import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import Loader from "@/components/common/Loader";
import { PERMISSIONS } from "@/config/permissions";
import { reportService } from "@/services/reportService";
import { useAuthStore } from "@/store/authStore";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Reports.module.css";

const moneyKeys = new Set([
  "revenue",
  "grossProfit",
  "averageOrderValue",
  "retailRevenue",
  "wholesaleRevenue",
  "inventoryValue",
  "cogs",
  "received",
  "refunds",
  "mpesaVolume",
  "averageOrder",
]);
const labels = {
  revenue: "Revenue",
  orders: "Orders",
  grossProfit: "Gross Profit",
  grossMargin: "Gross Margin",
  averageOrderValue: "Average Order Value",
  retailRevenue: "Retail Revenue",
  wholesaleRevenue: "Wholesale Revenue",
  inventoryValue: "Inventory Value",
  received: "Orders Received",
  pending: "Pending Orders",
  processing: "Processing",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
  averageProcessing: "Average Processing Time",
  averageFulfilment: "Average Fulfilment Time",
  totalSkus: "Total SKUs",
  availableUnits: "Available Units",
  reservedUnits: "Reserved Units",
  damagedUnits: "Damaged Units",
  lowStock: "Low Stock",
  outOfStock: "Out of Stock",
  fastMoving: "Fast Moving",
  slowMoving: "Slow Moving",
  stockReceived: "Stock Received",
  adjustments: "Stock Adjustments",
  transfers: "Stock Transfers",
  newCustomers: "New Customers",
  returningCustomers: "Returning Customers",
  retailCustomers: "Retail Customers",
  wholesaleCustomers: "Wholesale Customers",
  averageOrders: "Average Orders / Customer",
  repeatRate: "Repeat Purchase Rate",
  activeAccounts: "Active Wholesale Accounts",
  pendingApplications: "Pending Applications",
  quotationConversion: "Quotation Conversion",
  successful: "Successful Payments",
  failed: "Failed Payments",
  refunds: "Refunds",
  mpesaVolume: "M-Pesa Volume",
  reconciliationExceptions: "Reconciliation Exceptions",
};
const display = (key, value) =>
  moneyKeys.has(key)
    ? formatCurrency(value)
    : ["grossMargin", "repeatRate", "quotationConversion", "margin"].includes(
          key,
        )
      ? `${value}%`
      : typeof value === "number"
        ? value.toLocaleString("en-KE")
        : value;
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
                  !["revenue", "averageOrder", "topBuyers"].includes(key),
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
export default function Reports() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const financial = Boolean(
    user?.permissions?.includes(PERMISSIONS.REPORT_FINANCIAL),
  );
  const tabs = roleTabs[user?.role] || roleTabs.ADMIN;
  const [filters, setFilters] = useState({
    range: "Last 30 Days",
    warehouse: "All Warehouses",
    channel: "All Channels",
    customerType: "All Customers",
    brand: "All Brands",
    category: "All Categories",
  });
  const [data, setData] = useState(null);
  const requestedTab =
    typeof router.query.tab === "string" ? router.query.tab : tabs[0];
  const effectiveTab = tabs.includes(requestedTab) ? requestedTab : tabs[0];
  useEffect(() => {
    let active = true;
    reportService.getReport(effectiveTab, filters).then((result) => {
      if (active) setData(result);
    });
    return () => {
      active = false;
    };
  }, [effectiveTab, filters]);
  const update = (key, value) =>
    setFilters((current) => ({ ...current, [key]: value }));
  function exportCsv() {
    if (!data) return;
    const rows = Object.entries(
      visibleData(effectiveTab, data, financial),
    ).filter(([, value]) => !Array.isArray(value) && typeof value !== "object");
    const csv = [
      "Metric,Value",
      ...rows.map(([key, value]) => `"${labels[key] || key}","${value}"`),
    ].join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = `toolmart-${effectiveTab.toLowerCase()}-report.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }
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
        <Button onClick={exportCsv}>Export CSV</Button>
      </PageHeader>
      <div className={styles.filterBar}>
        {Object.entries({
          range: [
            "Today",
            "Last 7 Days",
            "Last 30 Days",
            "This Month",
            "Last Month",
            "Custom",
          ],
          warehouse: [
            "All Warehouses",
            "Nairobi Main Warehouse",
            "CBD Shop",
            "Mombasa Warehouse",
          ],
          channel: ["All Channels", "Online", "Counter"],
          customerType: ["All Customers", "Retail", "Wholesale"],
          brand: ["All Brands", "Bosch", "Makita", "DeWalt", "INGCO", "TOTAL"],
          category: [
            "All Categories",
            "Drills & Drivers",
            "Grinders",
            "Generators",
            "Welding",
          ],
        }).map(([key, options]) => (
          <label key={key}>
            <span>{key.replaceAll(/([A-Z])/g, " $1")}</span>
            <select
              value={filters[key]}
              onChange={(event) => update(key, event.target.value)}
            >
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
        ))}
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
      {!data ? (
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
        <Kpis data={data} />
        <div className={styles.reportGrid}>
          <OperationalTable
            title="Revenue Mix"
            rows={[
              ["Retail", formatCurrency(data.retailRevenue)],
              ["Wholesale", formatCurrency(data.wholesaleRevenue)],
              ["Average Order", formatCurrency(data.averageOrderValue)],
            ]}
          />
          <OperationalTable
            title="Business Health"
            rows={[
              ["Gross margin", `${data.grossMargin}%`],
              ["Orders", data.orders],
              ["Inventory value", formatCurrency(data.inventoryValue)],
            ]}
          />
        </div>
      </>
    ) : (
      <>
        <Kpis data={{ orders: data.orders }} />
        <div className={styles.reportGrid}>
          <OperationalTable
            title="Operations"
            rows={[
              ["Orders received", data.orders],
              ["Low stock products", 7],
              ["Pending wholesale applications", 4],
            ]}
          />
          <OperationalTable
            title="Customer Activity"
            rows={[
              ["New customers", 84],
              ["Returning customers", 312],
              ["Open returns", 3],
            ]}
          />
        </div>
      </>
    );
  if (tab === "Sales")
    return (
      <>
        <section className={styles.card}>
          <h3>Monthly Sales Trend</h3>
          <div className={styles.chart}>
            {data.trend.map((value, index) => (
              <div
                className={styles.bar}
                style={{ height: `${value}%` }}
                title={`${value}%`}
                key={index}
              />
            ))}
          </div>
        </section>
        <div className={styles.reportGrid}>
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
            cogs: data.overview.revenue - data.overview.grossProfit,
            grossProfit: data.overview.grossProfit,
            grossMargin: data.overview.grossMargin,
          }}
        />
        <section className={styles.card}>
          <h3>Product Profitability</h3>
          <table className={styles.reportTable}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Revenue</th>
                <th>COGS</th>
                <th>Gross Profit</th>
                <th>Margin</th>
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
          <OperationalTable
            title="Movement"
            rows={[
              ["Received", `${data.stockReceived} units`],
              ["Adjustments", data.adjustments],
              ["Transfers", data.transfers],
            ]}
          />
        </div>
      </>
    );
  }
  if (tab === "Customers")
    return (
      <>
        <Kpis data={data} exclude={["topCustomers"]} />
        <OperationalTable
          title="Top Customers"
          rows={data.topCustomers.map((name, index) => [`#${index + 1}`, name])}
        />
      </>
    );
  if (tab === "Wholesale") {
    const safe = financial
      ? data
      : Object.fromEntries(
          Object.entries(data).filter(
            ([key]) => !["revenue", "averageOrder", "topBuyers"].includes(key),
          ),
        );
    return (
      <>
        <Kpis data={safe} exclude={["topBuyers"]} />
        {financial && (
          <OperationalTable
            title="Top Wholesale Buyers"
            rows={data.topBuyers.map((name, index) => [`#${index + 1}`, name])}
          />
        )}
      </>
    );
  }
  return <Kpis data={data} />;
}
