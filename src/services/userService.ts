import { doc, getDoc, serverTimestamp, setDoc, Timestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface UserProfile {
  tutorialSeen: boolean;
  tutorialSeenAtMs: number | null;
}

/**
 * Fetches the signed-in user's private profile document.
 * Returns null if the document has not been created yet.
 */
export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();
    const ts = data.tutorialSeenAt;
    return {
      tutorialSeen: Boolean(data.tutorialSeen),
      tutorialSeenAtMs: ts instanceof Timestamp ? ts.toMillis() : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Marks the welcome tutorial banner as seen for the signed-in user in Firestore.
 */
export async function markTutorialSeen(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, path), {
      tutorialSeen: true,
      tutorialSeenAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
