import { useEffect } from 'react';

interface SeoHeadProps {
  title: string;
  description: string;
  path?: string;
  canonicalUrl?: string;
  image?: string;
  ogType?: 'website' | 'article';
  structuredData?: Record<string, unknown>;
}

function upsertMeta(selector: string, attrName: 'name' | 'property', attrValue: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attrName, attrValue);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

export function SeoHead({
  title,
  description,
  path,
  canonicalUrl,
  image,
  ogType = 'website',
  structuredData,
}: SeoHeadProps) {
  useEffect(() => {
    document.title = title;

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const isPreviewOrigin =
      origin.includes('ais-dev-') || origin.includes('ais-pre-');
    const resolvedCanonical =
      canonicalUrl && canonicalUrl.startsWith('http') && (!origin || isPreviewOrigin)
        ? canonicalUrl
        : origin
          ? `${origin}${path ?? window.location.pathname}`
          : canonicalUrl || '';

    const resolvedImage = (() => {
      const candidate = (image || '').trim();
      if (!candidate || candidate.startsWith('data:')) {
        return origin ? `${origin}/apple-touch-icon.png` : '/apple-touch-icon.png';
      }
      if (candidate.startsWith('https://') || candidate.startsWith('http://')) {
        return candidate;
      }
      if (candidate.startsWith('/') && origin) {
        return `${origin}${candidate}`;
      }
      return candidate;
    })();

    upsertMeta('meta[name="description"]', 'name', 'description', description);
    upsertMeta('meta[property="og:title"]', 'property', 'og:title', title);
    upsertMeta(
      'meta[property="og:description"]',
      'property',
      'og:description',
      description,
    );
    upsertMeta('meta[property="og:type"]', 'property', 'og:type', ogType);
    if (resolvedCanonical) {
      upsertMeta('meta[property="og:url"]', 'property', 'og:url', resolvedCanonical);
    }
    if (resolvedImage) {
      upsertMeta('meta[property="og:image"]', 'property', 'og:image', resolvedImage);
      upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', resolvedImage);
    }

    upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    upsertMeta(
      'meta[name="twitter:description"]',
      'name',
      'twitter:description',
      description,
    );

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (resolvedCanonical) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.setAttribute('rel', 'canonical');
        document.head.appendChild(canonical);
      }
      canonical.setAttribute('href', resolvedCanonical);
    }

    const scriptId = 'dynamic-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) {
      existingScript.remove();
    }

    if (structuredData) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(structuredData);
      document.head.appendChild(script);
    }
  }, [title, description, path, canonicalUrl, image, ogType, structuredData]);

  return null;
}
