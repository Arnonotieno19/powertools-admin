import Link from "next/link";
import { hasPermission } from "@/config/permissions";
import { useAuthStore } from "@/store/authStore";
import styles from "@/styles/CatalogActions.module.css";

const icons = {
  view: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  edit: (
    <>
      <path d="m16 3 5 5-12 12-5 1 1-5z" />
      <path d="m13 6 5 5" />
    </>
  ),
  enable: <path d="m5 12 4 4L19 6" />,
  disable: (
    <>
      <path d="M12 2v10" />
      <path d="M6 5a8 8 0 1 0 12 0" />
    </>
  ),
  delete: (
    <>
      <path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15" />
      <path d="M10 10v7m4-7v7" />
    </>
  ),
  create: <path d="M12 5v14m-7-7h14" />,
  save: (
    <>
      <path d="M5 3h12l4 4v14H3V3z" />
      <path d="M7 3v6h10V3M7 21v-8h10v8" />
    </>
  ),
  package: (
    <>
      <path d="m12 3 9 5v8l-9 5-9-5V8z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
      <path d="M12 2v7m-3-3 3 3 3-3" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3M2 14h4m4-6h4m4 6h4" />
    </>
  ),
  movements: (
    <>
      <path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5" />
      <path d="M5 17v4h14v-4" />
    </>
  ),
  back: <path d="m15 18-6-6 6-6M9 12h12M3 5v14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  reset: (
    <>
      <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  external: (
    <>
      <path d="M14 3h7v7" />
      <path d="m21 3-9 9" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </>
  ),
  print: (
    <>
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v7H6z" />
    </>
  ),
};

const labels = {
  view: "View",
  edit: "Edit",
  enable: "Enable",
  disable: "Disable",
  delete: "Delete",
  create: "Create",
  save: "Save changes",
  package: "Receive Stock",
  sliders: "Adjust Stock",
  movements: "Movements",
  download: "Export CSV",
  back: "Back to Inventory",
  search: "Apply Filters",
  reset: "Reset Filters",
  external: "View Source Transaction",
  print: "Print details",
};

export default function CatalogActionButton({
  action,
  label = labels[action],
  permission,
  loading = false,
  disabled = false,
  onClick,
  href,
  type = "button",
  className = "",
  children,
}) {
  const user = useAuthStore((state) => state.user);
  if (permission && !hasPermission(user, permission)) return null;
  const content = (
    <>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icons[action]}
      </svg>
      <span>{loading ? "Please wait…" : label}</span>
      {children}
    </>
  );
  const classNames = `${styles.action} ${styles[action]} ${className}`.trim();
  if (href)
    return (
      <Link aria-label={label} className={classNames} href={href} title={label}>
        {content}
      </Link>
    );
  return (
    <button
      aria-label={label}
      className={classNames}
      disabled={disabled || loading}
      onClick={onClick}
      title={label}
      type={type}
    >
      {content}
    </button>
  );
}
