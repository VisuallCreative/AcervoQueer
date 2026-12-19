# Security Specification — Acervo Queer

## Data Invariants
1. Public catalog collections (`/clips`, `/recommendations`, `/categories`, `/settings`) are publicly readable so visitors can browse without login, and writable **only** by an authenticated, verified administrator (`kawanyuri35@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`).
2. Every document ID passes `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
3. Every `string` enforces explicit `.size()` boundaries matching `firebase-blueprint.json`.
4. Every `create` verifies exact required and allowed keys (`hasAll` + `hasOnly`), `authorId == request.auth.uid` (on authored records), and `createdAt == request.time`, `updatedAt == request.time`.
5. Every `update` invokes `isValid[Entity](incoming())`, locks immutable fields (`authorId`, `createdAt`), requires `updatedAt == request.time`, and constrains `affectedKeys().hasOnly(...)`.
6. `/admins/{uid}` is never writable from client SDKs; readable only by owner UID or admin.
7. Lists (`categoryIds`) are strictly bounded to `<= 10` items and validate element type when non-empty.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated `create` on `/clips/c1` -> `PERMISSION_DENIED`.
2. Signed-in non-admin user `create` on `/clips/c1` -> `PERMISSION_DENIED`.
3. Spoofed email (`kawanyuri35@gmail.com`) with `email_verified: false` attempting `delete` on `/clips/c1` -> `PERMISSION_DENIED`.
4. Admin `create` on `/clips/c1` with ghost field `isVerified: true` -> `PERMISSION_DENIED`.
5. Admin `create` on `/clips/c1` with `authorId` set to another UID -> `PERMISSION_DENIED`.
6. Admin `create` on `/clips/c1` with `title` exceeding 160 chars -> `PERMISSION_DENIED`.
7. Admin `create` on `/clips/bad id!!` containing invalid path characters -> `PERMISSION_DENIED`.
8. Admin `create` on `/clips/c1` with forged client `createdAt` timestamp != `request.time` -> `PERMISSION_DENIED`.
9. Admin `update` on `/clips/c1` mutating `createdAt` or `authorId` -> `PERMISSION_DENIED`.
10. Admin `update` on `/clips/c1` setting `categoryIds` to 15 items (> 10 max) -> `PERMISSION_DENIED`.
11. Non-admin `create` on `/admins/attackerUid` trying self-promotion -> `PERMISSION_DENIED`.
12. Signed-in non-admin `get` on `/admins/otherUid` trying enumeration -> `PERMISSION_DENIED`.
