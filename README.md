# 🐦 Chirpy Backend API

Chirpy is a **RESTful Backend API** built with **Node.js + Express + Drizzle ORM + PostgreSQL**.  
Think of it as a mini Twitter — users can sign up, post short messages called *chirps*, and get upgraded to **Chirpy Red** via webhooks.

---

## ✨ Features

- **User Management** — Register, login, and update user profiles.
- **JWT Authentication** — Secure access using JSON Web Tokens + Refresh Tokens.
- **Chirps** — Create, read, and delete short posts.
- **Webhook Support** — Integrates with Polka to upgrade users to Chirpy Red.
- **API Key Protection** — Webhook endpoint secured with an API Key.
- **Filtering & Sorting** — Filter chirps by `authorId`, sort by `createdAt`.

---

## 📡 API Endpoints

### Health & Admin

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/healthz` | Server health check |
| GET | `/admin/metrics` | View server metrics |
| POST | `/admin/reset` | Reset database (dev only) |

---

### Users

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/users` | Create a new user | ❌ |
| POST | `/api/login` | Login and get JWT + Refresh Token | ❌ |
| PUT | `/api/users` | Update user data | ✅ JWT |

> All user responses include the `isChirpyRed` field.

---

### Tokens

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/refresh` | Get a new Access Token using a Refresh Token |
| POST | `/api/revoke` | Revoke a Refresh Token |

---

### Chirps

| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/chirps` | Create a new chirp | ✅ JWT |
| GET | `/api/chirps` | Get all chirps | ❌ |
| GET | `/api/chirps/:chirpId` | Get a single chirp | ❌ |
| DELETE | `/api/chirps/:chirpId` | Delete a chirp | ✅ JWT |

**Query Parameters for `GET /api/chirps`:**

| Param | Description | Example |
|-------|-------------|---------|
| `authorId` | Filter chirps by user ID | `?authorId=123` |
| `sort` | Sort by `createdAt` | `?sort=asc` or `?sort=desc` |

---

### Webhooks

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/polka/webhooks` | Receive Polka upgrade events |

Requires the following header:

```
Authorization: ApiKey YOUR_POLKA_KEY
```

If the key is valid and the event is `user.upgraded`, the user is promoted to **Chirpy Red**.

---

## ⚙️ Setup

### 1. Clone the repository

```bash
git clone https://github.com/your-username/chirpy.git
cd chirpy
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the root directory:

```env
DB_URL=postgres://user:password@localhost:5432/chirpy
JWT_SECRET=your_jwt_secret
PLATFORM=dev
POLKA_KEY=your_polka_api_key
```

### 4. Run database migrations

```bash
npx drizzle-kit migrate
```

### 5. Start the server

```bash
npm run dev
```

---

## 🧪 Testing

You can test the API using **Postman** or an HTTP client like `requests.http`.

Try the following flows:

- ✅ Register a new user → `POST /api/users`
- ✅ Login and get tokens → `POST /api/login`
- ✅ Create a chirp → `POST /api/chirps` (with JWT)
- ✅ Get chirps with filters → `GET /api/chirps?authorId=1&sort=desc`
- ✅ Send a valid Polka webhook → `POST /api/polka/webhooks` (with API Key)
- ❌ Send an invalid API Key → should return `401 Unauthorized`

---

## 📖 Data Models

### User

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Unique identifier |
| `email` | String | User email |
| `hashedPassword` | String | Hashed password |
| `isChirpyRed` | Boolean | Premium membership status |
| `createdAt` | Timestamp | Account creation date |

### Chirp

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Unique identifier |
| `body` | String | Chirp content (max 140 chars) |
| `authorId` | UUID | Reference to the user |
| `createdAt` | Timestamp | Post creation date |

---

## 🛠️ Tech Stack

- **Runtime**: Node.js
- **Framework**: Express
- **ORM**: Drizzle ORM
- **Database**: PostgreSQL
- **Auth**: JWT + Refresh Tokens

---

## 📄 License

MIT
