import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {api} from '../services/api';
import {votingContract} from '../services/web3';
import {useWallet} from '../wallet';
import OrganizerPanel from '../components/OrganizerPanel';

export default function ElectionPage(){
 const {id}=useParams(); const {address,signer,connect}=useWallet();
 const [election,setElection]=useState(null); const [cands,setCands]=useState([]); const [isOrganizer,setIsOrganizer]=useState(false); const [msg,setMsg]=useState('');
 async function load(){
   const e=await api.election(id); setElection(e); setCands(await api.candidates(id));
   if(address){ try{const user=await api.userByWallet(address.toLowerCase()); setIsOrganizer(user.id===e.creator_id);}catch{setIsOrganizer(false)} }
 }
 useEffect(()=>{load().catch(e=>setMsg(e.message))},[id,address]);
 // Голос фіксується у смарт-контракті, а транзакція записується в БД.
 async function vote(c){
  try{
   if(!signer){await connect(); throw new Error('MetaMask підключено. Натисніть голосувати ще раз.')}
   if(!election.contract_address) throw new Error('Контракт не активний');
   const bcId=c.blockchain_candidate_id; if(bcId===null||bcId===undefined) throw new Error('Кандидат ще не синхронізований з контрактом');
   const contract=votingContract(election.contract_address,signer); const tx=await contract.vote(bcId); const receipt=await tx.wait();
   await api.recordVote({election_id:Number(id),candidate_id:c.id,voter_wallet:address,tx_hash:receipt.hash,block_number:Number(receipt.blockNumber)});
   setMsg('Голос підтверджено блокчейном '); await load();
  }catch(err){setMsg(err.shortMessage||err.message)}
 }
 if(!election)return <p>Завантаження...</p>;
 return <section>
  <div className="pagehead"><div><h1>{election.title}</h1><p>{election.description}</p></div><div className="actions"><span className={`status ${election.status.toLowerCase()}`}>{election.status}</span><Link className="secondary" to={`/elections/${id}/results`}>Результати</Link></div></div>
  <h2>Кандидати</h2><div className="grid">{cands.map(c=><article className="card candidate" key={c.id}>{c.photo_cid&&<img src={`${import.meta.env.VITE_PINATA_GATEWAY}/${c.photo_cid}`} alt={c.name}/>}<h3>{c.name}</h3><p>{c.bio}</p>{c.program_cid&&<a target="_blank" rel="noreferrer" href={`${import.meta.env.VITE_PINATA_GATEWAY}/${c.program_cid}`}>Програма PDF ↗</a>}<button className="primary" disabled={election.status==='COMPLETED'} onClick={()=>vote(c)}>Голосувати</button></article>)}</div>
  {!cands.length&&<p className="muted">Кандидатів ще немає.</p>}
  {isOrganizer&&election.status!=='COMPLETED'&&<OrganizerPanel election={election} signer={signer} onChanged={load}/>} {msg&&<p className="message">{msg}</p>}
 </section>
}
