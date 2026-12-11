// API Client for Admin Services
// Connects to the Django REST Framework backend

import axios from "axios";
// Admin API calls are proxied by a server route that reads HTTP-only cookies.
export const apiClient = axios.create({
  baseURL: "/api/admin-proxy",
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && typeof window !== "undefined") {
      window.location.href = "/admin/login";
    }
    return Promise.reject(error);
  }
);
