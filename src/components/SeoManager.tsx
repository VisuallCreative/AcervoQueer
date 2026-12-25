import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { isReservedSlug, resolveClipBySlugOrId } from '../utils/clipSlug';
import {
  SITE_NAME,
  buildClipSeoMeta,
  buildRouteSeoMeta,
} from '../utils/seo';

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    document.head.appendChild(el);
  }
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function SeoManager() {
  const { pathname } = useLocation();
  const { clips } = useCatalog();

  useEffect(() => {
    const cleanPath = (pathname || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
    const legacyMatch = cleanPath.match(/^\/trecho\/([^/]+)$/);
    const rootSlugMatch = cleanPath.match(/^\/([^/]+)$/);
    const candidateParam = legacyMatch
      ? legacyMatch[1]
      : rootSlugMatch && !isReservedSlug(rootSlugMatch[1])
      ? rootSlugMatch[1]
      : null;
    const clip = candidateParam ? resolveClipBySlugOrId(candidateParam, clips) : undefined;
    const meta = clip ? buildClipSeoMeta(clip, clips) : buildRouteSeoMeta(pathname);

    document.title = meta.title;
    upsertMeta('meta[name="description"]', { name: 'description', content: meta.description });
    upsertMeta('meta[name="robots"]', { name: 'robots', content: meta.robots });
    upsertLink('canonical', meta.canonicalUrl);

    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: meta.ogType });
    upsertMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: SITE_NAME });
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: meta.canonicalUrl });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: meta.title });
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: meta.description,
    });
    upsertMeta('meta[property="og:image"]', { property: 'og:image', content: meta.ogImage });

    upsertMeta('meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: 'summary_large_image',
    });
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: meta.title });
    upsertMeta('meta[name="twitter:description"]', {
      name: 'twitter:description',
      content: meta.description,
    });
    upsertMeta('meta[name="twitter:image"]', { name: 'twitter:image', content: meta.ogImage });

    const scriptId = 'aq-route-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (meta.jsonLd) {
      const script = existingScript ?? document.createElement('script');
      script.id = scriptId;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(meta.jsonLd);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [pathname, clips]);

  return null;
}
