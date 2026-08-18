import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';

export default function VerificationForm({ election, address, onChanged }) {
  const [user, setUser] = useState(null);
  const [passport, setPassport] = useState(null);
  const [verification, setVerification] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!address) {
      setUser(null);
      setVerification(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setMessage('');
      const currentUser = await api.userByWallet(address.toLowerCase());
      setUser(currentUser);

      const requests = await api.userVerifications(currentUser.id);
      const current = requests.find(
        item => Number(item.election_id) === Number(election.id)
      );
      setVerification(current || null);
    } catch {
      setUser(null);
      setVerification(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [address, election.id]);

  async function submit(e) {
    e.preventDefault();

    try {
      if (!user) throw new Error('Спочатку зареєструйте профіль');
      if (!passport) throw new Error('Оберіть фото паспорта');

      const form = new FormData();
      form.append('user_id', user.id);
      form.append('election_id', election.id);
      form.append('passport', passport);

      const result = await api.createVerification(form);
      setVerification(result);
      setPassport(null);
      setMessage('Заявку подано');
      onChanged?.(result);
    } catch (err) {
      setMessage(err.message);
    }
  }

  if (loading) {
    return <section className="card verification-card"><p>Завантаження...</p></section>;
  }

  if (!address) {
    return (
      <section className="card verification-card">
        <h2>Участь у голосуванні</h2>
        <p>Увійдіть або зареєструйтесь, щоб подати заявку.</p>
        <Link className="primary" to="/auth">Вхід / Реєстрація</Link>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="card verification-card">
        <h2>Участь у голосуванні</h2>
        <p>Для цього гаманця профіль ще не створено.</p>
        <Link className="primary" to="/auth?mode=register">Зареєструватися</Link>
      </section>
    );
  }

  if (verification) {
    const labels = {
      PENDING: 'Очікує перевірки',
      APPROVED: 'Підтверджено',
      REJECTED: 'Відхилено'
    };

    return (
      <section className="card verification-card">
        <div className="section-title-row">
          <h2>Ваша заявка</h2>
          <span className={`verification-status ${verification.status.toLowerCase()}`}>
            {labels[verification.status] || verification.status}
          </span>
        </div>

        {verification.status === 'PENDING' && <p>Заявка очікує перевірки організатором.</p>}
        {verification.status === 'APPROVED' && <p>Ви можете голосувати.</p>}
        {verification.status === 'REJECTED' && (
          <p>
            Заявку відхилено
            {verification.rejection_reason ? `: ${verification.rejection_reason}` : ''}
          </p>
        )}

        {message && <p className="message">{message}</p>}
      </section>
    );
  }

  return (
    <section className="card verification-card">
      <h2>Заявка на участь</h2>
      <p>Учасник: <b>{user.name}</b></p>

      <form className="passport-form" onSubmit={submit}>
        <label className="file-drop">
          <strong>{passport ? passport.name : 'Фото паспорта'}</strong>
          <small>JPEG, PNG або WEBP, до 10 МБ</small>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={e => setPassport(e.target.files?.[0] || null)}
          />
        </label>

        <button className="primary" disabled={!passport}>Подати заявку</button>
      </form>

      {message && <p className="message">{message}</p>}
    </section>
  );
}
