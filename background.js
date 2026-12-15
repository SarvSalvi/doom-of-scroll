// Closes the tab when the user chooses to step away.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'closeTab' && sender.tab && sender.tab.id !== undefined) {
    chrome.tabs.remove(sender.tab.id);
  }
});

// While the extension is in a quiet period, show "zz" on the toolbar icon so it
// never looks broken. The badge clears itself when the quiet period ends.
function updateBadge() {
  chrome.storage.local.get(['quietUntil'], (r) => {
    const q = (r && r.quietUntil) || 0;
    chrome.alarms.clear('quietEnd');
    if (q > Date.now()) {
      chrome.action.setBadgeBackgroundColor({ color: '#5B5E68' });
      chrome.action.setBadgeText({ text: 'zz' });
      chrome.action.setTitle({ title: 'Doom of Scroll: quiet until ' + new Date(q).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) });
      chrome.alarms.create('quietEnd', { when: q + 500 });
    } else {
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setTitle({ title: 'Doom of Scroll' });
    }
  });
}
chrome.storage.onChanged.addListener((ch) => { if (ch.quietUntil) updateBadge(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'quietEnd') updateBadge(); });
chrome.runtime.onStartup.addListener(updateBadge);
chrome.runtime.onInstalled.addListener(updateBadge);

// After an install, update or reload, open feed tabs still run the old,
// disconnected copy of the content script. Give them a fresh one so breaks,
// "Step away" and "Go" work without refreshing the page.
const FEEDS = ['https://www.linkedin.com/*', 'https://www.instagram.com/*', 'https://www.reddit.com/*', 'https://old.reddit.com/*'];
chrome.runtime.onInstalled.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: FEEDS });
  for (const t of tabs) {
    chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['content.js'] }).catch(() => {});
  }
});
