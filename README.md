# Sara7a App — Anonymous Messaging Backend API

A complete Node.js / Express 5 / MongoDB / Redis backend for an anonymous feedback platform inspired by **Sarahah** (`sarahah.com/ar`), structured across all 13 modules of the curriculum.

---

## Key Features

- **Database Schemas & Virtuals**:
  - `User`: Virtual `fullName` getter/setter, virtual `messages` relation, AES-encrypted `phone`, bcrypt-hashed `password`, `role` (`user` / `admin`), `provider` (`system` / `google`), `isConfirmed`, `profilePicture`, `coverPictures`, `profileViews`, `changeCredentialTime`, soft-freeze `deletedAt`.
  - `Message`: Strictly **anonymous** messages (`content`, image `attachments`, `receiverId` ref `User` — zero sender metadata stored).
  - `RevokeToken`: Stores revoked JWT `jti` IDs with a MongoDB TTL index (`expiresAt`) for automatic cleanup.
- **Redis Caching & OTP Protection**:
  - Connects to Redis (`REDIS_URL`) and automatically falls back to an in-memory TTL cache in local development if Redis is not running.
  - Manages hashed 6-digit OTPs (5m TTL), 60s resend cooldowns, max request blocks, verify attempt limits, and revoked token caching.
- **Authentication & Authorization**:
  - Email/Password Sign-Up, Background Email OTP Confirmation (`EventEmitter` + Nodemailer with local console OTP fallback), Resend OTP, Sign-In, Google OAuth (`idToken` verification), Refresh Tokens, Forget/Reset Password, Single-Device Logout (`RevokeToken` + Redis), Logout From All Devices (`changeCredentialTime`), and Role-Based Authorization (`user` / `admin`).
- **Anonymous Messaging & `mergeParams` Routing**:
  - Anyone can view a user's public Sarahah profile (`GET /users/share-profile/:userId`) and send anonymous text + image messages via `POST /users/:userId/messages` or `POST /messages/:receiverId` without signing in.
  - Only the authenticated recipient can read or delete their received messages.
- **Validation, Uploads & Production Hardening**:
  - Joi request & file validation (`generalRules`, regex patterns, custom MongoDB `ObjectId` validator).
  - Multer local disk uploads (`.single()`, `.array()`, `.fields()`) with custom paths and MIME filtering.
  - `helmet`, `cors`, `express-rate-limit`, centralized `.env` config, and PM2 cluster configuration (`ecosystem.config.cjs`).

---

## Getting Started

1. Configure environment variables in `.env` (already pre-populated for local development; see `.env.example`).
2. Ensure local MongoDB is running (`mongodb://127.0.0.1:27017/Sara7a_App`).
3. Start the server:

```bash
npm run dev
# or
npm start
```

> **Local Dev Note:** If Redis or SMTP credentials are not configured yet, OTP codes are automatically cached in memory and printed clearly in the terminal console so you can test every flow immediately.

---

## API Endpoints Summary

### Auth (`/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/signup` | Public | Register user & send 6-digit email OTP |
| `PATCH` | `/auth/confirm-email` | Public | Verify OTP and activate account |
| `POST` | `/auth/resend-otp` | Public | Resend confirm/reset OTP (with cooldown & block limits) |
| `POST` | `/auth/signin` | Public | Sign in with email & password (`accessToken` + `refreshToken`) |
| `POST` | `/auth/google-signin` | Public | Sign in / sign up using Google `idToken` (`google-auth-library`) |
| `GET` | `/auth/google` | Public | Redirect to Google OAuth 2.0 Sign-In screen |
| `GET` | `/auth/google/callback` | Public | Google OAuth 2.0 callback returning JWT tokens |
| `GET` | `/auth/google/test-page` | Public | Built-in interactive "Sign in with Google" test button page |
| `POST` | `/auth/refresh-token` | Refresh Token | Issue new access & refresh tokens |
| `POST` | `/auth/forget-password` | Public | Send password reset OTP |
| `PATCH` | `/auth/reset-password` | Public | Verify OTP, set new password & invalidate old sessions |
| `POST` | `/auth/logout` | Auth | Logout current device (`flag: "current"`) or all devices (`flag: "all"`) |

### Users (`/users`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/users/share-profile/:userId` | Public | Public Sarahah profile link (increments `profileViews`) |
| `GET` | `/users/profile` | Auth | Get full profile (with decrypted phone & share link) |
| `PATCH` | `/users/update-profile` | Auth | Update name, age, gender, or phone |
| `PATCH` | `/users/update-password` | Auth | Change password & invalidate previous tokens |
| `PATCH` | `/users/profile-picture` | Auth | Upload single profile image (`attachment`) |
| `PATCH` | `/users/cover-pictures` | Auth | Upload up to 4 cover images (`attachments`) |
| `PATCH` | `/users/profile-media` | Auth | Upload `profilePicture` + `coverPictures` via Multer `.fields()` |
| `DELETE` | `/users/freeze-account` | Auth | Soft-freeze own account (or `:userId` for admins) |
| `PATCH` | `/users/restore-account/:userId` | Admin | Restore a frozen account |

### Anonymous Messages (`/messages` & `/users/:userId/messages`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/users/:userId/messages` | **Public (Anonymous)** | Send anonymous message (JSON or multipart with up to 3 `attachments`) |
| `POST` | `/messages/:receiverId` | **Public (Anonymous)** | Send anonymous message directly by `receiverId` |
| `GET` | `/messages` | Auth | List authenticated user's received anonymous messages (paginated) |
| `GET` | `/users/:userId/messages` | Auth | List received anonymous messages via nested user route |
| `GET` | `/messages/:messageId` | Auth | Read a single received anonymous message |
| `DELETE` | `/messages/:messageId` | Auth | Delete a received anonymous message |
