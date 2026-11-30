import { useMemo, useState, useEffect } from 'react';
import type React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Trophy, Flame, Skull, TrendingDown, Users, Swords } from 'lucide-react';
import type { Match } from '../hooks/useTrucoData';
import { computeStats, headToHead, PlayerStat } from '../utils/stats';
import { useThemeColors } from '../hooks/useTheme';
import { Avatar, FormDots } from './ui/common';

interface Props {
  matches: Match[];
  nameOf: (id: string, m?: Match) => string;
  photoOf: (id: string) => string | undefined;
  /** IDs a resaltar en el ranking (p.ej. "Yo") */
  highlightIds?: string[];
  /** Restringe el ranking a estos IDs (p.ej. los jugadores propios). Si no se pasa, todos. */
  onlyIds?: Set<string>;
  initialH2H?: [string, string] | null;
}

const MedalCard = ({ title, desc, player, value, icon, photoOf }: {
  title: string; desc: string; player: PlayerStat | null; value: string; icon: React.ReactNode; photoOf: Props['photoOf'];
}) => (
  <div className="card-espanola p-4 flex flex-col items-center text-center">
    <div className="w-11 h-11 bg-pulperia-bg rounded-full shadow-sm flex items-center justify-center mb-2 border border-pulperia-border">
      {icon}
    </div>
    <h3 className="font-bold text-pulperia-ink text-sm font-serif">{title}</h3>
    <p className="text-[10px] text-pulperia-ink/50 font-bold tracking-wider mb-3 font-sans">{desc}</p>
    {player ? (
      <div className="flex flex-col items-center gap-1.5 mt-auto">
        <Avatar name={player.name} photoUrl={photoOf(player.id)} size={40} className="border-2 border-pulperia-gold" />
        <p className="font-bold text-pulperia-ink text-sm leading-tight">{player.name}</p>
        <p className="text-xs font-black text-pulperia-red font-sans">{value}</p>
      </div>
    ) : (
      <p className="text-xs text-pulperia-ink/40 italic mt-auto font-serif">Aún no hay datos</p>
    )}
  </div>
);

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <h2 className="text-lg font-bold text-pulperia-red mb-4 flex items-center justify-center gap-2 fileteado-border py-1 rounded-lg font-serif">
    {children}
  </h2>
);

export default function StatsDashboard({ matches, nameOf, photoOf, highlightIds = [], onlyIds, initialH2H }: Props) {
  const c = useThemeColors();
  const stats = useMemo(() => computeStats(matches, nameOf, onlyIds), [matches, nameOf, onlyIds]);
  const ranked = stats.players.filter(p => p.played > 0);

  const [h2pA, setH2pA] = useState('');
  const [h2pB, setH2pB] = useState('');
  useEffect(() => {
    if (initialH2H) { setH2pA(initialH2H[0]); setH2pB(initialH2H[1]); }
  }, [initialH2H?.[0], initialH2H?.[1]]);
  const h2h = useMemo(() => (h2pA && h2pB ? headToHead(matches, h2pA, h2pB) : null), [matches, h2pA, h2pB]);

  // Medallas
  const pick = (arr: PlayerStat[], score: (p: PlayerStat) => number, min = 1) => {
    let best: PlayerStat | null = null;
    arr.forEach(p => { if (score(p) >= min && (!best || score(p) > score(best))) best = p; });
    return best as PlayerStat | null;
  };
  const invincible = pick(ranked.filter(p => p.played >= 3), p => p.winRate, 0.0001);
  const onFire = pick(ranked, p => p.maxWinStreak);
  const salty = pick(ranked, p => p.lost);
  const coldest = pick(ranked, p => p.maxLossStreak);
  const mostActive = pick(ranked, p => p.played);

  const wlData = ranked.slice(0, 8).map(p => ({ name: p.name.length > 10 ? p.name.slice(0, 9) + '…' : p.name, Ganados: p.won, Perdidos: p.lost }));
  const tooltipStyle = { borderRadius: 12, border: `1px solid ${c.border}`, backgroundColor: c.card, color: c.ink, fontWeight: 700, fontSize: 12 };
  const tick = { fill: c.ink, fillOpacity: 0.6, fontSize: 11, fontWeight: 700 };

  if (stats.totalPlayed === 0) {
    return (
      <div className="card-espanola p-8 text-center">
        <p className="text-4xl mb-2">📊</p>
        <h3 className="text-lg font-bold text-pulperia-ink font-serif">Todavía no hay partidos terminados</h3>
        <p className="text-sm text-pulperia-ink/60 font-serif italic">Cuando se guarde el primer partido, acá vas a ver el ranking, medallas y gráficos.</p>
      </div>
    );
  }

  const podium = ranked.slice(0, 3);
  const playerA = ranked.find(p => p.id === h2pA);
  const playerB = ranked.find(p => p.id === h2pB);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Partidos', value: stats.totalPlayed },
          { label: 'Puntos jugados', value: stats.totalPoints },
          { label: 'Pts. por partido', value: stats.avgPointsPerMatch.toFixed(1) },
          { label: 'Duración media', value: stats.avgDurationMin !== null ? `${stats.avgDurationMin} min` : '—' },
        ].map(k => (
          <div key={k.label} className="card-espanola p-4 text-center">
            <p className="text-[11px] font-bold text-pulperia-ink/50 uppercase tracking-wider mb-1 font-sans">{k.label}</p>
            <p className="text-2xl sm:text-3xl font-black text-pulperia-red font-sans tabular-nums">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Ranking */}
      <div className="card-espanola p-5">
        <SectionTitle><Trophy className="text-pulperia-gold" size={20} /> Ranking</SectionTitle>
        {podium.length > 0 && (
          <div className="flex items-end justify-center gap-3 mb-5">
            {[podium[1], podium[0], podium[2]].map((p, idx) => {
              if (!p) return <div key={idx} className="w-20" />;
              const place = p === podium[0] ? 1 : p === podium[1] ? 2 : 3;
              const h = place === 1 ? 'h-20' : place === 2 ? 'h-14' : 'h-10';
              return (
                <div key={p.id} className="flex flex-col items-center w-24 min-w-0">
                  <Avatar name={p.name} photoUrl={photoOf(p.id)} size={place === 1 ? 56 : 44} className={place === 1 ? 'border-2 border-pulperia-gold' : ''} />
                  <p className="text-xs font-bold text-pulperia-ink mt-1 truncate max-w-full">{p.name}</p>
                  <p className="text-[10px] font-bold text-pulperia-ink/50 font-sans">{p.winRate.toFixed(0)}% · {p.won}G</p>
                  <div className={`w-full ${h} mt-1 rounded-t-lg flex items-start justify-center pt-1 font-black text-white font-sans ${place === 1 ? 'bg-pulperia-gold' : place === 2 ? 'bg-pulperia-ink/40' : 'bg-pulperia-red/60'}`}>
                    {place}º
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="divide-y divide-pulperia-border">
          {ranked.map((p, i) => {
            const me = highlightIds.includes(p.id);
            return (
              <div key={p.id} className={`flex items-center gap-3 py-2.5 px-1 ${me ? 'bg-pulperia-gold/10 rounded-lg' : ''}`}>
                <span className="w-5 text-center text-xs font-black text-pulperia-ink/40 font-sans">{i + 1}</span>
                <Avatar name={p.name} photoUrl={photoOf(p.id)} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-pulperia-ink truncate">
                    {p.name} {me && <span className="text-[10px] font-bold uppercase tracking-wider text-pulperia-gold font-sans">· vos</span>}
                  </p>
                  <FormDots form={p.form} size={6} />
                </div>
                <div className="text-right font-sans shrink-0">
                  <p className="text-sm font-black text-pulperia-ink tabular-nums">{p.winRate.toFixed(0)}%</p>
                  <p className="text-[10px] font-bold text-pulperia-ink/50 tabular-nums">{p.won}G · {p.lost}P{p.drawn ? ` · ${p.drawn}E` : ''}</p>
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-pulperia-ink/40 text-center mt-3 font-sans">Ordenado por índice: (3 × ganados + diferencia de puntos) ÷ partidos</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card-espanola p-5">
          <SectionTitle>Partidos por mes</SectionTitle>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.months} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.border} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={tick} />
                <Tooltip cursor={{ fill: c.bg }} contentStyle={tooltipStyle} formatter={(v: any) => [v, 'Partidos']} />
                <Bar dataKey="count" fill={c.blue} radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-espanola p-5">
          <SectionTitle>Ganados vs perdidos</SectionTitle>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={wlData} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={c.border} />
                <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={tick} />
                <YAxis type="category" dataKey="name" width={76} axisLine={false} tickLine={false} tick={tick} />
                <Tooltip cursor={{ fill: c.bg }} contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12, fontWeight: 700 }} />
                <Bar dataKey="Ganados" stackId="a" fill={c.green} maxBarSize={18} />
                <Bar dataKey="Perdidos" stackId="a" fill={c.red} radius={[0, 6, 6, 0]} maxBarSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Medallas */}
      <div className="card-espanola p-5">
        <SectionTitle><Trophy className="text-pulperia-gold" size={20} /> Logros y medallas</SectionTitle>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1">
          <MedalCard title="El Invencible" desc="Mayor % de victorias (mín. 3 PJ)" player={invincible} value={invincible ? `${invincible.winRate.toFixed(0)}%` : ''} icon={<Trophy size={20} className="text-pulperia-gold" />} photoOf={photoOf} />
          <MedalCard title="En Racha" desc="Mayor racha de victorias" player={onFire} value={onFire ? `${onFire.maxWinStreak} seguidas` : ''} icon={<Flame size={20} className="text-pulperia-red" />} photoOf={photoOf} />
          <MedalCard title="El Infaltable" desc="Más partidos jugados" player={mostActive} value={mostActive ? `${mostActive.played} partidos` : ''} icon={<Users size={20} className="text-pulperia-blue" />} photoOf={photoOf} />
          <MedalCard title="El Salado" desc="Más partidos perdidos" player={salty} value={salty ? `${salty.lost} perdidos` : ''} icon={<Skull size={20} className="text-pulperia-ink/70" />} photoOf={photoOf} />
          <MedalCard title="Pecho Frío" desc="Peor racha de derrotas" player={coldest} value={coldest ? `${coldest.maxLossStreak} seguidas` : ''} icon={<TrendingDown size={20} className="text-pulperia-red" />} photoOf={photoOf} />
        </div>
      </div>

      {/* Head to head */}
      <div className="card-espanola p-5">
        <SectionTitle><Swords size={20} /> Mano a mano</SectionTitle>
        <div className="flex gap-2 mb-5 items-center">
          <select value={h2pA} onChange={e => setH2pA(e.target.value)} className="flex-1 min-w-0 px-3 py-2.5 bg-pulperia-bg border border-pulperia-border rounded-xl text-sm font-bold text-pulperia-ink focus:outline-none focus:border-pulperia-blue">
            <option value="">Jugador A</option>
            {ranked.filter(p => p.id !== h2pB).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <span className="font-black text-pulperia-ink/30 text-sm font-sans">vs</span>
          <select value={h2pB} onChange={e => setH2pB(e.target.value)} className="flex-1 min-w-0 px-3 py-2.5 bg-pulperia-bg border border-pulperia-border rounded-xl text-sm font-bold text-pulperia-ink focus:outline-none focus:border-pulperia-red">
            <option value="">Jugador B</option>
            {ranked.filter(p => p.id !== h2pA).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>

        {h2h && playerA && playerB ? (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-bold text-pulperia-ink/50 uppercase tracking-wider mb-2 text-center font-sans">Enfrentados · {h2h.against.played} partidos</p>
              <div className="flex items-center gap-3">
                <div className="flex flex-col items-center w-16 shrink-0">
                  <Avatar name={playerA.name} photoUrl={photoOf(playerA.id)} size={40} />
                  <p className="text-[11px] font-bold truncate max-w-full mt-1">{playerA.name}</p>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between font-black text-2xl font-sans tabular-nums mb-1">
                    <span className="text-pulperia-blue">{h2h.against.aWon}</span>
                    <span className="text-pulperia-red">{h2h.against.bWon}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-pulperia-border overflow-hidden flex">
                    {h2h.against.played > 0 && (
                      <>
                        <div className="bg-pulperia-blue h-full transition-all" style={{ width: `${(h2h.against.aWon / h2h.against.played) * 100}%` }} />
                        <div className="flex-1" />
                        <div className="bg-pulperia-red h-full transition-all" style={{ width: `${(h2h.against.bWon / h2h.against.played) * 100}%` }} />
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-center w-16 shrink-0">
                  <Avatar name={playerB.name} photoUrl={photoOf(playerB.id)} size={40} />
                  <p className="text-[11px] font-bold truncate max-w-full mt-1">{playerB.name}</p>
                </div>
              </div>
            </div>
            <div className="bg-pulperia-bg rounded-xl p-3 text-center border border-pulperia-border">
              <p className="text-xs font-bold text-pulperia-ink/50 uppercase tracking-wider font-sans">Jugando juntos</p>
              <p className="text-sm font-bold text-pulperia-ink mt-1">
                {h2h.together.played === 0
                  ? 'Nunca jugaron en el mismo equipo'
                  : `${h2h.together.won} ganados de ${h2h.together.played} (${((h2h.together.won / h2h.together.played) * 100).toFixed(0)}%)`}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-center text-pulperia-ink/40 font-serif italic text-sm py-2">Elegí dos jugadores para ver quién manda.</p>
        )}
      </div>

      {/* Mejores parejas */}
      {stats.teams.length > 0 && (
        <div className="card-espanola p-5">
          <SectionTitle><Users size={20} /> Mejores equipos</SectionTitle>
          <div className="space-y-2">
            {stats.teams.filter(t => t.played >= 2).slice(0, 5).map(t => (
              <div key={t.key} className="flex items-center gap-3 p-3 bg-pulperia-bg rounded-xl border border-pulperia-border">
                <div className="flex -space-x-2 shrink-0">
                  {t.ids.slice(0, 3).map((id, i) => <span key={id} className="inline-flex"><Avatar name={t.names[i]} photoUrl={photoOf(id)} size={28} className="border-2 border-pulperia-card" /></span>)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-pulperia-ink text-sm truncate">{t.names.join(' + ')}</p>
                  <p className="text-xs text-pulperia-ink/60 font-sans">{t.played} PJ · {t.won}G - {t.lost}P</p>
                </div>
                <p className="font-black text-pulperia-blue font-sans tabular-nums">{t.winRate.toFixed(0)}%</p>
              </div>
            ))}
            {stats.teams.filter(t => t.played >= 2).length === 0 && (
              <p className="text-center text-pulperia-ink/40 text-sm py-2 italic font-serif">Hace falta que un equipo juegue al menos 2 partidos.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
