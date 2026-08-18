import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './services/api';
import { connectWallet, currentWallet, ensureAnvil } from './services/web3';

const WalletContext = createContext(null);

const emptyState = {
  address: '',
  provider: null,
  signer: null,
  user: null
};

export function WalletProvider({ children }) {
  const [state, setState] = useState(emptyState);
  const [loadingUser, setLoadingUser] = useState(false);

  async function loadUser(address) {
    if (!address) return null;
    setLoadingUser(true);

    try {
      return await api.userByWallet(address.toLowerCase());
    } catch {
      return null;
    } finally {
      setLoadingUser(false);
    }
  }

  async function applyWallet(next) {
    if (!next) {
      setState(emptyState);
      return null;
    }

    await ensureAnvil(next.provider);
    const user = await loadUser(next.address);
    setState({ ...next, user });
    return user;
  }

  async function connect() {
    const next = await connectWallet(false);
    await applyWallet(next);
    return next.address;
  }

  async function chooseAccount() {
    const next = await connectWallet(true);
    await applyWallet(next);
    return next.address;
  }

  async function refreshUser(addressOverride = '') {
    const wallet = addressOverride || state.address;
    if (!wallet) return null;

    const user = await loadUser(wallet);
    setState(prev => ({ ...prev, address: prev.address || wallet, user }));
    return user;
  }

  function logout() {
    setState(emptyState);
  }

  useEffect(() => {
    if (!window.ethereum) return;

    currentWallet()
      .then(applyWallet)
      .catch(() => setState(emptyState));

    async function handleAccountsChanged() {
      try {
        const next = await currentWallet();
        await applyWallet(next);
      } catch {
        setState(emptyState);
      }
    }

    async function handleChainChanged() {
      try {
        const next = await currentWallet();
        await applyWallet(next);
      } catch {
        setState(emptyState);
      }
    }

    window.ethereum.on?.('accountsChanged', handleAccountsChanged);
    window.ethereum.on?.('chainChanged', handleChainChanged);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', handleAccountsChanged);
      window.ethereum.removeListener?.('chainChanged', handleChainChanged);
    };
  }, []);

  return (
    <WalletContext.Provider
      value={{
        ...state,
        loadingUser,
        connect,
        chooseAccount,
        refreshUser,
        logout
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export const useWallet = () => useContext(WalletContext);
