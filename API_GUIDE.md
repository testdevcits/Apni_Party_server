# Apni Party: Web Flows and API Reference

This document describes the current web app and Node API together: which calls each role makes, request payloads, response payloads, access rules, and how records move through the system.

## 1. API basics

- Local API base URL: `http://localhost:4000/api/v1`.
- Public health URL: `GET http://localhost:4000/healthz`.
- Protected calls send `Authorization: Bearer <access-token>`.
- JSON requests use `Content-Type: application/json`. Image uploads use `multipart/form-data`; let the browser set its boundary.
- Dates are ISO date/time strings. Collection months use `YYYY-MM`.
- Pagination defaults to `page=1&limit=25`; `limit` cannot exceed 100.
- Success envelope: `{ "success": true, "message": "...", "data": ..., "meta": ... }`. `meta` is present on paginated lists only.
- Error envelope: `{ "success": false, "message": "...", "code": "...", "errors": [...], "requestId": "..." }`. `errors` is omitted unless field/database validation details exist.

Example error:

```json
{
  "success": false,
  "message": "Please check the submitted fields.",
  "code": "VALIDATION_ERROR",
  "errors": [{ "field": "mobile", "message": "Enter a valid 10 digit Indian mobile number" }],
  "requestId": "request-id"
}
```

## 2. Web app flows

### Fund Manager (admin)

1. **Sign in** — `POST /auth/login`. The response gives the token, user ID and `role: "admin"`.
2. **Dashboard** — page data loads from `GET /members`, `GET /batches`, `GET /payments`, and `GET /settings/admin`. Totals count only verified contributions; awaiting submissions are shown for review.
3. **Create or manage batches** — `GET /batches`; create with `POST /batches`; update schedule/name/status with `PATCH /batches/:id`. Admin can open any batch with `GET /batches/:id`.
4. **Review join requests** — pending requests are returned in `GET /members` as `batchRequestStatus: "pending"` plus `requestedBatch`. Approve or reject with `PATCH /members/:id/batch-request`. Approval sets the member's `batchId`; rejection clears the requested batch and lets them apply again. Admin can also directly assign/move a user using `PATCH /members/:id/batch`.
5. **Set payment instructions** — load `GET /settings/admin`, then save contribution schedule, UPI ID, and optionally a QR image with `PATCH /settings/admin`.
6. **Review payment submissions** — `GET /payments` supplies payment rows and admin-only UTR/review note. Open a private proof with `GET /payments/:id/receipt-url`; verify/reject the complete transaction with `PATCH /payments/:id/review`.
7. **Member and report pages** — use `GET /members`, `GET /members/:id`, `GET /batches`, and `GET /payments` with filters as needed. CSV export in the web UI is generated from loaded rows; there is no separate export endpoint.
8. **Sign out** — `POST /auth/logout` revokes the current token.

The configured admin is created with `npm run seed:admin` in `server/`. The seed command creates only the admin account. It does not create batches or payment settings. The interface labels this account **Fund Manager**, while API authorization uses `role: "admin"`.

### Member

1. **Create account or sign in** — `POST /auth/signup` or `POST /auth/login`. Signup immediately returns a member token and public member code. Passwords are never returned.
2. **Choose a batch** — `GET /batches?status=open` returns open batch choices. Submit the selected ID with `POST /members/me/batch-request`.
3. **Wait for approval** — `GET /members/me` returns `batchRequestStatus` and `requestedBatch`. The My Payments page refreshes a pending request periodically. The member cannot submit payment before `batch` is assigned.
4. **After approval** — the member's own profile includes the assigned batch. The My Payments page loads `GET /members/me`, `GET /batches`, `GET /payments?memberId=<own-id>`, and `GET /settings/payment-instructions`. It then shows the saved UPI ID/QR card and payment form.
5. **Pay and submit proof** — the member pays using the displayed UPI instructions, selects one to three eligible collection months, and sends amount/date/UTR plus one screenshot through `POST /payments` as multipart form data. The record starts as `awaiting`.
6. **See ledger and status** — the My Payments screen has **Pay now**, **Month-wise**, and **Transactions** tabs; the latter two show their current row counts. `GET /payments` returns shared payment amount/month/date/status for the member's assigned batch. `GET /members` returns member names and batch for the shared ledger. Member mobile numbers, UTRs, review notes, and other members' screenshots are not exposed.
7. **View own receipt if needed** — `GET /payments/:id/receipt-url` is allowed to the payment owner and admin only. The signed image URL expires after five minutes.
8. **Edit profile/sign out** — rename with `PATCH /members/me`; sign out with `POST /auth/logout`.

The member can see the batch ledger only after assignment. Batch approval sets `batchId`; the UI uses that value to unlock payment submission.

## 3. Endpoint reference

### Health

`GET /healthz` — public.

```json
{
  "success": true,
  "message": "Healthy",
  "data": { "status": "ok", "service": "apni-party-api" }
}
```

### Authentication

#### `POST /auth/signup` — public member registration

Request JSON:

```json
{ "name": "Kamlesh Kumar", "mobile": "9876543210", "password": "a-private-password" }
```

Name is 2–80 characters. Mobile is an Indian 10-digit number (spaces and hyphens are stripped). Password is 8–72 characters. Success is `201`:

```json
{
  "success": true,
  "message": "Account created. Choose a batch and send a join request.",
  "data": {
    "token": "<access-token>",
    "user": { "id": "<member-id>", "memberCode": "AP-000001", "name": "Kamlesh Kumar", "mobile": "9876543210", "role": "member", "batchId": null },
    "batch": null
  }
}
```

#### `POST /auth/login` — public admin/member login

Request: `{ "mobile": "9876543210", "password": "a-private-password" }`.

Success is `200`, with the same `data.token` and `data.user` shape as signup. `batchId` is a string or `null`. Invalid credentials return `401 INVALID_CREDENTIALS`.

#### `GET /auth/me` — authenticated

Returns current user identity:

```json
{
  "success": true,
  "message": "OK",
  "data": { "id": "<user-id>", "memberCode": "AP-000001", "name": "Kamlesh Kumar", "mobile": "9876543210", "role": "member", "batchId": "<batch-id>" }
}
```

#### `POST /auth/logout` — authenticated

No request body. Success: `{ "success": true, "message": "Signed out.", "data": { "loggedOut": true } }`. Reuse of the revoked token returns `401 SESSION_REVOKED`.

### Members

#### `GET /members?page=1&limit=100&q=...&batchId=...&status=active` — authenticated

Optional filters: `q` searches name, mobile prefix, or public member code; `batchId` is a 24-character Mongo ID; `status` is `active`, `pending`, or `disabled`. Admin sees all members and their mobile numbers. A member sees their assigned batch only, or their own row if unassigned; member responses never include mobile numbers.

Each `data` item:

```json
{
  "id": "<member-id>", "memberCode": "AP-000001", "name": "Kamlesh Kumar",
  "batch": { "id": "<batch-id>", "name": "January Group" },
  "batchRequestStatus": "none",
  "requestedBatch": null,
  "status": "active", "joinedAt": "2026-12-31T00:00:00.000Z"
}
```

Admin items also have `mobile`. Pending applicants have `batchRequestStatus: "pending"` and `requestedBatch: { "id", "name", "status" }`. Paginated response adds `meta: { "page": 1, "limit": 100, "total": 1, "pages": 1 }`.

#### `GET /members/me` — member only

Returns the member's own profile. Example `data`:

```json
{
  "id": "<member-id>", "memberCode": "AP-000001", "name": "Kamlesh Kumar", "mobile": "9876543210",
  "status": "active", "batchRequestStatus": "none",
  "requestedBatch": null,
  "joinedAt": "2026-12-31T00:00:00.000Z",
  "batch": { "_id": "<batch-id>", "name": "January Group", "startMonth": "2027-01", "cutoffDate": "2027-01-10T00:00:00.000Z", "status": "open" }
}
```

Before assignment, `batch` is `null`. While waiting, `batchRequestStatus` is `pending` and `requestedBatch` contains the requested batch data.

#### `PATCH /members/me` — member only

Request: `{ "name": "Kamlesh Sharma" }` (2–80 characters). Response `data` contains `id`, `memberCode`, updated `name`, `mobile`, `status`, `joinedAt`, and populated `batch` (or `null`).

#### `POST /members/me/batch-request` — member only

Request: `{ "batchId": "<24-character-open-batch-id>" }`. Account must not already have a batch or another pending request. Success `201`:

```json
{
  "success": true,
  "message": "Batch request sent to the fund manager.",
  "data": { "id": "<member-id>", "memberCode": "AP-000001", "batchRequestStatus": "pending", "requestedBatch": { "id": "<batch-id>", "name": "January Group" } }
}
```

#### `PATCH /members/:id/batch-request` — admin only

Request: `{ "status": "approved" }` or `{ "status": "rejected" }`. Success `200`:

```json
{
  "success": true,
  "message": "Batch request approved.",
  "data": { "id": "<member-id>", "memberCode": "AP-000001", "status": "approved", "batch": { "id": "<batch-id>", "name": "January Group" } }
}
```

For rejection, `status` is `rejected` and `batch` is `null`. Only a pending request can be reviewed. A requested batch that is no longer open returns `409 BATCH_NOT_OPEN`.

#### `GET /members/:id` — admin only

Returns `data: { id, memberCode, name, mobile, batch, status, joinedAt }`. `batch` is `null` or a populated batch object.

#### `PATCH /members/:id/batch` — admin only

Assign or move a member to an open batch. Request: `{ "batchId": "<24-character-open-batch-id>" }`. Success:

```json
{ "success": true, "message": "Member assigned to batch.", "data": { "id": "<member-id>", "name": "Kamlesh Kumar", "batch": { "id": "<batch-id>", "name": "January Group" } } }
```

### Batches

#### `GET /batches?page=1&limit=100&status=open` — authenticated

`status` is optional (`open` or `closed`). Admin sees all matching batches with member count and verified collected amount. A member with a batch sees only that assigned batch with totals; an unassigned member sees open batch metadata only.

Example item for admin/assigned member:

```json
{ "id": "<batch-id>", "name": "January Group", "startMonth": "2027-01", "cutoffDate": "2027-01-10T00:00:00.000Z", "status": "open", "memberCount": 8, "collectedAmount": 4000 }
```

Unassigned member items omit `memberCount` and `collectedAmount`. Response includes pagination `meta`.

#### `POST /batches` — admin only

Request JSON: `{ "name": "January Group", "startMonth": "2027-01", "cutoffDate": "2027-01-10", "status": "open" }`. `status` defaults to `open`; name is 2–80 chars. Success `201` `data`:

```json
{ "id": "<batch-id>", "name": "January Group", "startMonth": "2027-01", "cutoffDate": "2027-01T00:00:00.000Z", "status": "open" }
```

#### `GET /batches/:id` — authenticated

Admin may read any batch. Member may read only their assigned batch; otherwise `403 BATCH_DETAILS_NOT_AVAILABLE`. `data` contains `id`, `name`, `startMonth`, `cutoffDate`, `status`, `memberCount`, and verified `collectedAmount`.

#### `PATCH /batches/:id` — admin only

Send only changed fields: `name`, `startMonth`, `cutoffDate`, `status`. Example: `{ "startMonth": "2027-02", "cutoffDate": "2027-02-10" }`. Response data contains the updated batch fields and `id` (the current implementation also serializes Mongo `_id`).

### Settings and UPI payment instructions

#### `GET /settings/payment-instructions` — member only

Returns the saved/default schedule, UPI ID, and a private QR URL that expires after ten minutes:

```json
{
  "success": true, "message": "OK",
  "data": { "minimumMonthlyAmount": 500, "cutoffDay": 10, "dueDay": 10, "collectionMonths": 3, "skippedMonths": 1, "upiId": "name@bank", "qrUrl": "<temporary-signed-url-or-null>", "updatedAt": "2026-12-31T00:00:00.000Z" }
}
```

Defaults are minimum `500`, cutoff day `10`, due day `10`, `3` collection months, `1` skipped month, and blank UPI ID. `qrUrl` is `null` when no QR is saved.

#### `GET /settings/admin` — admin only

Same response shape as member payment instructions.

#### `PATCH /settings/admin` — admin only, multipart form

All fields are optional, but send at least one setting or file. Fields:

| Field | Type / rule |
| --- | --- |
| `minimumMonthlyAmount` | Integer ₹1–₹100,000 |
| `cutoffDay` | Integer 1–28 |
| `dueDay` | Integer 1–28 |
| `collectionMonths` | Integer 1–12 |
| `skippedMonths` | Integer 0–6 |
| `upiId` | Empty string or UPI-like `name@bank` value, up to 120 chars |
| `qr` | Optional PNG/JPEG/WebP replacement image, max `MAX_RECEIPT_BYTES` (default 5 MB) |
| `removeQr` | Optional literal `true` to remove saved QR |

Example form values: `minimumMonthlyAmount=500`, `upiId=name@bank`, `qr=<file bytes>`. Success `200` returns the same settings object as GET, with a fresh temporary `qrUrl`. Uploaded QR images are private and stored under `${CLOUDINARY_FOLDER}/payment-qr/`.

### Payments

#### `GET /payments?page=1&limit=100&month=2027-01&batchId=...&memberId=...&status=awaiting&q=...` — authenticated

Optional filters: month, batch, member, status (`awaiting`, `verified`, `rejected`), and `q`. Admin gets all matching data and admin-only `utr` and `reviewNote`. A member is restricted to their assigned batch; without a batch, only their own payments are returned. Screenshot URL/Cloudinary ID are never included.

Example admin item:

```json
{
  "id": "<payment-id>",
  "member": { "id": "<member-id>", "name": "Kamlesh Kumar" },
  "batch": { "id": "<batch-id>", "name": "January Group" },
  "month": "2027-01", "allocations": [{ "month": "2027-01", "amount": 500 }, { "month": "2027-02", "amount": 500 }],
  "amount": 1000, "paidAt": "2026-12-31T00:00:00.000Z", "status": "awaiting",
  "createdAt": "2026-12-31T00:00:00.000Z", "utr": "ABC123456", "reviewNote": ""
}
```

Member items omit `utr` and `reviewNote`. `allocations` has a compatibility fallback for older single-month records.

#### `POST /payments` — member/admin, multipart form data

Caller must be assigned to a batch. Send:

| Field | Required | Rule |
| --- | --- | --- |
| `months` | Yes for current UI | JSON string array of 1–3 distinct `YYYY-MM` strings, e.g. `["2027-01","2027-02"]` |
| `month` | Compatibility only | One `YYYY-MM` month for older clients; ignored when `months` is supplied |
| `amount` | Yes | Integer rupees; evenly divided across selected months; each share must meet minimum |
| `paidAt` | Yes | Payment date, not in the future |
| `utr` | Yes | 6–80 letters, digits, or dashes; unique across payments |
| `receipt` | Yes | One PNG/JPEG/WebP payment screenshot, max `MAX_RECEIPT_BYTES` (default 5 MB) |

Example browser construction:

```js
const body = new FormData();
body.set("months", JSON.stringify(["2027-01", "2027-02"]));
body.set("amount", "1000");
body.set("paidAt", "2026-12-31");
body.set("utr", "ABC123456");
body.set("receipt", screenshotFile);
```

Do not manually set multipart `Content-Type`. Success `201`:

```json
{
  "success": true,
  "message": "Payment submitted for verification.",
  "data": { "id": "<payment-id>", "month": "2027-01", "allocations": [{ "month": "2027-01", "amount": 500 }, { "month": "2027-02", "amount": 500 }], "amount": 1000, "paidAt": "2026-12-31T00:00:00.000Z", "status": "awaiting" }
}
```

The one screenshot is attached to the whole transaction; admin reviews all month allocations together. The private WebP proof is stored under `${CLOUDINARY_FOLDER}/payment-screenshots/`.

#### `GET /payments/:id/receipt-url` — admin or payment owner

Success `data`: `{ "url": "<temporary-signed-url>", "expiresAt": 1798713900 }`. URL expiry is five minutes. A different member receives `403 FORBIDDEN`.

#### `PATCH /payments/:id/review` — admin only

Request JSON:

```json
{ "status": "verified", "reviewNote": "UTR matched" }
```

`status` must be `verified` or `rejected`; `reviewNote` is optional, max 500 chars. Response `200` data has payment `id`, populated `member` and `batch`, `month`, `allocations`, `amount`, `paidAt`, final `status`, and `createdAt`. Only `awaiting` payments can be reviewed. A second review returns `409 PAYMENT_ALREADY_REVIEWED`.

## 4. Status, privacy, and validation rules

- Member batch request: `none` → `pending` → approved (`none` with a populated assigned `batch`) or `rejected` (can request another open batch).
- Payment: `awaiting` → `verified` or `rejected`. Review applies to the complete multi-month transaction.
- Only verified payments count in collected totals and paid month balances.
- One pending payment cannot cover a month already awaiting review. A month already covered by a verified minimum payment cannot be submitted again.
- Total amount must split into an integer amount per selected month and each split must meet `minimumMonthlyAmount`.
- Selected months must be collection months in the batch cycle. Skipped months are rejected.
- Receipt screenshots and UPI QR images are private Cloudinary authenticated assets, optimized to WebP. Receipt URLs are short-lived and owner/admin restricted. Payment rows never expose raw screenshot URLs.
- Member-facing endpoints do not expose member mobile numbers, payment UTRs, or review notes.

Common errors: `400` invalid payload/missing screenshot/month not collecting; `401` missing/expired/revoked token or invalid credentials; `403` role/resource restriction; `404` unknown record or open batch; `409` duplicate mobile/UTR, pending/covered month, already assigned, closed requested batch, or already-reviewed payment; `413` upload too large; `429` rate limited. Login/signup are limited to 12 attempts per 15 minutes per configured limiter.

## 5. Local setup

1. Configure `server/.env` from `server/.env.example` with MongoDB, JWT, Cloudinary, frontend origin, and initial admin settings. Keep secrets private.
2. In `server/`, run `npm install`, `npm run seed:admin`, and `npm run dev`.
3. Set frontend `VITE_API_BASE_URL=http://localhost:4000`; in `Apni_Party/`, run `npm install` and `npm run dev`.
4. Sign in as Fund Manager, create an open batch, then save UPI details in Settings. Members can sign up, request the batch, and submit payment after approval.
