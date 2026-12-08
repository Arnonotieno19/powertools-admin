import { useState } from "react";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import StaffUserForm from "@/components/users/StaffUserForm";
import { userService } from "@/services/userService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Forms.module.css";
export default function NewUser() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(payload) {
    setBusy(true);
    setError("");
    try {
      const { firstName, lastName, email, phone, role } = payload;
      await userService.inviteUser({ firstName, lastName, email, phone, role });
      router.push("/users?invited=1");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <AdminLayout permission={PERMISSIONS.USER_MANAGE}>
      <PageHeader
        title="Add Staff User"
        description="Invite an internal staff member. They will verify the invitation and set their own password."
      />
      {error && <div className={styles.danger}>{error}</div>}
      <section className={styles.panel}>
        <StaffUserForm onSubmit={save} busy={busy} inviteMode submitLabel="Send Invitation" />
      </section>
    </AdminLayout>
  );
}
