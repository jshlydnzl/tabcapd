const approvalKey = (id) => `approved:${id}`;
const isTabId = (id) => Number.isInteger(id) && id >= 0 && id <= 0xffffffff;

function canApprove(tab) {
  return tab && isTabId(tab.id) && !tab.incognito && tab.status === "complete" &&
    !tab.pendingUrl && /^https?:\/\//.test(tab.url ?? "");
}

function canUnload(tab, approvedUrl) {
  return canApprove(tab) && tab.url === approvedUrl &&
    tab.active === false && tab.pinned === false && tab.audible === false &&
    tab.discarded === false && tab.autoDiscardable !== false &&
    (tab.splitViewId ?? -1) === -1 &&
    Number.isFinite(tab.lastAccessed) &&
    tab.lastAccessed >= 0 && tab.lastAccessed <= Number.MAX_SAFE_INTEGER;
}

export function createCodingMode(tabs, session, send) {
  let revision = 0;
  let modeCommand = 0;
  let pending = false;
  let task;

  async function connected() {
    return (await send({ type: "ping" }).catch(() => null))?.type === "pong";
  }

  async function status(id) {
    const [state, tab, helperConnected] = await Promise.all([
      session.get(["enabled", approvalKey(id)]),
      isTabId(id) ? tabs.get(id).catch(() => null) : null,
      connected(),
    ]);
    return {
      enabled: state.enabled === true,
      connected: helperConnected,
      canApprove: Boolean(tab?.active && canApprove(tab)),
      approved: Boolean(canApprove(tab) && state[approvalKey(id)] === tab.url),
    };
  }

  async function start() {
    const command = ++modeCommand;
    if (!(await connected()) || command !== modeCommand) return false;
    ++revision;
    await session.set({ enabled: true });
    if (command === modeCommand) refresh();
    return command === modeCommand;
  }

  function stop() {
    ++modeCommand;
    ++revision;
    return session.set({ enabled: false });
  }

  async function approve(id) {
    if (!isTabId(id)) return false;
    const before = revision;
    const tab = await tabs.get(id).catch(() => null);
    if (before !== revision || !tab?.active || !canApprove(tab)) return false;
    ++revision;
    await session.set({ [approvalKey(id)]: tab.url });
    refresh();
    return true;
  }

  async function revoke(id) {
    if (!isTabId(id)) return;
    ++revision;
    await session.remove(approvalKey(id));
    refresh();
  }

  async function enforce(before) {
    const state = await session.get(null);
    if (state.enabled !== true || before !== revision) return;
    const eligible = new Map((await tabs.query({}))
      .filter((tab) => canUnload(tab, state[approvalKey(tab.id)]))
      .map((tab) => [tab.id, tab]));
    if (!eligible.size || before !== revision) return;

    // No URL, title, or page content crosses the native messaging boundary.
    const snapshots = Array.from(eligible.values(), (tab) => ({
      id: tab.id, last_active_ms: Math.floor(tab.lastAccessed), approved: true,
      active: false, pinned: false, audible: false, discarded: false,
    }));
    const reply = await send({ type: "select", tabs: snapshots }).catch(() => null);
    if (reply?.type !== "selection" || !Array.isArray(reply.ids) ||
        new Set(reply.ids).size !== reply.ids.length ||
        !reply.ids.every((id) => eligible.has(id))) return;

    for (const id of reply.ids) {
      if (before !== revision) return;
      const tab = await tabs.get(id).catch(() => null);
      if (before !== revision) return;
      if (!canUnload(tab, state[approvalKey(id)]) ||
          tab.lastAccessed !== eligible.get(id).lastAccessed) return;
      // The browser can still refuse to unload a tab. Never close it instead.
      await tabs.discard(id).catch(() => {});
    }
  }

  // Coalesce tab events. Any protection change invalidates an in-flight plan.
  function refresh() {
    pending = true;
    task ??= (async () => {
      while (pending) {
        pending = false;
        await enforce(revision);
      }
    })().catch(() => {}).finally(() => {
      task = undefined;
      if (pending) refresh();
    });
    return task;
  }

  function tabChanged() {
    ++revision;
    return refresh();
  }

  return { status, start, stop, approve, revoke, tabChanged };
}
