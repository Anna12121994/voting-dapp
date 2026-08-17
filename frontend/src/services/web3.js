import { BrowserProvider, Contract } from 'ethers';
import { factoryAbi, registryAbi, votingAbi } from '../contracts/abis';
// Підключення MetaMask і отримання signer.
export async function connectWallet() {
  if (!window.ethereum) throw new Error('MetaMask не встановлений');
  const provider = new BrowserProvider(window.ethereum);
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  return { provider, signer, address: await signer.getAddress() };
}
// Перевірка, що MetaMask підключений до локальної мережі Anvil.
export async function ensureAnvil(provider) {
  const expected = Number(import.meta.env.VITE_ANVIL_CHAIN_ID || 31337);
  const network = await provider.getNetwork();
  if (Number(network.chainId) !== expected) throw new Error(`Перемкніть MetaMask на Anvil chain ID ${expected}`);
}
export function factoryContract(signer) { return new Contract(import.meta.env.VITE_FACTORY_ADDRESS, factoryAbi, signer); }
export function votingContract(address, signerOrProvider) { return new Contract(address, votingAbi, signerOrProvider); }
export function registryContract(address, signerOrProvider) { return new Contract(address, registryAbi, signerOrProvider); }
