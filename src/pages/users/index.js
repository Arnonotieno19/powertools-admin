import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@mui/material";
import { useRouter } from "next/router";
import AdminLayout from "@/components/layout/AdminLayout";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/common/Button";
import SearchInput from "@/components/common/SearchInput";
import StatusBadge from "@/components/common/StatusBadge";
import Pagination from "@/components/common/Pagination";
import PageSizeControl from "@/components/common/PageSizeControl";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import StaffUserForm from "@/components/users/StaffUserForm";
import { userService } from "@/services/userService";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/Tables.module.css";
export default function Users() {
  const router = useRouter();
  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(30);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(null);
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [editingUser, setEditingUser] = useState(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState("");
  const [viewingUser, setViewingUser] = useState(null);
  useEffect(() => {
    let active = true;
    userService
      .getUsers({ ...filters, page: page - 1, size })
      .then((data) => {
        if (active) { setResult(data); setLoadError(""); }
      })
      .catch((requestError) => { if (active) setLoadError(requestError.message || "Staff users could not be loaded."); });
    return () => {
      active = false;
    };
  }, [filters, page, size, retry]);
  const update = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  async function confirm() {
    if (pending.type === "roleUpdate") {
      await saveEdit(pending.payload);
      setPending(null);
      return;
    }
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
  async function invite(payload) {
    setInviteBusy(true);
    setInviteError("");
    try {
      const { firstName, lastName, email, phone, role } = payload;
      await userService.inviteUser({ firstName, lastName, email, phone, role });
      setInviteOpen(false);
      setNotice(`Invitation queued for ${email}. They can create their password after verifying the invitation.`);
      setRetry((value) => value + 1);
    } catch (requestError) {
      setInviteError(requestError.message || "The invitation could not be sent.");
    } finally {
      setInviteBusy(false);
    }
  }
  async function openEdit(user) {
    setEditError("");
    try { setEditingUser(await userService.getUser(user.id)); }
    catch (requestError) { setLoadError(requestError.message || "Staff details could not be loaded."); }
  }
  async function openView(user) {
    try { setViewingUser(await userService.getUser(user.id)); }
    catch (requestError) { setLoadError(requestError.message || "Staff details could not be loaded."); }
  }
  async function saveEdit(payload) {
    setEditBusy(true);
    setEditError("");
    try {
      const updated = await userService.updateUser(editingUser.id, payload);
      setResult((current) => ({ ...current, content: current.content.map((item) => item.id === updated.id ? updated : item) }));
      setEditingUser(null);
      setNotice(`${updated.name} updated.`);
    } catch (requestError) {
      setEditError(requestError.message || "Staff details could not be updated.");
    } finally { setEditBusy(false); }
  }
  function requestEditSave(payload) {
    if (payload.role !== editingUser.role) {
      setPending({ type: "roleUpdate", user: editingUser, payload });
    } else saveEdit(payload);
  }
  return (
    <AdminLayout permission={PERMISSIONS.USER_MANAGE}>
      <PageHeader
        title="Staff Users"
        description="Manage internal staff accounts, access roles and account status."
      >
        <Button onClick={() => { setInviteError(""); setInviteOpen(true); }}>+ Add Staff User</Button>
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
            <option>WHOLESALE_ORDER_STAFF</option>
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
        {loadError ? <ErrorState message={loadError} onRetry={() => setRetry((value) => value + 1)} /> : !result ? (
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
                          <button type="button" className={styles.action} onClick={() => openView(user)}>View</button>
                          {user.role !== "OWNER" && <button type="button" className={styles.action} onClick={() => openEdit(user)}>Edit</button>}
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
            <PageSizeControl value={size} onChange={(next) => { setSize(next); setPage(1); }} />
          </>
        )}
      </section>
      <Dialog open={inviteOpen} onClose={() => {}} fullWidth maxWidth="sm" aria-labelledby="add-staff-dialog-title">
        <DialogTitle id="add-staff-dialog-title">Invite Staff User</DialogTitle>
        <DialogContent dividers>
          {inviteError && <div className={styles.errorFeedback} role="alert">{inviteError}</div>}
          <StaffUserForm onSubmit={invite} onCancel={() => setInviteOpen(false)} busy={inviteBusy} inviteMode submitLabel="Send Invitation" />
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(editingUser)} onClose={() => {}} fullWidth maxWidth="sm" aria-labelledby="edit-staff-dialog-title">
        <DialogTitle id="edit-staff-dialog-title">Edit Staff User</DialogTitle>
        <DialogContent dividers>
          {editError && <div className={styles.errorFeedback} role="alert">{editError}</div>}
          {editingUser && <StaffUserForm key={editingUser.id} initialValue={{ ...editingUser, active: editingUser.status === "ACTIVE" }} onSubmit={requestEditSave} onCancel={() => setEditingUser(null)} busy={editBusy} submitLabel="Save Changes" />}
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(viewingUser)} onClose={() => setViewingUser(null)} fullWidth maxWidth="sm" aria-labelledby="view-staff-dialog-title">
        <DialogTitle id="view-staff-dialog-title">Staff User</DialogTitle>
        <DialogContent dividers>
          {viewingUser && <><dl className={styles.staffDetails}>{[["Name", viewingUser.name], ["Email", viewingUser.email], ["Phone", viewingUser.phone || "—"], ["Role", viewingUser.role?.replaceAll("_", " ")], ["Status", viewingUser.status], ["Created", viewingUser.createdAt ? new Date(viewingUser.createdAt).toLocaleString("en-KE") : "—"], ["Last login", viewingUser.lastLogin ? new Date(viewingUser.lastLogin).toLocaleString("en-KE") : "Never"]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><div className={styles.actions}><Button variant="outline" onClick={() => setViewingUser(null)}>Close</Button>{viewingUser.role !== "OWNER" && <Button onClick={() => { const target = viewingUser; setViewingUser(null); openEdit(target); }}>Edit Staff User</Button>}</div></>}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending?.type === "reset"
            ? "Reset Staff Password"
            : pending?.type === "invite"
              ? "Resend Staff Invitation"
              : pending?.type === "roleUpdate"
                ? "Change Staff Role"
              : "Change Staff Status"
        }
        message={
          pending?.type === "reset"
            ? `Prepare a password reset for ${pending?.user.name}?`
            : pending?.type === "invite"
              ? `Send a new one-time invitation to ${pending?.user.name}? This will invalidate earlier invitation links.`
              : pending?.type === "roleUpdate"
                ? `Change ${pending?.user.name}'s assigned role from ${pending?.user.role?.replaceAll("_", " ")} to ${pending?.payload?.role?.replaceAll("_", " ")}?`
              : `${pending?.user.status === "ACTIVE" ? "Disable" : "Enable"} ${pending?.user.name}?`
        }
        confirmLabel={pending?.type === "roleUpdate" ? "Change Role" : "Confirm"}
        onCancel={() => setPending(null)}
        onConfirm={confirm}
      />
    </AdminLayout>
  );
}
