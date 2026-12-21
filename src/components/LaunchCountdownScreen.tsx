import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Clock, Lock, LogOut, Sparkles } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import {
  CountdownParts,
  formatLaunchSchedule,
  padTwo,
} from '../utils/launchCountdown';

interface LaunchCountdownScreenProps {
  parts: CountdownParts;
  onExitPreview?: () => void;
  onPreviewCutscene?: () => void;
}

export function LaunchCountdownScreen({
  parts,
  onExitPreview,
  onPreviewCutscene,
}: LaunchCountdownScreenProps) {
  const { settings, user, isAdmin, signInWithGoogle, signOutUser } = useCatalog();
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const whatsappUrl =
    settings.whatsappUrl || 'https://whatsapp.com/channel/0029Vb9e6qsDZ4La0JbPyz3z';

  const units =
    parts.days > 0
      ? [
          { label: parts.days === 1 ? 'Dia' : 'Dias', value: padTwo(parts.days) },
          { label: 'Horas', value: padTwo(parts.hours) },
          { label: 'Minutos', value: padTwo(parts.minutes) },
          { label: 'Segundos', value: padTwo(parts.seconds) },
        ]
      : [
          { label: 'Horas', value: padTwo(parts.hours) },
          { label: 'Minutos', value: padTwo(parts.minutes) },
          { label: 'Segundos', value: padTwo(parts.seconds) },
        ];

  const handleAdminSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Não foi possível entrar agora. Tente novamente em instantes.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen ambient-backdrop text-[#f4f7fb] flex flex-col items-center justify-center px-4 py-10 sm:py-16 relative overflow-hidden">
      {/* Subtle decorative glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[540px] h-[540px] rounded-full bg-sky-500/15 blur-[110px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 right-1/4 w-[420px] h-[420px] rounded-full bg-violet-500/12 blur-[110px]"
      />

      {isAdmin && onExitPreview && (
        <button
          type="button"
          onClick={onExitPreview}
          className="mb-5 relative z-10 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.08] border border-sky-200/25 text-xs font-medium text-[#e0f2fe] hover:bg-white/[0.14] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Voltar para a prévia do site
        </button>
      )}

      <main className="relative z-10 w-full max-w-2xl glass-panel rounded-3xl overflow-hidden shadow-[0_32px_80px_-20px_rgba(2,6,23,0.92)]">
        <div className="px-6 sm:px-8" aria-hidden="true">
          <div className="h-[2.5px] w-full spectrum-rule opacity-95 rounded-full" />
        </div>

        <div className="px-6 sm:px-10 py-10 sm:py-14 text-center space-y-8">
          {/* Brand */}
          <div className="space-y-3">
            <p className="font-serif text-2xl sm:text-3xl font-semibold text-[#f4f7fb] tracking-tight">
              <span className="text-[#38bdf8] mr-1.5" aria-hidden="true">
                𖤐
              </span>
              Acervo Queer <span aria-hidden="true">🏳️‍🌈</span>
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] font-medium text-[#f4f7fb] leading-[1.08] tracking-tight">
              Estamos preparando tudo para a estreia
            </h1>
            <p className="text-sm sm:text-base text-[#b8c9e0] leading-relaxed max-w-lg mx-auto">
              Um espaço para celebrar histórias, personagens e a diversidade.
              O catálogo abre automaticamente em:
            </p>
          </div>

          {/* Launch timestamp */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.06] border border-sky-200/20 text-xs sm:text-sm font-medium text-[#dbeafe]">
            <Clock className="w-4 h-4 text-[#38bdf8] shrink-0" aria-hidden="true" />
            <span>{formatLaunchSchedule()}</span>
          </div>

          {/* Live countdown digits */}
          <div
            role="timer"
            aria-live="off"
            aria-label={`Faltam ${parts.days} dias, ${parts.hours} horas, ${parts.minutes} minutos e ${parts.seconds} segundos para a abertura`}
            className={`grid gap-3 sm:gap-4 max-w-lg mx-auto ${
              units.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {units.map((unit) => (
              <div
                key={unit.label}
                className="rounded-2xl bg-[#071329]/80 border border-sky-200/20 py-4 sm:py-6 px-2 sm:px-3 shadow-[inset_0_1px_0_rgba(224,242,254,0.14)]"
              >
                <p className="font-mono text-3xl sm:text-5xl font-semibold text-[#f4f7fb] tabular-nums tracking-tight leading-none">
                  {unit.value}
                </p>
                <p className="mt-2 text-[11px] sm:text-xs font-medium tracking-[0.1em] uppercase text-[#7dd3fc]">
                  {unit.label}
                </p>
              </div>
            ))}
          </div>

          {/* Call to action */}
          <div className="space-y-4 pt-1">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#f4f7fb] text-[#050811] text-sm font-semibold shadow-lg hover:bg-white transition-all active:scale-[0.98]"
            >
              Entrar no canal do WhatsApp
              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[#9db0cb]">
              {settings.instagramUrl && (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Instagram
                </a>
              )}
              {settings.xUrl && (
                <a
                  href={settings.xUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  X (Twitter)
                </a>
              )}
              {settings.tiktokUrl && (
                <a
                  href={settings.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  TikTok
                </a>
              )}
            </div>
          </div>

          {/* Discrete footer / Admin access */}
          <div className="pt-6 border-t border-white/10 space-y-2.5 text-xs text-[#7e92b0]">
            {authError && (
              <p role="alert" className="text-rose-300 text-xs">
                {authError}
              </p>
            )}

            {user && !isAdmin && (
              <div className="flex flex-wrap items-center justify-center gap-2 text-[#cbd9ec]">
                <span>Conectado como {user.email}. Abertura liberada às 13h00.</span>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center gap-1 text-[#7dd3fc] hover:text-white underline underline-offset-2"
                >
                  <LogOut className="w-3 h-3" aria-hidden="true" />
                  Sair
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              {isAdmin && onPreviewCutscene && (
                <button
                  type="button"
                  onClick={onPreviewCutscene}
                  className="inline-flex items-center gap-1.5 text-[#7dd3fc] hover:text-white transition-colors"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Ver abertura
                </button>
              )}
              <Link to="/privacidade" className="hover:text-[#cbd9ec] transition-colors">
                Privacidade
              </Link>
              <Link to="/cookies" className="hover:text-[#cbd9ec] transition-colors">
                Cookies
              </Link>
              {!user && (
                <button
                  type="button"
                  onClick={handleAdminSignIn}
                  disabled={signingIn}
                  className="inline-flex items-center gap-1.5 hover:text-[#cbd9ec] transition-colors disabled:opacity-60"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  {signingIn ? 'Abrindo login...' : 'Acesso administrativo'}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
