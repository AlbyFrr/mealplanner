# Krave Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document in `users/{userId}`, `recipes/{recipeId}`, and `mealLogs/{logId}` is strictly private to the authenticated, email-verified user whose `request.auth.uid` matches the owner field (`userId`).
2. **PII Isolation**: No email addresses, phone numbers, or street addresses are stored inside Firestore documents; `users` forbids `list` queries completely.
3. **Bounded Payloads**: `recipes.steps` is strictly bounded to 1–8 steps; `recipes.ingredients` and `ingredientNames` are bounded to 1–30 items; `imageThumb` is bounded to 150KB to prevent 1MB document bloat or Denial-of-Wallet abuse.
4. **Temporal & Identity Immutability**: `userId` and `createdAt` must equal `request.auth.uid` and `request.time` at creation and cannot be mutated on update.
5. **Query Isolation**: `allow list` on `recipes` and `mealLogs` explicitly validates `resource.data.userId == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Reading or writing `recipes/rec1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Creating a recipe with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-User Spoofing**: Creating a recipe where `userId != request.auth.uid` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Creating a `UserProfile` with an extra `isAdmin: true` ghost field -> `PERMISSION_DENIED`.
5. **Immutable Owner Tampering**: Updating a `Recipe` to reassign `userId` to another user -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: Creating a `MealLog` with a backdated `createdAt` instead of server `request.time` -> `PERMISSION_DENIED`.
7. **Step Count Overflow**: Creating a `Recipe` with 9 steps (exceeding the 8-step maximum) -> `PERMISSION_DENIED`.
8. **ID Poisoning**: Creating a document at `recipes/bad$id/..` or a 200-char ID -> `PERMISSION_DENIED`.
9. **Value Poisoning on Update**: Updating `recipes.title` to a boolean or 500-char string -> `PERMISSION_DENIED`.
10. **Image Blob Exhaustion**: Writing `imageThumb` > 150,000 bytes -> `PERMISSION_DENIED`.
11. **Blanket Collection Scraping**: Running `list` on `/users` or `/recipes` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
12. **Invalid Date Key**: Creating a `MealLog` with `dateKey: "not-a-date"` -> `PERMISSION_DENIED`.
