import { useState } from 'react';
import { Link } from 'react-router-dom';
import { updateProfile } from 'firebase/auth';
import { useAuthState, notifyUserUpdated } from '../hooks/useAuthState';
import { logOut, linkWithGoogle, auth } from '../firebase';
import { useTheme } from '../hooks/useTheme';
import { usePhotoUpload } from '../hooks/usePhotoUpload';
import { useTrucoData } from '../hooks/useTrucoData';
import { setSelfPlayer } from '../utils/players';
import { publicStatsUrl, shareOrCopy } from '../utils/stats';
import { Avatar, Modal, ModalHeader, toast } from '../components/ui/common';
import { LogOut, Palette, Link as LinkIcon, Camera, Pencil, Check, X, Share2, Copy, ExternalLink, UserCheck, AlertCircle } from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuthState();
  const { minimal, toggle } = useTheme();
  const { uploadPhoto, uploading, error: photoError } = usePhotoUpload();
  const { players, selfPlayer, linkedPlayerId, uid } = useTrucoData();

  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState(user?.displayName || '');
  const [savingName, setSavingName] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handleSaveName = async () => {
    if (!newName.trim() || !auth.currentUser) return;
    setSavingName(true);
    try {
      await updateProfile(auth.currentUser, { displayName: newName.trim() });
      await auth.currentUser.reload();
      notifyUserUpdated();
      setEditingName(false);
      toast('Nombre actualizado');
    } catch (e) {
      console.error(e);
      toast('No se pudo guardar el nombre');
    } finally {
      setSavingName(false);
    }
  };

  const handleLink = async () => {
    setLinkError(null);
    const err = await linkWithGoogle();
    if (err) setLinkError(err);
    else if (auth.currentUser && !auth.currentUser.isAnonymous) {
      notifyUserUpdated();
      toast('¡Cuenta vinculada! Tus datos ya están a salvo');
    }
  };

  const link = uid ? publicStatsUrl(uid) : '';
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(link); toast('Link copiado'); } catch { toast('No se pudo copiar'); }
  };
  const shareLink = async () => {
    const r = await shareOrCopy(`🃏 Mirá las estadísticas de nuestros partidos de Truco:\n${link}`, 'Estadísticas de Truco');
    if (r === 'copied') toast('Link copiado');
  };

  const isGuest = !!user?.isAnonymous;
  const displayName = isGuest ? 'Invitado' : user?.displayName || 'Sin nombre';

  return (
    <div className="space-y-5 animate-in fade-in duration-500">
      <header>
        <h1 className="text-3xl font-bold tracking-tight text-pulperia-red font-serif">Perfil</h1>
        <p className="text-pulperia-ink/70 text-sm mt-1 font-serif italic">Tu cuenta, cómo compartir y preferencias.</p>
      </header>

      {/* Perfil */}
      <div className="card-espanola p-5 flex items-center gap-4">
        <div className="relative shrink-0">
          <Avatar name={displayName} photoUrl={user?.photoURL} size={76} className="border-2 border-pulperia-gold" />
          {!isGuest && (
            <button
              onClick={uploadPhoto}
              disabled={uploading}
              className="absolute bottom-0 right-0 w-7 h-7 bg-pulperia-red text-white rounded-full flex items-center justify-center border-2 border-pulperia-card shadow-md hover:opacity-90 disabled:opacity-60"
              title="Cambiar foto"
            >
              {uploading ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Camera size={13} />}
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0">
          {editingName ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleSaveName(); if (e.key === 'Escape') setEditingName(false); }}
                className="flex-1 min-w-0 px-3 py-1.5 bg-pulperia-bg border border-pulperia-border rounded-lg text-pulperia-ink font-bold text-base focus:outline-none focus:ring-2 focus:ring-pulperia-red font-serif"
                maxLength={30}
              />
              <button onClick={handleSaveName} disabled={savingName} className="w-8 h-8 bg-pulperia-red text-white rounded-full flex items-center justify-center shrink-0" aria-label="Guardar">
                {savingName ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check size={14} />}
              </button>
              <button onClick={() => { setEditingName(false); setNewName(user?.displayName || ''); }} className="w-8 h-8 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-full flex items-center justify-center shrink-0" aria-label="Cancelar">
                <X size={14} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="min-w-0">
                <h2 className="text-xl font-bold text-pulperia-ink font-serif truncate">{displayName}</h2>
                <p className="text-pulperia-ink/60 text-sm truncate font-sans">{isGuest ? 'Cuenta temporal en este dispositivo' : user?.email}</p>
              </div>
              {!isGuest && (
                <button onClick={() => { setEditingName(true); setNewName(user?.displayName || ''); }} className="shrink-0 w-7 h-7 bg-pulperia-bg border border-pulperia-border text-pulperia-ink/50 rounded-full flex items-center justify-center hover:text-pulperia-ink" title="Editar nombre">
                  <Pencil size={13} />
                </button>
              )}
            </div>
          )}
          {photoError && <p className="text-xs text-pulperia-red mt-1">{photoError}</p>}
        </div>
      </div>

      {/* Invitado: vincular */}
      {isGuest && (
        <div className="card-espanola p-4 border-pulperia-red/30">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-pulperia-red/10 flex items-center justify-center text-pulperia-red shrink-0"><LinkIcon size={20} /></div>
            <div className="flex-1">
              <p className="font-bold text-pulperia-ink">Guardá tu progreso con Google</p>
              <p className="text-xs text-pulperia-ink/60 font-sans">Como invitado, si cerrás sesión o cambiás de celu perdés todo. Vinculá tu cuenta y conservás jugadores y partidos.</p>
              <button onClick={handleLink} className="mt-3 px-4 py-2 bg-pulperia-red text-white rounded-lg font-bold text-sm hover:opacity-90 font-sans">Vincular con Google</button>
              {linkError && <p className="text-xs text-pulperia-red mt-2 flex gap-1.5 font-sans"><AlertCircle size={14} className="shrink-0" /> {linkError}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Quién soy */}
      <div className="card-espanola p-4 space-y-3">
        <div className="flex items-center gap-2">
          <UserCheck size={18} className="text-pulperia-gold" />
          <p className="font-bold text-pulperia-ink">Tu jugador</p>
        </div>
        <p className="text-xs text-pulperia-ink/60 font-sans">Elegí cuál de tus jugadores sos vos para ver tus estadísticas personales y que te resalten en el ranking.</p>
        {players.length === 0 ? (
          <Link to="/players" className="inline-block text-sm font-bold text-pulperia-red font-sans">Crear jugadores ▸</Link>
        ) : (
          <select
            value={selfPlayer?.id || ''}
            onChange={async e => { await setSelfPlayer(players, e.target.value || null); toast(e.target.value ? 'Listo' : 'Quitado'); }}
            className="w-full px-3 py-2.5 bg-pulperia-bg border border-pulperia-border rounded-xl text-sm font-bold text-pulperia-ink focus:outline-none focus:border-pulperia-gold font-sans"
          >
            <option value="">— Ninguno —</option>
            {players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        )}
        {linkedPlayerId && (
          <p className="text-xs text-pulperia-green font-bold font-sans">✓ Otro usuario te agregó a su mesa con tu email: sus partidos con vos aparecen en tu historial y estadísticas.</p>
        )}
      </div>

      {/* Compartir */}
      <div className="card-espanola p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Share2 size={18} className="text-pulperia-blue" />
          <p className="font-bold text-pulperia-ink">Compartir estadísticas</p>
        </div>
        <p className="text-xs text-pulperia-ink/60 font-sans">Un link de solo lectura con el ranking, medallas y gráficos de tu mesa. No hace falta cuenta para verlo y se actualiza solo.</p>
        <div className="flex items-center gap-2 px-3 py-2 bg-pulperia-bg border border-pulperia-border rounded-xl">
          <span className="flex-1 min-w-0 truncate text-xs font-mono text-pulperia-ink/70">{link}</span>
          <button onClick={copyLink} className="shrink-0 text-pulperia-ink/60 hover:text-pulperia-ink" aria-label="Copiar"><Copy size={16} /></button>
        </div>
        <div className="flex gap-2 font-sans">
          <button onClick={shareLink} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-pulperia-red text-white rounded-xl font-bold text-sm hover:opacity-90"><Share2 size={16} /> Compartir</button>
          <a href={link} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 px-4 py-2.5 bg-pulperia-card border border-pulperia-border text-pulperia-ink rounded-xl font-bold text-sm hover:bg-pulperia-bg"><ExternalLink size={16} /> Ver</a>
        </div>
      </div>

      {/* Preferencias */}
      <div className="card-espanola p-2">
        <button onClick={toggle} className="w-full p-3 flex items-center justify-between hover:bg-pulperia-bg rounded-xl transition-colors text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-pulperia-bg flex items-center justify-center text-pulperia-ink/70"><Palette size={20} /></div>
            <div>
              <p className="font-medium text-pulperia-ink">Modo minimalista</p>
              <p className="text-xs text-pulperia-ink/60 font-sans">{minimal ? 'Diseño limpio activo' : 'Cambiar al diseño limpio y moderno'}</p>
            </div>
          </div>
          <div role="switch" aria-checked={minimal} className={`w-11 h-6 rounded-full flex items-center transition-colors px-0.5 ${minimal ? 'bg-pulperia-blue' : 'bg-pulperia-border'}`}>
            <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${minimal ? 'translate-x-5' : 'translate-x-0'}`} />
          </div>
        </button>
      </div>

      <button
        onClick={() => (isGuest ? setConfirmLogout(true) : logOut())}
        className="w-full py-3 bg-pulperia-red/10 text-pulperia-red rounded-xl font-bold text-sm hover:bg-pulperia-red/20 transition-colors flex items-center justify-center gap-2 font-sans"
      >
        <LogOut size={18} /> Cerrar sesión
      </button>

      <Modal open={confirmLogout} onClose={() => setConfirmLogout(false)}>
        <ModalHeader title="¿Cerrar sesión de invitado?" icon={<AlertCircle size={20} className="text-pulperia-red" />} onClose={() => setConfirmLogout(false)} />
        <div className="px-5 pb-5">
          <p className="text-sm text-pulperia-ink/70 mb-5 font-serif italic">Vas a perder <strong>todos</strong> tus jugadores y partidos. Si querés conservarlos, primero vinculá tu cuenta con Google.</p>
          <div className="flex gap-3 font-sans">
            <button onClick={() => { setConfirmLogout(false); handleLink(); }} className="flex-1 py-2.5 bg-pulperia-red text-white rounded-lg font-bold text-sm">Vincular</button>
            <button onClick={() => { setConfirmLogout(false); logOut(); }} className="flex-1 py-2.5 bg-pulperia-bg border border-pulperia-border text-pulperia-ink rounded-lg font-bold text-sm">Salir igual</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
