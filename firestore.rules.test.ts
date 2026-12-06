/**
 * Phase 0 Security Rules Verification Spec for KosKu
 * Documents the 12 adversarial payloads tested against Firestore rules invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Property Create',
    collection: 'properties',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'ownerId in request.resource.data must match request.auth.uid',
  },
  {
    id: 2,
    name: 'Ghost Field Shadow Injection on Room Create',
    collection: 'rooms',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'keys().hasOnly(...) rejects unwhitelisted fields',
  },
  {
    id: 3,
    name: 'Unverified Email Bypass',
    collection: 'properties',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'request.auth.token.email_verified == true is mandatory',
  },
  {
    id: 4,
    name: 'Cross-Tenant List Scraping',
    collection: 'tenants',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires resource.data.ownerId == request.auth.uid',
  },
  {
    id: 5,
    name: 'Orphaned Room Injection',
    collection: 'rooms',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'ownsProperty(propertyId) verifies parent ownership via get()',
  },
  {
    id: 6,
    name: 'ID Poisoning Attack',
    collection: 'properties',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidId(propertyId) rejects oversized or invalid characters',
  },
  {
    id: 7,
    name: 'Denial-of-Wallet Oversized String',
    collection: 'complaints',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'All strings enforce strict .size() bounds',
  },
  {
    id: 8,
    name: 'Immutable Field Hijack on Update',
    collection: 'properties',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'ownerId and createdAt cannot change on update',
  },
  {
    id: 9,
    name: 'Terminal State Regression on Invoice',
    collection: 'invoices',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Invoices with status == lunas are locked from modification',
  },
  {
    id: 10,
    name: 'Client Timestamp Forgery',
    collection: 'expenses',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'createdAt must equal request.time',
  },
  {
    id: 11,
    name: 'PII Blanket Read on Users',
    collection: 'users',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'Users collection forbids list and cross-user get',
  },
  {
    id: 12,
    name: 'Type Poisoning on Room Price Update',
    collection: 'rooms',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidRoom() enforces numeric monthlyPrice > 0 on update',
  },
];
