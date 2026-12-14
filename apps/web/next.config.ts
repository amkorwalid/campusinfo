import path from 'node:path';
import { config as chargerEnv } from 'dotenv';
import type { NextConfig } from 'next';

// Une seule .env, à la racine du monorepo. Seules les variables NEXT_PUBLIC_* atteignent le navigateur.
// dotenv et non @next/env : loadEnvConfig garde en cache le premier chargement (celui d'apps/web)
// et ignorerait la racine. Next compile ce fichier en CommonJS (pas d'import.meta) ; les scripts
// tournent depuis apps/web.
chargerEnv({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

// En-têtes de sécurité de toutes les pages. La CSP avec nonce (scripts Next.js) est un durcissement
// ultérieur : elle rend toutes les pages dynamiques (voir docs/SECURITE.md).
const enTetes = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }]
    : []),
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: enTetes }],
};

export default nextConfig;
