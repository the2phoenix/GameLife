// Cross-platform (Windows-first) debug APK build & verification script for Gamelife Capacitor.
// Usage: npm run android:build

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const isWin = process.platform === 'win32';
const repoRoot = resolve(import.meta.dirname, '..');
const webDistDir = join(repoRoot, 'apps', 'web', 'dist');
const androidDir = join(repoRoot, 'android');
const apkPath = join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');

function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: isWin,
    ...options,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Command failed (${result.status}): ${cmd} ${args.join(' ')}`);
  }
}

function capture(cmd, args) {
  return execFileSync(cmd, args, { cwd: repoRoot, encoding: 'utf8' }).trim();
}

function findCompatibleJavaHome() {
  const current = process.env.JAVA_HOME;
  if (current && existsSync(join(current, 'bin', isWin ? 'java.exe' : 'java'))) {
    // Reject JDK 25+ if an older 17/21 is available (Gradle AGP compatibility).
    if (!/jdk-?(2[5-9]|[3-9]\d)/i.test(current)) {
      return current;
    }
  }

  if (!isWin) {
    return current;
  }

  const searchRoots = [
    join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Eclipse Adoptium'),
    'C:\\Program Files\\Eclipse Adoptium',
    'C:\\Program Files\\Java',
    'C:\\Program Files\\Microsoft',
  ].filter(Boolean);

  for (const root of searchRoots) {
    if (!existsSync(root)) continue;
    let entries = [];
    try {
      entries = readdirSync(root);
    } catch {
      continue;
    }
    const match = entries
      .filter((name) => /jdk-?(21|17)\b/i.test(name))
      .sort()
      .reverse()[0];
    if (match) {
      const candidate = join(root, match);
      if (existsSync(join(candidate, 'bin', 'java.exe'))) {
        return candidate;
      }
    }
  }

  return current;
}

function findAndroidSdk() {
  const current = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  if (current && existsSync(current)) {
    return current;
  }
  if (isWin && process.env.LOCALAPPDATA) {
    const candidate = join(process.env.LOCALAPPDATA, 'Android', 'Sdk');
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return current;
}

function verifyApkContents(apk, expectedJsChunks, expectedHash) {
  if (isWin) {
    const psScript = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead('${apk.replace(/'/g, "''")}')
try {
  $entries = @{}
  foreach ($e in $zip.Entries) { $entries[$e.FullName] = $e }

  if ($entries.ContainsKey('assets/public/sw.js')) {
    throw 'Unexpected service worker found inside APK (assets/public/sw.js).'
  }

  $missing = @()
  $expected = '${expectedJsChunks.join('|').replace(/'/g, "''")}'.Split('|')
  foreach ($name in $expected) {
    $entryPath = "assets/public/assets/$name"
    if (-not $entries.ContainsKey($entryPath)) {
      $missing += $entryPath
    }
  }
  if ($missing.Count -gt 0) {
    throw ("Missing JS chunks inside APK: " + ($missing -join ', '))
  }

  $foundHash = $false
  foreach ($name in $expected) {
    $entry = $entries["assets/public/assets/$name"]
    $stream = $entry.Open()
    $reader = New-Object System.IO.StreamReader($stream)
    try {
      $text = $reader.ReadToEnd()
      if ($text.Contains('${expectedHash.replace(/'/g, "''")}')) {
        $foundHash = $true
        break
      }
    } finally {
      $reader.Dispose()
      $stream.Dispose()
    }
  }
  if (-not $foundHash) {
    throw "Embedded build hash '${expectedHash}' not found in APK JS chunks."
  }
  Write-Host "PASS: Verified $($expected.Count) JS chunk(s), no sw.js, and embedded hash '${expectedHash}' inside APK."
} finally {
  $zip.Dispose()
}
`;
    run('powershell.exe', ['-NoProfile', '-Command', psScript], { shell: false });
    return;
  }

  const list = capture('unzip', ['-Z1', apk]).split('\n');
  if (list.includes('assets/public/sw.js')) {
    throw new Error('Unexpected service worker found inside APK (assets/public/sw.js).');
  }
  for (const name of expectedJsChunks) {
    if (!list.includes(`assets/public/assets/${name}`)) {
      throw new Error(`Missing JS chunk inside APK: assets/public/assets/${name}`);
    }
  }
  const hasHash = expectedJsChunks.some((name) => {
    const content = execFileSync('unzip', ['-p', apk, `assets/public/assets/${name}`], {
      encoding: 'utf8',
    });
    return content.includes(expectedHash);
  });
  if (!hasHash) {
    throw new Error(`Embedded build hash "${expectedHash}" not found in APK JS chunks.`);
  }
  console.log(
    `PASS: Verified ${expectedJsChunks.length} JS chunk(s), no sw.js, and embedded hash "${expectedHash}" inside APK.`,
  );
}

function main() {
  // 1. Refuse dirty git tree so the embedded HEAD hash matches the exact built source.
  const dirty = capture('git', ['status', '--porcelain']);
  if (dirty.length > 0) {
    console.error('Refusing to build: git working tree is dirty. Commit or stash changes first:');
    console.error(dirty);
    process.exit(1);
  }

  const headHash = capture('git', ['rev-parse', '--short', 'HEAD']);
  const buildTime = new Date().toISOString();
  console.log(`Building Gamelife Android debug APK for HEAD ${headHash} (${buildTime})...`);

  // 2. Build web app in mobile mode (no SW, relative assets, CSP meta tag).
  const webEnv = {
    ...process.env,
    VITE_MOBILE: '1',
    VITE_BUILD_HASH: headHash,
    VITE_BUILD_TIME: buildTime,
  };
  run(isWin ? 'npm.cmd' : 'npm', ['run', 'build', '--workspace=apps/web'], {
    cwd: repoRoot,
    env: webEnv,
  });

  if (existsSync(join(webDistDir, 'sw.js'))) {
    throw new Error('Mobile build unexpectedly emitted sw.js.');
  }

  const distAssetsDir = join(webDistDir, 'assets');
  const expectedJsChunks = readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
  if (expectedJsChunks.length === 0) {
    throw new Error('No JS chunks found in apps/web/dist/assets.');
  }

  // 3. Sync built assets into android/ project.
  run(isWin ? 'npx.cmd' : 'npx', ['cap', 'sync', 'android'], {
    cwd: repoRoot,
    env: webEnv,
  });

  // 4. Build debug APK with Gradle using JDK 17/21 and Android SDK.
  const javaHome = findCompatibleJavaHome();
  const androidSdk = findAndroidSdk();
  const gradleEnv = { ...process.env };
  if (javaHome) {
    gradleEnv.JAVA_HOME = javaHome;
    gradleEnv.PATH = `${join(javaHome, 'bin')}${isWin ? ';' : ':'}${gradleEnv.PATH ?? ''}`;
    console.log(`Using JAVA_HOME=${javaHome}`);
  }
  if (androidSdk) {
    gradleEnv.ANDROID_HOME = androidSdk;
    gradleEnv.ANDROID_SDK_ROOT = androidSdk;
    console.log(`Using ANDROID_HOME=${androidSdk}`);
  }

  const gradlew = isWin ? 'gradlew.bat' : './gradlew';
  run(gradlew, ['assembleDebug'], {
    cwd: androidDir,
    env: gradleEnv,
  });

  if (!existsSync(apkPath)) {
    throw new Error(`Expected APK not found at ${apkPath}`);
  }

  // 5. Print APK metadata and verify contents.
  const stats = statSync(apkPath);
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
  console.log('');
  console.log(`APK path: ${apkPath}`);
  console.log(`APK size: ${sizeMb} MB (${stats.size.toLocaleString()} bytes)`);
  console.log(`Modified: ${stats.mtime.toISOString()}`);

  verifyApkContents(apkPath, expectedJsChunks, headHash);
}

try {
  main();
} catch (err) {
  console.error(`FAIL: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
