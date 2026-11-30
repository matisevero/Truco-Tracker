import { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Match, matchTime, resolvePlayerName } from '../hooks/useTrucoData';
import StatsDashboard from '../components/StatsDashboard';
import MyStatsCard from '../components/MyStatsCard';
import { computeStats, playerShareText, shareOrCopy } from '../utils/stats';
import { Toaster, toast } from '../components/ui/common';
import { Radio, Share2 } from 'lucide-react';

/** Vista pública y de solo lectura de las estadísticas de un usuario: /s/:uid (?p=jugador) */
export default function PublicStatsPage() {
  const { uid } = useParams<{ uid: string }>();
  const [params] = useSearchParams();
  const focusId = params.get('p');
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      query(collection(db, 'matches'), where('createdBy', '==', uid)),
      snap => {
        setMatches(snap.docs.map(d => ({ id: d.id, ...d.data() } as Match)).sort((a, b) => matchTime(b) - matchTime(a)));
        setLoading(false);
      },
      () => { setError(true); setLoading(false); }
    );
    return () => unsub();
  }, [uid]);

  const nameOf = useCallback((id: string, m?: Match) => {
    if (m) return resolvePlayerName(id, [], m);
    // Sin partido de contexto: buscar el nombre más reciente en cualquier partido
    const found = matches.find(x => x.teamUs.includes(id) || x.teamThem.includes(id));
    return found ? resolvePlayerName(id, [], found) : 'Jugador';
  }, [matches]);
  const photoOf = useCallback(() => undefined, []);

  const summary = useMemo(() => computeStats(matches, nameOf), [matches, nameOf]);
  const focus = focusId ? summary.players.find(p => p.id === focusId) : null;
  const live = matches.filter(m => m.status === 'in-progress');

  const shareFocus = async () => {
    if (!focus) return;
    const r = await shareOrCopy(playerShareText(focus, window.location.href), `Estadísticas de ${focus.name}`);
    if (r === 'copied') toast('Copiado al portapapeles');
  };

  return (
    <div className="min-h-screen bg-pulperia-bg">
      <header className="bg-pulperia-card border-b border-pulperia-border px-4 py-3 flex items-center justify-between shadow-sm sticky top-0 z-30">
        <Link to="/" className="text-lg font-bold text-pulperia-red font-serif">Truco Tracker</Link>
        <span className="text-[10px] font-bold uppercase tracking-widest text-pulperia-ink/40 font-sans">Solo lectura</span>
      </header>
      <main className="max-w-4xl mx-auto p-4 md:p-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-pulperia-red font-serif">
            {focus ? `Estadísticas de ${focus.name}` : 'Estadísticas de la mesa'}
          </h1>
          <p className="text-pulperia-ink/60 text-sm mt-1 font-serif italic">Se actualizan solas cada vez que se guarda un partido.</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-pulperia-red border-t-transparent rounded-full animate-spin" />
          </div>
        ) : error ? (
          <div className="card-espanola p-8 text-center text-pulperia-ink/60 font-serif italic">No pudimos cargar estas estadísticas. Revisá el link.</div>
        ) : (
          <>
            {live.map(m => (
              <Link key={m.id} to={`/match/${m.id}`} className="flex items-center gap-3 p-3 rounded-xl border border-pulperia-green/30 bg-pulperia-green/5 hover:bg-pulperia-green/10 transition-colors">
                <Radio size={18} className="text-pulperia-green animate-pulse shrink-0" />
                <p className="flex-1 min-w-0 text-sm font-bold text-pulperia-ink truncate">
                  En vivo: {(m.teamUsNames || []).join(' & ')} vs {(m.teamThemNames || []).join(' & ')}
                </p>
                <span className="font-bebas text-2xl">{m.scoreUs}-{m.scoreThem}</span>
              </Link>
            ))}
            {focus && (
              <MyStatsCard stat={focus} title="Jugador" onShare={shareFocus} />
            )}
            <StatsDashboard matches={matches} nameOf={nameOf} photoOf={photoOf} highlightIds={focusId ? [focusId] : []} />
          </>
        )}

        <div className="text-center py-6">
          <p className="text-xs text-pulperia-ink/40 font-serif italic mb-2">¿Querés llevar tus propios partidos?</p>
          <Link to="/" className="inline-flex items-center gap-2 px-5 py-2.5 bg-pulperia-red text-white rounded-xl font-bold text-sm hover:opacity-90 shadow-sm font-sans">
            <Share2 size={14} /> Abrir Truco Tracker
          </Link>
        </div>
      </main>
      <Toaster />
    </div>
  );
}
