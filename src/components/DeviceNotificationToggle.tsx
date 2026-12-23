import { useState } from 'react';
import { BellRing, CheckCircle2, Smartphone } from 'lucide-react';
import {
  getDeviceNotificationCapabilities,
  isDeviceNotificationsEnabled,
  requestDeviceNotificationPermission,
  setDeviceNotificationsEnabled,
  showOsNotification,
} from '../utils/deviceNotifications';

export function DeviceNotificationToggle() {
  const [caps, setCaps] = useState(() => getDeviceNotificationCapabilities());
  const [enabled, setEnabled] = useState(() => isDeviceNotificationsEnabled());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'info' | 'error'; text: string } | null>(
    null
  );

  const handleEnable = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const nextPermission = await requestDeviceNotificationPermission();
      const refreshed = getDeviceNotificationCapabilities();
      setCaps({ ...refreshed, permission: nextPermission });

      if (nextPermission === 'granted') {
        setDeviceNotificationsEnabled(true);
        setEnabled(true);
        const shown = await showOsNotification({
          title: 'Acervo Queer ativado',
          body: 'Os novos avisos do catálogo também vão aparecer nas notificações deste aparelho.',
          tag: 'aq-device-enabled',
          url: '/notificacoes',
        });
        setFeedback({
          type: 'ok',
          text: shown
            ? 'Notificações ativadas! Enviamos um aviso de teste para este aparelho.'
            : 'Permissão concedida! Os avisos aparecerão nas notificações deste navegador.',
        });
      } else if (nextPermission === 'denied') {
        setDeviceNotificationsEnabled(false);
        setEnabled(false);
        setFeedback({
          type: 'error',
          text: 'As notificações estão bloqueadas no navegador. Libere nas configurações do site (cadeado na barra de endereço) para ativar.',
        });
      } else {
        setFeedback({
          type: 'info',
          text: 'Permissão não confirmada. Você pode tentar novamente quando quiser.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = () => {
    setDeviceNotificationsEnabled(false);
    setEnabled(false);
    setFeedback({
      type: 'info',
      text: 'Alertas no aparelho pausados. Os avisos continuam normalmente aqui na central.',
    });
  };

  const isActive = caps.permission === 'granted' && enabled;

  return (
    <section
      aria-label="Notificações no celular e navegador"
      className="glass-panel rounded-2xl p-4 sm:p-5 border border-sky-200/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/35 flex items-center justify-center shrink-0 mt-0.5">
          {isActive ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-300" aria-hidden="true" />
          ) : (
            <Smartphone className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-semibold text-[#f4f7fb]">
            Notificações no celular / aparelho
          </p>
          {caps.needsHomeScreenInstall ? (
            <p className="text-xs text-[#9db0cb] leading-relaxed">
              No iPhone/iPad, toque em <strong className="text-[#dbeafe]">Compartilhar → Adicionar à Tela de Início</strong> e abra o Acervo Queer pelo ícone criado para ativar as notificações do aparelho.
            </p>
          ) : !caps.supported ? (
            <p className="text-xs text-[#9db0cb] leading-relaxed">
              Este navegador não oferece suporte a notificações do sistema. Os avisos continuam aparecendo normalmente no sino e na central do site.
            </p>
          ) : isActive ? (
            <p className="text-xs text-[#9db0cb] leading-relaxed">
              Ativado neste aparelho. Avisos oficiais e novos títulos disparam na barra de notificações quando o site estiver aberto ou em segundo plano.
            </p>
          ) : (
            <p className="text-xs text-[#9db0cb] leading-relaxed">
              Receba avisos de novos filmes, séries e comunicados direto na barra de notificações do seu celular ou computador.
            </p>
          )}
          {feedback && (
            <p
              role="status"
              className={`text-xs pt-0.5 ${
                feedback.type === 'ok'
                  ? 'text-emerald-300'
                  : feedback.type === 'error'
                    ? 'text-[#e879a9]'
                    : 'text-[#7dd3fc]'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isActive ? (
          <button
            type="button"
            onClick={handleDisable}
            className="h-10 px-4 rounded-xl bg-white/[0.06] border border-sky-200/20 text-xs font-medium text-[#dbeafe] hover:bg-white/[0.12] transition-colors whitespace-nowrap"
          >
            Pausar no aparelho
          </button>
        ) : (
          <button
            type="button"
            onClick={handleEnable}
            disabled={busy || !caps.supported || caps.needsHomeScreenInstall}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#f4f7fb] text-[#050811] text-xs font-semibold hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
            {busy ? 'Ativando...' : 'Ativar no celular'}
          </button>
        )}
      </div>
    </section>
  );
}
