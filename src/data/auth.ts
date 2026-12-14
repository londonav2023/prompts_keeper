import { useEffect, useState } from 'react';
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { getFirebaseAuth } from '../firebase';

export function useAuthUser(): { user: User | null; loading: boolean } {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({ user: null, loading: true });
  useEffect(() => onAuthStateChanged(getFirebaseAuth(), (user) => setState({ user, loading: false })), []);
  return state;
}

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
export const resetPassword = (email: string) => sendPasswordResetEmail(getFirebaseAuth(), email.trim());
export const logOut = () => signOut(getFirebaseAuth());
