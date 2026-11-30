import { useEffect, useState, ReactNode } from 'react';
import { X } from 'lucide-react';
import { getSpanishCardAvatar } from '../../utils/avatar';
import type { Result } from '../../utils/stats';

export function Avatar({ name, photoUrl, size = 32, className = '' }: { name: string; photoUrl?: string | null; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const src = photoUrl && !broken ? photoUrl : getSpanishCardAvatar(name || '?');
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      onError={() => setBroken(true)}
      referrerPolicy="no-referrer"
      className={`rounded-full object-cover bg-white border border-pulperia-border shrink-0 ${className}`}
    />
  );
}

/** Últimos resultados como puntitos: verde ganó, rojo perdió, gris empate */
export function FormDots({ form, size = 8 }: { form: Result[]; size?: number }) {
  if (!form.length) return null;
  return (
    <div className="flex items-center gap-1" title="Últimos partidos (el más reciente a la derecha)">
      {form.map((r, i) => (
        <span
          key={i}
          style={{ width: size, height: size }}
          className={`rounded-full ${r === 'W' ? 'bg-pulperia-green' : r === 'L' ? 'bg-pulperia-red' : 'bg-pulperia-ink/30'}`}
        />
      ))}
    </div>
  );
}

export function Modal({ open, onClose, children, className = '', z = 'z-[60]' }: { open: boolean; onClose: () => void; children: ReactNode; className?: string; z?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className={`fixed inset-0 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4 ${z} animate-in fade-in duration-200`} onClick={onClose}>
      <div
        className={`card-espanola w-full sm:max-w-md max-h-[92vh] overflow-y-auto shadow-xl rounded-b-none sm:rounded-xl animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 ${className}`}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

export function ModalHeader({ title, subtitle, onClose, icon }: { title: string; subtitle?: string; onClose: () => void; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 p-5 pb-3">
      <div className="flex items-start gap-3 min-w-0">
        {icon && <div className="mt-1 shrink-0">{icon}</div>}
        <div className="min-w-0">
          <h3 className="text-xl font-bold text-pulperia-ink font-serif">{title}</h3>
          {subtitle && <p className="text-xs text-pulperia-ink/60 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <button onClick={onClose} className="text-pulperia-ink/40 hover:text-pulperia-ink transition-colors shrink-0" aria-label="Cerrar">
        <X size={20} />
      </button>
    </div>
  );
}

// ── Toast simple global ─────────────────────────────────────────
const toastListeners = new Set<(msg: string) => void>();
export function toast(msg: string) {
  toastListeners.forEach(fn => fn(msg));
}

export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let t: any;
    const show = (m: string) => {
      setMsg(m);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 2500);
    };
    toastListeners.add(show);
    return () => { toastListeners.delete(show); clearTimeout(t); };
  }, []);
  if (!msg) return null;
  return (
    <div className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-8 z-[100] px-4 py-2.5 rounded-xl bg-pulperia-ink text-white text-sm font-bold shadow-xl animate-in fade-in slide-in-from-bottom-2 duration-200 font-sans">
      {msg}
    </div>
  );
}

export function EmptyState({ icon, title, desc, action }: { icon: ReactNode; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="card-espanola p-8 text-center flex flex-col items-center gap-2">
      <div className="text-4xl mb-1">{icon}</div>
      <h3 className="text-lg font-bold text-pulperia-ink font-serif">{title}</h3>
      {desc && <p className="text-sm text-pulperia-ink/60 font-serif italic max-w-xs">{desc}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
