import { api } from "./apiClient";

export const notificationService = {
  list: () => api.get("/notifications"),
  listPage: (params) => api.get("/notifications/page", { params }),
  unreadCount: () => api.get("/notifications/unread-count"),
  markRead: (id) => api.patch(`/notifications/${id}/read`, {}),
  markAllRead: () => api.patch("/notifications/read-all", {}),
};
