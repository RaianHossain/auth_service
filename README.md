# Auth Service

A standalone, modular authentication microservice built with **Node.js + Express + Prisma**.  
Designed to plug into multiple projects and grow over time — adding or removing a login strategy is a matter of adding one file and one route.

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Runtime | Node.js + Express | Lightweight, fast, widely supported |
| ORM | Prisma | Database-agnostic, great DX, type-safe queries |
| Database | PostgreSQL or MySQL | Configured via a single env variable |
| Tokens | JWT (access) + opaque rotating (refresh) | Stateless verification + revocation support |
| Validation | Zod | Schema-first, excellent error messages |
| Logging | Winston | Structured JSON in prod, readable in dev |
| Email (test) | Mailtrap | Free sandbox, no real emails sent |
| SMS (test) | Twilio Trial | Industry standard, free trial credits |

---

## Project Structure

```
auth-service/
├── prisma/
│   └── schema.prisma           # DB schema (User, Otp, RefreshToken)
│
├── src/
│   ├── config/
│   │   ├── env.config.js       # Zod-validated env vars — fails fast on startup
│   │   ├── constants.js        # OTP channels, error codes
│   │   └── db.config.js        # Prisma client singleton
│   │
│   ├── utils/
│   │   ├── AppError.js         # Custom operational error class
│   │   ├── catchAsync.util.js  # Async error wrapper for controllers
│   │   ├── response.util.js    # Standardized sendSuccess / sendError
│   │   ├── hash.util.js        # SHA-256 hashing, secure OTP generation
│   │   └── logger.util.js      # Winston logger
│   │
│   ├── providers/
│   │   ├── email/
│   │   │   ├── email.provider.js       # Factory — reads EMAIL_PROVIDER env
│   │   │   ├── mailtrap.provider.js    # ✅ Active (testing)
│   │   │   ├── sendgrid.provider.js    # Stub — ready to implement
│   │   │   └── ses.provider.js         # Stub — ready to implement
│   │   └── sms/
│   │       ├── sms.provider.js         # Factory — reads SMS_PROVIDER env
│   │       ├── twilio.provider.js      # ✅ Active (testing + production)
│   │       └── sslwireless.provider.js # Stub — ready for BD market
│   │
│   ├── middlewares/
│   │   ├── error.middleware.js         # Global error handler (must be last)
│   │   ├── validate.middleware.js      # Zod schema validation
│   │   ├── auth.middleware.js          # Bearer JWT authentication
│   │   └── rateLimiter.middleware.js   # Global + OTP-specific rate limiters
│   │
│   ├── modules/
│   │   ├── otp/
│   │   │   └── otp.service.js          # OTP generation, storage, delivery, verification
│   │   ├── token/
│   │   │   └── token.service.js        # JWT + rotating refresh token logic
│   │   └── auth/
│   │       ├── auth.service.js         # Business logic — orchestrates otp + token
│   │       ├── auth.controller.js      # Thin layer — extract, call service, respond
│   │       └── auth.routes.js          # Routes + Zod validation schemas
│   │
│   └── app.js                          # Express app setup
│
├── server.js                           # Entry point — DB connect, listen, graceful shutdown
├── .env.example                        # All env vars documented
└── package.json
```

---

## Quick Start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Fill in your values — at minimum: DATABASE_URL, JWT_SECRET, and provider credentials
```

### 3. Set up the database

```bash
# For PostgreSQL or MySQL — set DATABASE_PROVIDER and DATABASE_URL in .env first

npx prisma migrate dev --name init
npx prisma generate
```

> **Switching databases:** Change `DATABASE_PROVIDER` in `.env`, update `DATABASE_URL`,  
> then re-run `npx prisma generate` and `npx prisma migrate dev`.

### 4. Run the service

```bash
npm run dev      # development (nodemon, auto-restart)
npm start        # production
```

---

## API Reference

**Base URL:** `http://localhost:3000/api/v1/auth`

All responses follow this shape:

```jsonc
// Success
{ "success": true,  "message": "...", "data": { ... } }

// Error
{ "success": false, "message": "...", "code": "MACHINE_READABLE_CODE" }
```

---

### `POST /send-otp`

Request an OTP. Rate-limited: 5 requests per hour per IP (configurable).

**Request**
```json
{ "identifier": "user@example.com", "channel": "email" }
{ "identifier": "+8801712345678",   "channel": "sms"   }
```

**Response `200`**
```json
{ "success": true, "message": "A 6-digit code has been sent to your email address." }
```

**Error codes:** `VALIDATION_ERROR`, `OTP_COOLDOWN_ACTIVE`, `ACCOUNT_INACTIVE`, `RATE_LIMIT_EXCEEDED`

---

### `POST /verify-otp`

Submit OTP to log in. Returns access + refresh tokens on success.

**Request**
```json
{
  "identifier": "user@example.com",
  "channel": "email",
  "otp": "483921"
}
```

**Response `200`**
```json
{
  "success": true,
  "message": "Logged in successfully.",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "phone": null,
      "isVerified": true,
      "createdAt": "2024-01-01T00:00:00.000Z"
    },
    "accessToken": "eyJ...",
    "refreshToken": "a1b2c3..."
  }
}
```

**Error codes:** `INVALID_OTP`, `OTP_EXPIRED`, `OTP_MAX_ATTEMPTS_EXCEEDED`, `ACCOUNT_INACTIVE`

---

### `POST /refresh`

Exchange a refresh token for a new access + refresh token pair (rotation).

**Request**
```json
{ "refreshToken": "a1b2c3..." }
```

**Response `200`**
```json
{
  "success": true,
  "message": "Tokens refreshed successfully.",
  "data": { "user": { ... }, "accessToken": "eyJ...", "refreshToken": "d4e5f6..." }
}
```

**Error codes:** `INVALID_TOKEN`, `TOKEN_EXPIRED`, `REFRESH_TOKEN_REUSE_DETECTED`

> **Token reuse detection:** If a previously rotated (already used) refresh token is  
> submitted, ALL sessions for that user are immediately terminated as a security measure.

---

### `POST /logout` 🔒

Revoke the current device's refresh token.

**Headers:** `Authorization: Bearer <accessToken>`  
**Request:** `{ "refreshToken": "a1b2c3..." }`  
**Response `200`:** `{ "success": true, "message": "Logged out successfully." }`

---

### `POST /logout-all` 🔒

Revoke all refresh tokens for the current user (log out all devices).

**Headers:** `Authorization: Bearer <accessToken>`  
**Response `200`:** `{ "success": true, "message": "Logged out from all devices successfully." }`

---

### `GET /introspect` 🔒

Validate an access token and retrieve the current user's info.  
Use this from other microservices to verify auth without sharing the JWT secret.

**Headers:** `Authorization: Bearer <accessToken>`

**Response `200`**
```json
{
  "success": true,
  "message": "Token is valid.",
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "phone": null,
      "isVerified": true
    }
  }
}
```

---

### `GET /health`

Health check — no auth, no rate limiting.

```json
{
  "success": true,
  "service": "auth-service",
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "environment": "development"
}
```

---

## Adding a New Login Strategy

The service is designed for this. Here's how to add **email + password login**:

1. **Create the strategy module**
   ```
   src/modules/auth/strategies/email-password.service.js
   ```

2. **Add controller methods** to `auth.controller.js`

3. **Add routes + Zod schemas** to `auth.routes.js`

4. **Done.** No other files need to change.

---

## Adding a New Provider

### New email provider (e.g. Resend)

1. Create `src/providers/email/resend.provider.js` — export `{ sendEmail }`
2. Add `'resend'` to the switch in `email.provider.js`
3. Add `'resend'` to the `EMAIL_PROVIDER` enum in `env.config.js`
4. Set `EMAIL_PROVIDER=resend` in `.env`

### New SMS provider (e.g. SSL Wireless BD)

Same pattern — the stub is already at `src/providers/sms/sslwireless.provider.js`.

---

## Security Notes

- **OTPs** are stored as SHA-256 hashes — plain OTPs never touch the database
- **Refresh tokens** are stored as SHA-256 hashes — same reasoning
- **Refresh token rotation** — every use issues a new pair and invalidates the old one
- **Token theft detection** — reuse of a revoked refresh token wipes all user sessions
- **Identifiers are masked in logs** — `us***@example.com`, never full values
- **JWT payload** contains only non-sensitive fields (`sub`, `email`, `phone`, `isVerified`)
- **Oversized payloads** are rejected (10kb body limit)
- **OTP resend cooldown** + **IP rate limiting** work together to prevent OTP spam

---

## Error Code Reference

| Code | Meaning |
|---|---|
| `INVALID_OTP` | OTP is wrong |
| `OTP_EXPIRED` | OTP is past its expiry time |
| `OTP_MAX_ATTEMPTS_EXCEEDED` | Too many wrong attempts |
| `OTP_COOLDOWN_ACTIVE` | Resend requested too soon |
| `INVALID_TOKEN` | Access or refresh token is invalid |
| `TOKEN_EXPIRED` | Access or refresh token has expired |
| `REFRESH_TOKEN_REUSE_DETECTED` | Revoked refresh token reused — all sessions killed |
| `ACCOUNT_INACTIVE` | Account has been deactivated |
| `VALIDATION_ERROR` | Request payload failed schema validation |
| `RATE_LIMIT_EXCEEDED` | Too many requests from this IP |
| `UNAUTHORIZED` | Missing or invalid Authorization header |
| `DUPLICATE_ENTRY` | Unique constraint violation in DB |
| `NOT_FOUND` | Record not found |
| `INTERNAL_ERROR` | Unexpected server error |
# auth_service
