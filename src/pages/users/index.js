import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { userService } from "@/services/userService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
export default function Users() {
  const router = useRouter();
  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true;
    userService
      .getUsers({ ...filters, page: page - 1, size: 10 })
      .then((data) => {
        if (active) setResult(data);
      });
    return () => {
      active = false;
    };
  }, [filters, page]);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  async function confirm() {
    if (pending.type === "status") {
      const updated = await userService.updateStatus(
        pending.user.id,
        pending.user.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
      );
      setResult((current) => ({
        ...current,
        content: current.content.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      }));
    } else {
      if (pending.type === "invite") {
        await userService.resendInvitation(pending.user.id);
        setNotice(`Invitation queued for ${pending.user.name}.`);
      } else {
        await userService.resetPassword(pending.user.id);
        setNotice(`A password reset was prepared for ${pending.user.name}.`);
      }
    }
    setPending(null);
  }
  return (
    <AdminLayout permission={PERMISSIONS.USER_MANAGE}>
      <PageHeader
        title="Staff Users"
        description="Manage internal staff accounts, access roles and account status."
      >
        <Button href="/users/new">+ Add Staff User</Button>
      </PageHeader>
      {(notice || router.query.invited === "1") && <div className={styles.feedback}>{notice || "Invitation queued. The new account stays disabled until the staff member verifies the invitation and sets a password."}</div>}
      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <SearchInput
            value={filters.search}
            onChange={(e) => update("search", e.target.value)}
            placeholder="Search name, email or phone..."
          />
          <select
            className={styles.select}
            value={filters.role}
            onChange={(e) => update("role", e.target.value)}
          >
            <option value="">All roles</option>
            <option>OWNER</option>
            <option>ADMIN</option>
            <option>INVENTORY_STAFF</option>
            <option>ORDER_STAFF</option>
          </select>
          <select
            className={styles.select}
            value={filters.status}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="">All statuses</option>
            <option>ACTIVE</option>
            <option>DISABLED</option>
            <option>LOCKED</option>
          </select>
        </div>
        {!result ? (
          <Loader label="Loading staff users…" />
        ) : result.content.length === 0 ? (
          <EmptyState title="No staff users found" />
        ) : (
          <>
            <div className={styles.wrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Last Login</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {result.content.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <strong>{user.name}</strong>
                      </td>
                      <td>{user.email}</td>
                      <td>{user.phone}</td>
                      <td>{user.role.replaceAll("_", " ")}</td>
                      <td>
                        <StatusBadge status={user.status} />
                      </td>
                      <td>
                        {user.lastLogin
                          ? new Date(user.lastLogin).toLocaleString("en-KE")
                          : "Never"}
                      </td>
                      <td>
                        {new Date(user.createdAt).toLocaleDateString("en-KE")}
                      </td>
                      <td>
                        <div className={styles.actions}>
                          <Link
                            className={styles.action}
                            href={`/users/${user.id}`}
                          >
                            View
                          </Link>
                          {user.role !== "OWNER" && (
                            <>
                              {user.invitationPending && (
                                <button
                                  className={styles.action}
                                  onClick={() => setPending({ type: "invite", user })}
                                >
                                  Resend invitation
                                </button>
                              )}
                              {!user.invitationPending && (
                                <>
                                  <button className={styles.action} onClick={() => setPending({ type: "status", user })}>
                                    {user.status === "ACTIVE" ? "Disable" : "Enable"}
                                  </button>
                                  <button className={styles.action} onClick={() => setPending({ type: "reset", user })}>
                                    Reset password
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pages={result.totalPages}
              onChange={setPage}
            />
          </>
        )}
      </section>
      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending?.type === "reset"
            ? "Reset Staff Password"
            : pending?.type === "invite"
              ? "Resend Staff Invitation"
              : "Change Staff Status"
        }
        message={
          pending?.type === "reset"
            ? `Prepare a password reset for ${pending?.user.name}?`
            : pending?.type === "invite"
              ? `Send a new one-time invitation to ${pending?.user.name}? This will invalidate earlier invitation links.`
              : `${pending?.user.status === "ACTIVE" ? "Disable" : "Enable"} ${pending?.user.name}?`
        }
        confirmLabel="Confirm"
        onCancel={() => setPending(null)}
        onConfirm={confirm}
      />
    </AdminLayout>
  );
}
