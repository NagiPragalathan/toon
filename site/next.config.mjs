import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The landing page sits inside the Toon repository, which has a lockfile of
 * its own, so Next has to be told that this folder is the root of the web
 * project - otherwise it guesses the Electron app's folder.
 */
const here = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: { root: here },
  outputFileTracingRoot: here,
};

export default nextConfig;
