import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Cookie, RotateCcw } from 'lucide-react';
import {
  clearCookieConsent,
  CookieConsentChoice,
  readCookieConsent,
  saveCookieConsent,
} from '../utils/cookieConsent';

export function CookiesPolicyPage() {
  const [choice, setChoice] = useState<CookieConsentChoice | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setChoice(readCookieConsent()?.choice ?? null);
  }, []);

  const handleSave = (next: CookieConsentChoice) => {
    const saved = saveCookieConsent(next);
    setChoice(saved.choice);
    setFeedback(
      next === 'all'
        ? 'Preferência salva: todos os cookies e recursos de reprodução foram autorizados.'
        : 'Preferência salva: apenas cookies e armazenamento local essenciais.'
    );
  };

  const handleReset = () => {
    clearCookieConsent();
    setChoice(null);
    setFeedback('Sua preferência foi redefinida. O aviso aparecerá novamente na próxima visita.');
  };

  return (
    <article className="px-3 sm:px-6 pt-8 sm:pt-12 max-w-4xl mx-auto">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm text-[#9db0cb] hover:text-white transition-colors mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Voltar ao início
      </Link>

      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-7 sm:px-8" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-85 rounded-full" />
        </div>

        <div className="p-6 sm:p-10 lg:p-12 space-y-8">
          <header className="space-y-3 border-b border-white/10 pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#7dd3fc]">
              <Cookie className="w-4 h-4" aria-hidden="true" />
              Transparência e controle
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
              Política de Cookies
            </h1>
            <p className="text-xs text-[#9db0cb]">
              Última atualização: 19 de dezembro de 2026 · Domínio: acervoqueer.site
            </p>
          </header>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">1. O que são cookies e armazenamento local</h2>
            <p>
              Cookies e recursos equivalentes (como o <code className="font-mono text-xs text-[#7dd3fc] bg-white/[0.06] px-1.5 py-0.5 rounded">localStorage</code>) são pequenos registros guardados no seu navegador para lembrar informações úteis entre visitas, como sua sessão, suas escolhas de privacidade e onde você parou em um filme ou série.
            </p>
          </section>

          <section className="space-y-4 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">2. Tipos utilizados no Acervo Queer</h2>

            <div className="space-y-3">
              <div className="rounded-2xl bg-white/[0.04] border border-sky-200/15 p-4 sm:p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#f4f7fb]">
                    Essenciais e de funcionamento
                  </h3>
                  <span className="text-[11px] font-medium text-[#7dd3fc]">Sempre ativos</span>
                </div>
                <p className="text-xs sm:text-sm text-[#9db0cb] leading-relaxed">
                  Necessários para o funcionamento básico do site: manter sua sessão Google conectada (via Firebase), lembrar sua escolha no aviso de cookies e guardar seu histórico “Continuar assistindo” no aparelho.
                </p>
              </div>

              <div className="rounded-2xl bg-white/[0.04] border border-sky-200/15 p-4 sm:p-5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#f4f7fb]">
                    Reprodutores e serviços de terceiros
                  </h3>
                  <span className="text-[11px] font-medium text-[#cbd9ec]">Opcional</span>
                </div>
                <p className="text-xs sm:text-sm text-[#9db0cb] leading-relaxed">
                  Ao assistir a um filme ou série incorporado por reprodutores externos (como YouTube, Vimeo ou servidores de vídeo autorizados), esses provedores podem definir os próprios cookies técnicos para reprodução, controle de qualidade e proteção contra abuso. Não utilizamos cookies próprios de publicidade invasiva.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-4 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">3. Gerenciar suas preferências</h2>
            <p>
              Você pode alterar ou redefinir sua escolha de cookies a qualquer momento abaixo:
            </p>

            <div className="rounded-2xl bg-[#061024]/75 border border-sky-200/20 p-5 space-y-4">
              <p className="text-xs sm:text-sm text-[#cbd9ec]">
                Status atual:{' '}
                <strong className="text-white">
                  {choice === 'all'
                    ? 'Todos os cookies aceitos'
                    : choice === 'essential'
                      ? 'Apenas essenciais'
                      : 'Ainda não definido'}
                </strong>
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleSave('essential')}
                  className={`inline-flex items-center gap-1.5 h-10 px-4 text-xs sm:text-sm font-medium rounded-xl border transition-colors ${
                    choice === 'essential'
                      ? 'border-[#38bdf8]/65 bg-[#3b82f6]/25 text-white'
                      : 'border-sky-200/20 bg-white/[0.05] text-[#cbd9ec] hover:text-white hover:bg-white/[0.1]'
                  }`}
                >
                  {choice === 'essential' && <Check className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />}
                  Apenas essenciais
                </button>
                <button
                  type="button"
                  onClick={() => handleSave('all')}
                  className="inline-flex items-center gap-1.5 h-10 px-5 text-xs sm:text-sm font-semibold text-[#050811] bg-[#f4f7fb] rounded-xl shadow-[0_10px_24px_-10px_rgba(56,189,248,0.5)] hover:bg-white transition-all"
                >
                  {choice === 'all' && <Check className="w-4 h-4" aria-hidden="true" />}
                  Aceitar todos
                </button>
                {choice && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium text-[#9db0cb] hover:text-white rounded-xl hover:bg-white/[0.06] transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Redefinir
                  </button>
                )}
              </div>

              {feedback && (
                <p role="status" className="text-xs text-emerald-300">
                  {feedback}
                </p>
              )}
            </div>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">4. Controle pelo navegador</h2>
            <p>
              Também é possível bloquear ou apagar cookies diretamente nas configurações de privacidade do seu navegador (Chrome, Safari, Firefox, Edge ou similares). Lembre-se de que bloquear cookies essenciais pode impedir o login ou a preservação do seu histórico local.
            </p>
            <p>
              Para mais detalhes sobre como cuidamos dos seus dados, consulte nossa{' '}
              <Link
                to="/privacidade"
                className="text-[#7dd3fc] underline underline-offset-4 hover:text-white transition-colors"
              >
                Política de Privacidade
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
