import { useState } from 'react';
import { api } from '../services/api';
import { registryContract, votingContract } from '../services/web3';

export default function OrganizerPanel({ election, signer, onChanged }) {
  const [candidate, setCandidate] = useState({ name: '', bio: '' });
  const [voter, setVoter] = useState('');
  const [photo, setPhoto] = useState(null);
  const [program, setProgram] = useState(null);
  const [regulation, setRegulation] = useState(null);
  const [message, setMessage] = useState('');

  // Завантаження файлу через backend у Pinata/IPFS.
  async function upload(file, candidateId) {
    if (!file) return null;
    const form = new FormData();
    form.append('file', file);
    form.append('election_id', election.id);
    if (candidateId !== null && candidateId !== undefined) {
      form.append('candidate_id', candidateId);
    }
    const doc = await api.upload(form);
    return doc.cid;
  }

  // Кандидат спочатку зберігається в БД, потім додається у смарт-контракт.
  async function addCandidate(e) {
    e.preventDefault();
    try {
      if (!signer) throw new Error('Підключіть MetaMask');
      const draft = await api.createCandidate({ election_id: election.id, name: candidate.name, bio: candidate.bio });
      const photoCid = await upload(photo, draft.id);
      const programCid = await upload(program, draft.id);
      const metadataCid = programCid || photoCid || '';
      const contract = votingContract(election.contract_address, signer);
      const before = await contract.getCandidates();
      const tx = await contract.addCandidate(candidate.name, metadataCid);
      await tx.wait();
      await api.updateCandidate(draft.id, { blockchain_candidate_id: Number(before.length), photo_cid: photoCid, program_cid: programCid });
      setCandidate({name:'',bio:''}); setPhoto(null); setProgram(null);
      setMessage('Кандидата додано в PostgreSQL та blockchain ✅'); onChanged?.();
    } catch (err) { setMessage(err.shortMessage || err.message); }
  }

  // Реєстрація адреси виборця у VoterRegistry.
  async function registerVoter(e) {
    e.preventDefault();
    try {
      const registry = registryContract(election.registry_address, signer);
      const tx = await registry.registerVoter(voter);
      await tx.wait();
      setMessage(`Учасника ${voter} зареєстровано ✅`); setVoter('');
    } catch (err) { setMessage(err.shortMessage || err.message); }
  }

  async function uploadRegulation() {
    try {
      if (!regulation) throw new Error('Оберіть PDF регламенту');
      const cid = await upload(regulation, null);
      setMessage(`Регламент завантажено в IPFS: ${cid} ✅`); setRegulation(null);
    } catch(err) { setMessage(err.message); }
  }

  // Дострокове завершення голосування організатором.
  async function finish() {
    try {
      const contract = votingContract(election.contract_address, signer);
      const tx = await contract.forceEndElection(); await tx.wait();
      await api.completeElection(election.id); setMessage('Голосування завершено ✅'); onChanged?.();
    } catch(err) { setMessage(err.shortMessage || err.message); }
  }

  return <section className="organizer card">
    <h2>Панель організатора</h2>
    <div className="organizer-grid">
      <form onSubmit={registerVoter}><h3>Реєстрація учасника</h3><input required placeholder="0x..." value={voter} onChange={e=>setVoter(e.target.value)}/><button>Зареєструвати</button></form>
      <form onSubmit={addCandidate}><h3>Додати кандидата</h3><input required placeholder="Ім'я" value={candidate.name} onChange={e=>setCandidate({...candidate,name:e.target.value})}/><textarea placeholder="Біографія" value={candidate.bio} onChange={e=>setCandidate({...candidate,bio:e.target.value})}/><label>Фото<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setPhoto(e.target.files[0])}/></label><label>Програма PDF<input type="file" accept="application/pdf" onChange={e=>setProgram(e.target.files[0])}/></label><button>Додати в blockchain</button></form>
    </div>
    <div className="regulation"><h3>Регламент голосування</h3><input type="file" accept="application/pdf" onChange={e=>setRegulation(e.target.files[0])}/><button type="button" onClick={uploadRegulation}>Завантажити PDF в IPFS</button></div>
    <button className="danger" onClick={finish}>Завершити голосування</button>
    {message && <p className="message">{message}</p>}
  </section>
}
