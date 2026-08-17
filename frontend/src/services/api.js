const API = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

// Спільна функція для REST-запитів до FastAPI.
async function request(path, options={}) {
  const res = await fetch(`${API}${path}`, {headers: {'Content-Type':'application/json', ...(options.headers||{})}, ...options});
  if (!res.ok) throw new Error((await res.json().catch(()=>({detail:res.statusText}))).detail || 'API error');
  if (res.status === 204) return null;
  return res.json();
}
export const api = {
  elections: () => request('/elections'), election: id => request(`/elections/${id}`),
  createElection: body => request('/elections',{method:'POST',body:JSON.stringify(body)}),
  updateElection: (id,body) => request(`/elections/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
  completeElection: id => request(`/elections/${id}/complete`,{method:'POST'}),
  results: id => request(`/elections/${id}/results`),
  candidates: id => request(`/candidates/election/${id}`),
  createCandidate: body => request('/candidates',{method:'POST',body:JSON.stringify(body)}),
  updateCandidate: (id,body) => request(`/candidates/${id}`,{method:'PATCH',body:JSON.stringify(body)}),
  register: body => request('/users',{method:'POST',body:JSON.stringify(body)}),
  userByWallet: wallet => request(`/users/wallet/${wallet}`),
  recordVote: body => request('/votes',{method:'POST',body:JSON.stringify(body)}),
  upload: async form => { const res=await fetch(`${API}/documents/upload`,{method:'POST',body:form}); if(!res.ok) throw new Error((await res.json()).detail||'Upload failed'); return res.json(); }
};
