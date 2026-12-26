import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

import { env } from "@/config/env";
import { isDevMockToken } from "@/constants/dev-auth.constants";
import { ROUTES } from "@/constants/routes";
import {
  clearStoredTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  setStoredTokens,
  useAuthStore,
} from "@/store/auth-store";
import type { ApiErrorResponse } from "@/types/api";

const AUTH_PATHS = [
  "/admin/auth/login",
  "/admin/auth/refresh",
  "/admin/auth/logout",
];

const isAuthRequest = (url?: string): boolean =>
  AUTH_PATHS.some((path) => url?.includes(path));

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

const api: AxiosInstance = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getStoredAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    const status = error.response?.status;
    const method = originalRequest?.method?.toUpperCase();
    const gatewayRetry = originalRequest as InternalAxiosRequestConfig & {
      _retry?: boolean;
      _gatewayRetry?: boolean;
    };
    if (
      originalRequest &&
      method === "GET" &&
      (status === 502 || status === 503 || status === 504) &&
      !gatewayRetry._gatewayRetry
    ) {
      gatewayRetry._gatewayRetry = true;
      await new Promise((resolve) => setTimeout(resolve, 400));
      return api(originalRequest);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      // Never run refresh-token flow for login/auth endpoints
      if (isAuthRequest(originalRequest.url)) {
        return Promise.reject(error);
      }

      // Offline mock session cannot call live APIs — force re-login
      if (isDevMockToken(getStoredAccessToken())) {
        useAuthStore.getState().logout();
        clearStoredTokens();
        if (typeof window !== "undefined") {
          window.location.href = `${ROUTES.LOGIN}?reason=live-api`;
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${token}`;
          }
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = getStoredRefreshToken();

      if (!refreshToken) {
        useAuthStore.getState().logout();
        clearStoredTokens();
        if (typeof window !== "undefined") {
          window.location.href = ROUTES.LOGIN;
        }
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post<{
          data: { accessToken: string; refreshToken: string };
        }>(`${env.apiBaseUrl}/admin/auth/refresh`, { refreshToken });

        const { accessToken, refreshToken: newRefreshToken } = data.data;
        setStoredTokens(accessToken, newRefreshToken);
        useAuthStore.getState().setTokens(accessToken, newRefreshToken);
        processQueue(null, accessToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }

        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        useAuthStore.getState().logout();
        clearStoredTokens();
        if (typeof window !== "undefined") {
          window.location.href = ROUTES.LOGIN;
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;

export const getApiErrorMessage = (
  error: unknown,
  fallback = "An unexpected error occurred",
): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 502 || status === 503 || status === 504) {
      return "The server is temporarily unavailable. Please retry.";
    }
    const payload = error.response?.data as
      | { message?: string | string[]; errors?: Record<string, string[]> }
      | undefined;
    const message = payload?.message;
    if (Array.isArray(message)) return message.filter(Boolean).join(". ");
    if (typeof message === "string" && message.trim()) return message;
    const fieldErrors = payload?.errors
      ? Object.values(payload.errors).flat().filter(Boolean)
      : [];
    if (fieldErrors.length > 0) return fieldErrors.join(". ");
    return error.message ?? fallback;
  }
  if (error instanceof Error) return error.message;
  return fallback;
};
