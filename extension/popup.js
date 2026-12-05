const modeButton = document.querySelector("#mode");
const approvalButton = document.querySelector("#approval");
const statusLine = document.querySelector("#status");
const setupHint = document.querySelector("#setup");
const feedback = document.querySelector("#feedback");
let state;
let tabId;

const send = (type) => chrome.runtime.sendMessage({ type, id: tabId });

async function update() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id;
  state = await send("status");
  if (!state?.ok) throw new Error("Status unavailable");
  statusLine.textContent = `Mode ${state.enabled ? "on" : "off"} · Helper ${state.connected ? "connected" : "not connected"}`;
  setupHint.hidden = state.connected;
  modeButton.textContent = state.enabled ? "Stop Coding Mode" : "Start Coding Mode";
  modeButton.disabled = !state.enabled && !state.connected;
  approvalButton.textContent = state.approved ? "Keep this page loaded" : "Mark this page safe to unload";
  approvalButton.disabled = !state.canApprove && !state.approved;
}

function showError(message) {
  feedback.textContent = message;
  feedback.hidden = false;
}

async function perform(type) {
  feedback.hidden = true;
  modeButton.disabled = approvalButton.disabled = true;
  try {
    if (!(await send(type))?.ok) {
      showError(type === "start" ? "The local helper is not responding." : "The page changed. Try again.");
    }
    await update();
  } catch {
    showError("Couldn't update Tabcapd. Close and reopen this popup to try again.");
  }
}

modeButton.addEventListener("click", () => perform(state.enabled ? "stop" : "start"));
approvalButton.addEventListener("click", () => perform(state.approved ? "revoke" : "approve"));
update().catch(() => {
  statusLine.textContent = "Status unavailable";
  showError("Close and reopen this popup to try again.");
});
