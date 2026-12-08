import { api } from "./apiClient";
export const paymentService = {
  list: (params = {}) => {
    const query = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== "" && value != null));
    return api.get(`/admin/payments?${new URLSearchParams(query)}`);
  },
  reconcile: (id) => api.post(`/admin/payments/${id}/reconcile`, {}),
  recordManual: (payload) => api.post("/admin/payments/manual", payload),
  verifyManual: (id) => api.post(`/admin/payments/${id}/verify`, {}),
};
