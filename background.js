// Closes the tab when the user chooses to step away.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'closeTab' && sender.tab && sender.tab.id !== undefined) {
    chrome.tabs.remove(sender.tab.id);
  }
});
