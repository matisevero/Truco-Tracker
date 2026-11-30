import { useMemo, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Share2, Link2, UserCheck } from 'lucide-react';
import { useTrucoData } from '../hooks/useTrucoData';
import StatsDashboard from '../components/StatsDashboard';
import MyStatsCard from '../components/MyStatsCard';
import { computeStats, rankingShareText, playerShareText, shareOrCopy, publicStatsUrl } from '../utils/stats';
import { setSelfPlayer } from '../utils/players';
import { toast } from '../components/ui/common';

export default function StatsPage() {
  const { matches, players, nameOf, meIds, selfPlayer, uid, loading } = useTrucoData();
  const [params] = useSearchParams();

  const photoOf = useCallback((id: string) => players.find(p => p.id === id)?.photoUrl, [players]);

  // ?h2h=idA,idB desde el historial
  const initialH2H = useMemo(() => {
    const ids = (params.get('h2h') || '').split(',').filter(Boolean);
    return ids.length >= 2 ? [ids[0], ids[1]] as [string, string] : null;
  }, [params]);

  const summary = useMemo(() => computeStats(matches, nameOf), [matches, nameOf]);
  const meKey = meIds.join(',');
  const myStat = useMemo(
    () => summary.players.find(p => meIds.includes(p.id)) || null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [summary, meKey]
  );

  const shareRanking = async () => {
    const link = uid ? publicStatsUrl(uid) : undefined;
    const r = await shareOrCopy(rankingShareText(summary, link), 'Ranking de Truco');
    if (r === 'copied') toast('Ranking copiado, pegalo en el grupo');
  };

  const copyPublicLink = async () => {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(publicStatsUrl(uid));
      toast('Link copiado: cualquiera con el link puede ver las estadísticas');
    } catch {
      toast('No se pudo copiar el link');
    }
  };

  const shareMine = async () => {
    if (!myStat || !uid) return;
    const r = await shareOrCopy(playerShareText(myStat, publicStatsUrl(uid, myStat.id)), `Estadísticas de ${myStat.name}`);
    if (r === 'copied') toast('Copiado al portapapeles');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-pulperia-red font-serif">Estadísticas</h1>
          <p className="text-pulperia-ink/70 text-sm mt-1 font-serif italic">Quién manda en la mesa, en números.</p>
        </div>
        {summary.totalPlayed > 0 && (
          <div className="flex gap-2">
            <button onClick={shareRanking} className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 bg-pulperia-red text-white rounded-xl font-bold text-sm hover:opacity-90 transition-opacity shadow-sm font-sans">
              <Share2 size={16} /> Compartir ranking
            </button>
            <button onClick={copyPublicLink} title="Copiar link público" className="flex items-center justify-center gap-2 px-3 py-2.5 bg-pulperia-card border border-pulperia-border text-pulperia-ink rounded-xl font-bold text-sm hover:bg-pulperia-bg transition-colors shadow-sm font-sans">
              <Link2 size={16} /> <span className="hidden sm:inline">Link</span>
            </button>
          </div>
        )}
      </header>

      {/* Mis estadísticas */}
      {myStat ? (
        <MyStatsCard stat={myStat} photoUrl={photoOf(myStat.id) || selfPlayer?.photoUrl} onShare={shareMine} />
      ) : !loading && players.length > 0 && !selfPlayer ? (
        <div className="card-espanola p-4">
          <div className="flex items-center gap-2 mb-3">
            <UserCheck size={18} className="text-pulperia-gold" />
            <p className="text-sm font-bold text-pulperia-ink">¿Cuál de estos sos vos?</p>
          </div>
          <p className="text-xs text-pulperia-ink/60 mb-3 font-serif italic">Elegilo una vez y vas a ver tus propias estadísticas arriba de todo.</p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {players.map(p => (
              <button
                key={p.id}
                onClick={async () => { await setSelfPlayer(players, p.id); toast(`Listo, sos ${p.name}`); }}
                className="shrink-0 px-3 py-1.5 rounded-full border border-pulperia-border bg-pulperia-bg text-xs font-bold text-pulperia-ink hover:border-pulperia-gold transition-colors"
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>
      ) : selfPlayer && !myStat ? (
        <div className="card-espanola p-4 text-sm text-pulperia-ink/70 font-serif italic">
          Todavía no jugaste partidos como <strong>{selfPlayer.name}</strong>. <Link to="/" className="text-pulperia-red font-bold not-italic">Arrancá uno</Link>.
        </div>
      ) : null}

      <StatsDashboard
        matches={matches}
        nameOf={nameOf}
        photoOf={photoOf}
        highlightIds={meIds}
        initialH2H={initialH2H}
      />
    </div>
  );
}
