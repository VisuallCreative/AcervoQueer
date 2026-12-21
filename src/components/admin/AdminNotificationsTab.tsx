import { FormEvent, useEffect, useState } from 'react';
import { Bell, Plus, Trash2 } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { useLibrary } from '../../context/LibraryContext';
import {
  createNotification,
  deleteNotification,
  fetchNotifications,
} from '../../services/catalogService';
import { AppNotificationItem, NotificationKind } from '../../types';
import { NOTIFICATION_KIND_LABELS } from '../../utils/notificationsFeed';

export function AdminNotificationsTab() {
  const { clips } = useCatalog();
  const { refreshCommunityData } = useLibrary();
  const [items, setItems] = useState<AppNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [kind, setKind] = useState<NotificationKind>('announcement');
  const [clipId, setClipId] = useState('');
  const [href, setHref] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await fetchNotifications();
      setItems(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    if (title.trim().length < 2 || message.trim().length < 2) {
      setError('Preencha o título e a mensagem do aviso.');
      return;
    }
    setSaving(true);
    try {
      await createNotification({
        title,
        message,
        kind,
        clipId: clipId || undefined,
        href: href || undefined,
      });
      setTitle('');
      setMessage('');
      setClipId('');
      setHref('');
      setFeedback('Comunicado publicado na central de notificações.');
      await load();
      await refreshCommunityData();
    } catch {
      setError('Não foi possível publicar. Confira se as regras do Firestore foram atualizadas.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await deleteNotification(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      await refreshCommunityData();
    } catch {
      setError('Erro ao remover comunicado.');
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="glass-panel rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <Bell className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
          <h2 className="font-serif text-2xl sm:text-3xl text-[#f4f7fb]">
            Publicar comunicado ou aviso
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="notif-title" className="text-xs text-[#9db0cb]">
              Título
            </label>
            <input
              id="notif-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Nova temporada disponível neste fim de semana"
              maxLength={140}
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="notif-kind" className="text-xs text-[#9db0cb]">
              Tipo de aviso
            </label>
            <select
              id="notif-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as NotificationKind)}
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f4f7fb]"
            >
              {(Object.keys(NOTIFICATION_KIND_LABELS) as NotificationKind[]).map((k) => (
                <option key={k} value={k}>
                  {NOTIFICATION_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="notif-message" className="text-xs text-[#9db0cb]">
            Mensagem
          </label>
          <textarea
            id="notif-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            maxLength={600}
            placeholder="Escreva os detalhes da novidade ou comunicado..."
            className="w-full p-3.5 glass-input rounded-xl text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="notif-clip" className="text-xs text-[#9db0cb]">
              Vincular a um título (opcional)
            </label>
            <select
              id="notif-clip"
              value={clipId}
              onChange={(e) => setClipId(e.target.value)}
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f4f7fb]"
            >
              <option value="">Nenhum</option>
              {clips.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="notif-href" className="text-xs text-[#9db0cb]">
              Link interno (opcional, ex.: /novidades)
            </label>
            <input
              id="notif-href"
              type="text"
              value={href}
              onChange={(e) => setHref(e.target.value)}
              placeholder="/novidades"
              maxLength={300}
              className="w-full h-11 px-3.5 glass-input rounded-xl text-sm text-[#f4f7fb] placeholder:text-[#7e92b0]"
            />
          </div>
        </div>

        {error && <p role="alert" className="text-xs text-[#e879a9]">{error}</p>}
        {feedback && <p role="status" className="text-xs text-emerald-300">{feedback}</p>}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#f4f7fb] text-[#050811] text-sm font-semibold hover:bg-white disabled:opacity-60 transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Publicando...' : 'Publicar aviso'}
        </button>
      </form>

      <div className="space-y-3">
        <h3 className="font-serif text-2xl text-[#f4f7fb]">Avisos publicados ({items.length})</h3>
        {loading ? (
          <p className="text-sm text-[#9db0cb]">Carregando...</p>
        ) : items.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-sm text-[#9db0cb]">
            Nenhum comunicado oficial publicado ainda.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="glass-panel rounded-2xl p-4 flex items-start justify-between gap-4"
            >
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] font-medium text-[#7dd3fc]">
                  {NOTIFICATION_KIND_LABELS[item.kind]} · {new Date(item.createdAtMs).toLocaleDateString('pt-BR')}
                </p>
                <p className="text-sm font-semibold text-[#f4f7fb]">{item.title}</p>
                <p className="text-xs text-[#9db0cb]">{item.message}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(item.id)}
                aria-label={`Excluir aviso ${item.title}`}
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#9db0cb] hover:text-rose-200 hover:bg-rose-500/15 shrink-0"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
