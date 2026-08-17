import { createContext, useContext, useEffect, useState } from 'react';
import { connectWallet, ensureAnvil } from './services/web3';
const WalletContext=createContext(null);
// Контекст зберігає поточне підключення MetaMask.
export function WalletProvider({children}){
 const [state,setState]=useState({address:'',provider:null,signer:null});
 async function connect(){ const next=await connectWallet(); await ensureAnvil(next.provider); setState(next); }
 useEffect(()=>{ if(!window.ethereum)return; const reset=()=>setState({address:'',provider:null,signer:null}); window.ethereum.on?.('accountsChanged',reset); window.ethereum.on?.('chainChanged',reset); return()=>{window.ethereum.removeListener?.('accountsChanged',reset);window.ethereum.removeListener?.('chainChanged',reset);} },[]);
 return <WalletContext.Provider value={{...state,connect}}>{children}</WalletContext.Provider>
}
export const useWallet=()=>useContext(WalletContext);
