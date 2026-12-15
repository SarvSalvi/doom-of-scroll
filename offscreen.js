// Plays break tones from the extension itself, so a page's autoplay rules
// (which block sound until you click) can't mute them.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (!msg || msg.target !== 'offscreen' || msg.type !== 'tone') return;
  self.DOS_TONES(msg.kind).then((ok) => reply({ ok }), () => reply({ ok: false }));
  return true;
});
