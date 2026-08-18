import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { registryContract } from '../services/web3';
import { useWallet } from '../wallet';

export default function Profile() {
  const { address, user, signer, chooseAccount } = useWallet();

  const [verifications, setVerifications] = useState([]);
  const [reviewRequests, setReviewRequests] = useState([]);
  const [rejectReasons, setRejectReasons] = useState({});
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const isOrganizer =
    user?.role?.toUpperCase() === 'ORGANIZER' ||
    user?.role?.toUpperCase() === 'ADMIN';

  async function loadParticipantVerifications() {
    if (!user) return;

    try {
      const items = await api.userVerifications(user.id);
      setVerifications(items);
    } catch {
      setVerifications([]);
    }
  }

  async function loadOrganizerRequests() {
    if (!user || !isOrganizer) return;

    setLoading(true);

    try {
      const elections = await api.elections();

      const myElections = elections.filter(
        election => Number(election.creator_id) === Number(user.id)
      );

      const groups = await Promise.all(
        myElections.map(async election => {
          try {
            const requests = await api.electionVerifications(
              election.id,
              user.id
            );

            return Promise.all(
              requests.map(async request => {
                try {
                  const participant = await api.user(request.user_id);

                  return {
                    ...request,
                    election,
                    participant
                  };
                } catch {
                  return {
                    ...request,
                    election,
                    participant: null
                  };
                }
              })
            );
          } catch {
            return [];
          }
        })
      );

      setReviewRequests(groups.flat());
    } catch (err) {
      setMessage(err.message);
      setReviewRequests([]);
    } finally {
      setLoading(false);
    }
  }

  async function reload() {
    if (!user) return;

    if (isOrganizer) {
      await loadOrganizerRequests();
    } else {
      await loadParticipantVerifications();
    }
  }

  useEffect(() => {
    if (!user) {
      setVerifications([]);
      setReviewRequests([]);
      return;
    }

    reload();
  }, [user]);

  function openPassport(item) {
    const url = api.verificationPassportUrl(
      item.id,
      user.id
    );

    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async function approve(item) {
    try {
      if (!signer) {
        throw new Error('Підключіть MetaMask організатора');
      }

      if (!item.participant) {
        throw new Error('Користувача не знайдено');
      }

      if (!item.election.registry_address) {
        throw new Error('Адреса VoterRegistry відсутня');
      }

      setMessage('Підтвердіть транзакцію в MetaMask...');

      const registry = registryContract(
        item.election.registry_address,
        signer
      );

      const tx = await registry.registerVoter(
        item.participant.wallet_address
      );

      const receipt = await tx.wait();

      await api.approveVerification(item.id, {
        reviewer_id: user.id,
        registration_tx_hash: receipt.hash
      });

      setMessage(
        `${item.participant.name} підтверджено та зареєстровано у blockchain`
      );

      await loadOrganizerRequests();
    } catch (err) {
      setMessage(
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Не вдалося підтвердити заявку'
      );
    }
  }

  async function reject(item) {
    try {
      const reason = rejectReasons[item.id]?.trim();

      if (!reason) {
        throw new Error('Вкажіть причину відмови');
      }

      await api.rejectVerification(item.id, {
        reviewer_id: user.id,
        rejection_reason: reason
      });

      setRejectReasons(prev => ({
        ...prev,
        [item.id]: ''
      }));

      setMessage('Заявку відхилено');

      await loadOrganizerRequests();
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (!address) {
    return (
      <section className="empty-page card">
        <h1>Особистий кабінет</h1>

        <p className="muted">
          Щоб відкрити кабінет, увійдіть через MetaMask.
        </p>

        <Link className="primary" to="/auth">
          Увійти
        </Link>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="empty-page card">
        <h1>Профіль не знайдено</h1>

        <p className="muted">
          Поточний MetaMask ще не зареєстрований у VoteChain.
        </p>

        <div className="actions">
          <Link
            className="primary"
            to="/auth?mode=register"
          >
            Зареєструватися
          </Link>

          <button
            className="secondary"
            onClick={chooseAccount}
          >
            Змінити гаманець
          </button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="pagehead">
        <div>
          <span className="eyebrow">Профіль</span>

          <h1>Особистий кабінет</h1>

          <p>
            {isOrganizer
              ? 'Керування заявками учасників.'
              : 'Ваші дані та заявки на участь у голосуваннях.'}
          </p>
        </div>

        <button
          className="secondary"
          onClick={chooseAccount}
        >
          Змінити MetaMask
        </button>
      </div>

      <div className="profile-grid">
        <div className="card profile-card">
          <div className="profile-avatar">
            {user.name?.slice(0, 1)?.toUpperCase() || 'U'}
          </div>

          <div>
            <h2>{user.name}</h2>

            <p className="muted">
              {user.email || 'Email не вказано'}
            </p>
          </div>

          <dl>
            <div>
              <dt>Роль</dt>
              <dd>{user.role}</dd>
            </div>

            <div>
              <dt>Wallet</dt>
              <dd className="wallet-full">
                {address}
              </dd>
            </div>
          </dl>
        </div>

        {!isOrganizer && (
          <div className="card profile-card">
            <div className="section-title-row">
              <div>
                <span className="eyebrow">
                  Верифікація
                </span>

                <h2>Мої заявки</h2>
              </div>

              <Link
                className="secondary"
                to="/elections"
              >
                Знайти голосування
              </Link>
            </div>

            {!verifications.length ? (
              <p className="muted">
                Ви ще не подавали заявок на участь.
              </p>
            ) : (
              <div className="verification-summary-list">
                {verifications.map(item => (
                  <Link
                    key={item.id}
                    to={`/elections/${item.election_id}`}
                    className="verification-summary"
                  >
                    <div>
                      <b>
                        Голосування #{item.election_id}
                      </b>

                      <small>
                        Заявка #{item.id}
                      </small>
                    </div>

                    <span
                      className={`verification-status ${item.status.toLowerCase()}`}
                    >
                      {item.status}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {isOrganizer && (
          <div className="card profile-card organizer-requests">
            <div className="section-title-row">
              <div>
                <span className="eyebrow">
                  Верифікація
                </span>

                <h2>Заявки учасників</h2>
              </div>

              <button
                type="button"
                className="secondary"
                onClick={loadOrganizerRequests}
              >
                Оновити
              </button>
            </div>

            {loading && (
              <p className="muted">
                Завантаження заявок...
              </p>
            )}

            {!loading && !reviewRequests.length && (
              <p className="muted">
                Нових заявок поки немає.
              </p>
            )}

            <div className="verification-review-list">
              {reviewRequests.map(item => (
                <div
                  key={item.id}
                  className="verification-review-item"
                >
                  <div className="verification-review-head">
                    <div>
                      <h3>
                        {item.participant?.name ||
                          `Користувач #${item.user_id}`}
                      </h3>

                      <p className="muted">
                        {item.election.title}
                      </p>
                    </div>

                    <span
                      className={`verification-status ${item.status.toLowerCase()}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  {item.participant && (
                    <>
                      <p>
                        <strong>Email:</strong>{' '}
                        {item.participant.email ||
                          'не вказано'}
                      </p>

                      <p className="wallet-full">
                        <strong>Wallet:</strong>{' '}
                        {item.participant.wallet_address}
                      </p>
                    </>
                  )}

                  <div className="actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => openPassport(item)}
                    >
                      Переглянути паспорт
                    </button>

                    <Link
                      className="secondary"
                      to={`/elections/${item.election_id}`}
                    >
                      Голосування
                    </Link>
                  </div>

                  {item.status === 'PENDING' && (
                    <div className="verification-review-actions">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => approve(item)}
                      >
                        Підтвердити учасника
                      </button>

                      <input
                        type="text"
                        placeholder="Причина відмови"
                        value={
                          rejectReasons[item.id] || ''
                        }
                        onChange={e =>
                          setRejectReasons(prev => ({
                            ...prev,
                            [item.id]:
                              e.target.value
                          }))
                        }
                      />

                      <button
                        type="button"
                        className="danger"
                        onClick={() => reject(item)}
                      >
                        Відхилити
                      </button>
                    </div>
                  )}

                  {item.status === 'APPROVED' && (
                    <p className="message">
                      Учасника підтверджено.
                    </p>
                  )}

                  {item.status === 'REJECTED' && (
                    <p className="message">
                      Відхилено
                      {item.rejection_reason
                        ? `: ${item.rejection_reason}`
                        : ''}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {message && (
        <p className="message">
          {message}
        </p>
      )}
    </section>
  );
}