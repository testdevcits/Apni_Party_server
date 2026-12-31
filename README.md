# Apni Party API

Standalone Node.js + Express MVC API for the Apni Party React/Vite app. Keep this `server` directory separate from the frontend `Apni_Party` directory.

## Setup

1. Use Node 20.19+ and MongoDB.
2. Copy `.env.example` to `.env` and fill MongoDB, JWT and Cloudinary credentials.
3. Install and start:

```bash
npm install
npm run dev
```

4. Set `INITIAL_ADMIN_MOBILE` and a 12+ character `INITIAL_ADMIN_PASSWORD` in `.env`, then run `npm run seed:admin` once. This creates the admin, global contribution defaults, and the next open batch.

`GET /healthz` checks the HTTP service. API routes use `/api/v1` and a Bearer JWT returned from sign-in.

## MVC structure

- `src/models` — Mongoose schemas and indexes
- `src/controllers` — request handlers
- `src/routes` — role-protected route maps
- `src/middleware` — JWT/RBAC, Zod validation, image upload and one global error response
- `src/services` — batch assignment, settings and Cloudinary media operations
- `src/validators` — request schemas
- `src/utils` — response envelope, async wrapper and application errors
- `src/config` — MongoDB and Cloudinary setup
- `env.js` — validated server environment

## API outline

- `POST /api/v1/auth/signup` — member signup; assigns the first open batch whose cutoff has not passed
- `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `GET /api/v1/members/me` — member's own private contact detail
- `GET /api/v1/members` — admin-only, paginated member list (phone numbers are omitted)
- `GET/POST /api/v1/batches`, `GET/PATCH /api/v1/batches/:id`; batch writes are admin-only
- `GET /api/v1/payments` — shared month-wise ledger with filters and pagination; omits UTR and receipt fields
- `POST /api/v1/payments` — member submits multipart fields `month`, `amount`, `paidAt`, `utr`, and image field `receipt`
- `GET /api/v1/payments/:id/receipt-url` — owner or admin gets a short-lived Cloudinary download URL
- `PATCH /api/v1/payments/:id/review` — admin verifies or rejects an awaiting payment
- `GET /api/v1/settings/payment-instructions` — member gets the UPI ID and short-lived QR URL
- `GET/PATCH /api/v1/settings/admin` — admin reads/updates UPI ID, collection rules and multipart image field `qr`

Success responses use `{ success, message, data, meta? }`; errors use `{ success: false, message, code, errors?, requestId }`. Lists cap page size at 100 and use projections, lean reads, deterministic sorting, and indexes for mobile, batch/cutoff, member/month, batch/month/status, UTR and payment status.

Receipt and QR uploads are MIME checked, decoded/re-encoded to WebP with Sharp, and uploaded to Cloudinary as authenticated assets. The API only returns time-limited signed URLs after checking the caller's role/ownership. Cloudinary supports this through its `private_download_url` SDK helper ([Cloudinary documentation](https://cloudinary.com/documentation/image_upload_api_reference)). UPI ID and payment status are data in MongoDB; no payment is initiated or auto-verified by this API.

Passwords are bcrypt hashed. Keep `.env` and Cloudinary secrets on the server only. Production should use HTTPS and a MongoDB account limited to this database.
