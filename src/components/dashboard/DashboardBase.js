import Link from "next/link";
import { useEffect, useState } from "react";
import { dashboardService } from "@/services/dashboardService";
import StatusBadge from "@/components/common/StatusBadge";
import { formatCurrency } from "@/utils/format";
import styles from "@/styles/Dashboard.module.css";
import tableStyles from "@/styles/Tables.module.css";

const quickActions = {
  OWNER: [
    ["＋", "Add Product", "/products/new"],
    ["📦", "Adjust Stock", "/inventory/adjustments"],
    ["▤", "Orders", "/orders"],
    ["🏢", "Review Wholesale", "/wholesale"],
    ["🧾", "Purchase Orders", "/purchase-orders"],
    ["📊", "Sales Reports", "/reports"],
  ],
  ADMIN: [
    ["＋", "Add Product", "/products/new"],
    ["📦", "Adjust Stock", "/inventory/adjustments"],
    ["▤", "Orders", "/orders"],
    ["🏢", "Review Wholesale", "/wholesale"],
    ["🧾", "Purchase Orders", "/purchase-orders"],
    ["📊", "Operations Report", "/reports"],
  ],
  INVENTORY_STAFF: [
    ["↓", "Receive Stock", "/inventory/stock-in"],
    ["±", "Adjust Stock", "/inventory/adjustments"],
    ["⇄", "Movements", "/inventory/movements"],
    ["▦", "Products", "/products"],
    ["🏭", "Suppliers", "/suppliers"],
    ["🧾", "Purchase Orders", "/purchase-orders"],
  ],
  ORDER_STAFF: [
    ["⌛", "Pending", "/orders?status=PENDING_PAYMENT"],
    ["⚙", "Processing", "/orders?status=PROCESSING"],
    ["📦", "Packed", "/orders?status=PACKED"],
    ["✓", "Dispatch", "/orders?status=READY_FOR_DISPATCH"],
    ["🚚", "Shipped", "/orders?status=SHIPPED"],
    ["↩", "Returns", "/orders?view=returns"],
  ],
};

export default function DashboardBase({ role, title, description }) {
  const [data, setData] = useState({
    metrics: [],
    salesTrend: [],
    recentOrders: [],
    wholesaleApplications: [],
    statusCounts: {},
    inventoryOverview: {},
  });
  useEffect(() => {
    let active = true;
    dashboardService.getDashboard().then((result) => {
      if (active) setData(result);
    });
    return () => {
      active = false;
    };
  }, []);
  const metrics = data.metrics || [];
  const salesTrend = data.salesTrend || [];
  const orders = data.recentOrders || [];
  const wholesaleApplications = data.wholesaleApplications || [];
  const counts = data.statusCounts || {};
  const inventory = data.inventoryOverview || {};
  const inventoryRole = role === "INVENTORY_STAFF";
  const orderRole = role === "ORDER_STAFF";
  const owner = role === "OWNER";
  return (
    <>
      <section
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 20,
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ fontSize: 26 }}>Dashboard</h1>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>{description}</p>
        </div>
        <div>
          <strong>{title}</strong>
        </div>
      </section>
      <section className={styles.kpis}>
        {metrics.map((metric) => {
          const content = (
            <>
              <div className={styles.kpiTop}>
                <span>{metric.label}</span>
                <span className={styles.kpiIcon}>{metric.icon}</span>
              </div>
              <div className={styles.kpiValue}>{metric.value}</div>
              <div className={styles.kpiNote}>{metric.note}</div>
            </>
          );
          return metric.href ? (
            <Link className={styles.kpi} href={metric.href} key={metric.label}>
              {content}
            </Link>
          ) : (
            <article className={styles.kpi} key={metric.label}>
              {content}
            </article>
          );
        })}
      </section>
      {!inventoryRole && !orderRole && (
        <section className={styles.statusStrip}>
          {(owner
            ? [
                ["Pending Payments", counts.pendingPayments || 0],
                ["Wholesale Approvals", counts.wholesaleApprovals || 0],
                ["Open Returns", counts.openReturns || 0],
                [
                  "Orders Requiring Attention",
                  counts.ordersRequiringAttention || 0,
                ],
              ]
            : [
                ["Pending Orders", counts.ordersRequiringAttention || 0],
                ["Wholesale Approvals", counts.wholesaleApprovals || 0],
                ["Open Returns", counts.openReturns || 0],
                ["Pending Payments", counts.pendingPayments || 0],
              ]
          ).map(([label, value]) => (
            <div className={styles.statusItem} key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </section>
      )}
      <section className={styles.quickGrid}>
        {quickActions[role].map(([icon, label, href]) => (
          <Link className={styles.quick} href={href} key={label}>
            <div className={styles.quickIcon}>{icon}</div>
            <strong>{label}</strong>
            <span>Open {label.toLowerCase()} workflow.</span>
          </Link>
        ))}
      </section>
      <section className={styles.grid}>
        <article className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h3>
                {inventoryRole
                  ? "Stock Movement"
                  : orderRole
                    ? "Fulfilment Performance"
                    : "Sales Overview"}
              </h3>
              <p>
                {inventoryRole
                  ? "Current stock availability over the last seven days."
                  : orderRole
                    ? "Paid orders completed during the last seven days."
                    : "Captured revenue over the last seven days."}
              </p>
            </div>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.chart}>
              {salesTrend.map((height, index) => (
                <div
                  className={styles.bar}
                  style={{ height: `${height}%` }}
                  key={index}
                >
                  <span>
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h3>Attention Required</h3>
              <p>Operational issues requiring action.</p>
            </div>
          </div>
          <div className={styles.panelBody}>
            <div className={styles.alerts}>
              {(inventoryRole
                ? [
                    [
                      "!",
                      `${inventory.outOfStock || 0} products are out of stock`,
                      "Create replenishment orders.",
                    ],
                    [
                      "⚠",
                      `${inventory.lowStock || 0} products are below minimum stock`,
                      "Review reorder levels.",
                    ],
                  ]
                : orderRole
                  ? [
                      [
                        "⌛",
                        `${counts.ordersRequiringAttention || 0} orders need processing`,
                        "Assign orders to fulfilment.",
                      ],
                      [
                        "↩",
                        `${counts.openReturns || 0} returns need review`,
                        "Inspect returned products.",
                      ],
                    ]
                  : [
                      [
                        "!",
                        `${inventory.outOfStock || 0} products are out of stock`,
                        "Review inventory.",
                      ],
                      [
                        "⚠",
                        `${inventory.lowStock || 0} products are below minimum stock`,
                        "Replenishment is required.",
                      ],
                      [
                        "🏢",
                        `${counts.wholesaleApprovals || 0} wholesale applications pending`,
                        "Review business documents.",
                      ],
                      [
                        "▤",
                        `${counts.ordersRequiringAttention || 0} orders require attention`,
                        "Check fulfilment queues.",
                      ],
                    ]
              ).map(([icon, heading, text]) => (
                <div className={styles.alert} key={heading}>
                  <div className={styles.alertIcon}>{icon}</div>
                  <div>
                    <strong>{heading}</strong>
                    <span>{text}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </article>
      </section>
      {!inventoryRole && (
        <section className={`${styles.panel}`}>
          <div className={styles.panelHead}>
            <div>
              <h3>{orderRole ? "Orders Needing Action" : "Recent Orders"}</h3>
              <p>Latest retail and wholesale transactions.</p>
            </div>
            <Link className={styles.viewAll} href="/orders">
              View All Orders →
            </Link>
          </div>
          <div className={tableStyles.wrap}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th>Items</th>
                  {owner && <th>Total</th>}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 4).map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/orders/${order.id}`}>
                        <strong>{order.orderNumber}</strong>
                      </Link>
                    </td>
                    <td>{order.customer}</td>
                    <td>{order.type}</td>
                    <td>{order.items}</td>
                    {owner && (
                      <td>
                        <strong>{formatCurrency(order.total)}</strong>
                      </td>
                    )}
                    <td>
                      <StatusBadge status={order.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {owner && (
        <section className={styles.grid} style={{ marginTop: 20 }}>
          <article className={styles.panel}>
            <div className={styles.panelHead}>
              <div>
                <h3>Inventory Overview</h3>
                <p>Current stock health across warehouses.</p>
              </div>
              <Link className={styles.viewAll} href="/inventory">
                Open Inventory →
              </Link>
            </div>
            <div className={styles.panelBody}>
              <div className={styles.inventoryGrid}>
                {[
                  ["Total SKUs", inventory.totalSkus || 0, "/inventory"],
                  [
                    "Available Units",
                    inventory.availableUnits || 0,
                    "/inventory",
                  ],
                  [
                    "Low Stock",
                    inventory.lowStock || 0,
                    "/inventory?status=LOW_STOCK",
                  ],
                  [
                    "Out of Stock",
                    inventory.outOfStock || 0,
                    "/inventory?status=OUT_OF_STOCK",
                  ],
                ].map(([label, value, href]) => (
                  <Link
                    className={styles.inventoryCard}
                    href={href}
                    key={label}
                  >
                    <small>{label}</small>
                    <strong>{value}</strong>
                    <span className={styles.kpiNote}>Open filtered view →</span>
                  </Link>
                ))}
              </div>
            </div>
          </article>
          <article className={styles.panel}>
            <div className={styles.panelHead}>
              <div>
                <h3>Wholesale Applications</h3>
                <p>Businesses awaiting approval.</p>
              </div>
              <Link className={styles.viewAll} href="/wholesale">
                View All →
              </Link>
            </div>
            <div className={styles.panelBody}>
              {wholesaleApplications.slice(0, 2).map((item) => (
                <div className={styles.alert} key={item.id}>
                  <div>
                    <strong>{item.business}</strong>
                    <span>
                      {item.location} · {formatCurrency(item.expectedMonthly)}{" "}
                      expected monthly
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </section>
      )}
    </>
  );
}
