import type { MetadataRoute } from 'next';
import { URL_SITE } from '@/lib/site-public';

/** Les espaces connectés ne sont pas indexés. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [
        '/etudiant',
        '/conseiller',
        '/admin',
        '/compte',
        '/notifications',
        '/activation',
        '/reinitialisation',
      ],
    },
    sitemap: `${URL_SITE}/sitemap.xml`,
  };
}
