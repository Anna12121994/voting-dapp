# Voting DApp — decentralized electronic voting

Навчальний Web3-проєкт: Solidity + Foundry + React + FastAPI + PostgreSQL + MetaMask + Pinata/IPFS + ethers.js.

## Що реалізовано

- 3 смарт-контракти: `ElectionFactory`, `Voting`, `VoterRegistry`.
- Створення і завершення голосування.
- Додавання кандидатів.
- Реєстрація адрес виборців.
- Голосування через MetaMask та заборона повторного голосу на рівні смарт-контракту.
- Отримання кандидатів, результатів і переможця.
- 6 PostgreSQL-таблиць: `users`, `elections`, `candidates`, `votes`, `documents`, `activity_logs`.
- 20+ REST API endpoints FastAPI.
- Завантаження фото та PDF через FastAPI у Pinata/IPFS; Pinata JWT не потрапляє у frontend.
- Адаптивний React UI, пошук, кабінет, панель організатора, результати з діаграмами.
- Foundry тести для основної логіки Voting.

> Важливо: blockchain є джерелом істини для голосів. Таблиця `votes` зберігає аудит-копію вже підтвердженої транзакції (`tx_hash`) для REST-звітності.

## Структура

```text
voting-dapp/
├── blockchain/
│   ├── src/              # 3 Solidity contracts
│   ├── script/           # deploy script
│   ├── test/             # Foundry tests
│   └── foundry.toml
├── backend/
│   ├── app/
│   │   ├── routers/
│   │   └── services/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   ├── package.json
│   └── .env.example
├── database/init.sql
└── README.md
```

## 1. PostgreSQL

Створіть БД і користувача (приклад):

```sql
CREATE USER voting WITH PASSWORD 'voting';
CREATE DATABASE voting_db OWNER voting;
```

Імпортуйте схему:

```bash
psql -U voting -d voting_db -f database/init.sql
```

## 2. Backend FastAPI

```bash
cd backend
python -m venv .venv
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

У `backend/.env` вставте Pinata JWT:

```env
DATABASE_URL=postgresql+psycopg://voting:voting@localhost:5432/voting_db
PINATA_JWT=YOUR_PINATA_JWT
PINATA_GATEWAY=https://gateway.pinata.cloud/ipfs
CORS_ORIGINS=http://localhost:5173
```

Запуск:

```bash
uvicorn app.main:app --reload --port 8000
```

Swagger: `http://localhost:8000/docs`.

## 3. Foundry + Anvil

Встановіть Foundry згідно з офіційною інструкцією, потім:

```bash
cd blockchain
forge install foundry-rs/forge-std --no-commit
forge build
forge test -vv
anvil
```

Anvil за замовчуванням запускається на `http://127.0.0.1:8545`, chain id `31337` і показує тестові акаунти та private keys.

В іншому терміналі скопіюйте один із приватних ключів Anvil:

Windows PowerShell:

```powershell
$env:PRIVATE_KEY="0xYOUR_ANVIL_PRIVATE_KEY"
forge script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:8545 --broadcast
```

Скопіюйте адресу `ElectionFactory` з результату deployment.

## 4. MetaMask для локального Anvil

Додайте мережу вручну:

- Network name: `Anvil Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency symbol: `ETH`

Імпортуйте один з тестових private keys, які Anvil показав у терміналі. **Ніколи не використовуйте реальний гаманець або реальний private key для навчального локального проєкту.**

## 5. Frontend React

```bash
cd frontend
npm install
```

Створіть `.env` із `.env.example` і вставте адресу factory:

```env
VITE_API_URL=http://localhost:8000/api
VITE_FACTORY_ADDRESS=0xYOUR_FACTORY_ADDRESS
VITE_ANVIL_CHAIN_ID=31337
```

Запуск:

```bash
npm run dev
```

Відкрити `http://localhost:5173`.

## 6. Pinata/IPFS

1. У Pinata створіть API key/JWT із правом завантаження файлів.
2. JWT вставте **тільки** у `backend/.env`.
3. Frontend надсилає файл у `POST /api/documents/upload`.
4. FastAPI надсилає multipart-файл у Pinata V3 API з `network=public`.
5. Pinata повертає CID.
6. CID, Pinata file id і gateway URL зберігаються в PostgreSQL.

## Основний сценарій демонстрації

1. Запустити PostgreSQL, FastAPI, Anvil та React.
2. Відкрити MetaMask і мережу Anvil.
3. `Створити` → створити election через `ElectionFactory`.
4. На сторінці election організатор додає кандидата; фото/PDF завантажуються в IPFS, після чого кандидат додається у `Voting` contract.
5. Організатор реєструє wallet іншого тестового Anvil account у `VoterRegistry`.
6. У MetaMask перемкнутись на зареєстрований account і натиснути `Голосувати`.
7. Спробувати проголосувати вдруге — контракт поверне `AlreadyVoted`.
8. Переглянути результати.
9. Організатор завершує election.
10. Перевірити `http://localhost:8000/docs` та `activity_logs` через REST API.

## REST endpoints

### Users
- `POST /api/users`
- `GET /api/users`
- `GET /api/users/{user_id}`
- `GET /api/users/wallet/{wallet_address}`

### Elections
- `POST /api/elections`
- `GET /api/elections`
- `GET /api/elections/{election_id}`
- `PATCH /api/elections/{election_id}`
- `POST /api/elections/{election_id}/complete`
- `GET /api/elections/{election_id}/results`
- `DELETE /api/elections/{election_id}`

### Candidates
- `POST /api/candidates`
- `GET /api/candidates/election/{election_id}`
- `GET /api/candidates/{candidate_id}`
- `PATCH /api/candidates/{candidate_id}`
- `DELETE /api/candidates/{candidate_id}`

### Votes
- `POST /api/votes`
- `GET /api/votes/election/{election_id}`
- `GET /api/votes/wallet/{wallet_address}`

### Documents/IPFS
- `POST /api/documents/upload`
- `GET /api/documents`
- `GET /api/documents/election/{election_id}`
- `GET /api/documents/{document_id}`

### Activity/System
- `GET /api/activity`
- `GET /api/health`

## Git

```bash
git init
git add .
git commit -m "feat: complete Voting DApp assignment"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/voting-dapp.git
git push -u origin main
```
