# Security Specification — KosKu Firestore Rules

## 1. Data Invariants
1. Every domain document (`properties`, `rooms`, `tenants`, `contracts`, `invoices`, `payments`, `expenses`, `guardCash`, `complaints`, `whatsappLogs`) MUST have `ownerId == request.auth.uid` on creation and immutable `ownerId` thereafter.
2. Only verified authenticated Google accounts (`request.auth != null && request.auth.token.email_verified == true`) can read or write user-owned records.
3. User profile documents (`/users/{userId}`) contain PII (`email`) and MUST strictly restrict `get`, `create`, and `update` to `userId == request.auth.uid`, with `allow list: if false`.
4. Relational children (`rooms`, `tenants`, `contracts`, `invoices`, `payments`, `expenses`, `guardCash`, `complaints`, `whatsappLogs`) MUST validate that the referenced `propertyId` exists in `/properties/{propertyId}` and belongs to `request.auth.uid`.
5. Terminal statuses (`invoices.status == 'lunas'`, `contracts.status == 'berakhir'`, `complaints.status == 'selesai'`) MUST block unauthorized state regressions.
6. Every timestamp (`createdAt`, `updatedAt`) MUST equal `request.time` via `serverTimestamp()`.
7. All document IDs MUST pass `isValidId(id)` (`^[a-zA-Z0-9_-]+$`, `<= 128` chars) and all string fields MUST enforce `.size()` upper bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoofing on Property Create**: `{ ownerId: "victim-uid", name: "Kos Palsu", ... }` -> `PERMISSION_DENIED` (`ownerId != request.auth.uid`).
2. **Ghost Field Shadow Injection on Room Create**: `{ ownerId: authUid, propertyId: "p1", ..., isAdmin: true }` -> `PERMISSION_DENIED` (`keys().hasOnly(...)` blocks extra fields).
3. **Unverified Email Bypass**: Request with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Cross-Tenant List Scraping**: `list` query on `/tenants` without `where('ownerId', '==', uid)` -> `PERMISSION_DENIED` (`resource.data.ownerId == request.auth.uid` enforced per doc).
5. **Orphaned Room Injection**: Creating `/rooms/r99` referencing `propertyId: "someone-elses-prop"` -> `PERMISSION_DENIED` (`get(/properties/...)` owner mismatch).
6. **ID Poisoning Attack**: Writing `/properties/${'a'.repeat(300)}` -> `PERMISSION_DENIED` (`isValidId` fails).
7. **Denial-of-Wallet Oversized String**: Creating `/complaints/c1` with `title` of 5,000 chars -> `PERMISSION_DENIED` (`title.size() <= 120`).
8. **Immutable Field Hijack on Update**: Updating `/properties/p1` to change `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Terminal State Regression on Invoice**: Updating an already `'lunas'` invoice back to `'belum_bayar'` -> `PERMISSION_DENIED`.
10. **Client Timestamp Forgery**: Creating `/expenses/e1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> `PERMISSION_DENIED`.
11. **PII Blanket Read on `/users`**: Attempting `list` on `/users` or `get` on `/users/otherUid` -> `PERMISSION_DENIED`.
12. **Type Poisoning on Update**: Updating `/rooms/r1` with `monthlyPrice: "gratis"` (string instead of number) -> `PERMISSION_DENIED`.
