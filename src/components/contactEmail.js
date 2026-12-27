/**
 * Open Channel email contact controls powered by a single email constant.
 * Provides:
 * - Primary mailto: draft link with encoded subject & body
 * - Gmail web compose fallback in a new tab (noopener noreferrer)
 * - Clipboard copy button with 2s "Copied!" confirmation & manual fallback
 */

export const CONTACT_EMAIL = 'winata.24094@student.unud.ac.id';

const EMAIL_SUBJECT = 'Hello Januarta';
const EMAIL_BODY =
  'Hi Januarta,\n\nI saw your portfolio and would like to talk about ...';
const COPIED_RESET_MS = 2000;

export function initContactEmail() {
  const emailDisplay = document.getElementById('contact-email-display');
  const mailtoLink = document.getElementById('contact-mailto');
  const gmailLink = document.getElementById('contact-gmail');
  const copyBtn = document.getElementById('contact-copy');
  const fallbackBox = document.getElementById('contact-copy-fallback');
  const fallbackValue = document.getElementById('contact-copy-fallback-value');
  const liveStatus = document.getElementById('contact-copy-status');

  const encodedSubject = encodeURIComponent(EMAIL_SUBJECT);
  const encodedBody = encodeURIComponent(EMAIL_BODY);
  const encodedEmail = encodeURIComponent(CONTACT_EMAIL);

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodedSubject}&body=${encodedBody}`;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodedEmail}&su=${encodedSubject}&body=${encodedBody}`;

  if (emailDisplay) {
    emailDisplay.textContent = CONTACT_EMAIL;
  }

  if (mailtoLink) {
    mailtoLink.setAttribute('href', mailtoHref);
  }

  if (gmailLink) {
    gmailLink.setAttribute('href', gmailHref);
    gmailLink.setAttribute('target', '_blank');
    gmailLink.setAttribute('rel', 'noopener noreferrer');
  }

  if (fallbackValue) {
    fallbackValue.textContent = CONTACT_EMAIL;
  }

  if (!copyBtn) return;

  const defaultLabel = copyBtn.textContent.trim() || 'Copy Email';
  let resetTimer = 0;

  copyBtn.addEventListener('click', async () => {
    if (resetTimer) {
      clearTimeout(resetTimer);
      resetTimer = 0;
    }

    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable');
      }

      await navigator.clipboard.writeText(CONTACT_EMAIL);

      if (fallbackBox) fallbackBox.hidden = true;
      copyBtn.textContent = 'Copied!';
      copyBtn.classList.add('is-copied');
      if (liveStatus) {
        liveStatus.textContent = `Copied ${CONTACT_EMAIL} to clipboard.`;
      }

      resetTimer = window.setTimeout(() => {
        copyBtn.textContent = defaultLabel;
        copyBtn.classList.remove('is-copied');
        resetTimer = 0;
      }, COPIED_RESET_MS);
    } catch {
      if (fallbackBox) {
        fallbackBox.hidden = false;
      }
      if (liveStatus) {
        liveStatus.textContent = `Automatic copy unavailable. Email address: ${CONTACT_EMAIL}`;
      }
    }
  });
}
