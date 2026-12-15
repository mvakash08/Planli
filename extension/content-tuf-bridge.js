// Isolated-world bridge on takeuforward.org that forwards captured TUF API progress into extension storage
window.addEventListener('message', (event) => {
  if (event.source !== window || event.data?.source !== 'planli-tuf-main') return;
  if (event.data.type !== 'PLANLI_TUF_NET_CAPTURED') return;

  const incoming = event.data.payload || {};
  chrome.storage.local.get(['planliTufNetCache'], (res) => {
    const prev = res?.planliTufNetCache || {
      username: '',
      slugs: [],
      titles: [],
      contentIds: [],
      taskIds: [],
      updatedAt: null,
    };
    const next = {
      username: incoming.username || prev.username || '',
      slugs: Array.from(new Set([...(prev.slugs || []), ...(incoming.slugs || [])])),
      titles: Array.from(new Set([...(prev.titles || []), ...(incoming.titles || [])])),
      contentIds: Array.from(new Set([...(prev.contentIds || []), ...(incoming.contentIds || [])])),
      taskIds: Array.from(new Set([...(prev.taskIds || []), ...(incoming.taskIds || [])])),
      updatedAt: new Date().toISOString(),
    };
    chrome.storage.local.set({ planliTufNetCache: next });
  });
});
