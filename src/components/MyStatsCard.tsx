import { Flame, Skull, Handshake, Share2, UserCheck } from 'lucide-react';
import type { PlayerStat } from '../utils/stats';
import { Avatar, FormDots } from './ui/common';

export default function MyStatsCard({ stat, photoUrl, onShare, title = 'Tus números' }: {
  stat: PlayerStat; photoUrl?: string; onShare?: () => void; title?: string;
}) {
  const streak = stat.currentStreak;
  return (
    <div className="card-espanola overflow-hidden">
      <div className="bg-pulperia-red text-white p-4 flex items-center gap-3">
        <Avatar name={stat.name} photoUrl={photoUrl} size={52} className="border-2 border-pulperia-gold" />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-75 font-sans flex items-center gap-1"><UserCheck size={12} /> {title}</p>
          <p className="text-xl font-black font-serif truncate">{stat.name}</p>
          {stat.form.length > 0 && <div className="mt-1 inline-flex px-1.5 py-1 rounded-full bg-white/90"><FormDots form={stat.form} size={7} /></div>}
        </div>
        {onShare && (
          <button onClick={onShare} className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold font-sans transition-colors">
            <Share2 size={14} /> Compartir
          </button>
        )}
      </div>
      <div className="grid grid-cols-4 divide-x divide-pulperia-border border-b border-pulperia-border">
        {[
          { l: 'PJ', v: stat.played, c: 'text-pulperia-ink' },
          { l: 'Ganados', v: stat.won, c: 'text-pulperia-green' },
          { l: 'Perdidos', v: stat.lost, c: 'text-pulperia-red' },
          { l: '% Vic.', v: `${stat.winRate.toFixed(0)}%`, c: 'text-pulperia-blue' },
        ].map(k => (
          <div key={k.l} className="py-3 text-center">
            <p className={`text-xl font-black font-sans tabular-nums ${k.c}`}>{k.v}</p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-pulperia-ink/50 font-sans">{k.l}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-pulperia-bg">
          <Flame size={16} className={streak > 0 ? 'text-pulperia-red' : 'text-pulperia-ink/30'} />
          <p className="text-xs font-bold text-pulperia-ink">
            {streak > 0 ? `${streak} ganado${streak > 1 ? 's' : ''} seguido${streak > 1 ? 's' : ''}` : streak < 0 ? `${-streak} perdido${streak < -1 ? 's' : ''} al hilo` : 'Sin racha'}
            <span className="block text-[10px] font-medium text-pulperia-ink/50">Récord: {stat.maxWinStreak}</span>
          </p>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-pulperia-bg">
          <Handshake size={16} className="text-pulperia-green" />
          <p className="text-xs font-bold text-pulperia-ink truncate">
            {stat.bestPartner ? stat.bestPartner.name : 'Sin datos'}
            <span className="block text-[10px] font-medium text-pulperia-ink/50">
              Mejor compañero{stat.bestPartner ? ` · ${stat.bestPartner.won}/${stat.bestPartner.played}` : ''}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-pulperia-bg">
          <Skull size={16} className="text-pulperia-ink/60" />
          <p className="text-xs font-bold text-pulperia-ink truncate">
            {stat.nemesis ? stat.nemesis.name : 'Ninguno aún'}
            <span className="block text-[10px] font-medium text-pulperia-ink/50">
              Némesis{stat.nemesis ? ` · te ganó ${stat.nemesis.lost}/${stat.nemesis.played}` : ''}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
