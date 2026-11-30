import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import type { Match } from '../hooks/useTrucoData';
import { matchTime } from '../hooks/useTrucoData';

export type Result = 'W' | 'L' | 'D';

export interface PlayerStat {
  id: string;
  name: string;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  pointsFor: number;
  pointsAgainst: number;
  winRate: number;
  /** Índice de ranking: (3·G + diferencia de puntos) / PJ */
  index: number;
  currentStreak: number; // positivo = victorias seguidas, negativo = derrotas seguidas
  maxWinStreak: number;
  maxLossStreak: number;
  /** Últimos 5 resultados, el más reciente al final */
  form: Result[];
  nemesis: { id: string; name: string; played: number; lost: number } | null;
  bestPartner: { id: string; name: string; played: number; won: number } | null;
  lastPlayed: number | null;
}

export interface TeamStat {
  key: string;
  ids: string[];
  names: string[];
  played: number;
  won: number;
  lost: number;
  winRate: number;
}

export interface Summary {
  totalPlayed: number;
  totalPoints: number;
  avgDurationMin: number | null;
  avgPointsPerMatch: number;
  months: { key: string; label: string; count: number }[];
  players: PlayerStat[];
  teams: TeamStat[];
}

export function winnerOf(m: Pick<Match, 'scoreUs' | 'scoreThem'>): 'Us' | 'Them' | null {
  if (m.scoreUs > m.scoreThem) return 'Us';
  if (m.scoreThem > m.scoreUs) return 'Them';
  return null;
}

type NameOf = (id: string, m?: Match) => string;

/**
 * Calcula todas las estadísticas a partir de los partidos terminados.
 * Si se pasa `onlyIds`, solo se devuelven esos jugadores (p.ej. los propios),
 * pero los rivales igual se usan para némesis/compañeros.
 */
export function computeStats(allMatches: Match[], nameOf: NameOf, onlyIds?: Set<string>): Summary {
  const completed = allMatches
    .filter(m => m.status === 'completed')
    .sort((a, b) => matchTime(a) - matchTime(b)); // cronológico

  const names = new Map<string, string>();
  const ps = new Map<string, {
    played: number; won: number; lost: number; drawn: number; pf: number; pa: number;
    cur: number; maxW: number; maxL: number; results: Result[]; last: number;
    opp: Map<string, { played: number; lost: number }>;
    mates: Map<string, { played: number; won: number }>;
  }>();
  const teams = new Map<string, { ids: string[]; played: number; won: number; lost: number }>();
  const months = new Map<string, { label: string; count: number }>();

  let totalPoints = 0;
  let durSum = 0, durCount = 0;

  const get = (id: string) => {
    let s = ps.get(id);
    if (!s) {
      s = { played: 0, won: 0, lost: 0, drawn: 0, pf: 0, pa: 0, cur: 0, maxW: 0, maxL: 0, results: [], last: 0, opp: new Map(), mates: new Map() };
      ps.set(id, s);
    }
    return s;
  };

  completed.forEach(m => {
    const t = matchTime(m);
    totalPoints += m.scoreUs + m.scoreThem;
    if (m.durationMs && m.durationMs > 0) { durSum += m.durationMs; durCount++; }

    const d = new Date(t);
    const mk = format(d, 'yyyy-MM');
    const mo = months.get(mk) || { label: format(d, 'MMM yy', { locale: es }), count: 0 };
    mo.count++;
    months.set(mk, mo);

    const w = winnerOf(m);
    const sides: ['Us' | 'Them', string[], string[], number, number][] = [
      ['Us', m.teamUs, m.teamThem, m.scoreUs, m.scoreThem],
      ['Them', m.teamThem, m.teamUs, m.scoreThem, m.scoreUs],
    ];

    sides.forEach(([side, mine, theirs, pf, pa]) => {
      const res: Result = w === null ? 'D' : w === side ? 'W' : 'L';
      mine.forEach(id => {
        names.set(id, nameOf(id, m)); // cronológico: queda el nombre más reciente
        const s = get(id);
        s.played++; s.pf += pf; s.pa += pa; s.last = t;
        s.results.push(res);
        if (res === 'W') { s.won++; s.cur = s.cur > 0 ? s.cur + 1 : 1; s.maxW = Math.max(s.maxW, s.cur); }
        else if (res === 'L') { s.lost++; s.cur = s.cur < 0 ? s.cur - 1 : -1; s.maxL = Math.max(s.maxL, -s.cur); }
        else { s.drawn++; s.cur = 0; }
        theirs.forEach(o => {
          const os = s.opp.get(o) || { played: 0, lost: 0 };
          os.played++; if (res === 'L') os.lost++;
          s.opp.set(o, os);
        });
        mine.forEach(mate => {
          if (mate === id) return;
          const ms = s.mates.get(mate) || { played: 0, won: 0 };
          ms.played++; if (res === 'W') ms.won++;
          s.mates.set(mate, ms);
        });
      });

      if (mine.length > 1) {
        const ids = [...mine].sort();
        const key = ids.join(',');
        const ts = teams.get(key) || { ids, played: 0, won: 0, lost: 0 };
        ts.played++;
        if (res === 'W') ts.won++; else if (res === 'L') ts.lost++;
        teams.set(key, ts);
      }
    });
  });

  const nm = (id: string) => names.get(id) || nameOf(id);

  const players: PlayerStat[] = [];
  ps.forEach((s, id) => {
    if (onlyIds && !onlyIds.has(id)) return;
    let nemesis: PlayerStat['nemesis'] = null;
    s.opp.forEach((o, oid) => {
      if (o.played < 2 || o.lost === 0) return;
      const rate = o.lost / o.played;
      const best = nemesis ? nemesis.lost / nemesis.played : -1;
      if (rate > best || (rate === best && o.played > (nemesis?.played ?? 0))) {
        nemesis = { id: oid, name: nm(oid), played: o.played, lost: o.lost };
      }
    });
    let bestPartner: PlayerStat['bestPartner'] = null;
    s.mates.forEach((o, oid) => {
      if (o.played < 2) return;
      const rate = o.won / o.played;
      const best = bestPartner ? bestPartner.won / bestPartner.played : -1;
      if (rate > best || (rate === best && o.played > (bestPartner?.played ?? 0))) {
        bestPartner = { id: oid, name: nm(oid), played: o.played, won: o.won };
      }
    });
    players.push({
      id,
      name: nm(id),
      played: s.played,
      won: s.won,
      lost: s.lost,
      drawn: s.drawn,
      pointsFor: s.pf,
      pointsAgainst: s.pa,
      winRate: s.played ? (s.won / s.played) * 100 : 0,
      index: s.played ? (s.won * 3 + (s.pf - s.pa)) / s.played : 0,
      currentStreak: s.cur,
      maxWinStreak: s.maxW,
      maxLossStreak: s.maxL,
      form: s.results.slice(-5),
      nemesis,
      bestPartner,
      lastPlayed: s.last || null,
    });
  });
  players.sort((a, b) => b.index - a.index || b.won - a.won);

  const teamList: TeamStat[] = Array.from(teams.entries())
    .filter(([, t]) => !onlyIds || t.ids.some(id => onlyIds.has(id)))
    .map(([key, t]) => ({
      key,
      ids: t.ids,
      names: t.ids.map(nm),
      played: t.played,
      won: t.won,
      lost: t.lost,
      winRate: t.played ? (t.won / t.played) * 100 : 0,
    }))
    .sort((a, b) => b.winRate - a.winRate || b.played - a.played);

  return {
    totalPlayed: completed.length,
    totalPoints,
    avgDurationMin: durCount ? Math.round(durSum / durCount / 60000) : null,
    avgPointsPerMatch: completed.length ? totalPoints / completed.length : 0,
    months: Array.from(months.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([key, v]) => ({ key, ...v })),
    players,
    teams: teamList,
  };
}

/** Head-to-head entre dos jugadores */
export function headToHead(matches: Match[], a: string, b: string) {
  const together = { played: 0, won: 0 };
  const against = { played: 0, aWon: 0, bWon: 0 };
  matches.filter(m => m.status === 'completed').forEach(m => {
    const aUs = m.teamUs.includes(a), aThem = m.teamThem.includes(a);
    const bUs = m.teamUs.includes(b), bThem = m.teamThem.includes(b);
    const w = winnerOf(m);
    const aSide = aUs ? 'Us' : aThem ? 'Them' : null;
    if (!aSide) return;
    if ((aUs && bUs) || (aThem && bThem)) {
      together.played++;
      if (w === aSide) together.won++;
    } else if ((aUs && bThem) || (aThem && bUs)) {
      against.played++;
      if (w === aSide) against.aWon++;
      else if (w !== null) against.bWon++;
    }
  });
  return { together, against };
}

/** Texto listo para pegar en WhatsApp con el ranking */
export function rankingShareText(summary: Summary, link?: string, limit = 10): string {
  const medals = ['🥇', '🥈', '🥉'];
  const lines = summary.players
    .filter(p => p.played > 0)
    .slice(0, limit)
    .map((p, i) => `${medals[i] || `${i + 1}.`} ${p.name} — ${p.won}G ${p.lost}P (${p.winRate.toFixed(0)}%)`);
  return [
    '🃏 *Ranking de Truco*',
    `${summary.totalPlayed} partidos jugados`,
    '',
    ...lines,
    ...(link ? ['', `Mirá todas las estadísticas: ${link}`] : []),
  ].join('\n');
}

export function playerShareText(p: PlayerStat, link?: string): string {
  const streak = p.currentStreak > 0 ? `🔥 Racha: ${p.currentStreak} ganados seguidos` : null;
  return [
    `🃏 *${p.name}* en el Truco`,
    `${p.played} PJ · ${p.won} G · ${p.lost} P · ${p.winRate.toFixed(0)}% victorias`,
    ...(streak ? [streak] : []),
    ...(p.bestPartner ? [`🤝 Mejor compañero: ${p.bestPartner.name}`] : []),
    ...(p.nemesis ? [`💀 Némesis: ${p.nemesis.name}`] : []),
    ...(link ? ['', link] : []),
  ].join('\n');
}

/** Comparte con la hoja nativa del celular o copia al portapapeles. Devuelve 'shared' | 'copied' | 'cancelled' */
export async function shareOrCopy(text: string, title = 'Truco Tracker'): Promise<'shared' | 'copied' | 'cancelled' | 'error'> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text });
      return 'shared';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch (e: any) {
    if (e?.name === 'AbortError') return 'cancelled';
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'error';
    }
  }
}

export function publicStatsUrl(uid: string, playerId?: string) {
  const base = `${window.location.origin}/s/${uid}`;
  return playerId ? `${base}?p=${playerId}` : base;
}
