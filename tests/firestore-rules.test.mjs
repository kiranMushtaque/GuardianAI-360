/**
 * Manual rules logic verification — simulates the Firestore rules expressions
 * for the linked-family-member read patterns without needing a real Firebase
 * project or Java emulator.
 *
 * Covers the patterns that the user reported failing with "Missing or
 * insufficient permissions".
 */

const mockData = {
  guardian: {
    id: 'guardian-uid-123',
    linkedMemberUids: ['child-uid-456'],
    linkedGuardianUids: [],
  },
  child: {
    id: 'child-uid-456',
    linkedMemberUids: [],
    linkedGuardianUids: ['guardian-uid-123'],
  },
  stranger: {
    id: 'stranger-uid-789',
    linkedMemberUids: [],
    linkedGuardianUids: [],
  },
  pairingCodes: {
    'GA360-1234': { uid: 'child-uid-456', name: 'Child Test' },
  },
  activeIncidents: {
    'child-uid-456': {
      incidentId: 'INC-001',
      userId: 'child-uid-456',
      userName: 'Child Test',
      status: 'DISPATCHED',
    },
  },
};

const userDocById = {
  'guardian-uid-123': mockData.guardian,
  'child-uid-456': mockData.child,
  'stranger-uid-789': mockData.stranger,
};

function getUserDoc(uid) {
  return userDocById[uid];
}

function isAuthenticated(auth) {
  return auth != null;
}

function isOwner(auth, userId) {
  return isAuthenticated(auth) && auth.uid === userId;
}

// Mirror of Firestore's `in` operator for arrays: returns true if the value
// is present anywhere in the array. (Firestore's `in` checks array contents,
// unlike JS's `in` which checks object keys / array indices.)
function arrIn(arr, val) {
  if (!Array.isArray(arr)) return false;
  return arr.includes(val);
}

// Mirror of the isPairedWith function in firestore.rules
function isPairedWith(auth, userId) {
  const requester = getUserDoc(auth.uid);
  if (!requester) return false;
  return arrIn(requester.linkedMemberUids, userId) ||
         arrIn(requester.linkedGuardianUids, userId);
}

// Mirror of the users/{userId} read rule
function canReadUser(auth, userId, resourceData) {
  if (!isAuthenticated(auth)) return false;
  if (auth.uid === userId) return true;
  if (arrIn(resourceData.linkedGuardianUids, auth.uid)) return true;
  if (arrIn(resourceData.linkedMemberUids, auth.uid)) return true;
  if (isPairedWith(auth, userId)) return true;
  return false;
}

// Mirror of the active_incidents/{uid} read rule
function canReadActiveIncident(auth, uid) {
  if (!isAuthenticated(auth)) return false;
  if (auth.uid === uid) return true;
  const target = getUserDoc(uid);
  if (target && arrIn(target.linkedGuardianUids, auth.uid)) return true;
  return false;
}

function canReadPairingCode(auth, code) {
  if (!isAuthenticated(auth)) return false;
  return code in mockData.pairingCodes;
}

// ---------------------------------------------------------------------------
// Run scenarios
// ---------------------------------------------------------------------------
const scenarios = [
  // 1. Guardian reads their own profile
  ['Guardian reads own profile', { uid: 'guardian-uid-123' }, (auth) => canReadUser(auth, 'guardian-uid-123', mockData.guardian), true],
  // 2. Guardian reads child's profile (paired)
  ['Guardian reads child profile (paired)', { uid: 'guardian-uid-123' }, (auth) => canReadUser(auth, 'child-uid-456', mockData.child), true],
  // 3. Child reads their own profile
  ['Child reads own profile', { uid: 'child-uid-456' }, (auth) => canReadUser(auth, 'child-uid-456', mockData.child), true],
  // 4. Child reads guardian's profile (paired)
  ['Child reads guardian profile (paired)', { uid: 'child-uid-456' }, (auth) => canReadUser(auth, 'guardian-uid-123', mockData.guardian), true],
  // 5. Unrelated user tries to read guardian profile
  ['Stranger tries to read guardian profile', { uid: 'stranger-uid-789' }, (auth) => canReadUser(auth, 'guardian-uid-123', mockData.guardian), false],
  // 6. Guardian reads child's active_incidents/{child-uid}
  ['Guardian reads child active_incidents (linkedGuardianUids)', { uid: 'guardian-uid-123' }, (auth) => canReadActiveIncident(auth, 'child-uid-456'), true],
  // 7. Guardian reads own active_incidents
  ['Guardian reads own active_incidents', { uid: 'guardian-uid-123' }, (auth) => canReadActiveIncident(auth, 'guardian-uid-123'), true],
  // 8. Stranger reads active_incidents
  ['Stranger reads active_incidents', { uid: 'stranger-uid-789' }, (auth) => canReadActiveIncident(auth, 'child-uid-456'), false],
  // 9. Authenticated user reads a valid pairing code
  ['Authenticated user reads valid pairing code', { uid: 'guardian-uid-123' }, (auth) => canReadPairingCode(auth, 'GA360-1234'), true],
  // 10. Authenticated user reads a non-existent pairing code
  ['Authenticated user reads invalid pairing code', { uid: 'guardian-uid-123' }, (auth) => canReadPairingCode(auth, 'GA360-FAKE'), false],
];

let allPass = true;
console.log('=== Firestore Rules Logic Test ===\n');
scenarios.forEach(([name, auth, fn, expected]) => {
  const actual = fn(auth);
  const pass = actual === expected;
  if (!pass) allPass = false;
  console.log(`  ${pass ? '✅' : '❌'} ${name}: ${actual ? 'ALLOW' : 'DENY'} (expected ${expected ? 'ALLOW' : 'DENY'})`);
});

console.log(`\n${allPass ? '✅ ALL PASS' : '❌ SOME FAILED'}`);
process.exit(allPass ? 0 : 1);
