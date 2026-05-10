/**
 * content.js — Content Script
 *
 * Runs on every chat.deepseek.com page. If the URL hash contains the
 * __dsq parameter placed there by the background service worker, this script:
 *   1. Immediately cleans the hash (prevents re-submission on refresh)
 *   2. Waits for the chat textarea to appear using MutationObserver
 *   3. Injects the query via React's native setter trick
 *   4. Submits via the send button or keyboard fallback
 */

(function () {
  // ── 1. Read query from URL hash ──────────────────────────────────────────
  const hash = window.location.hash; // e.g. "#__dsq=hello%20world"
  if (!hash.includes('__dsq=')) return;

  const match = hash.match(/__dsq=([^&]*)/);
  if (!match) return;

  const query = decodeURIComponent(match[1]).trim();
  if (!query) return;

  // Clean the hash immediately so a page refresh won't re-submit
  history.replaceState(null, '', window.location.pathname + window.location.search);

  console.log('[DeepSeek URL Query] Pending query:', query);

  // ── 2. Wait for the textarea, then inject ────────────────────────────────
  waitForTextarea(query);

  // ── Helpers ──────────────────────────────────────────────────────────────

  /**
   * Returns the first visible <textarea> on the page.
   * DeepSeek's input box is a plain <textarea>; we don't rely on a specific
   * id or class so selector changes in their UI don't break us.
   */
  function findTextarea() {
    const candidates = document.querySelectorAll('textarea');
    for (const el of candidates) {
      // Must be attached to the layout (offsetParent !== null) and not hidden
      if (el.offsetParent !== null && !el.disabled) return el;
    }
    return null;
  }

  /**
   * Uses a MutationObserver to detect when the textarea appears, with a
   * plain-polling safety net in case mutations are missed.
   */
  function waitForTextarea(query) {
    // Try immediately (page may already be rendered)
    const el = findTextarea();
    if (el) { injectAndSubmit(el, query); return; }

    let done = false;

    const observer = new MutationObserver(() => {
      if (done) return;
      const el = findTextarea();
      if (el) { done = true; observer.disconnect(); injectAndSubmit(el, query); }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    // Polling fallback every 300 ms, give up after 20 s
    const poll = setInterval(() => {
      if (done) { clearInterval(poll); return; }
      const el = findTextarea();
      if (el) {
        done = true;
        clearInterval(poll);
        observer.disconnect();
        injectAndSubmit(el, query);
      }
    }, 300);

    setTimeout(() => {
      if (!done) {
        done = true;
        clearInterval(poll);
        observer.disconnect();
        console.warn('[DeepSeek URL Query] Timed out waiting for textarea');
      }
    }, 20000);
  }

  /**
   * Sets a value on a React-controlled <textarea>.
   * Direct assignment bypasses React's synthetic event system; using the
   * native prototype setter together with a bubbling "input" event forces
   * React to reconcile its internal state.
   */
  function setReactValue(textarea, value) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype, 'value'
    ).set;
    nativeSetter.call(textarea, value);
    textarea.dispatchEvent(new Event('input',  { bubbles: true }));
    textarea.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /**
   * Submits the chat form.
   * Strategy (tried in order):
   *   1. Any <button> that is not disabled and sits inside the same scrollable
   *      ancestor as the textarea (broad ancestor walk up to 8 levels)
   *   2. Global aria-label / type=submit fallbacks
   *   3. Keyboard Enter event on the textarea
   */
  function submit(textarea) {
    // Walk up the DOM to find the input container, then look for buttons
    let container = textarea.parentElement;
    for (let i = 0; i < 8 && container; i++) {
      const btns = [...container.querySelectorAll('button')].filter(
        (b) => !b.disabled && b.offsetParent !== null
      );
      if (btns.length) {
        // Prefer a button that looks like a "send" control
        const sendLike = btns.find((b) => {
          const label = (b.getAttribute('aria-label') || b.textContent || '').toLowerCase();
          return label.includes('send') || label.includes('发送') || label.includes('submit');
        });
        const target = sendLike || btns[btns.length - 1];
        console.log('[DeepSeek URL Query] Clicking button:', target.outerHTML.slice(0, 120));
        target.click();
        return;
      }
      container = container.parentElement;
    }

    // Global fallbacks
    const globalBtn =
      document.querySelector('button[aria-label*="send" i]') ||
      document.querySelector('button[aria-label*="发送"]') ||
      document.querySelector('button[type="submit"]');
    if (globalBtn) { globalBtn.click(); return; }

    // Last resort: synthesise an Enter keydown on the textarea
    console.log('[DeepSeek URL Query] No button found, sending Enter key');
    textarea.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true,
    }));
  }

  function injectAndSubmit(textarea, query) {
    console.log('[DeepSeek URL Query] Textarea found, injecting query');
    textarea.focus();
    setReactValue(textarea, query);

    // Give React one animation frame + a short buffer to process the state
    // update and enable the send button before we try to click it.
    setTimeout(() => submit(textarea), 800);
  }
})();

