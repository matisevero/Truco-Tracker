import { useState, useEffect, useRef, useCallback } from 'react';
import { collection, query, onSnapshot, orderBy, where, getDocs } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuthState } from './useAuthState';

export interface Player {
  id: string;
  name: string;
  createdBy: string;
  createdAt: any;
  email?: string;
  phone?: string;
  photoUrl?: string;
  linkedUserId?: string;
  /** Marca al jugador que representa al dueño de la cuenta ("Yo") */
  isSelf?: boolean;
}

export interface PointEvent {
  id: string;
  team: 'Us' | 'Them';
  points: number;
  reason: string;
  timestamp: number;
}

export interface Match {
  id: string;
  date: any;
  teamUs: string[];
  teamThem: string[];
  teamUsNames?: string[];
  teamThemNames?: string[];
  scoreUs: number;
  scoreThem: number;
  status: 'in-progress' | 'completed';
  createdBy: string;
  pointHistory?: PointEvent[];
  startedAt?: any;
  durationMs?: number;
  abandoned?: boolean;
}

export function matchTime(m: Match): number {
  const d = m.date;
  if (!d) return Date.now(); // serverTimestamp pendiente → es "ahora"
  if (typeof d.toDate === 'function') return d.toDate().getTime();
  return new Date(d).getTime();
}

// Ordena y deduplica matches por ID, más reciente primero
function mergeMatches(...lists: Match[][]): Match[] {
  const map = new Map<string, Match>();
  lists.flat().forEach(m => map.set(m.id, m));
  return Array.from(map.values()).sort((x, y) => matchTime(y) - matchTime(x));
}

/** Nombre de un jugador: primero la lista propia, después los nombres guardados en el partido */
export function resolvePlayerName(id: string, players: Player[], match?: Match): string {
  const p = players.find(pl => pl.id === id);
  if (p) return p.name;
  if (match) {
    const iu = match.teamUs.indexOf(id);
    if (iu >= 0 && match.teamUsNames?.[iu]) return match.teamUsNames[iu];
    const it = match.teamThem.indexOf(id);
    if (it >= 0 && match.teamThemNames?.[it]) return match.teamThemNames[it];
  }
  return 'Jugador';
}

export function useTrucoData() {
  const { user } = useAuthState();
  const uid = user?.uid;
  const email = user && !user.isAnonymous ? user.email : null;

  const [players, setPlayers] = useState<Player[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [linkedPlayerId, setLinkedPlayerId] = useState<string | null>(null);

  const ownRef = useRef<Match[]>([]);
  const linkedUsRef = useRef<Match[]>([]);
  const linkedThemRef = useRef<Match[]>([]);

  const publish = useCallback(() => {
    setMatches(mergeMatches(ownRef.current, linkedUsRef.current, linkedThemRef.current));
  }, []);

  // Paso 1: buscar si otro usuario cargó un jugador con mi email (me "vinculó")
  useEffect(() => {
    setLinkedPlayerId(null);
    if (!uid || !email) return;
    let cancelled = false;
    getDocs(query(collection(db, 'players'), where('email', '==', email)))
      .then(snap => {
        if (cancelled) return;
        const external = snap.docs.find(d => d.data().createdBy !== uid);
        if (external) setLinkedPlayerId(external.id);
      })
      .catch(() => { /* no crítico: requiere la regla de lectura por email */ });
    return () => { cancelled = true; };
  }, [uid, email]);

  // Paso 2: jugadores y partidos propios
  useEffect(() => {
    if (!uid) return;
    ownRef.current = [];
    setLoading(true);

    const unsubPlayers = onSnapshot(
      query(collection(db, 'players'), where('createdBy', '==', uid), orderBy('createdAt', 'desc')),
      snap => setPlayers(snap.docs.map(d => ({ id: d.id, ...d.data() } as Player))),
      err => handleFirestoreError(err, OperationType.LIST, 'players')
    );

    const unsubOwn = onSnapshot(
      query(collection(db, 'matches'), where('createdBy', '==', uid), orderBy('date', 'desc')),
      snap => {
        ownRef.current = snap.docs.map(d => ({ id: d.id, ...d.data() } as Match));
        publish();
        setLoading(false);
      },
      err => { setLoading(false); handleFirestoreError(err, OperationType.LIST, 'matches'); }
    );

    return () => { unsubPlayers(); unsubOwn(); };
  }, [uid, publish]);

  // Paso 3: partidos de otros donde aparezco como jugador vinculado
  useEffect(() => {
    linkedUsRef.current = [];
    linkedThemRef.current = [];
    publish();
    if (!uid || !linkedPlayerId) return;

    const unsubUs = onSnapshot(
      query(collection(db, 'matches'), where('teamUs', 'array-contains', linkedPlayerId)),
      snap => { linkedUsRef.current = snap.docs.map(d => ({ id: d.id, ...d.data() } as Match)); publish(); },
      () => {}
    );
    const unsubThem = onSnapshot(
      query(collection(db, 'matches'), where('teamThem', 'array-contains', linkedPlayerId)),
      snap => { linkedThemRef.current = snap.docs.map(d => ({ id: d.id, ...d.data() } as Match)); publish(); },
      () => {}
    );
    return () => { unsubUs(); unsubThem(); };
  }, [uid, linkedPlayerId, publish]);

  const selfPlayer = players.find(p => p.isSelf) || null;
  /** ID que me representa en las estadísticas: mi jugador "Yo" o el que me vinculó otro usuario */
  const meIds = [selfPlayer?.id, linkedPlayerId].filter(Boolean) as string[];

  const nameOf = useCallback((id: string, match?: Match) => resolvePlayerName(id, players, match), [players]);
  const isOwn = useCallback((m: Match) => m.createdBy === uid, [uid]);

  return { players, matches, loading, linkedPlayerId, selfPlayer, meIds, nameOf, isOwn, uid };
}
