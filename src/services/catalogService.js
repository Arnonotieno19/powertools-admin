import { api, API_BASE_URL } from "./apiClient";
import { useAuthStore } from "@/store/authStore";

export const catalogService = {
  getCategories: () => api.get("/admin/categories"),
  getCategoryPage: (params) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(
        ([, value]) => value !== "" && value != null,
      ),
    );
    return api.get(`/admin/categories/page?${query.toString()}`);
  },
  getCategorySummary: () => api.get("/admin/categories/summary"),
  getCategory: (id) => api.get(`/admin/categories/${id}`),
  getCategoryParents: (excludeId) =>
    api.get(
      `/admin/categories/parents${excludeId ? `?excludeId=${excludeId}` : ""}`,
    ),
  createCategory: (payload) => api.post("/admin/categories", payload),
  createCategoryWithSubcategories: (payload) => api.post("/admin/categories/batch", payload),
  createSubcategories: (payload) => api.post("/admin/categories/batch/subcategories", payload),
  updateCategory: (id, payload) => api.put(`/admin/categories/${id}`, payload),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`),
  setCategoryStatus: (id, active) =>
    api.patch(`/admin/categories/${id}/status`, { active }),
  removeCategoryImage: (id) => api.delete(`/admin/categories/${id}/image`),
  uploadCategoryImage: (id, file, onProgress) => {
    const token = useAuthStore.getState().accessToken;
    const body = new FormData();
    body.append("file", file);
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("POST", `${API_BASE_URL}/admin/categories/${id}/image`);
      request.setRequestHeader("Accept", "application/json");
      if (token) request.setRequestHeader("Authorization", `Bearer ${token}`);
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      });
      request.addEventListener("load", () => {
        let result;
        try {
          result = request.responseText
            ? JSON.parse(request.responseText)
            : null;
        } catch {
          reject(
            new Error("The server returned an invalid image upload response."),
          );
          return;
        }
        if (request.status >= 200 && request.status < 300) resolve(result);
        else
          reject(
            new Error(
              result?.message || `Image upload failed (${request.status}).`,
            ),
          );
      });
      request.addEventListener("error", () =>
        reject(new Error("Image upload could not reach the server.")),
      );
      request.send(body);
    });
  },
  getBrands: () => api.get("/admin/brands"),
  getBrandPage: (params) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(
        ([, value]) => value !== "" && value != null,
      ),
    );
    return api.get(`/admin/brands/page?${query.toString()}`);
  },
  getBrandSummary: () => api.get("/admin/brands/summary"),
  getBrandOrderOptions: () => api.get("/admin/brands/order-options"),
  getBrand: (id) => api.get(`/admin/brands/details/${id}`),
  createBrand: (payload) => api.post("/admin/brands", payload),
  updateBrand: (id, payload) => api.put(`/admin/brands/${id}`, payload),
  deleteBrand: (id) => api.delete(`/admin/brands/${id}`),
  uploadBrandImage: (id, file, onProgress) => {
    const token = useAuthStore.getState().accessToken;
    const body = new FormData();
    body.append("file", file);
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open("POST", `${API_BASE_URL}/admin/brands/${id}/image`);
      request.setRequestHeader("Accept", "application/json");
      if (token) request.setRequestHeader("Authorization", `Bearer ${token}`);
      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      });
      request.addEventListener("load", () => {
        let result;
        try {
          result = request.responseText
            ? JSON.parse(request.responseText)
            : null;
        } catch {
          reject(
            new Error("The server returned an invalid image upload response."),
          );
          return;
        }
        if (request.status >= 200 && request.status < 300) resolve(result);
        else {
          reject(
            new Error(
              result?.message || `Image upload failed (${request.status}).`,
            ),
          );
        }
      });
      request.addEventListener("error", () =>
        reject(new Error("Image upload could not reach the server.")),
      );
      request.addEventListener("abort", () =>
        reject(new Error("Image upload was cancelled.")),
      );
      request.send(body);
    });
  },
  removeBrandImage: (id) => api.delete(`/admin/brands/${id}/image`),
  reorderBrands: (brandIds) => api.patch("/admin/brands/reorder", { brandIds }),
  setBrandStatus: (id, active) =>
    api.patch(`/admin/brands/${id}/status`, { active }),
};
