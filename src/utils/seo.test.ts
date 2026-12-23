import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ClipItem } from '../types';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_SEO_TITLE,
  SITE_ORIGIN,
  buildCanonicalUrl,
  buildClipSeoMeta,
  buildRouteSeoMeta,
  isPublicHttpsImageUrl,
  truncateSeoDescription,
} from './seo';

const SAMPLE_CLIP: ClipItem = {
  id: 'clip-close-123',
  title: 'Close',
  originalTitle: 'Close',
  productionType: 'filme',
  seasonEpisode: '',
  videoUrl: 'https://drive.google.com/file/d/abc/view',
  videoSource: 'gdrive',
  driveFileId: 'abc',
  posterUrl: 'https://image.tmdb.org/t/p/w500/example.jpg',
  description:
    'A intensa amizade entre dois garotos de treze anos é abalada quando entram no ensino médio e enfrentam pressões sociais.',
  characters: 'Léo, Rémi',
  categoryIds: ['drama'],
  representation: 'Gay',
  year: '2022',
  duration: '01h44',
  curatorNote: '',
  country: 'Bélgica',
  embeddable: true,
  isFeatured: false,
  isDemo: false,
  authorId: 'u1',
  createdAtMs: 0,
  updatedAtMs: 0,
};

describe('seo helpers', () => {
  it('normalizes canonical URLs cleanly without query or trailing slash duplicates', () => {
    assert.equal(buildCanonicalUrl('/'), `${SITE_ORIGIN}/`);
    assert.equal(buildCanonicalUrl('/catalogo?busca=gay#topo'), `${SITE_ORIGIN}/catalogo`);
    assert.equal(buildCanonicalUrl('/ranking/'), `${SITE_ORIGIN}/ranking`);
  });

  it('truncates long descriptions cleanly without breaking words', () => {
    const longText = 'História comovente sobre pertencimento e amor queer '.repeat(8);
    const result = truncateSeoDescription(longText, 120);
    assert.ok(result.length <= 120);
    assert.ok(result.endsWith('…'));
  });

  it('keeps public pages indexable and admin/private routes noindex', () => {
    const home = buildRouteSeoMeta('/');
    assert.equal(home.title, DEFAULT_SEO_TITLE);
    assert.ok(home.robots.includes('index, follow'));
    assert.ok(home.jsonLd && '@graph' in home.jsonLd);

    const admin = buildRouteSeoMeta('/admin');
    assert.equal(admin.robots, 'noindex, nofollow');

    const lib = buildRouteSeoMeta('/minha-lista');
    assert.equal(lib.robots, 'noindex, nofollow');
  });

  it('builds Movie and TVSeries metadata with safe OG images and alternate names', () => {
    const movie = buildClipSeoMeta(SAMPLE_CLIP);
    assert.equal(movie.ogType, 'video.movie');
    assert.equal(movie.ogImage, SAMPLE_CLIP.posterUrl);
    assert.equal(movie.jsonLd?.['@type'], 'Movie');
    assert.equal(movie.canonicalUrl, `${SITE_ORIGIN}/trecho/clip-close-123`);
    assert.equal('alternateName' in (movie.jsonLd || {}), false);

    const series = buildClipSeoMeta({
      ...SAMPLE_CLIP,
      id: 'clip-series-1',
      title: 'Tenho Que Morrer Todas as Noites',
      originalTitle: 'Tengo que morir todas las noches',
      productionType: 'serie',
      posterUrl: 'data:image/webp;base64,AAAA',
    });
    assert.equal(series.ogType, 'video.tv_show');
    assert.equal(series.ogImage, DEFAULT_OG_IMAGE);
    assert.equal(series.jsonLd?.['@type'], 'TVSeries');
    assert.equal(series.jsonLd?.alternateName, 'Tengo que morir todas las noches');
    assert.equal(isPublicHttpsImageUrl('data:image/webp;base64,AAAA'), false);
  });
});
