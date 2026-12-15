// Closes the tab when the user chooses to step away, and plays break tones.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg) return;
  if (msg.type === 'closeTab' && sender.tab && sender.tab.id !== undefined) {
    chrome.tabs.remove(sender.tab.id);
  }
  if (msg.type === 'tone' && msg.target !== 'offscreen') {
    playTone(msg.kind).then((ok) => reply({ ok }), () => reply({ ok: false }));
    return true;
  }
});

let creating = null;
async function playTone(kind) {
  if (!chrome.offscreen) return false;
  const has = chrome.runtime.getContexts ? (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0 : false;
  if (!has) {
    creating = creating || chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['AUDIO_PLAYBACK'], justification: 'Soft tone when a break appears' }).catch(() => {});
    await creating; creating = null;
  }
  const r = await chrome.runtime.sendMessage({ target: 'offscreen', type: 'tone', kind }).catch(() => null);
  return !!(r && r.ok);
}

// v0.5 has no quiet periods: clear any left over from older versions.
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.remove('quietUntil');
  chrome.action.setBadgeText({ text: '' });
});

// After an install, update or reload, open feed tabs still run the old,
// disconnected copy of the content script. Give them a fresh one so breaks,
// "Step away" and "Go" work without refreshing the page.
const FEEDS = ['https://www.linkedin.com/*', 'https://www.instagram.com/*', 'https://www.reddit.com/*', 'https://old.reddit.com/*'];
chrome.runtime.onInstalled.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: FEEDS });
  for (const t of tabs) {
    chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['tones.js', 'content.js'] }).catch(() => {});
  }
});
