const API = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

function errorMessage(data, fallback = 'Помилка запиту') {
  const detail = data?.detail;

  if (typeof detail === 'string') return detail;

  if (Array.isArray(detail)) {
    const first = detail[0];
    const field = first?.loc?.[first.loc.length - 1];

    if (field === 'email') return 'Введіть коректний email, наприклад name@example.com';
    if (field === 'name') return 'Ім’я має містити щонайменше 2 символи';
    if (field === 'wallet_address') return 'Некоректна адреса MetaMask';

    return first?.msg || fallback;
  }

  return fallback;
}

async function request(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(errorMessage(data, res.statusText || 'API error'));
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  elections: () => request('/elections'),
  election: id => request(`/elections/${id}`),
  createElection: body => request('/elections', { method: 'POST', body: JSON.stringify(body) }),
  updateElection: (id, body) => request(`/elections/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  completeElection: id => request(`/elections/${id}/complete`, { method: 'POST' }),
  results: id => request(`/elections/${id}/results`),
  candidates: id => request(`/candidates/election/${id}`),
  createCandidate: body => request('/candidates', { method: 'POST', body: JSON.stringify(body) }),
  updateCandidate: (id, body) => request(`/candidates/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  register: body => request('/users', { method: 'POST', body: JSON.stringify(body) }),
  user: id => request(`/users/${id}`),
  userByWallet: wallet => request(`/users/wallet/${wallet}`),
  recordVote: body => request('/votes', { method: 'POST', body: JSON.stringify(body) }),

  upload: async form => {
    const res = await fetch(`${API}/documents/upload`, { method: 'POST', body: form });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(errorMessage(data, 'Не вдалося завантажити файл'));
    }
    return res.json();
  },

  createVerification: async form => {
    const res = await fetch(`${API}/verifications`, { method: 'POST', body: form });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(errorMessage(data, 'Не вдалося подати заявку'));
    }
    return res.json();
  },

  userVerifications: userId => request(`/verifications/user/${userId}`),
  electionVerifications: (electionId, reviewerId) =>
    request(`/verifications/election/${electionId}?reviewer_id=${reviewerId}`),
  verificationPassportUrl: (verificationId, reviewerId) =>
    `${API}/verifications/${verificationId}/passport?reviewer_id=${reviewerId}`,
  approveVerification: (verificationId, body) =>
    request(`/verifications/${verificationId}/approve`, { method: 'POST', body: JSON.stringify(body) }),
  rejectVerification: (verificationId, body) =>
    request(`/verifications/${verificationId}/reject`, { method: 'POST', body: JSON.stringify(body) })
};
