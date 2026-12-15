// Content script on Planli pages: bridges UI <-> chrome.runtime background worker & storage.
// Never mutates any Planli plan on its own.

if (!window.__planliExtBridgeLoaded) {
  window.__planliExtBridgeLoaded = true;

  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== 'planli-app') return;
    const { type, requestId } = event.data;

    if (type === 'PLANLI_EXT_PING') {
      chrome.storage.local.get(['planliSyncData'], (res) => {
        const data = res?.planliSyncData || null;
        window.postMessage(
          {
            source: 'planli-extension',
            type: 'PLANLI_EXT_PONG',
            requestId,
            version: '1.1.0',
            summary: {
              leetcodeCount: data?.leetcode?.slugs?.length || 0,
              leetcodeUsername: data?.leetcode?.username || '',
              tufCount: Math.max(
                data?.tuf?.slugs?.length || 0,
                data?.tuf?.titles?.length || 0,
                data?.tuf?.contentIds?.length || 0,
                data?.tuf?.taskIds?.length || 0,
              ),
              tufUsername: data?.tuf?.username || '',
            },
            payload: data,
          },
          '*',
        );
      });
      return;
    }

    if (type === 'PLANLI_EXT_GET_PROGRESS') {
      chrome.storage.local.get(['planliSyncData'], (res) => {
        window.postMessage(
          {
            source: 'planli-extension',
            type: 'PLANLI_EXT_PROGRESS_DATA',
            requestId,
            payload: res?.planliSyncData || null,
          },
          '*',
        );
      });
      return;
    }

    if (type === 'PLANLI_RUN_EXTRACT') {
      chrome.runtime.sendMessage(
        {
          type: 'PLANLI_RUN_EXTRACT',
          requestId,
          platform: event.data.platform,
          username: event.data.username || '',
          sheetType: event.data.sheetType || 'striver180',
        },
        (reply) => {
          if (chrome.runtime.lastError) {
            window.postMessage(
              {
                source: 'planli-extension',
                type: 'PLANLI_EXTRACT_EVENT',
                requestId,
                event: {
                  platform: event.data.platform,
                  status: 'error',
                  pct: 0,
                  message: chrome.runtime.lastError.message || 'Extension worker unavailable.',
                },
              },
              '*',
            );
          } else if (reply) {
            window.postMessage(
              {
                source: 'planli-extension',
                type: 'PLANLI_EXTRACT_EVENT',
                requestId,
                event: reply,
              },
              '*',
            );
          }
        },
      );
    }
  });

  // Relay streamed progress/completion events from background service worker to Planli page
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'PLANLI_EXTRACT_EVENT') {
      window.postMessage(
        {
          source: 'planli-extension',
          type: 'PLANLI_EXTRACT_EVENT',
          requestId: msg.requestId,
          event: msg.event,
        },
        '*',
      );
    }
  });
}
