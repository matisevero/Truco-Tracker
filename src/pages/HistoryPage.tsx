import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTrucoData, Match, matchTime } from '../hooks/useTrucoData';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { ChevronDown, Trash2, Edit2, Share2, Swords, Clock, Flag } from 'lucide-react';
import { doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { Avatar, Modal, ModalHeader, EmptyState, toast } from '../components/ui/common';
import { winnerOf, shareOrCopy } from '../utils/stats';
import { useThemeColors } from '../hooks/useTheme';

function ScoreEvolution({ match }: { match: Match }) {
  const c = useThemeColors();
  const data = useMemo(() => {
    let us = 0, them = 0;
    const rows = [{ i: 0, Nosotros: 0, Ellos: 0, label: 'Inicio' }];
    (match.pointHistory || []).forEach((e, idx) => {
      if (e.team === 'Us') us += e.points; else them += e.points;
      rows.push({ i: idx + 1, Nosotros: us, Ellos: them, label: `${e.team === 'Us' ? 'Nosotros' : 'Ellos'} +${e.points} ${e.reason}` });
    });
    return rows;
  }, [match.pointHistory]);

  if (data.length < 2) return null;
  return (
    <div className="h-40 -ml-6">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={c.border} />
          <XAxis dataKey="i" hide />
          <YAxis domain={[0, 30]} ticks={[0, 15, 30]} axisLine={false} tickLine={false} tick={{ fill: c.ink, fillOpacity: 0.5, fontSize: 10, fontWeight: 700 }} />
          <ReferenceLine y={15} stroke={c.gold} strokeDasharray="4 4" />
          <Tooltip
            contentStyle={{ borderRadius: 10, border: `1px solid ${c.border}`, backgroundColor: c.card, color: c.ink, fontSize: 12, fontWeight: 700 }}
            labelFormatter={(_, p: any) => p?.[0]?.payload?.label || ''}
          />
          <Line type="stepAfter" dataKey="Nosotros" stroke={c.blue} strokeWidth={2.5} dot={false} />
          <Line type="stepAfter" dataKey="Ellos" stroke={c.red} strokeWidth={2.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function PointsBreakdown({ match }: { match: Match }) {
  const rows = useMemo(() => {
    const map = new Map<string, { Us: number; Them: number }>();
    (match.pointHistory || []).forEach(e => {
      const key = e.reason.includes('Puntos') ? 'Punto' : e.reason;
      const r = map.get(key) || { Us: 0, Them: 0 };
      r[e.team] += e.points;
      map.set(key, r);
    });
    return Array.from(map.entries()).sort((a, b) => (b[1].Us + b[1].Them) - (a[1].Us + a[1].Them));
  }, [match.pointHistory]);
  if (!rows.length) return null;
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] gap-x-3 gap-y-1 text-xs font-sans">
      {rows.map(([reason, r]) => (
        <div key={reason} className="contents">
          <span className={`text-right font-bold tabular-nums ${r.Us ? 'text-pulperia-blue' : 'text-pulperia-ink/20'}`}>{r.Us || '—'}</span>
          <span className="text-center text-pulperia-ink/60 font-semibold">{reason}</span>
          <span className={`font-bold tabular-nums ${r.Them ? 'text-pulperia-red' : 'text-pulperia-ink/20'}`}>{r.Them || '—'}</span>
        </div>
      ))}
    </div>
  );
}

export default function HistoryPage() {
  const { matches, players, nameOf, isOwn } = useTrucoData();
  const navigate = useNavigate();
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all');
  const [filterPlayerId, setFilterPlayerId] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [deletingMatch, setDeletingMatch] = useState<Match | null>(null);
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [editScoreUs, setEditScoreUs] = useState('');
  const [editScoreThem, setEditScoreThem] = useState('');
  const [editTeamUs, setEditTeamUs] = useState<string[]>([]);
  const [editTeamThem, setEditTeamThem] = useState<string[]>([]);

  const completedMatches = useMemo(() => matches.filter(m => m.status === 'completed'), [matches]);

  // Jugadores que aparecen en el historial (propios + de partidos compartidos)
  const filterOptions = useMemo(() => {
    const ids = new Map<string, string>();
    players.forEach(p => ids.set(p.id, p.name));
    completedMatches.forEach(m => [...m.teamUs, ...m.teamThem].forEach(id => { if (!ids.has(id)) ids.set(id, nameOf(id, m)); }));
    return Array.from(ids.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [players, completedMatches, nameOf]);

  const handleDelete = async () => {
    if (!deletingMatch) return;
    try {
      await deleteDoc(doc(db, 'matches', deletingMatch.id));
      setDeletingMatch(null);
      toast('Partido eliminado');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `matches/${deletingMatch.id}`);
    }
  };

  const handleEdit = async () => {
    if (!editingMatch) return;
    const us = parseInt(editScoreUs, 10);
    const them = parseInt(editScoreThem, 10);
    if (isNaN(us) || isNaN(them) || us < 0 || them < 0 || us > 30 || them > 30) {
      toast('Los puntajes van de 0 a 30');
      return;
    }
    if (editTeamUs.length === 0 || editTeamThem.length === 0) return;
    try {
      await updateDoc(doc(db, 'matches', editingMatch.id), {
        scoreUs: us,
        scoreThem: them,
        teamUs: editTeamUs,
        teamThem: editTeamThem,
        teamUsNames: editTeamUs.map(id => nameOf(id, editingMatch)),
        teamThemNames: editTeamThem.map(id => nameOf(id, editingMatch)),
      });
      setEditingMatch(null);
      toast('Partido actualizado');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `matches/${editingMatch.id}`);
    }
  };

  const openEditModal = (match: Match) => {
    setEditingMatch(match);
    setEditScoreUs(match.scoreUs.toString());
    setEditScoreThem(match.scoreThem.toString());
    setEditTeamUs(match.teamUs || []);
    setEditTeamThem(match.teamThem || []);
  };

  const toggleEditPlayer = (team: 'Us' | 'Them', playerId: string) => {
    if (team === 'Us') {
      setEditTeamUs(prev => prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]);
      setEditTeamThem(prev => prev.filter(id => id !== playerId));
    } else {
      setEditTeamThem(prev => prev.includes(playerId) ? prev.filter(id => id !== playerId) : [...prev, playerId]);
      setEditTeamUs(prev => prev.filter(id => id !== playerId));
    }
  };

  const years = useMemo(() => {
    const y = new Set<number>();
    completedMatches.forEach(m => y.add(new Date(matchTime(m)).getFullYear()));
    return Array.from(y).sort((a, b) => b - a);
  }, [completedMatches]);

  const filteredMatches = useMemo(() => completedMatches.filter(m => {
    const yearOk = selectedYear === 'all' || new Date(matchTime(m)).getFullYear() === selectedYear;
    const playerOk = !filterPlayerId || [...m.teamUs, ...m.teamThem].includes(filterPlayerId);
    return yearOk && playerOk;
  }), [completedMatches, selectedYear, filterPlayerId]);

  // Agrupar por mes
  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Match[] }[] = [];
    filteredMatches.forEach(m => {
      const d = new Date(matchTime(m));
      const key = format(d, 'yyyy-MM');
      let g = out.find(x => x.key === key);
      if (!g) { g = { key, label: format(d, "MMMM yyyy", { locale: es }), items: [] }; out.push(g); }
      g.items.push(m);
    });
    return out;
  }, [filteredMatches]);

  // Resumen del filtro por jugador
  const playerRecord = useMemo(() => {
    if (!filterPlayerId) return null;
    let w = 0, l = 0;
    filteredMatches.forEach(m => {
      const side = m.teamUs.includes(filterPlayerId) ? 'Us' : 'Them';
      const win = winnerOf(m);
      if (win === side) w++; else if (win) l++;
    });
    return { w, l };
  }, [filteredMatches, filterPlayerId]);

  const teamNames = (ids: string[], m: Match) => ids.map(id => nameOf(id, m)).join(' & ');

  const shareResult = async (m: Match) => {
    const w = winnerOf(m);
    const text = `🃏 Truco del ${format(new Date(matchTime(m)), "d 'de' MMMM", { locale: es })}\n` +
      `${teamNames(m.teamUs, m)} ${m.scoreUs} - ${m.scoreThem} ${teamNames(m.teamThem, m)}\n` +
      (w ? `🏆 Ganaron ${teamNames(w === 'Us' ? m.teamUs : m.teamThem, m)}` : '🤝 Empate');
    const r = await shareOrCopy(text, 'Resultado de Truco');
    if (r === 'copied') toast('Resultado copiado');
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-pulperia-red font-serif">Historial</h1>
        <p className="text-pulperia-ink/70 text-sm mt-1 font-serif italic">Todos los partidos jugados. Tocá uno para ver cómo se dio.</p>
      </header>

      {/* Filtros */}
      {completedMatches.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {(['all', ...years] as (number | 'all')[]).map(y => (
              <button
                key={y}
                onClick={() => setSelectedYear(y)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap font-sans ${
                  selectedYear === y ? 'bg-pulperia-ink text-white' : 'bg-pulperia-card border border-pulperia-border text-pulperia-ink/60 hover:bg-pulperia-bg'
                }`}
              >
                {y === 'all' ? 'Todos los años' : y}
              </button>
            ))}
          </div>
          <select
            value={filterPlayerId}
            onChange={e => setFilterPlayerId(e.target.value)}
            className="sm:ml-auto px-3 py-1.5 bg-pulperia-card border border-pulperia-border rounded-full text-xs font-bold text-pulperia-ink focus:outline-none focus:border-pulperia-blue font-sans"
          >
            <option value="">Todos los jugadores</option>
            {filterOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
      )}

      {playerRecord && (
        <p className="text-sm font-bold text-pulperia-ink font-sans">
          {filteredMatches.length} partidos · <span className="text-pulperia-green">{playerRecord.w} ganados</span> · <span className="text-pulperia-red">{playerRecord.l} perdidos</span>
        </p>
      )}

      <div className="space-y-5">
        {groups.map(g => (
          <section key={g.key} className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-widest text-pulperia-ink/40 font-sans px-1">{g.label} · {g.items.length}</h2>
            {g.items.map(match => {
              const w = winnerOf(match);
              const date = new Date(matchTime(match));
              const isExpanded = expandedId === match.id;
              const own = isOwn(match);
              const mins = match.durationMs ? Math.round(match.durationMs / 60000) : null;

              return (
                <div key={match.id} className="card-espanola overflow-hidden">
                  <button className="w-full p-3 sm:p-4 flex items-center gap-3 text-left hover:bg-pulperia-bg/60 transition-colors" onClick={() => setExpandedId(isExpanded ? null : match.id)}>
                    <div className="w-11 shrink-0 text-center font-sans">
                      <p className="text-lg font-black text-pulperia-ink leading-none">{format(date, 'd')}</p>
                      <p className="text-[10px] font-bold uppercase text-pulperia-ink/40">{format(date, 'EEE', { locale: es })}</p>
                    </div>

                    <div className="flex-1 min-w-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <p className={`text-xs sm:text-sm text-right line-clamp-2 break-words leading-tight ${w === 'Us' ? 'font-bold text-pulperia-ink' : 'text-pulperia-ink/50'}`}>
                        {teamNames(match.teamUs, match)}
                      </p>
                      <div className="flex items-center gap-1 px-2 py-1 bg-pulperia-bg rounded-lg font-bebas text-2xl leading-none">
                        <span className={w === 'Us' ? 'text-pulperia-blue' : 'text-pulperia-ink/40'}>{match.scoreUs}</span>
                        <span className="text-pulperia-ink/20">-</span>
                        <span className={w === 'Them' ? 'text-pulperia-red' : 'text-pulperia-ink/40'}>{match.scoreThem}</span>
                      </div>
                      <p className={`text-xs sm:text-sm line-clamp-2 break-words leading-tight ${w === 'Them' ? 'font-bold text-pulperia-ink' : 'text-pulperia-ink/50'}`}>
                        {teamNames(match.teamThem, match)}
                      </p>
                    </div>

                    <ChevronDown size={18} className={`text-pulperia-ink/30 shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 bg-pulperia-bg border-t border-pulperia-border space-y-4 animate-in slide-in-from-top-2 fade-in duration-200">
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-pulperia-ink/50 font-sans">
                        <span>{format(date, "EEEE d 'de' MMMM, HH:mm", { locale: es })}</span>
                        {mins !== null && <span className="flex items-center gap-1"><Clock size={12} /> {mins} min</span>}
                        {match.abandoned && <span className="flex items-center gap-1 text-pulperia-red"><Flag size={12} /> Abandonado</span>}
                        {!own && <span className="px-2 py-0.5 rounded-full bg-pulperia-gold/15 text-pulperia-ink/70">Cargado por otro usuario</span>}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {(['Us', 'Them'] as const).map(side => (
                          <div key={side} className={`space-y-1.5 ${side === 'Us' ? 'items-end text-right' : ''} flex flex-col`}>
                            <p className={`text-[10px] font-bold uppercase tracking-wider font-sans ${side === 'Us' ? 'text-pulperia-blue' : 'text-pulperia-red'}`}>{side === 'Us' ? 'Nosotros' : 'Ellos'}</p>
                            {(side === 'Us' ? match.teamUs : match.teamThem).map(id => (
                              <div key={id} className={`flex items-center gap-2 ${side === 'Us' ? 'flex-row-reverse' : ''}`}>
                                <Avatar name={nameOf(id, match)} photoUrl={players.find(p => p.id === id)?.photoUrl} size={22} />
                                <span className="text-sm font-medium text-pulperia-ink truncate">{nameOf(id, match)}</span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>

                      <ScoreEvolution match={match} />
                      <PointsBreakdown match={match} />

                      <div className="flex justify-center gap-2 pt-3 border-t border-pulperia-border flex-wrap font-sans">
                        <button onClick={() => shareResult(match)} className="flex items-center gap-1.5 px-3 py-1.5 bg-pulperia-card border border-pulperia-border text-pulperia-ink rounded-lg text-xs font-bold hover:bg-pulperia-bg transition-colors">
                          <Share2 size={14} /> Compartir
                        </button>
                        <button
                          onClick={() => navigate(`/stats?h2h=${match.teamUs[0]},${match.teamThem[0]}`)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-pulperia-gold/15 text-pulperia-ink rounded-lg text-xs font-bold hover:bg-pulperia-gold/25 transition-colors border border-pulperia-gold/30"
                        >
                          <Swords size={14} /> Mano a mano
                        </button>
                        {own && (
                          <>
                            <button onClick={() => openEditModal(match)} className="flex items-center gap-1.5 px-3 py-1.5 bg-pulperia-card border border-pulperia-border text-pulperia-ink rounded-lg text-xs font-bold hover:bg-pulperia-bg transition-colors">
                              <Edit2 size={14} /> Editar
                            </button>
                            <button onClick={() => setDeletingMatch(match)} className="flex items-center gap-1.5 px-3 py-1.5 bg-pulperia-red/10 text-pulperia-red rounded-lg text-xs font-bold hover:bg-pulperia-red/20 transition-colors">
                              <Trash2 size={14} /> Eliminar
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        ))}

        {filteredMatches.length === 0 && (
          <EmptyState
            icon="🃏"
            title="No hay partidos"
            desc={completedMatches.length === 0 ? 'Jugá tu primer partido para verlo acá.' : 'Ningún partido coincide con los filtros.'}
            action={completedMatches.length === 0
              ? <button onClick={() => navigate('/')} className="px-4 py-2 bg-pulperia-red text-white rounded-xl text-sm font-bold font-sans">Empezar un partido</button>
              : <button onClick={() => { setSelectedYear('all'); setFilterPlayerId(''); }} className="px-4 py-2 bg-pulperia-card border border-pulperia-border rounded-xl text-sm font-bold font-sans">Quitar filtros</button>}
          />
        )}
      </div>

      {/* Confirmar eliminación */}
      <Modal open={!!deletingMatch} onClose={() => setDeletingMatch(null)}>
        <ModalHeader title="Eliminar partido" icon={<Trash2 size={20} className="text-pulperia-red" />} onClose={() => setDeletingMatch(null)} />
        <div className="px-5 pb-5">
          <p className="text-pulperia-ink/70 text-sm mb-5 font-serif italic">
            {deletingMatch && `${teamNames(deletingMatch.teamUs, deletingMatch)} ${deletingMatch.scoreUs}-${deletingMatch.scoreThem} ${teamNames(deletingMatch.teamThem, deletingMatch)}. `}
            Esta acción no se puede deshacer y cambia las estadísticas.
          </p>
          <div className="flex gap-3 font-sans">
            <button onClick={() => setDeletingMatch(null)} className="flex-1 py-2.5 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-sm">Cancelar</button>
            <button onClick={handleDelete} className="flex-1 py-2.5 bg-pulperia-red text-white rounded-lg font-bold text-sm hover:opacity-90">Eliminar</button>
          </div>
        </div>
      </Modal>

      {/* Editar partido */}
      <Modal open={!!editingMatch} onClose={() => setEditingMatch(null)}>
        <ModalHeader title="Editar partido" subtitle="Corregí el puntaje o quién jugó." onClose={() => setEditingMatch(null)} />
        <div className="px-5 pb-5 space-y-5 font-sans">
          <div className="flex gap-3">
            {([['Nosotros', editScoreUs, setEditScoreUs, 'text-pulperia-blue'], ['Ellos', editScoreThem, setEditScoreThem, 'text-pulperia-red']] as const).map(([label, val, set, col]) => (
              <div key={label} className="flex-1">
                <label className={`block text-xs font-bold tracking-wider mb-1 ${col}`}>{label}</label>
                <input
                  type="number" inputMode="numeric" min={0} max={30}
                  value={val}
                  onChange={e => set(e.target.value)}
                  className="w-full px-4 py-2.5 bg-pulperia-bg border border-pulperia-border rounded-lg focus:outline-none focus:ring-2 focus:ring-pulperia-red font-bebas text-3xl text-center"
                />
              </div>
            ))}
          </div>

          {editingMatch && (
            (['Us', 'Them'] as const).map(side => {
              const sel = side === 'Us' ? editTeamUs : editTeamThem;
              const other = side === 'Us' ? editTeamThem : editTeamUs;
              const options = Array.from(new Set([...players.map(p => p.id), ...editingMatch.teamUs, ...editingMatch.teamThem]));
              return (
                <div key={side}>
                  <p className={`text-xs font-bold mb-2 ${side === 'Us' ? 'text-pulperia-blue' : 'text-pulperia-red'}`}>{side === 'Us' ? 'Nosotros' : 'Ellos'}</p>
                  <div className="flex flex-wrap gap-2">
                    {options.map(id => {
                      const on = sel.includes(id);
                      const taken = other.includes(id);
                      const name = nameOf(id, editingMatch);
                      return (
                        <button
                          key={id}
                          onClick={() => toggleEditPlayer(side, id)}
                          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                            on
                              ? side === 'Us' ? 'bg-pulperia-blue text-white border-pulperia-blue' : 'bg-pulperia-red text-white border-pulperia-red'
                              : taken
                              ? 'bg-pulperia-bg text-pulperia-ink/30 border-pulperia-border'
                              : 'bg-pulperia-card text-pulperia-ink/70 border-pulperia-border hover:border-pulperia-gold'
                          }`}
                          title={taken ? 'Está en el otro equipo: tocá para cambiarlo' : undefined}
                        >
                          <Avatar name={name} photoUrl={players.find(p => p.id === id)?.photoUrl} size={16} />
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}

          <div className="flex gap-3">
            <button onClick={() => setEditingMatch(null)} className="flex-1 py-2.5 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-sm">Cancelar</button>
            <button
              onClick={handleEdit}
              disabled={editTeamUs.length === 0 || editTeamThem.length === 0}
              className="flex-1 py-2.5 bg-pulperia-red text-white rounded-lg font-bold text-sm hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Guardar
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
