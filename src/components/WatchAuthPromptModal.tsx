import { useEffect, useState } from 'react';
import { LogIn, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { formatAuthErrorMessage } from '../utils/authErrors';

interface WatchAuthPromptModalProps {
  clipId: string;
  clipTitle: string;
  productionType: 'filme' | 'serie';
}

export function WatchAuthPromptModal({
  clipId,
  clipTitle,
  productionType,
}: WatchAuthPromptModalProps) {
  const { authReady, authRedirectError, user, signInWithGoogle } = useCatalog();
  const [dismissedClipId, setDismissedClipId] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isOpen = authReady && !user && dismissedClipId !== clipId;

  useEffect(() => {
    setAuthError(null);
    setSigningIn(false);
  }, [clipId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDismissedClipId(clipId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, clipId]);

  if (!isOpen) return null;

  const handleDismiss = () => {
    setAuthError(null);
    setDismissedClipId(clipId);
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      setAuthError(formatAuthErrorMessage(err, host));
    } finally {
      setSigningIn(false);
    }
  };

  const typeLabel = productionType === 'serie' ? 'essa série' : 'esse filme';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#020617]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-auth-prompt-title"
      onClick={handleDismiss}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto overflow-x-hidden glass-panel rounded-3xl shadow-[0_32px_80px_-16px_rgba(2,6,23,0.95)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-7" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-90 rounded-full" />
        </div>

        <div className="p-6 sm:p-8 text-center relative">
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Continuar sem conta"
            className="absolute top-4 right-4 w-8 h-8 rounded-xl flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          <img
            src="/logo-transparent.png"
            alt=""
            width={52}
            height={52}
            className="w-12 h-12 sm:w-14 sm:h-14 object-contain mx-auto mb-3"
            aria-hidden="true"
          />

          <h2
            id="watch-auth-prompt-title"
            className="font-serif text-2xl sm:text-3xl font-medium text-[#f4f7fb] leading-snug"
          >
            Antes de dar play
          </h2>

          <p className="mt-2.5 text-sm text-[#9db0cb] leading-relaxed">
            Crie sua conta gratuita ou entre com o Google para salvar onde parou em{' '}
            <strong className="text-[#e2ebf7] font-medium">{clipTitle}</strong>, favoritar e guardar suas listas em qualquer aparelho.
          </p>

          {(authError || authRedirectError) && (
            <p role="alert" className="mt-4 text-xs text-[#e879a9] leading-relaxed">
              {authError || authRedirectError}
            </p>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={handleSignIn}
              className="w-full h-12 px-5 inline-flex items-center justify-center gap-2.5 text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_12px_28px_-10px_rgba(56,189,248,0.5)] hover:bg-white disabled:opacity-60 transition-all"
            >
              <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
              {signingIn ? 'Abrindo login...' : 'Criar conta ou entrar com Google'}
            </button>

            <button
              type="button"
              onClick={handleDismiss}
              className="w-full h-11 px-5 inline-flex items-center justify-center text-sm font-medium text-[#cbd9ec] bg-white/[0.05] hover:bg-white/[0.1] hover:text-white border border-white/12 rounded-xl transition-colors"
            >
              Assistir sem conta
            </button>
          </div>

          <p className="mt-4 text-[11px] text-[#7e92b0] leading-relaxed">
            Não é obrigatório — você pode ver {typeLabel} agora mesmo de graça.
          </p>
        </div>
      </div>
    </div>
  );
}
