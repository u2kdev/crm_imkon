/**
 * Parsing helpers for `pjsip show aor <name>` output (CLI or AMI "Command").
 *
 * The contact table rows truncate URIs ("...;trans"), but the parameter
 * section lists every registered contact in full ("contact : sip:..."),
 * so the dial target is read from there.
 */

/** True when the parameter section arrived in full (max_contacts follows the contact lines). */
export function isCompleteAorOutput(output: string): boolean {
  return /\bmax_contacts\s*:/.test(output);
}

/** Full contact URI registered by the browser tab whose SIP contact user is `token`. */
export function findContactUri(output: string, token: string): string | null {
  if (!/^[A-Za-z0-9]+$/.test(token)) return null;
  const match = output.match(
    new RegExp(`\\bcontact\\s*:\\s*(sip:${token}@[^\\s;]+(?:;[^\\s]*)?)`, 'i'),
  );
  return match ? match[1] : null;
}
