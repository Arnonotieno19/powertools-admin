import { api } from "./apiClient";
import {
  purchaseOrders,
  calculatePurchaseOrderTotals,
} from "@/mocks/purchaseOrders";
import { suppliers } from "@/mocks/suppliers";
import { products } from "@/mocks/products";
import { inventory, warehouses } from "@/mocks/inventory";
import { useAuthStore } from "@/store/authStore";
const useMocks = false;
const decorate = (order) => ({
  ...order,
  warehouse: warehouses.find((item) => item.id === order.warehouseId),
  totals: calculatePurchaseOrderTotals(order),
  receivedUnits: order.items.reduce(
    (sum, item) => sum + item.previouslyReceived,
    0,
  ),
  orderedUnits: order.items.reduce(
    (sum, item) => sum + item.orderedQuantity,
    0,
  ),
});
const paginate = (rows, page = 0, size = 10) => ({
  content: rows.slice(page * size, (page + 1) * size),
  page,
  size,
  totalElements: rows.length,
  totalPages: Math.max(1, Math.ceil(rows.length / size)),
});
export const purchaseOrderService = {
  getPurchaseOrders(params = {}) {
    if (!useMocks)
      return api.get(`/purchase-orders?${new URLSearchParams(params)}`);
    const {
      search = "",
      status = "",
      supplierId = "",
      page = 0,
      size = 10,
    } = params;
    const query = search.toLowerCase();
    const rows = purchaseOrders
      .filter(
        (order) =>
          (!query ||
            `${order.number} ${order.supplierName}`
              .toLowerCase()
              .includes(query)) &&
          (!status || order.status === status) &&
          (!supplierId || String(order.supplierId) === String(supplierId)),
      )
      .map(decorate);
    return Promise.resolve(paginate(rows, Number(page), Number(size)));
  },
  getPurchaseOrder(id) {
    if (!useMocks) return api.get(`/purchase-orders/${id}`);
    const order = purchaseOrders.find((item) => String(item.id) === String(id));
    return Promise.resolve(order ? decorate(order) : null);
  },
  getCreationOptions() {
    if (!useMocks) return api.get("/purchase-orders/options");
    const productOptions = products.map((product) => {
      const records = inventory.filter(
        (item) => item.variantId === product.variantId,
      );
      return {
        ...product,
        currentStock: records.reduce((sum, item) => sum + item.available, 0),
        reorderLevel: records[0]?.reorderLevel || 8,
        suggestedQuantity: Math.max(
          5,
          (records[0]?.reorderLevel || 8) * 2 -
            records.reduce((sum, item) => sum + item.available, 0),
        ),
      };
    });
    return Promise.resolve({
      suppliers: suppliers.filter((item) => item.status === "ACTIVE"),
      warehouses: warehouses.filter((item) => item.status === "ACTIVE"),
      products: productOptions,
    });
  },
  createPurchaseOrder(payload) {
    if (!useMocks) return api.post("/purchase-orders", payload);
    const user = useAuthStore.getState().user;
    const supplier = suppliers.find(
      (item) => item.id === Number(payload.supplierId),
    );
    const nextId = Math.max(17, ...purchaseOrders.map((item) => item.id)) + 1;
    const created = {
      id: nextId,
      number: `PO-2026-${String(nextId).padStart(4, "0")}`,
      supplierId: supplier.id,
      supplierName: supplier.name,
      warehouseId: Number(payload.warehouseId),
      status: "DRAFT",
      orderDate: payload.orderDate,
      expectedDate: payload.expectedDate,
      supplierReference: payload.supplierReference || null,
      notes: payload.notes || "",
      createdBy: user ? `${user.firstName} ${user.lastName}` : "Current Staff",
      approvedBy: null,
      items: payload.items.map((item) => {
        const product = products.find(
          (entry) => entry.variantId === Number(item.variantId),
        );
        return {
          productId: product.id,
          variantId: product.variantId,
          sku: product.sku,
          name: product.name,
          brand: product.brand,
          orderedQuantity: Number(item.quantity),
          previouslyReceived: 0,
          unitCost: Number(item.unitCost),
          discount: Number(item.discount || 0),
          tax: Number(item.tax || 0),
          currentStock: product.stock,
        };
      }),
    };
    purchaseOrders.push(created);
    return Promise.resolve(decorate(created));
  },
  updateStatus(id, status) {
    if (!useMocks)
      return api.patch(`/purchase-orders/${id}/status`, { status });
    const order = purchaseOrders.find((item) => String(item.id) === String(id));
    if (!order) return Promise.reject(new Error("Purchase order not found."));
    order.status = status;
    if (status === "APPROVED") {
      const user = useAuthStore.getState().user;
      order.approvedBy = user
        ? `${user.firstName} ${user.lastName}`
        : "Current Staff";
    }
    return Promise.resolve(decorate(order));
  },
};
