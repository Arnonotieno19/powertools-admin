import DashboardBase from "./DashboardBase";
export default function AdminDashboard() {
  return (
    <DashboardBase
      role="ADMIN"
      title="Operations overview"
      description="Manage daily commerce activity without sensitive financial reporting."
    />
  );
}
