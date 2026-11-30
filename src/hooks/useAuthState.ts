import { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../firebase';

// Firebase no emite onAuthStateChanged cuando cambia el perfil (nombre/foto),
// así que exponemos un pequeño evento para forzar el re-render tras updateProfile.
const listeners = new Set<() => void>();
export function notifyUserUpdated() {
  listeners.forEach(fn => fn());
}

export function useAuthState() {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [loading, setLoading] = useState(!auth.currentUser);
  const [, setVersion] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    const bump = () => setVersion(v => v + 1);
    listeners.add(bump);
    return () => {
      unsubscribe();
      listeners.delete(bump);
    };
  }, []);

  return { user, loading };
}
