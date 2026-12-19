import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Shield } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';

export function PrivacyPolicyPage() {
  const { settings } = useCatalog();
  const whatsappUrl = settings.whatsappUrl || 'https://whatsapp.com/channel/0029Vb9e6qsDZ4La0JbPyz3z';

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
              <Shield className="w-4 h-4" aria-hidden="true" />
              Privacidade e proteção de dados (LGPD)
            </div>
            <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#f4f7fb] leading-tight">
              Política de Privacidade
            </h1>
            <p className="text-xs text-[#9db0cb]">
              Última atualização: 19 de dezembro de 2026 · Domínio: acervoqueer.site
            </p>
          </header>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">1. Sobre o Acervo Queer</h2>
            <p>
              O <strong className="text-white">Acervo Queer</strong> é uma plataforma independente de curadoria e catalogação de filmes e séries com representatividade LGBTQIAPN+. Esta política explica, de forma direta e transparente, quais informações podem ser tratadas quando você navega pelo site, em conformidade com a Lei Geral de Proteção de Dados Pessoais (LGPD — Lei nº 13.709/2018).
            </p>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">2. Quais dados coletamos</h2>
            <ul className="space-y-2.5 list-disc pl-5 marker:text-[#38bdf8]">
              <li>
                <strong className="text-white">Navegação sem conta:</strong> você pode explorar o catálogo normalmente sem se identificar. Seu histórico de “Continuar assistindo” e sua escolha de cookies ficam salvos apenas no armazenamento local do seu próprio navegador.
              </li>
              <li>
                <strong className="text-white">Login opcional com Google:</strong> se você escolher clicar em “Entrar”, recebemos apenas as informações básicas do seu perfil Google (nome de exibição, endereço de e-mail e foto de perfil) por meio da autenticação do Firebase, usadas exclusivamente para identificar sua conta e sincronizar seu histórico entre dispositivos.
              </li>
              <li>
                <strong className="text-white">Histórico de reprodução:</strong> guardamos o identificador do filme ou série aberto, o minuto em que você parou (quando informado) e a data da última atualização, para que você possa retomar de onde parou.
              </li>
            </ul>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">3. Como usamos suas informações</h2>
            <p>
              Seus dados são utilizados apenas para: (a) manter sua sessão ativa quando você entra com a conta Google; (b) salvar e sincronizar sua lista de “Continuar assistindo”; (c) lembrar suas preferências de cookies; e (d) restringir o acesso ao painel administrativo aos responsáveis autorizados.
            </p>
            <p>
              O Acervo Queer <strong className="text-white">não vende, não aluga e não comercializa</strong> seus dados pessoais com terceiros.
            </p>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">4. Serviços e reprodutores de terceiros</h2>
            <p>
              O Acervo Queer atua como curadoria e incorpora links públicos e autorizados hospedados por serviços externos, como <strong className="text-white">Google Drive</strong>, <strong className="text-white">YouTube</strong>, <strong className="text-white">Vimeo</strong> e sites de terceiros, além de usar a infraestrutura do <strong className="text-white">Google Firebase</strong> para autenticação e armazenamento de catálogo.
            </p>
            <p>
              Ao reproduzir um vídeo incorporado ou abrir um link externo, esses serviços podem coletar dados técnicos (como endereço IP, idioma e tipo de navegador) e aplicar suas próprias políticas de privacidade e cookies.
            </p>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">5. Armazenamento e segurança</h2>
            <p>
              O histórico de visitantes conectados fica protegido por regras de acesso individual no Cloud Firestore: cada conta lê e altera apenas os próprios registros. O histórico salvo sem login permanece exclusivamente no seu dispositivo e pode ser apagado a qualquer momento.
            </p>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">6. Seus direitos (LGPD)</h2>
            <p>
              Você pode exercer seus direitos de acesso, correção, encerramento de sessão e exclusão de dados a qualquer momento:
            </p>
            <ul className="space-y-2 list-disc pl-5 marker:text-[#38bdf8]">
              <li>Remover itens individuais ou clicar em <strong className="text-white">“Limpar histórico”</strong> na página inicial para apagar seu “Continuar assistindo”.</li>
              <li>Sair da sua conta Google pelo menu do usuário no topo do site.</li>
              <li>
                Gerenciar suas preferências na nossa{' '}
                <Link
                  to="/cookies"
                  className="text-[#7dd3fc] underline underline-offset-4 hover:text-white transition-colors"
                >
                  Política de Cookies
                </Link>
                .
              </li>
              <li>Limpar os dados do site diretamente nas configurações do seu navegador.</li>
            </ul>
          </section>

          <section className="space-y-3 text-sm sm:text-base text-[#cddbed] leading-relaxed">
            <h2 className="font-serif text-2xl text-[#f4f7fb]">7. Atualizações e contato</h2>
            <p>
              Esta política pode ser atualizada periodicamente para refletir melhorias na plataforma. A data da última revisão estará sempre indicada no topo desta página.
            </p>
            <p>
              Para acompanhar avisos ou entrar em contato com a curadoria, acesse nosso{' '}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#38bdf8] hover:text-white transition-colors underline underline-offset-4"
              >
                canal oficial no WhatsApp
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
