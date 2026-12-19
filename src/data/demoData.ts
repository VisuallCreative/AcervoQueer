import { CategoryItem, SiteSettings } from '../types';

export const HERO_BANNER_IMAGE = '/src/assets/images/hero_cinema_rainbow_1797655959192.jpg';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroClipId: '',
  heroTagline: 'Histórias que nos representam. Momentos que merecem ser lembrados.',
  heroDescription:
    'Uma curadoria independente dedicada a reunir filmes e séries completos com representatividade LGBTQIAPN+.',
  whatsappUrl: 'https://whatsapp.com/channel/0029Vb9e6qsDZ4La0JbPyz3z',
  instagramUrl: '',
  xUrl: '',
  tiktokUrl: '',
};

const BASE_TIME = 1765000000000;

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  {
    id: 'recomendacoes',
    name: 'Recomendações',
    slug: 'recomendacoes',
    description: 'Escolhas especiais da curadoria para assistir do início ao fim.',
    order: 1,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'filmes-lgbtqiapn',
    name: 'Filmes LGBTQIAPN+',
    slug: 'filmes-lgbtqiapn',
    description: 'Longas e curtas-metragens que marcaram o cinema queer contemporâneo e clássico.',
    order: 2,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'series-lgbtqiapn',
    name: 'Séries LGBTQIAPN+',
    slug: 'series-lgbtqiapn',
    description: 'Episódios e arcos memoráveis de séries dramáticas, românticas e de época.',
    order: 3,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'casais-saficos',
    name: 'Casais sáficos',
    slug: 'casais-saficos',
    description: 'Encontros, silêncios e declarações entre mulheres nas telas.',
    order: 4,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'casais-gays',
    name: 'Casais gays',
    slug: 'casais-gays',
    description: 'Relações afetuosas, tensões e viradas emocionantes entre homens.',
    order: 5,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'personagens-bissexuais',
    name: 'Personagens bissexuais',
    slug: 'personagens-bissexuais',
    description: 'Narrativas complexas e autênticas sobre descoberta e pertencimento.',
    order: 6,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'historias-trans',
    name: 'Histórias trans',
    slug: 'historias-trans',
    description: 'Retratos sensíveis de identidade, coragem e transformação.',
    order: 7,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'representatividade',
    name: 'Representatividade',
    slug: 'representatividade',
    description: 'Diálogos e gestos que abrem espaço para existências diversas.',
    order: 8,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'momentos-romanticos',
    name: 'Momentos românticos',
    slug: 'momentos-romanticos',
    description: 'Olhares demorados, primeiros toques e promessas sussurradas.',
    order: 9,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'momentos-emocionantes',
    name: 'Momentos emocionantes',
    slug: 'momentos-emocionantes',
    description: 'Cenas de acolhimento, catarse e despedidas difíceis de esquecer.',
    order: 10,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
  {
    id: 'cenas-iconicas',
    name: 'Cenas icônicas',
    slug: 'cenas-iconicas',
    description: 'Sequências que se tornaram referência visual e emocional no acervo.',
    order: 11,
    createdAtMs: BASE_TIME,
    updatedAtMs: BASE_TIME,
  },
];
