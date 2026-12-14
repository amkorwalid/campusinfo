import path from 'node:path';
import { config as chargerEnv } from 'dotenv';
import type { NextConfig } from 'next';

// Une seule .env, à la racine du monorepo. Seules les variables NEXT_PUBLIC_* atteignent le navigateur.
// dotenv et non @next/env : loadEnvConfig garde en cache le premier chargement (celui d'apps/web)
// et ignorerait la racine. Next compile ce fichier en CommonJS (pas d'import.meta) ; les scripts
// tournent depuis apps/web.
chargerEnv({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
