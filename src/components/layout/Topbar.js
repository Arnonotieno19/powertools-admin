import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { authService } from "@/services/authService";
import { ROLE_LABELS } from "@/config/roles";
import { PERMISSIONS } from "@/config/permissions";
import styles from "@/styles/AdminLayout.module.css";
export default function Topbar() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const initials = `${user?.firstName?.[0] || ""}${user?.lastName?.[0] || ""}`;

  useEffect(() => {
    function closeOnOutsideClick(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const logout = async () => {
    setAccountOpen(false);
    await authService.logout();
    router.replace("/login");
  };

  const displayName = [user?.firstName, user?.lastName]
    .filter(Boolean)
    .join(" ");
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
      <form className={styles.search} onSubmit={(e) => e.preventDefault()}>
        <input
          aria-label="Global search"
          placeholder="Search orders, products, SKUs, customers..."
        />
        <button aria-label="Search">⌕</button>
      </form>
      <div className={styles.actions}>
        <button className={styles.iconButton} aria-label="Notifications">
          🔔<span className={styles.topBadge}>8</span>
        </button>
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
            <span className={styles.profileText}>
              <small>
                {ROLE_LABELS[user?.role] || user?.role || "Staff account"}
              </small>
              <strong>{displayName || user?.email || "Account"}</strong>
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
              <button
                type="button"
                className={styles.disabledAccountAction}
                disabled
              >
                My Profile <span>Unavailable</span>
              </button>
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
              <button
                type="button"
                className={styles.disabledAccountAction}
                disabled
              >
                Notifications <span>Unavailable</span>
              </button>
              <button
                type="button"
                className={styles.disabledAccountAction}
                disabled
              >
                Help &amp; Support <span>Unavailable</span>
              </button>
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
        <button className={styles.logout} onClick={logout} type="button">
          Logout
        </button>
      </div>
    </header>
  );
}
