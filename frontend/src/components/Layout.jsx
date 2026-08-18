import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useWallet } from '../wallet';

export default function Layout() {
  const navigate = useNavigate();
  const { address, user, chooseAccount, logout } = useWallet();

  async function changeWallet() {
    try {
      await chooseAccount();
    } catch (err) {
      console.error(err);
    }
  }

  function signOut() {
    logout();
    navigate('/auth');
  }

  return (
    <>
      <header className="site-header">
        <NavLink className="brand" to="/">VoteChain</NavLink>

        <nav>
          <NavLink to="/">Головна</NavLink>
          <NavLink to="/elections">Голосування</NavLink>
          <NavLink to="/create">Створити</NavLink>
          {user && <NavLink to="/profile">Кабінет</NavLink>}
        </nav>

        <div className="header-auth">
          {!user ? (
            <>
              {address && (
                <button className="wallet-mini" type="button" onClick={changeWallet} title="Змінити MetaMask">
                  {`${address.slice(0, 6)}…${address.slice(-4)}`}
                </button>
              )}
              <NavLink className="primary login-link" to="/auth">Вхід / Реєстрація</NavLink>
            </>
          ) : (
            <>
              <button className="user-chip" type="button" onClick={changeWallet}>
                <span>{user.name?.slice(0, 1)?.toUpperCase() || 'U'}</span>
                <div>
                  <b>{user.name}</b>
                  <small>{address ? `${address.slice(0, 6)}…${address.slice(-4)}` : ''}</small>
                </div>
              </button>
              <button className="secondary logout-button" type="button" onClick={signOut}>Вийти</button>
            </>
          )}
        </div>
      </header>

      <main><Outlet /></main>
    </>
  );
}
