import { Link } from 'react-router-dom';
import { ArrowRight, Bell, Check, CheckCheck, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useLibrary } from '../context/LibraryContext';
import { getNotificationTargetHref } from '../utils/notificationPopup';
import { NOTIFICATION_KIND_LABELS } from '../utils/notificationsFeed';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function NotificationsDrawer({ open, onClose }: NotificationsDrawerProps) {
  const { clips } = useCatalog();
  const {
    library,
    visibleNotifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useLibrary();

  if (!open) return null;

  const readSet = new Set(library.readNotificationIds);
  const preview = visibleNotifications.slice(0, 8);

  return (
    <div
      role="dialog"
      aria-label="Notificações recentes"
      className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[84px] sm:top-auto sm:mt-2 sm:w-96 rounded-2xl bg-[#08152e]/95 backdrop-blur-2xl border border-sky-200/20 shadow-[0_24px_60px_-14px_rgba(2,6,23,0.95)] overflow-hidden z-50"
    >
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#f4f7fb]">Notificações</p>
          {unreadCount > 0 && (
            <span className="text-[11px] font-mono text-[#7dd3fc] tabular-nums">
              · {unreadCount} {unreadCount === 1 ? 'nova' : 'novas'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              title="Marcar todas como lidas"
              aria-label="Marcar todas como lidas"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
            >
              <CheckCheck className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar notificações"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="max-h-[360px] overflow-y-auto divide-y divide-white/[0.06]">
        {preview.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-[#9db0cb]">
            Nenhuma notificação com suas preferências atuais.
          </div>
        ) : (
          preview.map((item) => {
            const isRead = readSet.has(item.id);
            const target = getNotificationTargetHref(item, clips);
            return (
              <div
                key={item.id}
                className={`px-4 py-3 flex items-start gap-3 transition-colors ${
                  isRead ? 'bg-transparent' : 'bg-[#3b82f6]/[0.08]'
                }`}
              >
                <span
                  className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                    isRead ? 'bg-white/15' : 'bg-[#38bdf8]'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <Link
                    to={target}
                    onClick={() => {
                      markNotificationRead(item.id, true);
                      onClose();
                    }}
                    className="block group"
                  >
                    <p className="text-[11px] font-medium text-[#7dd3fc]">
                      {NOTIFICATION_KIND_LABELS[item.kind]}
                    </p>
                    <p className="text-xs font-semibold text-[#f4f7fb] group-hover:text-white leading-snug">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#9db0cb] line-clamp-2 mt-0.5">
                      {item.message}
                    </p>
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => markNotificationRead(item.id, !isRead)}
                  aria-label={isRead ? 'Marcar como não lida' : 'Marcar como lida'}
                  title={isRead ? 'Marcar como não lida' : 'Marcar como lida'}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 shrink-0"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <Link
        to="/notificacoes"
        onClick={onClose}
        className="px-4 py-3 border-t border-white/10 flex items-center justify-between text-xs font-medium text-[#cbd9ec] hover:text-white hover:bg-white/[0.04] transition-colors"
      >
        Ver central e preferências
        <ArrowRight className="w-3.5 h-3.5 text-[#38bdf8]" aria-hidden="true" />
      </Link>
    </div>
  );
}
