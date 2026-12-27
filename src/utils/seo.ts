import { ClipItem } from '../types';
import { ClipSlugInput, getClipPath } from './clipSlug';
import { shouldShowSeparateOriginalTitle } from './originalTitles';

export const SITE_ORIGIN = 'https://acervoqueer.site';
export const SITE_NAME = 'Acervo Queer';
export const DEFAULT_SEO_TITLE = 'Acervo Queer — Filmes e Séries LGBTQIAPN+ Online';
export const DEFAULT_SEO_DESCRIPTION =
  'Descubra filmes e séries LGBTQIAPN+ selecionados por tema, representatividade e avaliação da comunidade no Acervo Queer. Catálogo atualizado e gratuito.';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.jpg`;

export interface SeoMetaPayload {
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'video.movie' | 'video.tv_show';
  ogImage: string;
  jsonLd: Record<string, unknown> | null;
}

export function buildCanonicalUrl(pathname: string, origin: string = SITE_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = (pathname || '/').split('?')[0].split('#')[0];
  if (!cleanPath || cleanPath === '/') {
    return `${cleanOrigin}/`;
  }
  const normalized = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  return `${cleanOrigin}${normalized.replace(/\/+$/, '')}`;
}

export function truncateSeoDescription(text: string, maxLen = 158): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return DEFAULT_SEO_DESCRIPTION;
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,.;:!?-]+$/, '')}…`;
}

export function isPublicHttpsImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  const clean = url.trim();
  return /^https:\/\/[^\s]+$/i.test(clean) && clean.length <= 600;
}

const STATIC_ROUTE_SEO: Record<
  string,
  { title: string; description: string; robots?: string }
> = {
  '/': {
    title: DEFAULT_SEO_TITLE,
    description: DEFAULT_SEO_DESCRIPTION,
  },
  '/catalogo': {
    title: 'Catálogo de Filmes e Séries LGBTQIAPN+ — Acervo Queer',
    description:
      'Explore todo o catálogo de filmes e séries LGBTQIAPN+ com filtros por gênero, ano, país, duração, tipo de final e representatividade.',
  },
  '/novidades': {
    title: 'Novidades e Lançamentos LGBTQIAPN+ — Acervo Queer',
    description:
      'Confira os filmes e séries LGBTQIAPN+ adicionados recentemente e as próximas estreias reunidas na curadoria do Acervo Queer.',
  },
  '/ranking': {
    title: 'Ranking da Comunidade: Melhores Obras Queer — Acervo Queer',
    description:
      'Veja os filmes e séries LGBTQIAPN+ mais favoritados, mais assistidos e melhor avaliados pela comunidade do Acervo Queer.',
  },
  '/recomendacoes': {
    title: 'Recomendações da Curadoria Queer — Acervo Queer',
    description:
      'Indicações comentadas de cinema e séries LGBTQIAPN+ escolhidas pela curadoria do Acervo Queer para descobrir novas histórias.',
  },
  '/categorias': {
    title: 'Categorias e Temas LGBTQIAPN+ — Acervo Queer',
    description:
      'Navegue por romances sáficos, histórias gay, narrativas trans, dramas, comédias e documentários organizados por tema no Acervo Queer.',
  },
  '/minha-lista': {
    title: 'Minha Lista e Favoritos — Acervo Queer',
    description: 'Acesse seus filmes e séries favoritados, listas personalizadas e títulos salvos para assistir depois.',
    robots: 'noindex, nofollow',
  },
  '/historico': {
    title: 'Histórico e Continuar Assistindo — Acervo Queer',
    description: 'Retome exatamente de onde parou nos filmes e séries que você assistiu no Acervo Queer.',
    robots: 'noindex, nofollow',
  },
  '/notificacoes': {
    title: 'Notificações e Avisos — Acervo Queer',
    description: 'Acompanhe os últimos comunicados, novidades e estreias do Acervo Queer.',
    robots: 'noindex, nofollow',
  },
  '/app': {
    title: 'Baixar App — Acervo Queer no Celular e PC',
    description:
      'Instale o Acervo Queer direto no seu celular Android, iPhone ou computador em tela cheia, com ícone na tela inicial e acesso rápido ao catálogo.',
  },
  '/baixar-app': {
    title: 'Baixar App — Acervo Queer no Celular e PC',
    description:
      'Instale o Acervo Queer direto no seu celular Android, iPhone ou computador em tela cheia, com ícone na tela inicial e acesso rápido ao catálogo.',
  },
  '/privacidade': {
    title: 'Política de Privacidade — Acervo Queer',
    description: 'Saiba como o Acervo Queer protege seus dados, histórico e preferências com transparência e segurança.',
  },
  '/cookies': {
    title: 'Política de Cookies — Acervo Queer',
    description: 'Entenda quais cookies e armazenamentos locais essenciais são usados para o funcionamento do Acervo Queer.',
  },
  '/apoiar': {
    title: 'Apoiar o Acervo Queer — Contribua e Veja os Top Apoiadores',
    description:
      'Ajude a manter o Acervo Queer no ar, com mais estabilidade, curadoria independente e melhorias contínuas. Contribua via Pix e confira o ranking de apoiadores.',
  },
  '/admin': {
    title: 'Painel Administrativo — Acervo Queer',
    description: 'Área restrita de administração e curadoria do Acervo Queer.',
    robots: 'noindex, nofollow',
  },
};

export function buildHomeJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        name: SITE_NAME,
        alternateName: ['Acervo Queer BR', 'Acervo Queer Filmes e Séries'],
        url: `${SITE_ORIGIN}/`,
        inLanguage: 'pt-BR',
        description: DEFAULT_SEO_DESCRIPTION,
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE_ORIGIN}/catalogo?busca={search_term_string}`,
          },
          'query-input': 'required name=search_term_string',
        },
      },
      {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: SITE_NAME,
        url: `${SITE_ORIGIN}/`,
        logo: `${SITE_ORIGIN}/icon-512.png`,
      },
    ],
  };
}

export function buildRouteSeoMeta(pathname: string): SeoMetaPayload {
  const cleanPath = (pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const route = STATIC_ROUTE_SEO[cleanPath] ?? STATIC_ROUTE_SEO['/'];
  const canonicalUrl = buildCanonicalUrl(cleanPath);

  return {
    title: route.title,
    description: route.description,
    canonicalUrl,
    robots: route.robots ?? 'index, follow, max-image-preview:large',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    jsonLd:
      cleanPath === '/'
        ? buildHomeJsonLd()
        : cleanPath === '/catalogo'
        ? {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: route.title,
            description: route.description,
            url: canonicalUrl,
            inLanguage: 'pt-BR',
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
          }
        : null,
  };
}

export function buildClipSeoMeta(clip: ClipItem, allClips?: ClipSlugInput[]): SeoMetaPayload {
  const typeLabel = clip.productionType === 'serie' ? 'Série' : 'Filme';
  const showOrig = shouldShowSeparateOriginalTitle(clip.title, clip.originalTitle);
  const yearSuffix = clip.year ? ` (${clip.year})` : '';
  const rawTitle = `${clip.title}${yearSuffix} — ${typeLabel} | ${SITE_NAME}`;
  const title = rawTitle.length > 72 ? `${clip.title} | ${SITE_NAME}` : rawTitle;

  const descParts = [
    `${typeLabel}${clip.year ? ` de ${clip.year}` : ''}${showOrig ? ` (${clip.originalTitle})` : ''}.`,
    clip.description || `Assista e descubra ${clip.title} na curadoria independente do ${SITE_NAME}.`,
  ];
  const description = truncateSeoDescription(descParts.join(' '));
  const canonicalUrl = buildCanonicalUrl(getClipPath(clip, allClips));
  const ogImage = isPublicHttpsImageUrl(clip.posterUrl) ? clip.posterUrl : DEFAULT_OG_IMAGE;

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': clip.productionType === 'serie' ? 'TVSeries' : 'Movie',
    name: clip.title,
    ...(showOrig && clip.originalTitle ? { alternateName: clip.originalTitle } : {}),
    description: truncateSeoDescription(clip.description || description, 280),
    url: canonicalUrl,
    inLanguage: 'pt-BR',
    image: ogImage,
    ...(clip.year ? { datePublished: clip.year } : {}),
    ...(clip.country ? { countryOfOrigin: { '@type': 'Country', name: clip.country } } : {}),
    ...(clip.representation ? { genre: [clip.representation, 'LGBTQIAPN+'] } : {}),
  };

  return {
    title,
    description,
    canonicalUrl,
    robots: 'index, follow, max-image-preview:large',
    ogType: clip.productionType === 'serie' ? 'video.tv_show' : 'video.movie',
    ogImage,
    jsonLd,
  };
}
