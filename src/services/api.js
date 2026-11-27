/**
 * Centralized API client for KNOWFLOW AI.
 * Access tokens (Firebase ID tokens) are kept strictly in module memory.
 */

import { auth } from '../lib/firebase.ts';

const DEFAULT_API_BASE = '/api/v1';

export function getApiBaseUrl() {
  const configured = import.meta?.env?.VITE_API_BASE_URL;
  return (configured || DEFAULT_API_BASE).replace(/\/+$/, '');
}

export function getHealthUrl() {
  const base = getApiBaseUrl();
  return base.replace(/\/api\/v1$/, '') + '/health';
}

export class ApiError extends Error {
  constructor({ message, code = 'API_ERROR', status = 500, details = null }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

let inMemoryAccessToken = null;
let refreshPromise = null;
let onUnauthorizedCallback = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function clearAccessToken() {
  inMemoryAccessToken = null;
}

export function setOnUnauthorizedHandler(fn) {
  onUnauthorizedCallback = typeof fn === 'function' ? fn : null;
}

async function parseErrorResponse(response) {
  try {
    const data = await response.json();
    if (data?.error?.message) {
      return new ApiError({
        message: data.error.message,
        code: data.error.code || 'API_ERROR',
        status: response.status,
        details: data.error.details || null,
      });
    }
    if (data?.detail) {
      return new ApiError({
        message: typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail),
        code: 'HTTP_ERROR',
        status: response.status,
      });
    }
  } catch {
    // Non-JSON response body
  }
  return new ApiError({
    message: `Request failed with HTTP ${response.status}`,
    code: 'HTTP_ERROR',
    status: response.status,
  });
}

export async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        clearAccessToken();
        throw new ApiError({
          message: 'Not signed in.',
          code: 'UNAUTHORIZED',
          status: 401,
        });
      }
      const freshToken = await currentUser.getIdToken(true);
      setAccessToken(freshToken);
      return { access_token: freshToken };
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body = undefined,
    headers = {},
    skipAuth = false,
    retryOn401 = true,
    rawResponse = false,
  } = options;

  const requestHeaders = { ...headers };
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  if (!isFormData && body !== undefined && !requestHeaders['Content-Type']) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  if (!skipAuth && inMemoryAccessToken) {
    requestHeaders['Authorization'] = `Bearer ${inMemoryAccessToken}`;
  }

  let response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method,
      credentials: 'include',
      headers: requestHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    throw new ApiError({
      message: 'Unable to reach the KNOWFLOW AI server.',
      code: 'BACKEND_UNREACHABLE',
      status: 0,
      details: networkErr?.message || null,
    });
  }

  if (response.status === 401 && !skipAuth && retryOn401) {
    try {
      await refreshAccessToken();
      return apiRequest(path, { ...options, retryOn401: false });
    } catch (refreshErr) {
      clearAccessToken();
      if (onUnauthorizedCallback) onUnauthorizedCallback();
      throw refreshErr;
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (rawResponse) {
    return response;
  }

  if (response.status === 204) return null;
  return response.json();
}

export async function checkBackendHealth() {
  try {
    const res = await fetch(getHealthUrl(), { method: 'GET' });
    const data = await res.json().catch(() => null);
    return {
      reachable: res.ok,
      healthy: res.ok,
      ...(data || {}),
    };
  } catch {
    return {
      reachable: false,
      healthy: false,
      ai_configured: false,
    };
  }
}
