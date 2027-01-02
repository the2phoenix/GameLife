// Verifies that /.well-known/assetlinks.json is served directly as application/json
// (not rewritten to index.html by the SPA fallback).
//
// Usage:
//   npm run check:assetlinks
//   node scripts/check-assetlinks.mjs https://gamelife.thephoenixoff.workers.dev --strict

const DEFAULT_ORIGIN = 'https://gamelife.thephoenixoff.workers.dev';
const EXPECTED_PACKAGE = 'dev.arnesh.gamelife';
const EXPECTED_RELATION = 'delegate_permission/common.handle_all_urls';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const originArg = args.find((a) => !a.startsWith('--')) ?? DEFAULT_ORIGIN;
const url = `${originArg.replace(/\/+$/, '')}/.well-known/assetlinks.json`;

async function main() {
  console.log(`Checking ${url} ...`);
  const res = await fetch(url, { redirect: 'follow' });

  if (!res.ok) {
    throw new Error(`Expected HTTP 200, got HTTP ${res.status} ${res.statusText}`);
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(
      `Expected Content-Type containing application/json, got "${contentType || '(missing)'}"`,
    );
  }

  const body = await res.text();
  if (/^\s*<!doctype\s+html/i.test(body) || /^\s*<html/i.test(body)) {
    throw new Error('Response is HTML (SPA fallback rewrote assetlinks.json to index.html).');
  }

  let data;
  try {
    data = JSON.parse(body);
  } catch (err) {
    throw new Error(`Response body is not valid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Expected a non-empty JSON array.');
  }

  const entry = data.find(
    (item) =>
      item &&
      Array.isArray(item.relation) &&
      item.relation.includes(EXPECTED_RELATION) &&
      item.target?.namespace === 'android_app' &&
      item.target?.package_name === EXPECTED_PACKAGE,
  );

  if (!entry) {
    throw new Error(`No entry found for package "${EXPECTED_PACKAGE}" with relation "${EXPECTED_RELATION}".`);
  }

  const fingerprints = Array.isArray(entry.target.sha256_cert_fingerprints)
    ? entry.target.sha256_cert_fingerprints
    : [];
  const hasPlaceholder = fingerprints.some((fp) => typeof fp === 'string' && fp.includes('REPLACE_WITH'));
  const sha256Pattern = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/i;
  const validReal = fingerprints.filter((fp) => typeof fp === 'string' && sha256Pattern.test(fp));

  console.log(`PASS: HTTP ${res.status}, Content-Type "${contentType}", valid Digital Asset Links JSON.`);
  if (hasPlaceholder || validReal.length === 0) {
    const msg =
      'NOTE: sha256_cert_fingerprints still has the placeholder. Replace it with your keytool SHA-256 fingerprint before installing the final APK.';
    if (strict) {
      throw new Error(msg);
    }
    console.warn(msg);
  } else {
    console.log(`PASS: ${validReal.length} valid SHA-256 fingerprint(s) configured.`);
  }
}

main().catch((err) => {
  console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
