import { api } from "./apiClient";
import { warehouses } from "@/mocks/warehouses";
import { transfers } from "@/mocks/transfers";
import { inventory, movements } from "@/mocks/inventory";
import { products } from "@/mocks/products";
import { useAuthStore } from "@/store/authStore";
const useMocks = false;
const paginate = (rows, page = 0, size = 10) => ({
  content: rows.slice(page * size, (page + 1) * size),
  page,
  size,
  totalElements: rows.length,
  totalPages: Math.max(1, Math.ceil(rows.length / size)),
});
const summary = (warehouse) => {
  const rows = inventory.filter((item) => item.warehouse.id === warehouse.id);
  return {
    ...warehouse,
    totalSkus: rows.length,
    availableUnits: rows.reduce((sum, item) => sum + item.available, 0),
    reservedUnits: rows.reduce((sum, item) => sum + item.reserved, 0),
    damagedUnits: rows.reduce((sum, item) => sum + item.damaged, 0),
    lowStock: rows.filter((item) => item.status === "LOW_STOCK").length,
    outOfStock: rows.filter((item) => item.status === "OUT_OF_STOCK").length,
  };
};
const ensureStock = (variantId, warehouse) => {
  const product = products.find((item) => item.variantId === variantId);
  let row = inventory.find(
    (item) =>
      item.variantId === variantId && item.warehouse.id === warehouse.id,
  );
  if (!row) {
    row = {
      id: Date.now() + variantId + warehouse.id,
      productId: product.id,
      variantId,
      sku: product.sku,
      product: product.name,
      category: product.category,
      warehouse,
      physicalStock: 0,
      reserved: 0,
      available: 0,
      damaged: 0,
      reorderLevel: 8,
      status: "OUT_OF_STOCK",
    };
    inventory.push(row);
  }
  return row;
};
export const warehouseService = {
  getWarehouses(params = {}) {
    if (!useMocks) return api.get(`/warehouses?${new URLSearchParams(params)}`);
    const { search = "", status = "", page = 0, size = 10 } = params;
    const query = search.toLowerCase();
    const rows = warehouses
      .filter(
        (item) =>
          (!query ||
            `${item.name} ${item.code} ${item.location}`
              .toLowerCase()
              .includes(query)) &&
          (!status || item.status === status),
      )
      .map(summary);
    return Promise.resolve(paginate(rows, Number(page), Number(size)));
  },
  getWarehouse(id, params = {}) {
    if (!useMocks)
      return api.get(`/warehouses/${id}?${new URLSearchParams(params)}`);
    const warehouse = warehouses.find((item) => String(item.id) === String(id));
    if (!warehouse) return Promise.resolve(null);
    const { search = "", status = "", page = 0, size = 10 } = params;
    const query = search.toLowerCase();
    const rows = inventory.filter(
      (item) =>
        item.warehouse.id === warehouse.id &&
        (!query ||
          `${item.sku} ${item.product}`.toLowerCase().includes(query)) &&
        (!status || item.status === status),
    );
    return Promise.resolve({
      ...summary(warehouse),
      inventory: paginate(rows, Number(page), Number(size)),
    });
  },
  createWarehouse(payload) {
    if (!useMocks) return api.post("/warehouses", payload);
    const created = { id: Date.now(), status: "ACTIVE", ...payload };
    warehouses.push(created);
    return Promise.resolve(summary(created));
  },
  getTransfers(params = {}) {
    if (!useMocks)
      return api.get(`/inventory/transfers?${new URLSearchParams(params)}`);
    const { search = "", status = "", page = 0, size = 10 } = params;
    const query = search.toLowerCase();
    const rows = transfers.filter(
      (item) =>
        (!query ||
          `${item.transferNumber} ${item.source} ${item.destination}`
            .toLowerCase()
            .includes(query)) &&
        (!status || item.status === status),
    );
    return Promise.resolve(paginate(rows, Number(page), Number(size)));
  },
  getTransferOptions() {
    if (!useMocks) return api.get("/inventory/transfers/options");
    return Promise.resolve({
      warehouses: warehouses.filter((item) => item.status === "ACTIVE"),
      products,
      inventory,
    });
  },
  createTransfer(payload) {
    if (!useMocks) return api.post("/inventory/transfers", payload);
    if (payload.sourceWarehouseId === payload.destinationWarehouseId)
      return Promise.reject(
        new Error("Source and destination warehouses must be different."),
      );
    const source = warehouses.find(
      (item) => item.id === Number(payload.sourceWarehouseId),
    );
    const destination = warehouses.find(
      (item) => item.id === Number(payload.destinationWarehouseId),
    );
    const transferItems = payload.items.map((item) => {
      const stock = ensureStock(Number(item.variantId), source);
      const quantity = Number(item.quantity);
      if (quantity <= 0 || quantity > stock.available)
        throw new Error(
          `${stock.sku} has only ${stock.available} available units.`,
        );
      stock.available -= quantity;
      stock.physicalStock -= quantity;
      stock.status =
        stock.available === 0
          ? "OUT_OF_STOCK"
          : stock.available <= stock.reorderLevel
            ? "LOW_STOCK"
            : "IN_STOCK";
      movements.unshift({
        id: Date.now() + stock.variantId,
        date: new Date().toISOString(),
        sku: stock.sku,
        product: stock.product,
        warehouse: source.name,
        type: "TRANSFER_OUT",
        quantity: -quantity,
        balance: stock.available,
        reference: `Pending transfer`,
        performedBy: "Current Staff",
      });
      return {
        variantId: stock.variantId,
        sku: stock.sku,
        name: stock.product,
        quantity,
      };
    });
    const user = useAuthStore.getState().user;
    const next = transfers.length + 20;
    const created = {
      id: Date.now(),
      transferNumber: `TRF-2026-${String(next).padStart(4, "0")}`,
      sourceWarehouseId: source.id,
      destinationWarehouseId: destination.id,
      source: source.name,
      destination: destination.name,
      items: transferItems,
      totalUnits: transferItems.reduce((sum, item) => sum + item.quantity, 0),
      createdBy: user ? `${user.firstName} ${user.lastName}` : "Current Staff",
      createdDate: new Date().toISOString(),
      status: "IN_TRANSIT",
      notes: payload.notes || "",
    };
    transfers.push(created);
    movements.forEach((movement) => {
      if (movement.reference === "Pending transfer")
        movement.reference = created.transferNumber;
    });
    return Promise.resolve(created);
  },
  receiveTransfer(id) {
    if (!useMocks) return api.patch(`/inventory/transfers/${id}/receive`, {});
    const transfer = transfers.find((item) => String(item.id) === String(id));
    if (!transfer) return Promise.reject(new Error("Transfer not found."));
    if (transfer.status !== "IN_TRANSIT")
      return Promise.reject(
        new Error("Only in-transit transfers can be received."),
      );
    const destination = warehouses.find(
      (item) => item.id === transfer.destinationWarehouseId,
    );
    const user = useAuthStore.getState().user;
    transfer.items.forEach((item) => {
      const stock = ensureStock(item.variantId, destination);
      stock.available += item.quantity;
      stock.physicalStock += item.quantity;
      stock.status =
        stock.available <= stock.reorderLevel ? "LOW_STOCK" : "IN_STOCK";
      movements.unshift({
        id: Date.now() + item.variantId + 8000,
        date: new Date().toISOString(),
        sku: item.sku,
        product: item.name,
        warehouse: destination.name,
        type: "TRANSFER_IN",
        quantity: item.quantity,
        balance: stock.available,
        reference: transfer.transferNumber,
        performedBy: user
          ? `${user.firstName} ${user.lastName}`
          : "Current Staff",
      });
    });
    transfer.status = "RECEIVED";
    return Promise.resolve({ ...transfer });
  },
};
