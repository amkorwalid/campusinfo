import type { MetadataRoute } from 'next';
import { lireDestinations, URL_SITE } from '@/lib/site-public';

/** Plan du site : accueil, destinations (une page par pays du catalogue) et confidentialité. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const destinations = await lireDestinations();
  return [
    { url: `${URL_SITE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${URL_SITE}/destinations`, changeFrequency: 'weekly', priority: 0.8 },
    ...destinations.map((d) => ({
      url: `${URL_SITE}/destinations/${d.code.toLowerCase()}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    { url: `${URL_SITE}/confidentialite`, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
