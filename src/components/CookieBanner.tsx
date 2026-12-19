import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, X } from 'lucide-react';
import {
  CookieConsentChoice,
  OPEN_COOKIE_BANNER_EVENT,
  readCookieConsent,
  saveCookieConsent,
} from '../utils/cookieConsent';

export function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const [currentChoice, setCurrentChoice] = useState<CookieConsentChoice | null>(null);

  useEffect(() => {
    const existing = readCookieConsent();
    if (existing) {
      setCurrentChoice(existing.choice);
      setVisible(false);
    } else {
      setVisible(true);
    }

    const handleOpen = () => {
      const latest = readCookieConsent();
      setCurrentChoice(latest?.choice ?? null);
      setVisible(true);
    };

    window.addEventListener(OPEN_COOKIE_BANNER_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_COOKIE_BANNER_EVENT, handleOpen);
  }, []);

  const handleSelect = (choice: CookieConsentChoice) => {
    const saved = saveCookieConsent(choice);
    setCurrentChoice(saved.choice);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Aviso de cookies e privacidade"
      className="fixed bottom-3 left-3 right-3 sm:bottom-5 sm:left-6 sm:right-6 z-50 pointer-events-none"
    >
      <div className="max-w-3xl mx-auto pointer-events-auto rounded-2xl bg-[#07142c]/95 backdrop-blur-2xl border border-sky-200/20 shadow-[0_26px_70px_-14px_rgba(2,6,23,0.95),0_10px_34px_-12px_rgba(56,189,248,0.28)] overflow-hidden">
        <div className="px-5" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-85 rounded-full" />
        </div>

        <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 relative">
          {currentChoice && (
            <button
              type="button"
              onClick={() => setVisible(false)}
              aria-label="Fechar aviso de cookies"
              className="absolute top-3 right-3 w-7 h-7 rounded-lg flex items-center justify-center text-[#9db0cb] hover:text-white hover:bg-white/10 transition-colors md:hidden"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <div className="flex items-start gap-3 min-w-0 pr-6 md:pr-0">
            <div className="w-9 h-9 rounded-xl bg-[#3b82f6]/18 border border-[#38bdf8]/30 flex items-center justify-center shrink-0 mt-0.5">
              <Cookie className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-semibold text-[#f4f7fb]">
                Sua privacidade no Acervo Queer
              </p>
              <p className="text-xs text-[#9db0cb] leading-relaxed">
                Usamos cookies e armazenamento local essenciais para o login, o histórico{' '}
                <strong className="text-[#cbd9ec]">Continuar assistindo</strong> e os players incorporados. Leia nossa{' '}
                <Link
                  to="/privacidade"
                  className="text-[#7dd3fc] underline underline-offset-2 hover:text-white transition-colors"
                >
                  Política de Privacidade
                </Link>{' '}
                e{' '}
                <Link
                  to="/cookies"
                  className="text-[#7dd3fc] underline underline-offset-2 hover:text-white transition-colors"
                >
                  Política de Cookies
                </Link>
                .
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelect('essential')}
              className={`flex-1 sm:flex-none h-9 px-3.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
                currentChoice === 'essential'
                  ? 'border-[#38bdf8]/60 bg-[#3b82f6]/20 text-white'
                  : 'border-sky-200/20 bg-white/[0.05] text-[#cbd9ec] hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              Apenas essenciais
            </button>
            <button
              type="button"
              onClick={() => handleSelect('all')}
              className="flex-1 sm:flex-none h-9 px-4 text-xs font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_10px_24px_-10px_rgba(56,189,248,0.5)] hover:bg-white transition-all whitespace-nowrap"
            >
              Aceitar todos
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
