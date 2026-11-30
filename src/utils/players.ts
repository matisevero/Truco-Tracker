import { doc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Player } from '../hooks/useTrucoData';

/** Marca un jugador como "Yo" (y desmarca el resto). Pasar null para quitar la marca. */
export async function setSelfPlayer(players: Player[], id: string | null) {
  const batch = writeBatch(db);
  players.forEach(p => {
    const should = p.id === id;
    if (!!p.isSelf !== should) batch.update(doc(db, 'players', p.id), { isSelf: should });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'players');
  }
}
