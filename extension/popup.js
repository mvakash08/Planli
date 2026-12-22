const STORAGE_KEY = 'planliSyncData';
const TUF_NET_KEY = 'planliTufNetCache';

const lcCountEl = document.getElementById('lcCount');
const lcUserLabelEl = document.getElementById('lcUserLabel');
const tufCountEl = document.getElementById('tufCount');
const tufUserLabelEl = document.getElementById('tufUserLabel');
const statusMsgEl = document.getElementById('statusMsg');

function renderVault(data) {
  const lcCount = data?.leetcode?.slugs?.length || 0;
  const lcUser = data?.leetcode?.username || '';
  const tufUnique = Math.max(
    data?.tuf?.slugs?.length || 0,
    data?.tuf?.titles?.length || 0,
    data?.tuf?.contentIds?.length || 0,
    data?.tuf?.taskIds?.length || 0,
  );

  lcCountEl.textContent = String(lcCount);
  lcUserLabelEl.textContent = lcCount > 0 ? `@${lcUser}` : 'Not captured';

  tufCountEl.textContent = String(tufUnique);
  tufUserLabelEl.textContent = tufUnique > 0 ? (data?.tuf?.username || 'Captured') : 'Not captured';
}

function triggerExtract(platform) {
  statusMsgEl.textContent = `Extracting ${platform === 'tuf' ? 'TakeUForward' : 'LeetCode'}…`;
  chrome.runtime.sendMessage({
    type: 'PLANLI_RUN_EXTRACT',
    platform,
    requestId: `popup_${Date.now()}`,
  });
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === 'PLANLI_EXTRACT_EVENT' && msg.event) {
    if (msg.event.message) statusMsgEl.textContent = msg.event.message;
    if (msg.event.payload) renderVault(msg.event.payload);
  }
});

document.getElementById('extractLcBtn').addEventListener('click', () => triggerExtract('leetcode'));
document.getElementById('extractTufBtn').addEventListener('click', () => triggerExtract('tuf'));

document.getElementById('clearVaultBtn').addEventListener('click', async () => {
  const empty = {
    leetcode: { username: '', slugs: [], titles: [], capturedAt: null },
    tuf: { username: '', slugs: [], titles: [], contentIds: [], taskIds: [], capturedAt: null },
  };
  await chrome.storage.local.set({ [STORAGE_KEY]: empty, [TUF_NET_KEY]: null });
  renderVault(empty);
  statusMsgEl.textContent = 'Vault cleared.';
});

document.getElementById('openPlanliBtn').addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://planli-study.web.app' });
});

chrome.storage.local.get([STORAGE_KEY]).then((res) => renderVault(res?.[STORAGE_KEY]));
