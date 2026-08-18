import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { votingContract } from '../services/web3';
import { useWallet } from '../wallet';
import OrganizerPanel from '../components/OrganizerPanel';
import VerificationForm from '../components/VerificationForm';

export default function ElectionPage() {
  const { id } = useParams();
  const { address, signer, connect } = useWallet();

  const [election, setElection] = useState(null);
  const [cands, setCands] = useState([]);
  const [isOrganizer, setIsOrganizer] = useState(false);
  const [verification, setVerification] = useState(null);
  const [msg, setMsg] = useState('');

  async function load() {
    const e = await api.election(id);
    setElection(e);
    setCands(await api.candidates(id));
    setIsOrganizer(false);
    setVerification(null);

    if (address) {
      try {
        const user = await api.userByWallet(address.toLowerCase());
        const organizer = user.id === e.creator_id;
        setIsOrganizer(organizer);

        if (!organizer) {
          const requests = await api.userVerifications(user.id);
          const current = requests.find(item => Number(item.election_id) === Number(id));
          setVerification(current || null);
        }
      } catch {
        setIsOrganizer(false);
        setVerification(null);
      }
    }
  }

  useEffect(() => {
    load().catch(err => setMsg(err.message));
  }, [id, address]);

  async function vote(c) {
    try {
      if (!signer) {
        await connect();
        throw new Error('MetaMask підключено. Натисніть «Голосувати» ще раз.');
      }

      if (isOrganizer) throw new Error('Організатор не може голосувати через цю форму');
      if (!verification || verification.status !== 'APPROVED') {
        throw new Error('Спочатку пройдіть перевірку та дочекайтесь підтвердження організатора');
      }
      if (!election.contract_address) throw new Error('Контракт не активний');

      const bcId = c.blockchain_candidate_id;
      if (bcId === null || bcId === undefined) throw new Error('Кандидат ще не синхронізований з контрактом');

      const contract = votingContract(election.contract_address, signer);
      const tx = await contract.vote(bcId);
      const receipt = await tx.wait();

      await api.recordVote({
        election_id: Number(id),
        candidate_id: c.id,
        voter_wallet: address,
        tx_hash: receipt.hash,
        block_number: Number(receipt.blockNumber)
      });

      setMsg('Голос підтверджено блокчейном');
      await load();
    } catch (err) {
      setMsg(err.shortMessage || err.message);
    }
  }

  function voteLabel() {
    if (isOrganizer) return 'Організатор';
    if (!address) return 'Спочатку увійдіть';
    if (!verification) return 'Спочатку подайте заявку';
    if (verification.status === 'PENDING') return 'Очікує перевірки';
    if (verification.status === 'REJECTED') return 'Заявку відхилено';
    return 'Голосувати';
  }

  if (!election) return <p>Завантаження...</p>;

  return (
    <section>
      <div className="pagehead">
        <div>
          <span className="eyebrow">Голосування #{election.id}</span>
          <h1>{election.title}</h1>
          <p>{election.description}</p>
        </div>
        <div className="actions">
          <span className={`status ${election.status.toLowerCase()}`}>{election.status}</span>
          <Link className="secondary" to={`/elections/${id}/results`}>Результати</Link>
        </div>
      </div>

      {!isOrganizer && election.status !== 'COMPLETED' && (
        <VerificationForm
          election={election}
          address={address}
          onChanged={result => setVerification(result)}
        />
      )}

      <div className="section-heading">
        <div>
          <span className="eyebrow">Ваш вибір</span>
          <h2>Кандидати</h2>
        </div>
        {verification?.status === 'APPROVED' && <span className="verification-status approved">Допущено до голосування</span>}
      </div>

      <div className="grid">
        {cands.map(c => (
          <article className="card candidate" key={c.id}>
            {c.photo_cid && <img src={`${import.meta.env.VITE_PINATA_GATEWAY}/${c.photo_cid}`} alt={c.name} />}
            <h3>{c.name}</h3>
            <p>{c.bio}</p>
            {c.program_cid && (
              <a className="program-link" target="_blank" rel="noreferrer" href={`${import.meta.env.VITE_PINATA_GATEWAY}/${c.program_cid}`}>
                Відкрити програму PDF ↗
              </a>
            )}
            <button
              className="primary"
              disabled={
                election.status === 'COMPLETED' ||
                isOrganizer ||
                verification?.status !== 'APPROVED'
              }
              onClick={() => vote(c)}
            >
              {voteLabel()}
            </button>
          </article>
        ))}
      </div>

      {!cands.length && <p className="muted">Кандидатів ще немає.</p>}

      {isOrganizer && election.status !== 'COMPLETED' && (
        <OrganizerPanel election={election} signer={signer} onChanged={load} />
      )}

      {msg && <p className="message page-message">{msg}</p>}
    </section>
  );
}
