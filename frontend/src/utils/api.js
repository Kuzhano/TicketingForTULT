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

/** Samakan field tiket dari backend agar kompatibel dengan komponen frontend. */
export function normalizeTicket(ticket) {
  if (!ticket || typeof ticket !== 'object') return ticket;
  const tanggal = ticket.waktuAju
    ? String(ticket.waktuAju).slice(0, 10)
    : ticket.tanggal || '';

  return {
    ...ticket,
    tanggal,
    claimedAt: ticket.waktuKlaim ?? ticket.claimedAt ?? null,
    namaPelapor: ticket.pelapor?.name ?? ticket.namaPelapor ?? null,
    namaTeknisi: ticket.teknisi?.name ?? ticket.namaTeknisi ?? null,
  };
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

// ---------- Auth ----------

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

// ---------- Users ----------

export function getTechnicians() {
  return apiRequest('/users/technicians');
}

export function getUserById(id) {
  return apiRequest(`/users/${encodeURIComponent(id)}`);
}

// ---------- Tickets ----------

export async function createTicket(payload) {
  const ticket = await apiRequest('/tickets', {
    method: 'POST',
    body: payload,
  });
  return normalizeTicket(ticket);
}

export async function getTickets() {
  const tickets = await apiRequest('/tickets');
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}

export async function getTicketById(id) {
  const ticket = await apiRequest(`/tickets/${encodeURIComponent(id)}`);
  return normalizeTicket(ticket);
}

export async function getTicketsByStatus(status) {
  const tickets = await apiRequest(`/tickets/status/${encodeURIComponent(status)}`);
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}

export async function getTicketsByPeriod(year, month) {
  const tickets = await apiRequest(`/tickets/period/${year}/${month}`);
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}

export async function getTicketsBySubmitter(userId) {
  const tickets = await apiRequest(`/tickets/submitter/${encodeURIComponent(userId)}`);
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}

export async function getTicketsByTechnician(technicianId) {
  const tickets = await apiRequest(`/tickets/technician/${encodeURIComponent(technicianId)}`);
  return Array.isArray(tickets) ? tickets.map(normalizeTicket) : [];
}

export function getMonthlyTicketStats(year) {
  const query = year !== undefined && year !== null ? `?year=${year}` : '';
  return apiRequest(`/tickets/stats/monthly${query}`);
}

export async function assignTechnician(ticketId, technicianId) {
  const ticket = await apiRequest(`/tickets/${encodeURIComponent(ticketId)}/assign`, {
    method: 'PATCH',
    body: { technicianId },
  });
  return normalizeTicket(ticket);
}

export async function updateTicketStatusByTechnician(ticketId, payload) {
  const ticket = await apiRequest(`/tickets/${encodeURIComponent(ticketId)}/technician-status`, {
    method: 'PATCH',
    body: payload,
  });
  return normalizeTicket(ticket);
}

export async function updateTicketStatusByAdmin(ticketId, payload) {
  const ticket = await apiRequest(`/tickets/${encodeURIComponent(ticketId)}/admin-status`, {
    method: 'PATCH',
    body: payload,
  });
  return normalizeTicket(ticket);
}

// ---------- Kompatibilitas helper lama ----------

export async function fetchData(resourceName) {
  if (resourceName === 'tickets') return getTickets();
  if (resourceName === 'technicians') return getTechnicians();
  return apiRequest(resourceName);
}

export async function postData(resourceName, data) {
  if (resourceName !== 'tickets') {
    throw new Error(`POST tidak didukung untuk data ${resourceName}.`);
  }
  return createTicket(data);
}
