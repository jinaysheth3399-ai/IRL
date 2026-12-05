import type { Metadata } from 'next';
import { site, siteUrl } from '@/lib/site';

/**
 * Open Graph for one page. Next.js replaces the layout's openGraph object
 * wholesale when a page sets its own, so a page that only passed a title and
 * an image used to lose the site name, locale and type, and no page had an
 * og:url. Every page that sets openGraph goes through this.
 *
 *   openGraph: pageOpenGraph('/trips/kashmir/', { title, description, images: [d.photo] })
 */
export function pageOpenGraph(
  path: string,
  og: { title?: string; description?: string; images?: string[] } = {},
): NonNullable<Metadata['openGraph']> {
  return {
    type: 'website',
    siteName: site.fullName,
    locale: 'en_IN',
    url: `${siteUrl}${path}`,
    images: og.images?.length ? og.images : ['/photos/hero.jpg'],
    ...(og.title ? { title: og.title } : {}),
    ...(og.description ? { description: og.description } : {}),
  };
}
