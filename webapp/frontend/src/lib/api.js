const API_BASE = '/api';

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('lw_token');
}

export function setToken(t) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('lw_token', t || '');
}

export function clearToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('lw_token');
}

export async function api(url, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch(API_BASE + url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export function statusBadge(status) {
  const colors = {
    active: 'bg-lime/10 text-lime', pending: 'bg-yellow-400/10 text-yellow-400',
    in_transit: 'bg-blue-400/10 text-blue-400', in_progress: 'bg-blue-400/10 text-blue-400',
    delivered: 'bg-lime/10 text-lime', completed: 'bg-lime/10 text-lime',
    delayed: 'bg-red-400/10 text-red-400', cancelled: 'bg-gray-400/10 text-gray-400',
    inactive: 'bg-gray-400/10 text-gray-400', maintenance: 'bg-yellow-400/10 text-yellow-400',
  };
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[status] || 'bg-surface2 text-muted-foreground'}`}>{status?.replace(/_/g, ' ') || 'unknown'}</span>;
}

export function statusColor(status) {
  const c = {
    active: 'bg-lime/10 text-lime', pending: 'bg-yellow-400/10 text-yellow-400',
    in_transit: 'bg-blue-400/10 text-blue-400', in_progress: 'bg-blue-400/10 text-blue-400',
    delivered: 'bg-lime/10 text-lime', completed: 'bg-lime/10 text-lime',
    delayed: 'bg-red-400/10 text-red-400', cancelled: 'bg-gray-400/10 text-gray-400',
  };
  return c[status] || 'bg-surface2 text-muted-foreground';
}

export function timeAgo(dateStr) {
  if (!dateStr) return '';
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return Math.floor(seconds / 60) + 'm ago';
  if (seconds < 86400) return Math.floor(seconds / 3600) + 'h ago';
  return Math.floor(seconds / 86400) + 'd ago';
}