import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Check, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { DeviceNotificationToggle } from '../components/DeviceNotificationToggle';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { NotificationKind } from '../types';
import { getNotificationTargetHref } from '../utils/notificationPopup';
import { NOTIFICATION_KIND_LABELS } from '../utils/notificationsFeed';

const ALL_KINDS: NotificationKind[] = [
  'new_title',
  'release',
  'update',
  'announcement',
  'editorial',
];

export function NotificationsPage() {
  const { clips } = useCatalog();
  const {
    library,
    notificationsFeed,
    visibleNotifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    toggleNotificationPref,
  } = useLibrary();

  const [kindFilter, setKindFilter] = useState<'all' | NotificationKind>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread'>('all');
  const [showPrefs, setShowPrefs] = useState(false);

  const readSet = useMemo(
    () => new Set(library.readNotificationIds),
    [library.readNotificationIds]
  );

  const filtered = useMemo(() => {
    const source = kindFilter === 'all' ? visibleNotifications : notificationsFeed;
    return source.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (statusFilter === 'unread' && readSet.has(item.id)) return false;
      return true;
    });
  }, [kindFilter, statusFilter, visibleNotifications, notificationsFeed, readSet]);

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-10 sm:pt-14 pb-12 space-y-7">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2.5">
          <p className="text-xs tracking-[0.14em] text-[#38bdf8]">Avisos e alertas</p>
          <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
            Central de notificações
          </h1>
          <p className="text-sm sm:text-base text-[#9db0cb] max-w-2xl leading-relaxed">
            Acompanhe novos títulos, próximas estreias, novidades do Acervo Queer e comunicados da curadoria. Personalize quais tipos deseja receber.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowPrefs((prev) => !prev)}
            aria-expanded={showPrefs}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-white/[0.06] border border-sky-200/20 text-xs font-medium text-[#dbeafe] hover:bg-white/[0.12] transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
            Preferências
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#f4f7fb] text-[#050811] text-xs font-semibold hover:bg-white transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Marcar todas como lidas
            </button>
          )}
        </div>
      </header>

      <DeviceNotificationToggle />

      {/* Personalized notification preferences */}
      {showPrefs && (
        <section
          aria-label="Preferências de notificações"
          className="glass-panel rounded-2xl p-5 space-y-3.5"
        >
          <div>
            <h2 className="font-serif text-2xl text-[#f4f7fb]">Notificações personalizadas</h2>
            <p className="text-xs text-[#9db0cb] mt-0.5">
              Escolha quais avisos aparecem no seu sino e nesta central.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {ALL_KINDS.map((kind) => {
              const enabled = library.notificationPrefs[kind] !== false;
              return (
                <button
                  key={kind}
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => toggleNotificationPref(kind)}
                  className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border text-left transition-all ${
                    enabled
                      ? 'bg-[#3b82f6]/15 border-[#38bdf8]/40 text-white'
                      : 'bg-white/[0.03] border-white/10 text-[#9db0cb]'
                  }`}
                >
                  <span className="text-xs font-medium">{NOTIFICATION_KIND_LABELS[kind]}</span>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                      enabled ? 'bg-[#38bdf8] justify-end' : 'bg-white/15 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-[#050811] shadow" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#061024]/70 border border-sky-200/15 overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setKindFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
              kindFilter === 'all' ? 'bg-[#f4f7fb] text-[#050811]' : 'text-[#9db0cb] hover:text-white'
            }`}
          >
            Todas
          </button>
          {ALL_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => setKindFilter(kind)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
                kindFilter === kind ? 'bg-[#f4f7fb] text-[#050811]' : 'text-[#9db0cb] hover:text-white'
              }`}
            >
              {NOTIFICATION_KIND_LABELS[kind]}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#061024]/70 border border-sky-200/15">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
              statusFilter === 'all' ? 'bg-[#3b82f6] text-white' : 'text-[#9db0cb] hover:text-white'
            }`}
          >
            Tudo
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('unread')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors tabular-nums ${
              statusFilter === 'unread' ? 'bg-[#3b82f6] text-white' : 'text-[#9db0cb] hover:text-white'
            }`}
          >
            Não lidas ({unreadCount})
          </button>
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="glass-panel rounded-3xl py-12 px-6 text-center space-y-2.5">
          <Bell className="w-8 h-8 text-[#38bdf8]/80 mx-auto" aria-hidden="true" />
          <h2 className="font-serif text-3xl text-[#f4f7fb]">Tudo em dia por aqui</h2>
          <p className="text-sm text-[#9db0cb]">
            Nenhuma notificação encontrada para os filtros selecionados.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const isRead = readSet.has(item.id);
            const target = getNotificationTargetHref(item, clips);
            return (
              <div
                key={item.id}
                className={`glass-panel rounded-2xl p-4 sm:p-5 flex items-start gap-4 border transition-colors ${
                  isRead ? 'border-white/10' : 'border-[#38bdf8]/40 bg-[#3b82f6]/[0.07]'
                }`}
              >
                <span
                  className={`mt-2 w-2.5 h-2.5 rounded-full shrink-0 ${
                    isRead ? 'bg-white/15' : 'bg-[#38bdf8]'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-[#7dd3fc] tabular-nums">
                    <span>{NOTIFICATION_KIND_LABELS[item.kind]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(item.createdAtMs).toLocaleDateString('pt-BR')}</span>
                    {item.source === 'admin' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-200">Oficial</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-[#f4f7fb] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#cbd9ec] leading-relaxed">{item.message}</p>
                  <div className="pt-1 flex flex-wrap items-center gap-4">
                    <Link
                      to={target}
                      onClick={() => markNotificationRead(item.id, true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38bdf8] hover:text-white transition-colors"
                    >
                      Abrir conteúdo
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id, !isRead)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#9db0cb] hover:text-white transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      {isRead ? 'Marcar como não lida' : 'Marcar como lida'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
