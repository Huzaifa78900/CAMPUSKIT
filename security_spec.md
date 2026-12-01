# CampusKit Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants
1. **Identity Integrity**: A user document `/users/{userId}` can only be created by `request.auth.uid == userId`, must enforce `role == 'student'` and `accountStatus == 'active'` on creation, and cannot self-escalate `role` to `'admin'` or `'vendor'`.
2. **Admin Bootstrap**: Admin privileges require either a verified entry in `/admins/{uid}` or the runtime admin email with `request.auth.token.email_verified == true`. Unverified emails matching the admin address must always be rejected.
3. **PII Isolation**: User profiles (`/users/{userId}`) and support tickets (`/supportTickets/{ticketId}`) are readable only by the owning user or an admin. List queries on `users` are admin-only.
4. **Vendor Isolation & Approval Gate**: Only approved vendors (`approvalStatus == 'approved'`) or admins can create products, rentals, or services. Vendors can only modify or delete their own listings (`ownerUid == request.auth.uid`).
5. **Double-Booking Prevention**: Rental date locks (`/rentals/{rentalId}/bookedDates/{dateId}`) require `exists` check on parent rental, valid `YYYY-MM-DD` date IDs, and atomic creation (`allow create` only when not already booked).
6. **Order & Booking State Integrity**: Orders and rental bookings cannot skip terminal locking (`Completed` / `Cancelled` cannot be mutated by students or vendors; only admins can override). Students can only cancel `Pending` orders/bookings.
7. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must match `request.time`.
8. **Shadow-Field & Resource Exhaustion Protection**: Every `create` checks `hasAll` + `hasOnly` and every `update` uses `affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())`, size-bounded strings, and bounded arrays.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation on Signup**: `{ uid: "u1", fullName: "Bob", email: "b@u.edu", role: "admin", accountStatus: "active", createdAt: serverTimestamp }` -> `PERMISSION_DENIED`.
2. **Role Mutation on Profile Update**: `{ role: "admin" }` sent to `/users/u1` by `u1` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Token with `email: "mhuzaifaawan789000@gmail.com"`, `email_verified: false` reading `/users` -> `PERMISSION_DENIED`.
4. **Cross-User PII Read**: User `u2` calling `getDoc(/users/u1)` -> `PERMISSION_DENIED`.
5. **Unapproved Vendor Listing**: Pending vendor creating `/products/p1` -> `PERMISSION_DENIED`.
6. **Cross-Vendor Product Hijack**: Vendor A updating Vendor B's `/products/p2` -> `PERMISSION_DENIED`.
7. **Shadow Ghost Field Injection**: Creating product with extra `{ isFeatured: true }` -> `PERMISSION_DENIED`.
8. **ID Poisoning Attack**: Writing document at `/products/` + 500-char string or invalid chars `../hack` -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Creating order with client-forged `createdAt: "2020-01-01"` -> `PERMISSION_DENIED`.
10. **Terminal Order Tampering**: Student updating `orderStatus: "Completed"` or mutating an already `Completed` order -> `PERMISSION_DENIED`.
11. **Order Scraping Query**: Student running `getDocs(collection(db, "orders"))` without `where("studentId", "==", uid)` -> `PERMISSION_DENIED`.
12. **Double-Booking Overwrite**: Student B trying to overwrite `/rentals/r1/bookedDates/2026-12-10` already locked by Student A -> `PERMISSION_DENIED`.
