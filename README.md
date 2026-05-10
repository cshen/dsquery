# DeepSeek URL Query — Chrome Extension

A lightweight Chrome extension that lets you pass a query to [chat.deepseek.com](https://chat.deepseek.com) directly from the address bar, just like a Google search.

## The Problem

`chat.deepseek.com` has no native support for URL-based queries. You cannot do something like:

```
https://chat.deepseek.com/?q=explain+black+holes
```

This means you cannot link to a pre-filled DeepSeek conversation, automate queries from other tools, or use DeepSeek as a custom search engine in the browser.

## The Solution

This extension intercepts navigations to:

```
https://chat.deepseek.com/search?q=<your query here>
```

It then automatically:

1. Redirects to `https://chat.deepseek.com/`
2. Waits for the chat input to become ready
3. Fills in your query
4. Submits it — as if you had typed and pressed Enter yourself

## Usage

### In the address bar

Type or paste a URL in this format:

```
https://chat.deepseek.com/search?q=explain+quantum+entanglement
```

Spaces can be written as `+` or `%20`.

### As a custom search engine in Chrome

1. Go to **Chrome Settings → Search engine → Manage search engines**
2. Click **Add**
3. Fill in:
   - **Name:** `DeepSeek`
   - **Shortcut:** `ds` (or any keyword you like)
   - **URL:** `https://chat.deepseek.com/search?q=%s`
4. Now type `ds` in the address bar, press **Tab**, and type your query

### From other tools / scripts

Any tool that can open a URL (Alfred, Raycast, shell scripts, Markdown links, etc.) can now trigger a DeepSeek query:

```bash
open "https://chat.deepseek.com/search?q=write+a+haiku+about+the+sea"
```

## Installation

> **Requires Google Chrome (or any Chromium-based browser).**

1. Download or clone this repository to a local folder.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the project folder (`dsquery/`).
5. The extension is now active — no restart needed.

## Project Structure

```
dsquery/
├── manifest.json   # Extension metadata and permissions (Manifest V3)
├── background.js   # Service worker: intercepts /search?q= and stores the query
├── content.js      # Content script: injects the query into the chat textarea
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

## How It Works

```
User navigates to chat.deepseek.com/search?q=hello
        │
        ▼
background.js (service worker)
  • Detects /search?q= via chrome.webNavigation.onBeforeNavigate
  • Saves query to chrome.storage.session
  • Redirects tab to https://chat.deepseek.com/
        │
        ▼
content.js (runs on chat.deepseek.com)
  • Reads pendingQuery from chrome.storage.session
  • Clears it immediately (prevents re-submission on refresh)
  • Polls the DOM until the <textarea> is visible
  • Injects text via the React native setter + dispatches input/change events
  • Clicks the send button (or falls back to an Enter keydown event)
```

### Why the "React native setter" trick?

DeepSeek's frontend is built with React, which maintains its own internal state for controlled inputs. Setting `textarea.value = "..."` directly bypasses React's state and the send button stays disabled. The extension uses `HTMLTextAreaElement.prototype.value`'s native setter together with a synthetic `input` event to force React to recognise the new value.

## Permissions Used

| Permission | Reason |
|---|---|
| `webNavigation` | Detect navigation to `/search?q=` before the page loads |
| `tabs` | Redirect the current tab to the chat home page |
| `storage` | Pass the query from the background worker to the content script via `chrome.storage.session` |
| `host_permissions: chat.deepseek.com/*` | Required to run the content script and intercept navigations on that domain |

## Limitations & Notes

- **DOM changes:** If DeepSeek updates their UI, the textarea selector or send-button selector in `content.js` may need adjustment.
- **Login required:** The extension does not handle authentication. You must already be logged in to DeepSeek for the query to be submitted.
- **Single submission:** Clearing the stored query immediately after reading it means refreshing the page will not re-submit the query.

## License

MIT
