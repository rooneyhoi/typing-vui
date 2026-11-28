/**
 * Saves text as a file using a Blob and a temporary link. Works from file:// and needs no network
 * (CSP allows blob: for navigation downloads).
 */
export function downloadText(filename: string, text: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke later: some browsers cancel the download if the URL disappears immediately.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
