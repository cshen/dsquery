/**
 * background.js — Service Worker
 *
 * Intercepts navigation to chat.deepseek.com/search?q=<query> and redirects
 * to chat.deepseek.com/#__dsq=<encoded-query>.
 *
 * Encoding the query in the hash eliminates any race condition between storage
 * writes and content-script execution, and avoids relying on
 * chrome.storage.session (which may behave differently across Chromium forks).
 *
 * DeepSeek uses path-based SPA routing, so the hash is ignored by their
 * router and is safe to use as a side-channel.
 */

chrome.webNavigation.onBeforeNavigate.addListener(
  (details) => {
    // Only handle top-level frame navigations
    if (details.frameId !== 0) return;

    const url = new URL(details.url);
    if (url.pathname === '/search' && url.searchParams.has('q')) {
      const query = url.searchParams.get('q').trim();
      if (!query) return;

      const encoded = encodeURIComponent(query);
      chrome.tabs.update(details.tabId, {
        url: `https://chat.deepseek.com/#__dsq=${encoded}`,
      });
    }
  },
  { url: [{ hostEquals: 'chat.deepseek.com' }] }
);
