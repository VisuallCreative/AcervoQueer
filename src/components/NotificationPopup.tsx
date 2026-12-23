import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Bell, Megaphone, X } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  buildDeviceNotificationPayload,
  getDeviceNotificationCapabilities,
  isDeviceNotificationsEnabled,
  readLastDeliveredDeviceNotifId,
  saveLastDeliveredDeviceNotifId,
  showOsNotification,
} from '../utils/deviceNotifications';
import {
  getNotificationTargetHref,
  readDismissedPopupIds,
  saveDismissedPopupId,
  selectNextPopupNotification,
  shouldSuppressPopupOnRoute,
} from '../utils/notificationPopup';
import { NOTIFICATION_KIND_LABELS } from '../utils/notificationsFeed';

const SHOW_DELAY_MS = 1200;
const AUTO_HIDE_MS = 10_000;

export function NotificationPopup() {
  const { pathname } = useLocation();
  const { library, visibleNotifications, markNotificationRead } = useLibrary();

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => readDismissedPopupIds());
  const [renderedId, setRenderedId] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);

  const showTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const remainingRef = useRef<number>(AUTO_HIDE_MS);
  const startedAtRef = useRef<number>(0);

  const suppressed = shouldSuppressPopupOnRoute(pathname);

  const candidate = useMemo(() => {
    if (suppressed || sessionFinished) return null;
    return selectNextPopupNotification(
      visibleNotifications,
      library.readNotificationIds,
      dismissedIds
    );
  }, [suppressed, sessionFinished, visibleNotifications, library.readNotificationIds, dismissedIds]);

  const activeItem = useMemo(() => {
    if (!renderedId) return null;
    return visibleNotifications.find((item) => item.id === renderedId) ?? null;
  }, [renderedId, visibleNotifications]);

  const clearTimers = useCallback(() => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const dismissNotification = useCallback(
    (notifId: string, markRead = false) => {
      clearTimers();
      setIsVisible(false);
      setRenderedId(null);
      setSessionFinished(true);
      if (markRead) {
        markNotificationRead(notifId, true);
      }
      setDismissedIds(saveDismissedPopupId(notifId));
    },
    [clearTimers, markNotificationRead]
  );

  // Schedule showing the next eligible pop-up
  useEffect(() => {
    if (suppressed || !candidate) {
      if (suppressed && renderedId) {
        clearTimers();
        setIsVisible(false);
        setRenderedId(null);
      }
      return;
    }
    if (renderedId === candidate.id) return;

    clearTimers();
    showTimerRef.current = window.setTimeout(() => {
      remainingRef.current = AUTO_HIDE_MS;
      setRenderedId(candidate.id);
      setIsPaused(false);
      window.requestAnimationFrame(() => setIsVisible(true));

      const caps = getDeviceNotificationCapabilities();
      if (
        caps.permission === 'granted' &&
        isDeviceNotificationsEnabled() &&
        readLastDeliveredDeviceNotifId() !== candidate.id
      ) {
        saveLastDeliveredDeviceNotifId(candidate.id);
        showOsNotification(buildDeviceNotificationPayload(candidate));
      }
    }, SHOW_DELAY_MS);

    return () => {
      if (showTimerRef.current !== null) {
        window.clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
    };
  }, [candidate, renderedId, suppressed, clearTimers]);

  // Auto-hide countdown (paused on hover or focus)
  useEffect(() => {
    if (!renderedId || !isVisible || isPaused) return;

    startedAtRef.current = Date.now();
    hideTimerRef.current = window.setTimeout(() => {
      dismissNotification(renderedId, false);
    }, Math.max(500, remainingRef.current));

    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [renderedId, isVisible, isPaused, dismissNotification]);

  const handlePause = () => {
    if (!isVisible || isPaused) return;
    const elapsed = Date.now() - startedAtRef.current;
    remainingRef.current = Math.max(1500, remainingRef.current - elapsed);
    setIsPaused(true);
  };

  const handleResume = () => {
    if (!isVisible || !isPaused) return;
    setIsPaused(false);
  };

  useEffect(() => clearTimers, [clearTimers]);

  if (suppressed || !activeItem) return null;

  const isAdminAnnouncement = activeItem.source === 'admin';
  const targetHref = getNotificationTargetHref(activeItem);
  const ctaLabel =
    activeItem.kind === 'release'
      ? 'Ver estreia'
      : activeItem.clipId
        ? 'Abrir título'
        : 'Ver novidade';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Notificação: ${activeItem.title}`}
      data-notification-popup="true"
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocusCapture={handlePause}
      onBlurCapture={handleResume}
      className={`fixed top-[90px] sm:top-[92px] left-3 right-3 sm:left-auto sm:right-6 sm:w-[360px] z-40 [@media(orientation:landscape)_and_(max-height:560px)]:hidden transition-all duration-300 motion-reduce:transition-none ${
        isVisible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 -translate-y-3 pointer-events-none'
      }`}
    >
      <div className="rounded-2xl bg-[#07142c]/95 backdrop-blur-2xl border border-sky-200/20 shadow-[0_24px_60px_-14px_rgba(2,6,23,0.92),0_8px_28px_-12px_rgba(56,189,248,0.3)] overflow-hidden">
        <div className="px-4" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-85 rounded-full" />
        </div>

        <div className="p-3.5 sm:p-4 flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 flex items-center justify-center shrink-0 mt-0.5">
            {isAdminAnnouncement ? (
              <Megaphone className="w-4 h-4 text-[#7dd3fc]" aria-hidden="true" />
            ) : (
              <Bell className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] font-medium text-[#7dd3fc]">
                {NOTIFICATION_KIND_LABELS[activeItem.kind]}
              </p>
              <button
                type="button"
                onClick={() => dismissNotification(activeItem.id, false)}
                aria-label="Fechar notificação"
                className="-mt-1 -mr-1.5 w-7 h-7 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-sm font-semibold text-[#f4f7fb] leading-snug pr-2">
              {activeItem.title}
            </p>
            <p className="text-xs text-[#9db0cb] leading-relaxed line-clamp-2">
              {activeItem.message}
            </p>

            <div className="pt-2 flex items-center gap-3">
              <Link
                to={targetHref}
                onClick={() => dismissNotification(activeItem.id, true)}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl bg-[#f4f7fb] text-[#050811] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap"
              >
                {ctaLabel}
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                to="/notificacoes"
                onClick={() => dismissNotification(activeItem.id, false)}
                className="text-xs font-medium text-[#9db0cb] hover:text-white transition-colors whitespace-nowrap"
              >
                {getDeviceNotificationCapabilities().permission === 'default'
                  ? 'Ativar no celular'
                  : 'Ver todas'}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
