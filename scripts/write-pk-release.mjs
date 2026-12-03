import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPOSITORY_URL =
  'https://github.com/mkey1588-glitch/k12math_4carbonHigh';
export const PRODUCTION_URL = 'https://k12math-4carbonhigh.vercel.app/';

/**
 * Builds the PK external deployment provenance marker exclusively for Vercel production builds
 * when VERCEL_GIT_COMMIT_SHA, VERCEL_DEPLOYMENT_ID, and VERCEL_URL are present.
 */
export function buildPkReleaseMarker(env = process.env) {
  const vercelEnv = env.VERCEL_ENV || env.VERCEL_TARGET_ENV || '';
  const sourceCommit = (env.VERCEL_GIT_COMMIT_SHA || '').trim();
  const deploymentId = (env.VERCEL_DEPLOYMENT_ID || '').trim();
  const rawVercelUrl = (env.VERCEL_URL || '').trim();

  if (
    vercelEnv !== 'production' ||
    !sourceCommit ||
    !deploymentId ||
    !rawVercelUrl
  ) {
    return null;
  }

  const normalizedHost = rawVercelUrl
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  if (!normalizedHost) {
    return null;
  }

  return {
    schemaVersion: 1,
    repositoryUrl: REPOSITORY_URL,
    productionUrl: PRODUCTION_URL,
    sourceCommit,
    deploymentId,
    deploymentUrl: `https://${normalizedHost}`,
  };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const thisFilePath = fileURLToPath(import.meta.url);

if (invokedPath === thisFilePath) {
  const distDir = path.resolve(path.dirname(thisFilePath), '..', 'dist');
  const wellKnownDir = path.join(distDir, '.well-known');
  const markerPath = path.join(wellKnownDir, 'pk-release.json');

  const marker = buildPkReleaseMarker(process.env);
  if (marker) {
    fs.mkdirSync(wellKnownDir, { recursive: true });
    fs.writeFileSync(markerPath, JSON.stringify(marker, null, 2) + '\n', 'utf8');
    console.log(
      `[pk-release] Wrote ${markerPath} for commit ${marker.sourceCommit} (${marker.deploymentId})`
    );
  } else if (fs.existsSync(markerPath)) {
    fs.rmSync(markerPath, { force: true });
  }
}
