import React, { useState, useMemo } from 'react';
import { collection, addDoc, serverTimestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { useTrucoData, Player } from '../hooks/useTrucoData';
import { Plus, Edit2, Mail, MessageCircle, Trash2, Camera, Search, Share2, UserCheck, Link2, ChevronRight, Info } from 'lucide-react';
import { computeStats, PlayerStat, playerShareText, shareOrCopy, publicStatsUrl } from '../utils/stats';
import { setSelfPlayer } from '../utils/players';
import { pickAvatarPhoto } from '../utils/cloudinary';
import { Avatar, FormDots, Modal, ModalHeader, EmptyState, toast } from '../components/ui/common';
import MyStatsCard from '../components/MyStatsCard';

const emptyStat = (p: Player): PlayerStat => ({
  id: p.id, name: p.name, played: 0, won: 0, lost: 0, drawn: 0, pointsFor: 0, pointsAgainst: 0,
  winRate: 0, index: 0, currentStreak: 0, maxWinStreak: 0, maxLossStreak: 0, form: [],
  nemesis: null, bestPartner: null, lastPlayed: null,
});

export default function PlayersPage() {
  const { players, matches, nameOf, uid } = useTrucoData();
  const [newPlayerName, setNewPlayerName] = useState('');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '', photoUrl: '' });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const ownIds = useMemo(() => new Set(players.map(p => p.id)), [players]);
  const summary = useMemo(() => computeStats(matches, nameOf, ownIds), [matches, nameOf, ownIds]);

  const rows = useMemo(() => {
    const byId = new Map(summary.players.map(s => [s.id, s]));
    return players
      .map(p => ({ player: p, stat: byId.get(p.id) || emptyStat(p) }))
      .sort((a, b) => (Number(!!b.player.isSelf) - Number(!!a.player.isSelf)) || b.stat.index - a.stat.index || b.stat.played - a.stat.played || a.player.name.localeCompare(b.player.name));
  }, [players, summary]);

  // Posición real en el ranking (independiente de que "Yo" se muestre primero)
  const rankOf = useMemo(() => {
    const m = new Map<string, number>();
    summary.players.filter(s => s.played > 0).forEach((s, i) => m.set(s.id, i + 1));
    return m;
  }, [summary]);

  const visibleRows = rows.filter(r => r.player.name.toLowerCase().includes(search.trim().toLowerCase()));
  const selected = rows.find(r => r.player.id === selectedId) || null;

  const addPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameToAdd = newPlayerName.trim();
    if (!nameToAdd) return;
    if (players.some(p => p.name.toLowerCase() === nameToAdd.toLowerCase())) {
      toast(`Ya existe un jugador llamado ${nameToAdd}`);
      return;
    }
    setNewPlayerName('');
    try {
      await addDoc(collection(db, 'players'), {
        name: nameToAdd,
        createdBy: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
      });
      toast(`${nameToAdd} agregado`);
    } catch (error) {
      setNewPlayerName(nameToAdd);
      handleFirestoreError(error, OperationType.CREATE, 'players');
    }
  };

  const openProfile = (id: string) => {
    setSelectedId(id);
    setIsEditMode(false);
  };

  const openEditMode = () => {
    if (!selected) return;
    const p = selected.player;
    setEditForm({ name: p.name, email: p.email || '', phone: p.phone || '', photoUrl: p.photoUrl || '' });
    setIsEditMode(true);
  };

  const closeModal = () => { setSelectedId(null); setIsEditMode(false); };

  const deletePlayer = async () => {
    if (!selected) return;
    try {
      await deleteDoc(doc(db, 'players', selected.player.id));
      toast(`${selected.player.name} eliminado`);
      setConfirmingDelete(false);
      closeModal();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `players/${selected.player.id}`);
    }
  };

  const handleUploadPlayerPhoto = async () => {
    setUploadingPhoto(true);
    try {
      const url = await pickAvatarPhoto();
      if (url) setEditForm(prev => ({ ...prev, photoUrl: url }));
    } catch {
      toast('No se pudo abrir el selector de fotos');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const savePlayer = async () => {
    if (!selected || !editForm.name.trim()) return;
    const email = editForm.email.trim().toLowerCase();
    if (email && !/^\S+@\S+\.\S+$/.test(email)) { toast('El email no parece válido'); return; }
    try {
      await updateDoc(doc(db, 'players', selected.player.id), {
        name: editForm.name.trim(),
        email: email || null,
        phone: editForm.phone.trim() || null,
        photoUrl: editForm.photoUrl.trim() || null,
      });
      setIsEditMode(false);
      toast('Cambios guardados');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `players/${selected.player.id}`);
    }
  };

  const statsLink = (p: Player) => (uid ? publicStatsUrl(uid, p.id) : window.location.origin);

  const inviteText = (p: Player) =>
    `¡Hola ${p.name}! Te anoté en mis partidos de Truco 🃏\n` +
    `Mirá tus estadísticas acá: ${statsLink(p)}\n` +
    (p.email ? `Si entrás a ${window.location.origin} con tu Google (${p.email}) vas a ver todos los partidos que jugamos.` : '');

  const handleInviteWA = (p: Player) => {
    const phone = (p.phone || '').replace(/\D/g, '');
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(inviteText(p))}`, '_blank');
  };

  const handleInviteEmail = (p: Player) => {
    window.open(`mailto:${p.email}?subject=${encodeURIComponent('Tus estadísticas de Truco')}&body=${encodeURIComponent(inviteText(p))}`);
  };

  const shareStats = async (s: PlayerStat, p: Player) => {
    const r = await shareOrCopy(playerShareText(s, statsLink(p)), `Estadísticas de ${p.name}`);
    if (r === 'copied') toast('Copiado: pegalo en WhatsApp');
  };

  const toggleSelf = async (p: Player) => {
    await setSelfPlayer(players, p.isSelf ? null : p.id);
    toast(p.isSelf ? 'Ya no estás marcado como este jugador' : `Listo: vos sos ${p.name}`);
  };

  const selfMissing = players.length > 0 && !players.some(p => p.isSelf);

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <header className="flex justify-between items-start gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-pulperia-red font-serif">Jugadores</h1>
          <p className="text-pulperia-ink/70 text-sm mt-1 font-serif italic">Tu mesa de truco. Tocá un jugador para ver su ficha, compartirla o invitarlo.</p>
        </div>
        <button onClick={() => setShowHelp(true)} className="shrink-0 w-9 h-9 rounded-full bg-pulperia-card border border-pulperia-border text-pulperia-ink/60 flex items-center justify-center hover:text-pulperia-ink" aria-label="Cómo compartir">
          <Info size={18} />
        </button>
      </header>

      <form onSubmit={addPlayer} className="card-espanola p-3 flex gap-2">
        <input
          type="text"
          value={newPlayerName}
          onChange={(e) => setNewPlayerName(e.target.value)}
          placeholder="Nombre del nuevo jugador"
          maxLength={30}
          className="flex-1 min-w-0 px-4 py-2.5 bg-pulperia-bg border border-pulperia-border rounded-lg focus:outline-none focus:ring-2 focus:ring-pulperia-red transition-all font-medium text-sm"
        />
        <button
          type="submit"
          disabled={!newPlayerName.trim()}
          className="px-4 py-2.5 bg-pulperia-red text-white rounded-lg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-1.5 text-sm shadow-sm font-sans"
        >
          <Plus size={18} /> <span className="hidden sm:inline">Añadir</span>
        </button>
      </form>

      {selfMissing && (
        <div className="flex items-start gap-3 p-3 rounded-xl border border-pulperia-gold/40 bg-pulperia-gold/10">
          <UserCheck size={18} className="text-pulperia-gold shrink-0 mt-0.5" />
          <p className="text-xs text-pulperia-ink/80 font-sans">
            <strong>Tip:</strong> abrí tu propio jugador y tocá <strong>«Este soy yo»</strong> para ver tus estadísticas personales en la pestaña Stats.
          </p>
        </div>
      )}

      {players.length > 6 && (
        <div className="flex items-center gap-2 px-3 py-2 bg-pulperia-card border border-pulperia-border rounded-xl focus-within:border-pulperia-blue">
          <Search size={14} className="text-pulperia-ink/40" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar jugador..." className="flex-1 bg-transparent text-sm outline-none" />
        </div>
      )}

      {players.length === 0 ? (
        <EmptyState icon="👥" title="Todavía no hay jugadores" desc="Agregá a los de siempre (¡y a vos!) para armar los equipos más rápido." />
      ) : (
        <div className="card-espanola overflow-hidden divide-y divide-pulperia-border">
          {visibleRows.map(({ player: p, stat: s }) => (
            <button key={p.id} onClick={() => openProfile(p.id)} className="w-full flex items-center gap-3 p-3 sm:p-4 hover:bg-pulperia-bg transition-colors text-left">
              <span className="w-5 text-center text-[11px] font-black text-pulperia-ink/30 font-sans">{rankOf.get(p.id) ?? '–'}</span>
              <Avatar name={p.name} photoUrl={p.photoUrl} size={36} className={p.isSelf ? 'border-2 border-pulperia-gold' : ''} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-pulperia-ink truncate flex items-center gap-1.5">
                  {p.name}
                  {p.isSelf && <span className="text-[9px] font-black uppercase tracking-wider bg-pulperia-gold text-white px-1.5 py-0.5 rounded font-sans">Yo</span>}
                  {p.email && <span title="Tiene email: puede ver sus partidos" className="text-pulperia-green"><Link2 size={12} /></span>}
                </p>
                {s.played ? <FormDots form={s.form} size={6} /> : <p className="text-[11px] text-pulperia-ink/40 font-sans">Sin partidos todavía</p>}
              </div>
              <div className="text-right font-sans shrink-0">
                <p className="text-sm font-black text-pulperia-ink tabular-nums">{s.played ? `${s.winRate.toFixed(0)}%` : '—'}</p>
                <p className="text-[10px] font-bold text-pulperia-ink/50 tabular-nums">
                  <span className="text-pulperia-green">{s.won}G</span> · <span className="text-pulperia-red">{s.lost}P</span>
                </p>
              </div>
              <ChevronRight size={16} className="text-pulperia-ink/30 shrink-0" />
            </button>
          ))}
          {visibleRows.length === 0 && (
            <p className="p-6 text-center text-sm text-pulperia-ink/50 italic font-serif">Nadie se llama «{search}».</p>
          )}
        </div>
      )}

      {/* Ficha del jugador */}
      <Modal open={!!selected} onClose={closeModal}>
        {selected && !isEditMode && (
          <div>
            <ModalHeader title="Ficha del jugador" onClose={closeModal} />
            <div className="px-5 pb-5 space-y-4">
              <MyStatsCard stat={selected.stat} photoUrl={selected.player.photoUrl} title={selected.player.isSelf ? 'Vos' : 'Jugador'} />

              <div className="grid grid-cols-2 gap-2 font-sans">
                <button onClick={() => shareStats(selected.stat, selected.player)} className="flex items-center justify-center gap-2 py-2.5 bg-pulperia-red text-white rounded-xl font-bold text-sm hover:opacity-90">
                  <Share2 size={16} /> Compartir ficha
                </button>
                <button
                  onClick={() => toggleSelf(selected.player)}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm border transition-colors ${
                    selected.player.isSelf ? 'bg-pulperia-gold text-white border-pulperia-gold' : 'bg-pulperia-card text-pulperia-ink border-pulperia-border hover:border-pulperia-gold'
                  }`}
                >
                  <UserCheck size={16} /> {selected.player.isSelf ? 'Sos vos ✓' : 'Este soy yo'}
                </button>
              </div>

              {!selected.player.isSelf && (
                <div className="rounded-xl border border-pulperia-border p-3 space-y-2">
                  <p className="text-xs font-bold text-pulperia-ink/60 uppercase tracking-wider font-sans">Invitar a {selected.player.name}</p>
                  {(selected.player.phone || selected.player.email) ? (
                    <div className="flex gap-2 font-sans">
                      {selected.player.phone && (
                        <button onClick={() => handleInviteWA(selected.player)} className="flex-1 py-2.5 bg-pulperia-green/10 text-pulperia-green rounded-lg font-bold text-sm hover:bg-pulperia-green/20 flex items-center justify-center gap-2">
                          <MessageCircle size={16} /> WhatsApp
                        </button>
                      )}
                      {selected.player.email && (
                        <button onClick={() => handleInviteEmail(selected.player)} className="flex-1 py-2.5 bg-pulperia-blue/10 text-pulperia-blue rounded-lg font-bold text-sm hover:bg-pulperia-blue/20 flex items-center justify-center gap-2">
                          <Mail size={16} /> Email
                        </button>
                      )}
                    </div>
                  ) : (
                    <button onClick={openEditMode} className="w-full py-2.5 bg-pulperia-bg border border-dashed border-pulperia-border text-pulperia-ink/70 rounded-lg font-bold text-xs hover:border-pulperia-gold font-sans">
                      + Agregar WhatsApp o email para invitarlo
                    </button>
                  )}
                  <p className="text-[11px] text-pulperia-ink/50 font-sans leading-snug">
                    {selected.player.email
                      ? `Si ${selected.player.name} entra con el Google ${selected.player.email}, va a ver automáticamente los partidos que jugaron juntos.`
                      : 'Con su email de Google, va a poder ver los partidos desde su propia cuenta.'}
                  </p>
                </div>
              )}

              <div className="flex gap-2 font-sans">
                <button onClick={openEditMode} className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-xs hover:border-pulperia-gold">
                  <Edit2 size={14} /> Editar
                </button>
                <button onClick={() => setConfirmingDelete(true)} className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-pulperia-red/10 text-pulperia-red rounded-lg font-bold text-xs hover:bg-pulperia-red/20">
                  <Trash2 size={14} /> Eliminar
                </button>
              </div>
            </div>
          </div>
        )}

        {selected && isEditMode && (
          <div>
            <ModalHeader title="Editar jugador" subtitle="Nombre, foto y contacto para invitarlo." onClose={() => setIsEditMode(false)} />
            <div className="px-5 pb-5 space-y-4 font-sans">
              <div className="flex items-center gap-4">
                <Avatar name={editForm.name || '?'} photoUrl={editForm.photoUrl} size={64} />
                <div className="flex flex-col gap-1.5">
                  <button type="button" onClick={handleUploadPlayerPhoto} disabled={uploadingPhoto} className="flex items-center gap-2 px-3 py-2 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-sm hover:border-pulperia-gold disabled:opacity-50">
                    {uploadingPhoto ? <div className="w-4 h-4 border-2 border-pulperia-ink border-t-transparent rounded-full animate-spin" /> : <Camera size={16} />}
                    {uploadingPhoto ? 'Subiendo...' : editForm.photoUrl ? 'Cambiar foto' : 'Subir foto'}
                  </button>
                  {editForm.photoUrl && (
                    <button type="button" onClick={() => setEditForm(f => ({ ...f, photoUrl: '' }))} className="text-xs text-pulperia-red font-bold text-left">Quitar foto</button>
                  )}
                </div>
              </div>

              {([
                ['Nombre', 'name', 'text', ''],
                ['Email de Google', 'email', 'email', 'ejemplo@gmail.com'],
                ['WhatsApp', 'phone', 'tel', '+54 9 11 2345 6789'],
              ] as const).map(([label, key, type, ph]) => (
                <div key={key}>
                  <label className="block text-xs font-bold text-pulperia-ink/60 uppercase tracking-wider mb-1">{label}</label>
                  <input
                    type={type}
                    value={editForm[key]}
                    placeholder={ph}
                    onChange={(e) => setEditForm({ ...editForm, [key]: e.target.value })}
                    className="w-full px-4 py-2.5 bg-pulperia-bg border border-pulperia-border rounded-lg focus:outline-none focus:ring-2 focus:ring-pulperia-red font-medium text-sm"
                  />
                  {key === 'email' && <p className="text-[11px] text-pulperia-ink/50 mt-1">Con este email, el jugador ve sus partidos al iniciar sesión.</p>}
                </div>
              ))}

              <div className="pt-2 flex gap-3">
                <button onClick={() => setIsEditMode(false)} className="flex-1 py-3 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-sm">Cancelar</button>
                <button onClick={savePlayer} disabled={!editForm.name.trim()} className="flex-1 py-3 bg-pulperia-red text-white rounded-lg font-bold text-sm hover:opacity-90 disabled:opacity-50 shadow-sm">Guardar</button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmar eliminación */}
      <Modal open={confirmingDelete && !!selected} onClose={() => setConfirmingDelete(false)} z="z-[70]">
        <ModalHeader title="Eliminar jugador" icon={<Trash2 size={20} className="text-pulperia-red" />} onClose={() => setConfirmingDelete(false)} />
        <div className="px-5 pb-5">
          <p className="text-pulperia-ink/70 text-sm mb-5 font-serif italic">
            ¿Eliminar a <strong>{selected?.player.name}</strong>? Sus partidos quedan en el historial con su nombre, pero ya no vas a poder elegirlo.
          </p>
          <div className="flex gap-3 font-sans">
            <button onClick={() => setConfirmingDelete(false)} className="flex-1 py-2.5 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-sm">Cancelar</button>
            <button onClick={deletePlayer} className="flex-1 py-2.5 bg-pulperia-red text-white rounded-lg font-bold text-sm hover:opacity-90">Eliminar</button>
          </div>
        </div>
      </Modal>

      {/* Ayuda: cómo compartir */}
      <Modal open={showHelp} onClose={() => setShowHelp(false)}>
        <ModalHeader title="¿Cómo ven tus amigos sus números?" onClose={() => setShowHelp(false)} />
        <div className="px-5 pb-5 space-y-3 text-sm text-pulperia-ink/80 font-sans">
          {[
            ['🔗', 'Con un link (sin cuenta)', 'Abrí la ficha y tocá «Compartir ficha», o en Stats «Compartir ranking». Cualquiera con el link ve las estadísticas, actualizadas en vivo.'],
            ['📧', 'Con su Google', 'Cargale su email de Google. Cuando entre a la app con esa cuenta, ve automáticamente los partidos que jugaron juntos.'],
            ['📺', 'Partido en vivo', 'Durante un partido, el botón de compartir manda un link para seguir el tanteador en tiempo real.'],
            ['🙋', 'Marcate vos', 'Tocá «Este soy yo» en tu jugador para ver tus estadísticas personales.'],
          ].map(([icon, t, d]) => (
            <div key={t} className="flex gap-3">
              <span className="text-xl shrink-0">{icon}</span>
              <div><p className="font-bold text-pulperia-ink">{t}</p><p className="text-xs text-pulperia-ink/60">{d}</p></div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}
