import { BrowserProvider, Contract } from 'ethers';
import { factoryAbi, registryAbi, votingAbi } from '../contracts/abis';

export async function connectWallet(forceAccountPicker = false) {
  if (!window.ethereum) throw new Error('MetaMask не встановлений');

  if (forceAccountPicker) {
    try {
      await window.ethereum.request({
        method: 'wallet_requestPermissions',
        params: [{ eth_accounts: {} }]
      });
    } catch (err) {
      if (err?.code === 4001) throw new Error('Вибір акаунта скасовано');
    }
  }

  const provider = new BrowserProvider(window.ethereum);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();

  return {
    provider,
    signer,
    address: await signer.getAddress()
  };
}

export async function currentWallet() {
  if (!window.ethereum) return null;

  const accounts = await window.ethereum.request({ method: 'eth_accounts' });
  if (!accounts?.length) return null;

  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner(accounts[0]);

  return {
    provider,
    signer,
    address: await signer.getAddress()
  };
}

export async function ensureAnvil(provider) {
  const expected = Number(import.meta.env.VITE_ANVIL_CHAIN_ID || 31337);
  const network = await provider.getNetwork();

  if (Number(network.chainId) !== expected) {
    throw new Error(`Перемкніть MetaMask на Anvil chain ID ${expected}`);
  }
}

export function factoryContract(signer) {
  return new Contract(import.meta.env.VITE_FACTORY_ADDRESS, factoryAbi, signer);
}

export function votingContract(address, signerOrProvider) {
  return new Contract(address, votingAbi, signerOrProvider);
}

export function registryContract(address, signerOrProvider) {
  return new Contract(address, registryAbi, signerOrProvider);
}
