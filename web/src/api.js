const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request('/health'),
  overview: (region = 'ALL') => request(`/overview?region=${encodeURIComponent(region)}`),
  mapFields: ({ region = 'ALL', month = 'latest', crop = 'ALL', status = 'ALL' } = {}) =>
    request(
      `/map/fields?region=${encodeURIComponent(region)}&month=${encodeURIComponent(month)}&crop=${encodeURIComponent(crop)}&status=${encodeURIComponent(status)}`
    ),
  fieldDetail: (fieldId, { area_m2 = 4200, pump_inch = 4, method = 'flood' } = {}) =>
    request(`/field/${fieldId}?area_m2=${area_m2}&pump_inch=${pump_inch}&method=${method}`),
  whatIf: (fieldId, payload) =>
    request(`/field/${fieldId}/what-if`, { method: 'POST', body: JSON.stringify(payload) }),
  calculator: (payload) =>
    request('/calculator', { method: 'POST', body: JSON.stringify(payload) }),
  customField: (payload) =>
    request('/custom-field', { method: 'POST', body: JSON.stringify(payload) }),
  priorityQueue: ({ region = 'ALL', status = 'ALL', top = 60 } = {}) =>
    request(`/priority-queue?region=${encodeURIComponent(region)}&status=${encodeURIComponent(status)}&top=${top}`),
  exportQueueUrl: (region = 'ALL') => `${BASE}/priority-queue/export?region=${encodeURIComponent(region)}`,
  listFeedback: () => request('/feedback'),
  submitFeedback: (payload) =>
    request('/feedback', { method: 'POST', body: JSON.stringify(payload) }),
  listSubscriptions: () => request('/alerts/subscriptions'),
  subscribeAlert: (payload) =>
    request('/alerts/subscribe', { method: 'POST', body: JSON.stringify(payload) }),
  dispatchAlert: (payload) =>
    request('/alerts/dispatch', { method: 'POST', body: JSON.stringify(payload) }),
};
