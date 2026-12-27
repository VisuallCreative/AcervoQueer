import { Link } from 'react-router-dom';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { triggerCookieBannerOpen } from '../utils/cookieConsent';
import { NewYearLightsBar, useNewYearEffectsEnabled } from './NewYearThemeOverlay';

export function Footer() {
  const { settings } = useCatalog();
  const [effectsEnabled, toggleEffects] = useNewYearEffectsEnabled();
  const whatsappUrl = settings.whatsappUrl || 'https://whatsapp.com/channel/0029Vb9e6qsDZ4La0JbPyz3z';

  return (
    <footer className="mt-24 px-3 sm:px-6 pb-8">
      <div className="relative max-w-7xl mx-auto glass-panel rounded-3xl overflow-hidden">
        <div className="px-7 sm:px-8" aria-hidden="true">
          <div className="h-[2px] w-full spectrum-rule opacity-85 rounded-full" />
        </div>
        <NewYearLightsBar count={22} />
        <div className="px-6 sm:px-10 lg:px-12 pb-12 sm:pb-14 pt-9 sm:pt-11">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-5">
              <p className="font-serif text-2xl sm:text-3xl font-semibold text-[#f4f7fb] tracking-tight flex items-center gap-2.5">
                <img
                  src="/logo-transparent.png"
                  alt=""
                  width={40}
                  height={40}
                  className="w-10 h-10 object-contain shrink-0"
                />
                <span>Acervo Queer <span aria-hidden="true">🏳️‍🌈</span></span>
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#fde68a]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Feliz 2027 e ótimas sessões!
              </p>
              <p className="mt-3 text-sm text-[#c5d4e8] leading-relaxed max-w-md">
                “Um espaço para celebrar histórias, personagens e a diversidade.”
              </p>
              <p className="mt-4 text-xs text-[#7e92b0] leading-relaxed max-w-md">
                Plataforma independente de curadoria e catalogação por meio de links e incorporações autorizadas, sem hospedagem direta de obras protegidas.
              </p>
            </div>

            <div className="md:col-span-3">
              <h2 className="text-xs font-semibold tracking-wider text-[#f4f7fb] mb-4">
                Explorar
              </h2>
              <ul className="space-y-2.5 text-sm text-[#9db0cb]">
                <li>
                  <Link to="/" className="hover:text-white transition-colors">
                    Página inicial
                  </Link>
                </li>
                <li>
                  <Link to="/catalogo" className="hover:text-white transition-colors">
                    Filmes e séries
                  </Link>
                </li>
                <li>
                  <Link to="/recomendacoes" className="hover:text-white transition-colors">
                    Recomendações da curadoria
                  </Link>
                </li>
                <li>
                  <Link to="/categorias" className="hover:text-white transition-colors">
                    Categorias
                  </Link>
                </li>
                <li>
                  <Link to="/app" className="hover:text-white transition-colors">
                    Baixar app
                  </Link>
                </li>
                <li>
                  <Link to="/apoiar" className="text-[#fde68a] hover:text-white transition-colors font-medium">
                    Apoiar o Acervo
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4">
              <h2 className="text-xs font-semibold tracking-wider text-[#f4f7fb] mb-4">
                Comunidade e canais
              </h2>
              <ul className="space-y-2.5 text-sm text-[#9db0cb]">
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[#38bdf8] hover:text-white transition-colors font-medium"
                  >
                    Canal oficial no WhatsApp
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </a>
                </li>
                {settings.instagramUrl && (
                  <li>
                    <a
                      href={settings.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                    >
                      Instagram
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                )}
                {settings.xUrl && (
                  <li>
                    <a
                      href={settings.xUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                    >
                      X (Twitter)
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                )}
                {settings.tiktokUrl && (
                  <li>
                    <a
                      href={settings.tiktokUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                    >
                      TikTok
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    </a>
                  </li>
                )}
                <li className="pt-2">
                  <Link to="/admin" className="text-xs text-[#7e92b0] hover:text-[#f4f7fb] transition-colors">
                    Acesso administrativo
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-[#7e92b0]">
            <div className="space-y-1">
              <p>© {new Date().getFullYear()} Acervo Queer. Curadoria independente.</p>
              <p>Todos os direitos das obras pertencem aos seus respectivos criadores.</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[#9db0cb]">
              <Link to="/privacidade" className="hover:text-white transition-colors">
                Política de Privacidade
              </Link>
              <Link to="/cookies" className="hover:text-white transition-colors">
                Política de Cookies
              </Link>
              <button
                type="button"
                onClick={triggerCookieBannerOpen}
                className="hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
              >
                Preferências de cookies
              </button>
              <button
                type="button"
                onClick={toggleEffects}
                className="inline-flex items-center gap-1 hover:text-white transition-colors underline decoration-white/20 underline-offset-4"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#fde68a]" aria-hidden="true" />
                {effectsEnabled ? 'Pausar brilhos' : 'Ativar brilhos'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
