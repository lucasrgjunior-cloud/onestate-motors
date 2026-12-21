# OneState Motors — Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore are denied read and write access.
2. **PII Isolation (`/users/{userId}`)**: User profiles containing `email` are readable and writable ONLY by the matching authenticated user (`request.auth.uid == userId`). `list` and `delete` are strictly denied.
3. **Verified Identity on Writes**: All document creations, updates, and deletions require `request.auth != null && request.auth.token.email_verified == true`.
4. **Listing Ownership Integrity**: A listing can only be created with `ownerId == request.auth.uid`, `id == listingId`, `status == 'active'`, and `documentVerified == true`. Only the owner (`existing().ownerId == request.auth.uid`) can update or delete their listing.
5. **Mandatory Pricing & Media**: Every listing must have valid `https://` URLs for both `carPhotoUrl` and `documentPhotoUrl`, a valid 10–11 digit Brazilian `whatsappDigits`, and at least one positive price (`priceKK > 0` or `pricePX > 0`).
6. **Immutable Fields & Server Timestamps**: `ownerId`, `id`, and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
7. **Terminal State Locking**: Once a listing reaches `status == 'sold'`, no further updates are permitted (only owner deletion).
8. **Secure List Queries**: `allow list` on `/listings/{listingId}` explicitly enforces `resource.data.status == 'active' || resource.data.ownerId == request.auth.uid` with zero `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Listing Create**: Authenticated user `userA` attempts to create `/listings/car_1` with `ownerId: "userB"`.
2. **Shadow Field Injection (Ghost Field)**: User attempts to create `/listings/car_2` with extra field `isFeatured: true` or `role: "admin"`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a listing.
4. **PII Leak Attempt (Cross-User Read)**: `userA` attempts `get` on `/users/userB`.
5. **Blanket User Enumeration**: `userA` attempts `list` on `/users`.
6. **Unauthorized Listing Edit**: `userB` attempts to update `modelName` on a listing owned by `userA`.
7. **Unauthorized Listing Delete**: `userB` attempts to delete a listing owned by `userA`.
8. **Terminal State Bypass**: `userA` attempts to update a listing whose existing `status` is `'sold'` back to `'active'` or change its price.
9. **Immutable Timestamp Tampering**: `userA` attempts to create a listing with a client-forged `createdAt` not equal to `request.time`, or mutate `createdAt` during an update.
10. **Path ID Poisoning**: `userA` attempts to create `/listings/invalid$id!with.bad.chars` or an ID exceeding 128 characters.
11. **Value Poisoning / XSS URL Scheme**: `userA` attempts to create a listing with `carPhotoUrl: "javascript:alert(1)"` or `modelName` exceeding 80 characters.
12. **Missing Both Prices / Invalid WhatsApp**: `userA` attempts to create a listing with both `priceKK: null` and `pricePX: null`, or `whatsappDigits: "abc-123"`.
