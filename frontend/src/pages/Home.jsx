import { Link } from 'react-router-dom';
import { useWallet } from '../wallet';

export default function Home() {
  const { user } = useWallet();

  return (
    <section className="hero">
      <div>
        <span className="badge">Ethereum · Anvil · IPFS</span>
        <h1>Децентралізоване електронне голосування</h1>
        <p>
          Створюйте вибори, проходьте перевірку учасника та голосуйте через MetaMask.
          Результат фіксується смарт-контрактом.
        </p>
        <div className="hero-actions">
          <Link className="primary" to="/elections">Перейти до голосувань</Link>
          {!user && <Link className="secondary" to="/auth">Вхід / Реєстрація</Link>}
        </div>
      </div>

      <div className="card hero-card">
        <span className="eyebrow">Як це працює</span>
        <h3>Прозорий процес участі</h3>
        <div className="mini-steps">
          <p><span>01</span> MetaMask та профіль</p>
          <p><span>02</span> Заявка + фото паспорта</p>
          <p><span>03</span> Перевірка організатором</p>
          <p><span>04</span> Голос у blockchain</p>
        </div>
      </div>
    </section>
  );
}
