import DashboardBase from "./DashboardBase";
export default function InventoryDashboard() {
  return (
    <DashboardBase
      role="INVENTORY_STAFF"
      title="Inventory workspace"
      description="Track stock health, receipts, adjustments and warehouse movement."
    />
  );
}
