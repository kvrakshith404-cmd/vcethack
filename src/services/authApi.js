import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiRequest, clearAccessToken, setAccessToken } from './api.js';

export async function signInWithGoogle() {
  const credential = await signInWithPopup(auth, googleAuthProvider);
  const idToken = await credential.user.getIdToken();
  setAccessToken(idToken);
  const user = await fetchProfile();
  return { access_token: idToken, user };
}

export async function restoreSession() {
  const firebaseUser = await new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      () => {
        unsubscribe();
        resolve(null);
      }
    );
  });

  if (!firebaseUser) {
    clearAccessToken();
    return null;
  }

  const idToken = await firebaseUser.getIdToken();
  setAccessToken(idToken);
  const user = await fetchProfile();
  return { access_token: idToken, user };
}

export async function logout() {
  try {
    await signOut(auth);
  } finally {
    clearAccessToken();
  }
}

export async function fetchProfile() {
  return apiRequest('/users/me');
}

export async function updateProfile(fullName) {
  return apiRequest('/users/me', {
    method: 'PATCH',
    body: { full_name: fullName },
  });
}
