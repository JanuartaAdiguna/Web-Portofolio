/**
 * Base-URL-aware public asset resolver and certificate PDF link verifier.
 * Certificate "View Certificate" buttons start hidden in HTML and are only shown
 * if the corresponding PDF actually exists (HTTP 200 with application/pdf MIME type),
 * avoiding false positives from Vite's SPA HTML fallback during dev.
 */

export function resolvePublicAsset(relativePath) {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\/+/, '')}`;
}

export function initCvLink() {
  const cvLink = document.getElementById('view-cv-link');
  if (cvLink) {
    cvLink.setAttribute('href', resolvePublicAsset('cv.pdf'));
  }
}

export async function initCertificateLinks() {
  const links = document.querySelectorAll('a[data-cert-path]');
  if (links.length === 0) return;

  await Promise.all(
    Array.from(links).map(async (link) => {
      const relPath = link.getAttribute('data-cert-path');
      if (!relPath) return;

      const url = resolvePublicAsset(relPath);
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && contentType.includes('application/pdf')) {
          link.setAttribute('href', url);
          link.hidden = false;
        } else {
          link.hidden = true;
        }
      } catch {
        link.hidden = true;
      }
    })
  );
}
