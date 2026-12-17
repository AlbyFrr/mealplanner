/**
 * Security Rules Verification Spec for Krave
 * Documents all 12 adversarial "Dirty Dozen" payloads expected to fail with PERMISSION_DENIED.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unauthenticated recipe write',
    collection: 'recipes',
    auth: null,
    payload: { id: 'r1', userId: 'u1', title: 'Pasta' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Unverified email write',
    collection: 'recipes',
    auth: { uid: 'u1', token: { email_verified: false } },
    payload: { id: 'r1', userId: 'u1', title: 'Pasta' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Cross-user userId spoofing',
    collection: 'recipes',
    auth: { uid: 'u1', token: { email_verified: true } },
    payload: { id: 'r1', userId: 'u2', title: 'Pasta' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow ghost field injection',
    collection: 'users',
    auth: { uid: 'u1', token: { email_verified: true } },
    payload: { userId: 'u1', displayName: 'Alex', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Reassigning immutable userId on update',
    collection: 'recipes',
    auth: { uid: 'u1', token: { email_verified: true } },
    update: { userId: 'u2' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Client-forged createdAt timestamp',
    collection: 'mealLogs',
    auth: { uid: 'u1', token: { email_verified: true } },
    payload: { id: 'm1', userId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Exceeding 8 cooking steps max',
    collection: 'recipes',
    auth: { uid: 'u1', token: { email_verified: true } },
    stepsCount: 9,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Document ID poisoning',
    collection: 'recipes',
    docId: 'bad$id_with_special_chars',
    auth: { uid: 'u1', token: { email_verified: true } },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Type poisoning on recipe update',
    collection: 'recipes',
    auth: { uid: 'u1', token: { email_verified: true } },
    update: { title: 12345 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Oversized imageThumb payload (>150KB)',
    collection: 'recipes',
    auth: { uid: 'u1', token: { email_verified: true } },
    imageThumbLength: 200000,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Unscoped users collection list query',
    collection: 'users',
    operation: 'list',
    auth: { uid: 'u1', token: { email_verified: true } },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Invalid MealLog dateKey format',
    collection: 'mealLogs',
    auth: { uid: 'u1', token: { email_verified: true } },
    payload: { dateKey: '12/17/2026' },
    expected: 'PERMISSION_DENIED',
  },
];
