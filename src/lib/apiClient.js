import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://interview-gen-ai-backend.onrender.com";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

const AUTH_SKIP_REFRESH_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/verify-otp",
  "/api/auth/resend-otp",
  "/api/auth/demo-login",
  "/api/auth/refresh",
  "/api/auth/logout",
];

let refreshPromise = null;

/**
 * Refresh the access token using the httpOnly refreshToken cookie.
 * Uses a single-flight promise so concurrent 401s share one refresh request.
 */
export async function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post("/api/auth/refresh")
      .then((res) => res.data)
      .catch((err) => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("auth:session-expired"));
        }
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const url = originalRequest?.url || "";

    const shouldSkip =
      !originalRequest ||
      originalRequest._retry ||
      AUTH_SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (status === 401 && !shouldSkip) {
      originalRequest._retry = true;
      await refreshSession();
      return apiClient(originalRequest);
    }

    return Promise.reject(error);
  },
);
