import { describe, expect, it } from 'vitest';

const srcFiles = import.meta.glob<string>(['./**/*.{ts,tsx,css}', '!./**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const publicFiles = import.meta.glob<string>(['../public/**/*.{html,json}', '../public/_headers'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

const rootFiles = import.meta.glob<string>(
  [
    '../index.html',
    '../vite.config.ts',
    '../../../capacitor.config.ts',
    '../../../android/app/src/main/res/values/strings.xml',
  ],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
);

function findFile(map: Record<string, string>, suffix: string): string {
  const entry = Object.entries(map).find(([key]) => key.endsWith(suffix));
  if (!entry) {
    throw new Error(`Expected fixture file ending with "${suffix}"`);
  }
  return entry[1];
}

function stripAllowedIdentifiers(text: string): string {
  return text
    .replace(/\bGamelifeDB\b/g, '')
    .replace(/\bGamelifeExport\b/g, '')
    .replace(/dev\.arnesh\.gamelife/g, '')
    .replace(/gamelife\.thephoenixoff\.workers\.dev/g, '')
    .replace(/gamelife-sync/g, '')
    .replace(/gamelife-mobile-csp/g, '')
    .replace(/gamelife-export-/g, '')
    .replace(/gamelife-events-/g, '')
    .replace(/gamelife:[a-z-]+/g, '')
    .replace(/"app"\s*:\s*"gamelife"/g, '')
    .replace(/'gamelife'/g, '');
}

describe('Vyuha display-name rename', () => {
  it('leaves no user-visible "Gamelife" in src, public, index.html, manifest config, or Android strings', () => {
    const offenders: string[] = [];

    for (const [path, content] of Object.entries(srcFiles)) {
      if (/gamelife/i.test(stripAllowedIdentifiers(content))) {
        offenders.push(path);
      }
    }

    for (const [path, content] of Object.entries(publicFiles)) {
      if (/gamelife/i.test(stripAllowedIdentifiers(content))) {
        offenders.push(path);
      }
    }

    const indexHtml = findFile(rootFiles, 'index.html');
    const viteConfig = findFile(rootFiles, 'vite.config.ts');
    const capConfig = findFile(rootFiles, 'capacitor.config.ts');
    const stringsXml = findFile(rootFiles, 'strings.xml');

    expect(offenders).toEqual([]);
    expect(indexHtml).not.toMatch(/gamelife/i);
    expect(indexHtml).toContain('<title>Vyuha</title>');
    expect(indexHtml).toContain('content="Vyuha"');
    expect(viteConfig).toContain("name: 'Vyuha'");
    expect(viteConfig).toContain("short_name: 'Vyuha'");
    expect(capConfig).toContain("appName: 'Vyuha'");
    expect(stringsXml).toContain('<string name="app_name">Vyuha</string>');
    expect(stringsXml).toContain('<string name="title_activity_main">Vyuha</string>');
  });

  it('preserves all technical identifiers that must not change', () => {
    const dbFile = findFile(srcFiles, '/data/db.ts');
    const prefsFile = findFile(srcFiles, '/data/prefs.ts');
    const syncFile = findFile(srcFiles, '/data/SyncProvider.tsx');
    const authProvider = findFile(srcFiles, '/features/auth/AuthProvider.tsx');
    const todayPage = findFile(srcFiles, '/features/today/index.tsx');
    const exportImport = findFile(srcFiles, '/data/exportImport.ts');
    const platformFile = findFile(srcFiles, '/platform.ts');
    const capConfig = findFile(rootFiles, 'capacitor.config.ts');
    const stringsXml = findFile(rootFiles, 'strings.xml');
    const headersFile = findFile(publicFiles, '_headers');

    // Android package id & deep link
    expect(capConfig).toContain("appId: 'dev.arnesh.gamelife'");
    expect(stringsXml).toContain('<string name="package_name">dev.arnesh.gamelife</string>');
    expect(stringsXml).toContain('<string name="custom_url_scheme">dev.arnesh.gamelife</string>');
    expect(platformFile).toContain("export const NATIVE_APP_ID = 'dev.arnesh.gamelife';");
    expect(platformFile).toContain('auth-callback');

    // IndexedDB, storage keys, Web Lock, export schema, Supabase project host
    expect(dbFile).toContain("super('gamelife');");
    expect(prefsFile).toContain("'gamelife:pref-sound'");
    expect(prefsFile).toContain("'gamelife:pref-vibration'");
    expect(syncFile).toContain("'gamelife-sync'");
    expect(authProvider).toContain("'gamelife:demo-mode'");
    expect(todayPage).toContain("'gamelife:tour-done'");
    expect(todayPage).toContain("'gamelife:ios-install-dismissed'");
    expect(exportImport).toContain("app: 'gamelife'");
    expect(headersFile).toContain('qgjntnbtjfepqtfurxql.supabase.co');
  });
});
