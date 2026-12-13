import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";

let authSnapshot = {
  user: null,
  userProfile: null,
  loading: true,
};

let fetchedUid = null;
let unsubscribeFirebase = null;
const subscribers = new Set();

function notifySubscribers() {
  for (const listener of subscribers) {
    listener(authSnapshot);
  }
}

function ensureAuthSubscription() {
  if (unsubscribeFirebase) return;

  unsubscribeFirebase = onAuthStateChanged(auth, async (authUser) => {
    if (authUser) {
      // Unblock protected routes immediately upon auth resolution;
      // load the optional Firestore profile asynchronously in the background.
      authSnapshot = {
        user: authUser,
        userProfile: fetchedUid === authUser.uid ? authSnapshot.userProfile : null,
        loading: false,
      };
      notifySubscribers();

      if (fetchedUid !== authUser.uid) {
        fetchedUid = authUser.uid;
        try {
          const userDoc = await getDoc(doc(db, "users", authUser.uid));
          if (authSnapshot.user?.uid === authUser.uid && userDoc.exists()) {
            const data = userDoc.data();
            authSnapshot = {
              ...authSnapshot,
              userProfile: {
                ...data,
                photoURL: data.photoURL || authUser.photoURL || null,
              },
            };
            notifySubscribers();
          }
        } catch (error) {
          console.error("Error fetching user profile:", error);
        }
      }
    } else {
      fetchedUid = null;
      authSnapshot = {
        user: null,
        userProfile: null,
        loading: false,
      };
      notifySubscribers();
    }
  });
}

export function useAuth() {
  const [state, setState] = useState(authSnapshot);

  useEffect(() => {
    subscribers.add(setState);
    ensureAuthSubscription();
    // Sync immediately in case auth resolved before this component mounted
    setState(authSnapshot);

    return () => {
      subscribers.delete(setState);
      if (subscribers.size === 0 && unsubscribeFirebase) {
        unsubscribeFirebase();
        unsubscribeFirebase = null;
      }
    };
  }, []);

  return state;
}
