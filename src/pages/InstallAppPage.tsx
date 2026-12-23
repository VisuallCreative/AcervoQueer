import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MonitorSmartphone,
  RefreshCw,
  Share,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { detectInstallPlatform, getSafeApkUrl } from '../utils/pwaInstall';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallAppPage() {
  const [platform, setPlatform] = useState(() => detectInstallPlatform());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installNotice, setInstallNotice] = useState<string | null>(null);
  const apkUrl = getSafeApkUrl();

  useEffect(() => {
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setPlatform('installed');
      setInstallNotice('Aplicativo instalado! Procure o ícone do Acervo Queer na sua tela inicial.');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    setInstallNotice(null);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallNotice('Instalando o Acervo Queer na sua tela inicial...');
        setDeferredPrompt(null);
      } else {
        setInstallNotice('Instalação cancelada. Você pode instalar quando quiser por aqui.');
      }
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 pt-10 sm:pt-16 pb-16 space-y-10">
      {/* Hero */}
      <section className="glass-panel rounded-3xl overflow-hidden">
        <div className="px-6 sm:px-8" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-85 rounded-full" />
        </div>
        <div className="p-6 sm:p-10 flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8 text-center sm:text-left">
          <img
            src="/icon-192.png"
            alt="Ícone do app Acervo Queer"
            width={96}
            height={96}
            className="w-24 h-24 rounded-[22px] border border-sky-200/20 shadow-[0_18px_40px_-14px_rgba(56,189,248,0.45)] shrink-0"
          />

          <div className="min-w-0 flex-1 space-y-3">
            <p className="text-xs tracking-[0.14em] text-[#38bdf8]">Aplicativo Acervo Queer</p>
            <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
              Instale no seu celular ou computador
            </h1>
            <p className="text-sm sm:text-base text-[#9db0cb] leading-relaxed max-w-xl">
              Tenha o catálogo em tela cheia direto na tela inicial, com abertura rápida e atualizações automáticas sem ocupar espaço extra.
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              {platform === 'installed' ? (
                <div className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-sm font-medium text-emerald-200">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Você já está usando o app instalado
                </div>
              ) : deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  disabled={installing}
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#f4f7fb] text-[#050811] text-sm font-semibold hover:bg-white disabled:opacity-60 transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  {installing ? 'Abrindo instalador...' : 'Instalar aplicativo agora'}
                </button>
              ) : (
                <a
                  href="#como-instalar"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white/[0.08] border border-sky-200/20 text-sm font-medium text-[#dbeafe] hover:bg-white/[0.14] transition-colors"
                >
                  <Smartphone className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
                  Seguir passo a passo abaixo
                </a>
              )}

              {apkUrl && (
                <a
                  href={apkUrl}
                  download
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#3b82f6] text-white text-sm font-semibold hover:bg-[#2563eb] transition-colors"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Baixar APK (Android)
                </a>
              )}
            </div>

            {installNotice && (
              <p role="status" className="text-xs text-[#7dd3fc] pt-1">
                {installNotice}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Benefícios */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Vantagens do aplicativo">
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <MonitorSmartphone className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
          <h2 className="font-serif text-xl text-[#f4f7fb]">Tela cheia</h2>
          <p className="text-xs text-[#9db0cb] leading-relaxed">
            Abre sem barra de endereço do navegador, com visual de app nativo no Android, iPhone e PC.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <Sparkles className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
          <h2 className="font-serif text-xl text-[#f4f7fb]">Acesso rápido</h2>
          <p className="text-xs text-[#9db0cb] leading-relaxed">
            Ícone do Acervo Queer direto na tela inicial com atalhos para Catálogo, Novidades e Minha lista.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5 space-y-2">
          <RefreshCw className="w-5 h-5 text-[#38bdf8]" aria-hidden="true" />
          <h2 className="font-serif text-xl text-[#f4f7fb]">Sempre atualizado</h2>
          <p className="text-xs text-[#9db0cb] leading-relaxed">
            Novos filmes, séries e melhorias chegam automaticamente — você não precisa baixar versão nova toda semana.
          </p>
        </div>
      </section>

      {/* Passo a passo por aparelho */}
      <section
        id="como-instalar"
        className="grid grid-cols-1 md:grid-cols-2 gap-4 scroll-mt-24"
        aria-label="Como instalar em cada aparelho"
      >
        <div
          className={`glass-panel rounded-2xl p-6 space-y-3 border ${
            platform === 'android' ? 'border-[#38bdf8]/45' : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
            <h2 className="font-serif text-2xl text-[#f4f7fb]">Android (Chrome / Edge)</h2>
          </div>
          <ol className="space-y-2 text-sm text-[#cbd9ec] list-decimal list-inside leading-relaxed">
            <li>Abra <span className="text-white font-medium">acervoqueer.site</span> no Chrome.</li>
            <li>Toque no menu de <span className="text-white font-medium">três pontos</span> no canto superior direito.</li>
            <li>Escolha <span className="text-white font-medium">Instalar aplicativo</span> ou <span className="text-white font-medium">Adicionar à tela inicial</span>.</li>
            <li>Confirme e pronto: o app já aparece entre seus aplicativos.</li>
          </ol>
        </div>

        <div
          className={`glass-panel rounded-2xl p-6 space-y-3 border ${
            platform === 'ios' ? 'border-[#38bdf8]/45' : 'border-white/10'
          }`}
        >
          <div className="flex items-center gap-2">
            <Share className="w-4 h-4 text-[#38bdf8]" aria-hidden="true" />
            <h2 className="font-serif text-2xl text-[#f4f7fb]">iPhone / iPad (Safari)</h2>
          </div>
          <ol className="space-y-2 text-sm text-[#cbd9ec] list-decimal list-inside leading-relaxed">
            <li>Abra <span className="text-white font-medium">acervoqueer.site</span> no Safari.</li>
            <li>Toque no botão <span className="text-white font-medium">Compartilhar</span> (quadrado com seta para cima).</li>
            <li>Role e toque em <span className="text-white font-medium">Adicionar à Tela de Início</span>.</li>
            <li>Toque em <span className="text-white font-medium">Adicionar</span> para finalizar.</li>
          </ol>
        </div>
      </section>
    </div>
  );
}
