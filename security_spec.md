# RasaLoka Security Specification (Phase 0)

## 1. Data Invariants
1. **Recipe Integrity**: Only verified admins (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrap admin `mainkode4@gmail.com`) may create, update, or delete `/recipes/{recipeId}` documents.
2. **Draft Privacy**: Non-admin visitors may only read (`get` / `list`) recipes where `resource.data.status == 'published'`.
3. **Self-Assigned Role Prevention**: Users registering at `/users/{userId}` can only create profiles with `role == 'user'` and `uid == request.auth.uid`. Users cannot modify their `role`, `uid`, or `createdAt`, nor write to `/admins/{adminUid}`.
4. **PII Isolation**: `/users/{userId}` contains `email` and `displayName` and is strictly unreadable (`get` / `list`) by other regular users.
5. **Favorites Ownership**: `/users/{userId}/favorites/{recipeId}` can only be read, listed, created, or deleted by `request.auth.uid == userId`.
6. **Temporal Integrity & Strict Schema**: All `createdAt`, `updatedAt`, `savedAt`, and `grantedAt` fields must match `request.time`. All documents reject unknown ghost fields via `keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Recipe Write**: Guest attempts `create /recipes/hacked-1` -> MUST FAIL (`PERMISSION_DENIED`).
2. **Regular User Recipe Upload**: Non-admin authenticated user attempts `create /recipes/my-recipe` -> MUST FAIL (`PERMISSION_DENIED`).
3. **Privilege Escalation via Profile**: User creates `/users/{uid}` with `"role": "admin"` -> MUST FAIL (`PERMISSION_DENIED`).
4. **Admin Registry Self-Promotion**: Regular user creates `/admins/{uid}` -> MUST FAIL (`PERMISSION_DENIED`).
5. **Shadow Ghost Field on Recipe**: Admin sends `create /recipes/r1` with extra key `"shadowFlag": true` -> MUST FAIL (`PERMISSION_DENIED`).
6. **Email Spoofing Attack**: Unverified user (`email_verified: false`) claiming `mainkode4@gmail.com` without `/admins/{uid}` record attempts write on `/recipes/r1` -> MUST FAIL (`PERMISSION_DENIED`).
7. **PII Cross-User Read**: User A attempts `get /users/userB` -> MUST FAIL (`PERMISSION_DENIED`).
8. **Blanket User List Scraping**: Non-admin user attempts `list /users` -> MUST FAIL (`PERMISSION_DENIED`).
9. **Draft Recipe Leak**: Guest or regular user queries `get /recipes/draft-1` where `status == 'draft'` -> MUST FAIL (`PERMISSION_DENIED`).
10. **ID Poisoning**: Admin attempts `create /recipes/${'a'.repeat(200)}` or invalid characters `bad/id$!` -> MUST FAIL (`PERMISSION_DENIED`).
11. **Timestamp Forgery**: User creates favorite with `savedAt` backdated to `2020-01-01` instead of `request.time` -> MUST FAIL (`PERMISSION_DENIED`).
12. **Array Type/Size Poisoning**: Admin sends `ingredients: []` (empty) or `ingredients: ["raw string"]` instead of structured ingredient maps -> MUST FAIL (`PERMISSION_DENIED`).
