import { NavLink, Outlet } from 'react-router-dom';
import { useWallet } from '../wallet';
export default function Layout(){
 const {address, connect}=useWallet();
 return <><header><div className="brand">VoteChain</div><nav><NavLink to="/">Головна</NavLink><NavLink to="/elections">Голосування</NavLink><NavLink to="/create">Створити</NavLink><NavLink to="/profile">Кабінет</NavLink></nav><button onClick={connect}>{address?`${address.slice(0,6)}…${address.slice(-4)}`:'MetaMask'}</button></header><main><Outlet/></main></>
}
