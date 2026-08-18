import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useWallet } from '../wallet';

export default function AuthPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const startMode = params.get('mode') === 'register' ? 'register' : 'login';
  const { address, user, connect, chooseAccount, refreshUser } = useWallet();

  const [mode, setMode] = useState(startMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(startMode);
  }, [startMode]);

  function changeMode(next) {
    setMode(next);
    setMessage('');
    setParams(next === 'register' ? { mode: 'register' } : {});
  }

  async function selectWallet() {
    try {
      setMessage('');
      await chooseAccount();
    } catch (err) {
      setMessage(err.message);
    }
  }

  async function login() {
    try {
      setBusy(true);
      setMessage('');

      let wallet = address;
      if (!wallet) wallet = await connect();

      const currentUser = await api.userByWallet(wallet.toLowerCase());
      await refreshUser(wallet);

      if (!currentUser) throw new Error('Профіль не знайдено');
      navigate('/profile');
    } catch (err) {
      if (String(err.message).includes('User not found')) {
        setMessage('Цей гаманець ще не зареєстрований. Перейдіть до реєстрації.');
      } else {
        setMessage(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function register(e) {
    e.preventDefault();

    try {
      setBusy(true);
      setMessage('');

      let wallet = address;
      if (!wallet) wallet = await chooseAccount();
      if (!wallet) throw new Error('Оберіть акаунт MetaMask');

      const cleanName = name.trim();
      const cleanEmail = email.trim();

      if (cleanName.length < 2) throw new Error('Введіть ім’я');
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        throw new Error('Введіть коректний email, наприклад name@example.com');
      }

      await api.register({
        wallet_address: wallet,
        name: cleanName,
        email: cleanEmail || null,
        role: 'PARTICIPANT'
      });

      await refreshUser(wallet);
      navigate('/elections');
    } catch (err) {
      if (String(err.message).includes('already registered')) {
        setMessage('Цей гаманець або email уже зареєстрований.');
      } else {
        setMessage(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="simple-auth-page">
      <div className="card simple-auth-card">
        <div className="auth-tabs">
          <button
            type="button"
            className={mode === 'login' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => changeMode('login')}
          >
            Вхід
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'auth-tab active' : 'auth-tab'}
            onClick={() => changeMode('register')}
          >
            Реєстрація
          </button>
        </div>

        <h1>{mode === 'login' ? 'Вхід' : 'Реєстрація учасника'}</h1>

        <div className="wallet-box simple-wallet-box">
          <div>
            <span className="field-caption">MetaMask</span>
            <strong>{address ? `${address.slice(0, 10)}…${address.slice(-8)}` : 'Гаманець не обрано'}</strong>
          </div>
          <button type="button" className="secondary" onClick={selectWallet}>
            {address ? 'Змінити' : 'Обрати'}
          </button>
        </div>

        {mode === 'login' ? (
          <div className="auth-form">
            {user && <p className="message">Профіль: {user.name}</p>}
            <button className="primary auth-submit" type="button" onClick={login} disabled={busy}>
              {busy ? 'Вхід...' : 'Увійти'}
            </button>
            <button type="button" className="link-button auth-change-mode" onClick={() => changeMode('register')}>
              Немає профілю? Зареєструватися
            </button>
          </div>
        ) : (
          <form className="auth-form" onSubmit={register}>
            <label>
              Ім’я
              <input
                required
                minLength="2"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ваше ім’я"
              />
            </label>

            <label>
              Email <span className="optional-label">необов’язково</span>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@example.com"
              />
            </label>

            <label>
              Адреса гаманця
              <input value={address || ''} readOnly placeholder="Оберіть MetaMask" />
            </label>

            <button className="primary auth-submit" disabled={busy || !address}>
              {busy ? 'Реєстрація...' : 'Зареєструватися'}
            </button>

            <button type="button" className="link-button auth-change-mode" onClick={() => changeMode('login')}>
              Уже є профіль? Увійти
            </button>
          </form>
        )}

        {message && <p className="message auth-message">{message}</p>}
      </div>
    </section>
  );
}
