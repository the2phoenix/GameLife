// Breached-password check via k-anonymity range API (docs/cybersecurity.md S-03).
// Only the first 5 characters of the SHA-1 hash leave the device.

export async function isPasswordBreached(password: string): Promise<boolean> {
  if (!globalThis.crypto?.subtle || !globalThis.fetch) {
    return false;
  }

  try {
    const encoded = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-1', encoded);
    const hex = Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();

    const prefix = hex.slice(0, 5);
    const suffix = hex.slice(5);

    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true' },
    });

    if (!response.ok) {
      return false;
    }

    const body = await response.text();
    return body.split(/\r?\n/).some((line) => {
      const [candidateSuffix, countText] = line.split(':');
      return candidateSuffix?.trim().toUpperCase() === suffix && Number(countText) > 0;
    });
  } catch {
    // Fail open when offline or blocked; server rate limits and CAPTCHA remain active.
    return false;
  }
}
