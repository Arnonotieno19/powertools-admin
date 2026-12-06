import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import { ROLE_PERMISSIONS, ROLE_LABELS } from "@/config/roles";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Reports.module.css";
const groups = {
  Products: ["PRODUCT_VIEW", "PRODUCT_CREATE", "PRODUCT_UPDATE"],
  Inventory: [
    "INVENTORY_VIEW",
    "INVENTORY_RECEIVE",
    "INVENTORY_ADJUST",
    "WAREHOUSE_VIEW",
    "TRANSFER_CREATE",
  ],
  Orders: ["ORDER_VIEW", "ORDER_PROCESS", "ORDER_NOTES_CREATE"],
  Wholesale: ["WHOLESALE_VIEW", "WHOLESALE_APPROVE"],
  Suppliers: [
    "SUPPLIER_VIEW",
    "SUPPLIER_MANAGE",
    "PURCHASE_ORDER_VIEW",
    "PURCHASE_ORDER_CREATE",
    "PURCHASE_ORDER_APPROVE",
  ],
  Reports: ["REPORT_OPERATIONAL", "REPORT_FINANCIAL"],
  Users: ["USER_MANAGE", "ROLE_MANAGE"],
  System: ["AUDIT_VIEW", "SETTINGS_MANAGE"],
  Finance: ["PROCUREMENT_COST_VIEW", "PAYMENT_VIEW", "REPORT_FINANCIAL"],
};
const label = (permission) =>
  permission
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
export default function Roles() {
  return (
    <AdminLayout permission={PERMISSIONS.ROLE_MANAGE}>
      <PageHeader
        title="Roles & Permissions"
        description="Read-only summary of the four supported roles and their effective frontend permissions."
      />
      <section className={styles.roleGrid}>
        {Object.entries(ROLE_PERMISSIONS).map(([role, permissions]) => (
          <article className={styles.roleCard} key={role}>
            <header>
              <h2>{ROLE_LABELS[role]}</h2>
              <span>{permissions.length} permissions</span>
            </header>
            {Object.entries(groups).map(([group, items]) => (
              <section className={styles.permissionGroup} key={group}>
                <h3>{group}</h3>
                {items.map((permission) => (
                  <div
                    className={
                      permissions.includes(permission)
                        ? styles.allowed
                        : styles.denied
                    }
                    key={permission}
                  >
                    <span>{permissions.includes(permission) ? "✓" : "✗"}</span>
                    {label(permission)}
                  </div>
                ))}
              </section>
            ))}
          </article>
        ))}
      </section>
    </AdminLayout>
  );
}
