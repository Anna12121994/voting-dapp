import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useWallet } from '../wallet';

export default function RegisterPage() {
  const { address, connect } = useWallet();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();

    try {
      let wallet = address;

      if (!wallet) {
        wallet = await connect();
      }

      if (!wallet) {
        throw new Error('Підключіть MetaMask');
      }

      await api.register({
        wallet_address: wallet,
        name,
        email: email || null,
        role: 'PARTICIPANT'
      });

      setMessage('Реєстрація успішна');

      setTimeout(() => {
        navigate('/elections');
      }, 800);

    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <section className="auth-page">
      <div className="card auth-card">
        <h1>Реєстрація учасника</h1>

        <p className="muted">
          Підключіть MetaMask та створіть профіль для участі у голосуваннях.
        </p>

        <form onSubmit={submit}>
          <label>
            Ім'я
            <input
              required
              minLength="2"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ваше ім'я"
            />
          </label>

          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="example@email.com"
            />
          </label>

          <label>
            MetaMask
            <input
              value={address || ''}
              readOnly
              placeholder="Гаманець не підключений"
            />
          </label>

          {!address && (
            <button
              type="button"
              className="secondary"
              onClick={connect}
            >
              Підключити MetaMask
            </button>
          )}

          <button className="primary">
            Зареєструватися
          </button>
        </form>

        {message && (
          <p className="message">{message}</p>
        )}
      </div>
    </section>
  );
}