const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const TOKEN_STORAGE_KEY = 'accessToken';
const USER_STORAGE_KEY = 'activeUser';

export function getAccessToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function getActiveUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(accessToken, user) {
  localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);
}

async function apiRequest(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Gagal terhubung ke server backend. Pastikan server sudah berjalan.');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || `Permintaan gagal (Status: ${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function loginUser(username, password) {
  const result = await apiRequest('/auth/login', {
    method: 'POST',
    body: { username, password },
    auth: false,
  });
  setAuthSession(result.accessToken, result.user);
  return result;
}

export async function getCurrentUser() {
  const user = await apiRequest('/auth/me');
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  return user;
}

export function getTechnicians() {
  return apiRequest('/users/technicians');
}
export function getUserById(id) {
  return apiRequest(`/users/${encodeURIComponent(id)}`);
}

export async function getTicketsByStatus(status) {
  const tickets = await apiRequest(`/tickets/status/${encodeURIComponent(status)}`);
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}
export async function getTicketsBySubmitter(userId) {
  const tickets = await apiRequest(`/tickets/submitter/${encodeURIComponent(userId)}`);
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}

export async function assignTechnician(ticketId, technicianId) {
  const ticket = await apiRequest(`/tickets/${encodeURIComponent(ticketId)}/assign`, {
    method: 'PATCH',
    body: { technicianId },
  });
  return normalizeTicket(ticket);
}