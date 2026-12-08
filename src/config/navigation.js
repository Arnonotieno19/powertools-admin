import { PERMISSIONS as P } from "./permissions";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import BrandingWatermarkOutlinedIcon from "@mui/icons-material/BrandingWatermarkOutlined";
import WarehouseOutlinedIcon from "@mui/icons-material/WarehouseOutlined";
import MoveToInboxOutlinedIcon from "@mui/icons-material/MoveToInboxOutlined";
import TuneOutlinedIcon from "@mui/icons-material/TuneOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";
import CompareArrowsOutlinedIcon from "@mui/icons-material/CompareArrowsOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import AutorenewOutlinedIcon from "@mui/icons-material/AutorenewOutlined";
import InventoryOutlinedIcon from "@mui/icons-material/InventoryOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import TaskAltOutlinedIcon from "@mui/icons-material/TaskAltOutlined";
import AssignmentReturnOutlinedIcon from "@mui/icons-material/AssignmentReturnOutlined";
import DeliveryDiningOutlinedIcon from "@mui/icons-material/DeliveryDiningOutlined";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import RequestQuoteOutlinedIcon from "@mui/icons-material/RequestQuoteOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import AssessmentOutlinedIcon from "@mui/icons-material/AssessmentOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import GroupOutlinedIcon from "@mui/icons-material/GroupOutlined";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";

export const navigation = [
  {
    section: "Administration",
    label: "Dashboard",
    href: "/",
    icon: DashboardOutlinedIcon,
    permission: P.DASHBOARD_VIEW,
  },

  {
    section: "Catalog",
    label: "Products",
    href: "/products",
    icon: Inventory2OutlinedIcon,
    permission: P.PRODUCT_VIEW,
  },
  {
    label: "Categories",
    href: "/categories",
    icon: CategoryOutlinedIcon,
    permission: P.CATEGORY_VIEW,
  },
  { label: "Brands", href: "/brands", icon: BrandingWatermarkOutlinedIcon, permission: P.BRAND_VIEW },

  {
    section: "Inventory",
    label: "Inventory",
    href: "/inventory",
    icon: WarehouseOutlinedIcon,
    permission: P.INVENTORY_VIEW,
  },
  {
    label: "Stock In",
    href: "/inventory/stock-in",
    icon: MoveToInboxOutlinedIcon,
    permission: P.INVENTORY_RECEIVE,
  },
  {
    label: "Adjustments",
    href: "/inventory/adjustments",
    icon: TuneOutlinedIcon,
    permission: P.INVENTORY_ADJUST,
  },
  {
    label: "Movements",
    href: "/inventory/movements",
    icon: SwapHorizOutlinedIcon,
    permission: P.INVENTORY_VIEW,
  },
  {
    label: "Warehouses",
    href: "/warehouses",
    icon: WarehouseOutlinedIcon,
    permission: P.WAREHOUSE_VIEW,
  },
  {
    label: "Transfers",
    href: "/warehouses/transfers",
    icon: CompareArrowsOutlinedIcon,
    permission: P.TRANSFER_VIEW,
  },

  {
    section: "Orders",
    label: "Orders",
    href: "/orders",
    icon: ShoppingCartOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Processing",
    href: "/orders?status=PROCESSING",
    icon: AutorenewOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Packed",
    href: "/orders?status=PACKED",
    icon: InventoryOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Ready for Dispatch",
    href: "/orders?status=READY_FOR_DISPATCH",
    icon: TaskAltOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Shipped",
    href: "/orders?status=SHIPPED",
    icon: LocalShippingOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Delivered",
    href: "/orders?status=DELIVERED",
    icon: TaskAltOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Returns",
    href: "/orders/returns",
    icon: AssignmentReturnOutlinedIcon,
    permission: P.ORDER_VIEW,
  },
  {
    label: "Deliveries",
    href: "/orders/deliveries",
    icon: DeliveryDiningOutlinedIcon,
    permission: P.ORDER_VIEW,
  },

  {
    section: "Wholesale",
    label: "Accounts",
    href: "/wholesale",
    icon: BusinessOutlinedIcon,
    permission: P.WHOLESALE_VIEW,
  },
  {
    label: "Quotations",
    href: "/wholesale/quotations",
    icon: RequestQuoteOutlinedIcon,
    permission: P.WHOLESALE_VIEW,
  },
  { label: "Wholesale Orders", href: "/wholesale/orders", icon: ShoppingCartOutlinedIcon, permission: P.WHOLESALE_ORDER_VIEW },

  {
    section: "Procurement",
    label: "Suppliers",
    href: "/suppliers",
    icon: StorefrontOutlinedIcon,
    permission: P.SUPPLIER_VIEW,
  },
  {
    label: "Purchase Orders",
    href: "/purchase-orders",
    icon: ShoppingBagOutlinedIcon,
    permission: P.PURCHASE_ORDER_VIEW,
  },

  {
    section: "Insights",
    label: "Reports",
    href: "/reports",
    icon: AssessmentOutlinedIcon,
    permission: P.REPORT_OPERATIONAL,
  },
  {
    label: "Payments",
    href: "/payments",
    icon: PaymentsOutlinedIcon,
    permission: P.PAYMENT_VIEW,
  },

  {
    section: "System",
    label: "Users",
    href: "/users",
    icon: GroupOutlinedIcon,
    permission: P.USER_MANAGE,
  },
  { label: "Roles", href: "/roles", icon: AdminPanelSettingsOutlinedIcon, permission: P.ROLE_MANAGE },
  { label: "Audit Logs", href: "/audit", icon: HistoryOutlinedIcon, permission: P.AUDIT_VIEW },
  {
    label: "Settings",
    href: "/settings",
    icon: SettingsOutlinedIcon,
    permission: P.SETTINGS_MANAGE,
  },
];
