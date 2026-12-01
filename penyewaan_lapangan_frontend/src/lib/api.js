
const API_BASE = '/api';
const TOKEN_KEY = 'lapangin_token_v1';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function api(path, options = {}) {
  const token = getToken();
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const isFormData = options.body instanceof FormData;

  if (options.body && !isFormData && typeof options.body !== 'string') {
    headers.set('Content-Type', 'application/json');
    options = {
      ...options,
      body: JSON.stringify(options.body),
    };
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';

  if (!response.ok) {
    let message = 'Terjadi kesalahan pada server.';

    if (contentType.includes('application/json')) {
      const result = await response.json();
      message = result.message || message;

      const error = new Error(message);
      error.status = response.status;
      error.errors = result.errors || {};
      throw error;
    }

    const text = await response.text();
    throw new Error(text || message);
  }

  if (response.status === 204) return null;

  if (contentType.includes('application/json')) {
    return response.json();
  }

  return response.blob();
}

export const apiGet = (path) => api(path);

export const apiPost = (path, body) =>
  api(path, { method: 'POST', body });

export const apiPut = (path, body) =>
  api(path, { method: 'PUT', body });

export const apiPatch = (path, body) =>
  api(path, { method: 'PATCH', body });

export const apiDelete = (path) =>
  api(path, { method: 'DELETE' });
