import { createCodingMode } from "./coding-mode.js";

const mode = createCodingMode(chrome.tabs, chrome.storage.session, (request) =>
  chrome.runtime.sendNativeMessage("dev.tabcapd.host", request));

chrome.tabs.onActivated.addListener(() => mode.tabChanged());
chrome.tabs.onRemoved.addListener((id) => mode.revoke(id));
chrome.tabs.onReplaced.addListener((_, id) => mode.revoke(id));
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (!tab.discarded && (change.status === "loading" || "url" in change)) {
    return mode.revoke(id);
  }
  if ("pinned" in change || "audible" in change || "autoDiscardable" in change ||
      "splitViewId" in change) {
    return mode.tabChanged();
  }
});

async function respond({ type, id }) {
  if (type === "start") return { ok: await mode.start() };
  if (type === "stop") await mode.stop();
  if (type === "approve") return { ok: await mode.approve(id) };
  if (type === "revoke") await mode.revoke(id);
  if (type === "status") return { ok: true, ...(await mode.status(id)) };
  return { ok: type === "stop" || type === "revoke" };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL("popup.html")) return;
  respond(message).then(reply, () => reply({ ok: false }));
  return true;
});
