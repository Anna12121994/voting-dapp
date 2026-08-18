import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { registryContract, votingContract } from '../services/web3';

export default function OrganizerPanel({ election, signer, onChanged }) {
  const [candidate, setCandidate] = useState({ name: '', bio: '' });
  const [photo, setPhoto] = useState(null);
  const [program, setProgram] = useState(null);
  const [regulation, setRegulation] = useState(null);
  const [verifications, setVerifications] = useState([]);
  const [rejectReasons, setRejectReasons] = useState({});
  const [message, setMessage] = useState('');

  async function loadVerifications() {
    try {
      const items = await api.electionVerifications(
        election.id,
        election.creator_id
      );

      const withUsers = await Promise.all(
        items.map(async item => {
          try {
            const user = await api.user(item.user_id);
            return { ...item, user };
          } catch {
            return { ...item, user: null };
          }
        })
      );

      setVerifications(withUsers);
    } catch (err) {
      setMessage(err.message);
    }
  }

  useEffect(() => {
    loadVerifications();
  }, [election.id]);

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

  async function addCandidate(e) {
    e.preventDefault();

    try {
      if (!signer) throw new Error('Підключіть MetaMask');

      const draft = await api.createCandidate({
        election_id: election.id,
        name: candidate.name,
        bio: candidate.bio
      });

      const photoCid = await upload(photo, draft.id);
      const programCid = await upload(program, draft.id);
      const metadataCid = programCid || photoCid || '';

      const contract = votingContract(
        election.contract_address,
        signer
      );

      const before = await contract.getCandidates();

      const tx = await contract.addCandidate(
        candidate.name,
        metadataCid
      );

      await tx.wait();

      await api.updateCandidate(draft.id, {
        blockchain_candidate_id: Number(before.length),
        photo_cid: photoCid,
        program_cid: programCid
      });

      setCandidate({ name: '', bio: '' });
      setPhoto(null);
      setProgram(null);

      setMessage('Кандидата додано в PostgreSQL та blockchain');
      onChanged?.();
    } catch (err) {
      setMessage(err.shortMessage || err.message);
    }
  }

  async function approveVerification(item) {
    try {
      if (!signer) throw new Error('Підключіть MetaMask');

      if (!item.user) {
        throw new Error('Не вдалося отримати користувача');
      }

      const registry = registryContract(
        election.registry_address,
        signer
      );

      const tx = await registry.registerVoter(
        item.user.wallet_address
      );

      const receipt = await tx.wait();

      await api.approveVerification(item.id, {
        reviewer_id: election.creator_id,
        registration_tx_hash: receipt.hash
      });

      setMessage(
        `Учасника ${item.user.name} підтверджено і зареєстровано в blockchain`
      );

      await loadVerifications();
    } catch (err) {
      setMessage(err.shortMessage || err.message);
    }
  }

  async function rejectVerification(item) {
    try {
      const reason = rejectReasons[item.id]?.trim();

      if (!reason) {
        throw new Error('Вкажіть причину відмови');
      }

      await api.rejectVerification(item.id, {
        reviewer_id: election.creator_id,
        rejection_reason: reason
      });

      setRejectReasons(prev => ({
        ...prev,
        [item.id]: ''
      }));

      setMessage('Заявку відхилено');

      await loadVerifications();
    } catch (err) {
      setMessage(err.message);
    }
  }

  function openPassport(item) {
    window.open(
      api.verificationPassportUrl(
        item.id,
        election.creator_id
      ),
      '_blank'
    );
  }

  async function uploadRegulation() {
    try {
      if (!regulation) {
        throw new Error('Оберіть PDF регламенту');
      }

      const cid = await upload(regulation, null);

      setMessage(
        `Регламент завантажено в IPFS: ${cid}`
      );

      setRegulation(null);
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function finish() {
    try {
      const contract = votingContract(
        election.contract_address,
        signer
      );

      const tx = await contract.forceEndElection();
      await tx.wait();

      await api.completeElection(election.id);

      setMessage('Голосування завершено');
      onChanged?.();
    } catch (err) {
      setMessage(err.shortMessage || err.message);
    }
  }

  return (
    <section className="organizer card">
      <h2>Панель організатора</h2>

      <div className="verification-list">
        <h3>Заявки на участь</h3>

        {!verifications.length && (
          <p className="muted">
            Заявок поки немає.
          </p>
        )}

        {verifications.map(item => (
          <div
            className="verification-item card"
            key={item.id}
          >
            <p>
              <strong>
                {item.user?.name || `Користувач #${item.user_id}`}
              </strong>
            </p>

            {item.user && (
              <p className="muted">
                {item.user.wallet_address}
              </p>
            )}

            <p>
              Статус: <strong>{item.status}</strong>
            </p>

            <button
              type="button"
              className="secondary"
              onClick={() => openPassport(item)}
            >
              Переглянути паспорт
            </button>

            {item.status === 'PENDING' && (
              <>
                <button
                  type="button"
                  className="primary"
                  onClick={() => approveVerification(item)}
                >
                  Підтвердити
                </button>

                <input
                  placeholder="Причина відмови"
                  value={rejectReasons[item.id] || ''}
                  onChange={e =>
                    setRejectReasons(prev => ({
                      ...prev,
                      [item.id]: e.target.value
                    }))
                  }
                />

                <button
                  type="button"
                  className="danger"
                  onClick={() => rejectVerification(item)}
                >
                  Відхилити
                </button>
              </>
            )}

            {item.status === 'REJECTED' &&
              item.rejection_reason && (
                <p>
                  Причина: {item.rejection_reason}
                </p>
              )}
          </div>
        ))}
      </div>

      <div className="organizer-grid">
        <form onSubmit={addCandidate}>
          <h3>Додати кандидата</h3>

          <input
            required
            placeholder="Ім'я"
            value={candidate.name}
            onChange={e =>
              setCandidate({
                ...candidate,
                name: e.target.value
              })
            }
          />

          <textarea
            placeholder="Біографія"
            value={candidate.bio}
            onChange={e =>
              setCandidate({
                ...candidate,
                bio: e.target.value
              })
            }
          />

          <label>
            Фото
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={e =>
                setPhoto(e.target.files[0])
              }
            />
          </label>

          <label>
            Програма PDF
            <input
              type="file"
              accept="application/pdf"
              onChange={e =>
                setProgram(e.target.files[0])
              }
            />
          </label>

          <button>
            Додати в blockchain
          </button>
        </form>
      </div>

      <div className="regulation">
        <h3>Регламент голосування</h3>

        <input
          type="file"
          accept="application/pdf"
          onChange={e =>
            setRegulation(e.target.files[0])
          }
        />

        <button
          type="button"
          onClick={uploadRegulation}
        >
          Завантажити PDF в IPFS
        </button>
      </div>

      <button
        className="danger"
        onClick={finish}
      >
        Завершити голосування
      </button>

      {message && (
        <p className="message">{message}</p>
      )}
    </section>
  );
}
