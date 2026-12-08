import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { authService } from "@/services/authService";
import { ROLE_LABELS } from "@/config/roles";
import { PERMISSIONS } from "@/config/permissions";
import { notificationService } from "@/services/notificationService";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import styles from "@/styles/AdminLayout.module.css";
export default function Topbar() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(null);
  const accountRef = useRef(null);
  const notificationsRef = useRef(null);
  const initials = `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`;

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
      if (!notificationsRef.current?.contains(event.target)) setNotificationsOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") { setAccountOpen(false); setNotificationsOpen(false); }
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const refreshUnread = useCallback(() => {
    notificationService.unreadCount()
      .then((response) => setUnreadCount(response.count))
      .catch(() => setUnreadCount(null));
  }, []);

  useEffect(() => { refreshUnread(); }, [refreshUnread, router.pathname]);

  async function toggleNotifications() {
    const opening = !notificationsOpen;
    setNotificationsOpen(opening);
    setAccountOpen(false);
    if (!opening) return;
    try { setNotifications(await notificationService.list()); }
    catch { setNotifications([]); }
  }

  async function markAllRead() {
    try {
      await notificationService.markAllRead();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnreadCount(0);
    } catch { refreshUnread(); }
  }

  async function openNotification(notification) {
    if (!notification.readAt) {
      try {
        await notificationService.markRead(notification.id);
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
        setUnreadCount((current) => current === null ? current : Math.max(0, current - 1));
      } catch { refreshUnread(); }
    }
    setNotificationsOpen(false);
    if (notification.type?.startsWith("ORDER") || notification.message?.match(/ORD-[A-Z0-9-]+/))
      router.push("/orders");
    else router.push("/notifications");
  }

  const logout = async () => {
    setAccountOpen(false);
    await authService.logout();
    router.replace("/login");
  };

  const displayName = [user?.firstName, user?.lastName].filter(Boolean).join(" ");
  const canManageSettings = user?.permissions?.includes(
    PERMISSIONS.SETTINGS_MANAGE,
  );

  return (
    <header className={styles.topbar}>
      <button
        className={styles.menu}
        onClick={toggleSidebar}
        aria-label="Open navigation"
      >
        ☰
      </button>
      <div className={styles.actions}>
        <div className={styles.notificationMenu} ref={notificationsRef}>
          <button className={styles.iconButton} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} aria-expanded={notificationsOpen} onClick={toggleNotifications} type="button">
            <NotificationsNoneOutlinedIcon fontSize="small" />
            {unreadCount > 0 && <span className={styles.topBadge}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </button>
          {notificationsOpen && (
            <div className={styles.notificationDropdown} role="dialog" aria-label="Notifications">
              <div className={styles.notificationHeader}><strong>Notifications</strong><button type="button" onClick={markAllRead} disabled={!unreadCount}>Mark all read</button></div>
              {notifications.length === 0 ? <p className={styles.notificationEmpty}>No notifications yet.</p> : notifications.slice(0, 8).map((item) => (
                <button type="button" key={item.id} className={`${styles.notificationItem} ${item.readAt ? "" : styles.notificationUnread}`} onClick={() => openNotification(item)}>
                  <strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString("en-KE")}</small>
                </button>
              ))}
              <Link href="/notifications" className={styles.notificationFooter} onClick={() => setNotificationsOpen(false)}>View notification history</Link>
            </div>
          )}
        </div>
        <div className={styles.accountMenu} ref={accountRef}>
          <button
            className={styles.profileButton}
            type="button"
            aria-expanded={accountOpen}
            aria-controls="admin-account-menu"
            onClick={() => setAccountOpen((open) => !open)}
          >
            <span className={`${styles.avatar} ${styles.profileAvatar}`}>
              {initials || "?"}
            </span>
            <span className={styles.accountChevron} aria-hidden="true">
              ⌄
            </span>
          </button>
          {accountOpen && (
            <div
              className={styles.accountDropdown}
              id="admin-account-menu"
              aria-label="Account actions"
            >
              <div className={styles.accountDropdownHeader}>
                <strong>{displayName || user?.email || "Staff account"}</strong>
                <small>{ROLE_LABELS[user?.role] || user?.role || ""}</small>
              </div>
              <Link className={styles.accountAction} href="/profile" onClick={() => setAccountOpen(false)}>My Profile</Link>
              {canManageSettings ? (
                <Link
                  className={styles.accountAction}
                  href="/settings"
                  onClick={() => setAccountOpen(false)}
                >
                  System Settings
                </Link>
              ) : (
                <button
                  type="button"
                  className={styles.disabledAccountAction}
                  disabled
                >
                  System Settings <span>Restricted</span>
                </button>
              )}
              <Link className={styles.accountAction} href="/notifications" onClick={() => setAccountOpen(false)}>Notifications</Link>
              <Link className={styles.accountAction} href="/help" onClick={() => setAccountOpen(false)}>Help &amp; Support</Link>
              <button
                type="button"
                className={styles.accountLogout}
                onClick={logout}
              >
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
