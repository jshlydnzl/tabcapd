import assert from "node:assert/strict";
import { test } from "node:test";
import { createCodingMode } from "../extension/coding-mode.js";

function fixture() {
  const state = {};
  const requests = [];
  const discarded = [];
  const records = new Map();
  for (let id = 1; id <= 9; ++id) {
    records.set(id, {
      id, url: `https://example.invalid/${id}`, title: "Never send this",
      status: "complete", lastAccessed: id + 0.25, active: id === 9, pinned: id === 7,
      audible: id === 8, discarded: false,
    });
    if (id !== 6) state[`approved:${id}`] = records.get(id).url;
  }
  const copy = (tab) => ({ ...tab });
  const storage = {
    get: async () => ({ ...state }),
    set: async (data) => Object.assign(state, data),
    remove: async (key) => delete state[key],
  };
  const tabs = {
    get: async (id) => copy(records.get(id)),
    query: async () => Array.from(records.values(), copy),
    discard: async (id) => {
      discarded.push(id);
      records.get(id).discarded = true;
    },
  };
  const host = {
    send: async (request) => request.type === "ping" ? { type: "pong" } : {
      type: "selection", ids: request.tabs.slice(0, -3).map((tab) => tab.id),
    },
  };
  const mode = createCodingMode(tabs, storage, (request) => {
    requests.push(request);
    return host.send(request);
  });
  return { state, records, mode, discarded, host, requests };
}

test("starts off and leaves tabs alone until Start", async () => {
  const { mode, discarded, requests } = fixture();
  await mode.tabChanged();
  assert.deepEqual(discarded, []);
  assert.deepEqual(requests, []);
  assert.equal((await mode.status(9)).enabled, false);
});

test("unloads older approved tabs and only sends policy metadata", async () => {
  const { mode, discarded, requests } = fixture();
  assert.equal(await mode.start(), true);
  await mode.tabChanged();
  assert.deepEqual(discarded, [1, 2]);
  const selection = requests.find(({ type }) => type === "select");
  assert.deepEqual(selection.tabs.map(({ id }) => id), [1, 2, 3, 4, 5]);
  assert.deepEqual(selection.tabs.map(({ last_active_ms }) => last_active_ms), [1, 2, 3, 4, 5]);
  assert.deepEqual(Object.keys(selection.tabs[0]).sort(),
    ["active", "approved", "audible", "discarded", "id", "last_active_ms", "pinned"]);
});

test("ignores a malformed response or an unapproved helper selection", async () => {
  const { mode, discarded, host } = fixture();
  host.send = async ({ type }) => type === "ping" ? { type: "pong" } :
    { type: "selection", ids: [1, 6] };
  await mode.start();
  await mode.tabChanged();
  assert.deepEqual(discarded, []);
});

test("refuses to start if the local helper cannot connect", async () => {
  const { mode, host } = fixture();
  host.send = async () => { throw new Error("Native helper missing"); };
  assert.equal(await mode.start(), false);
  assert.equal((await mode.status(9)).connected, false);
  assert.equal((await mode.status(9)).enabled, false);
});

test("Stop cancels an in-flight unload plan", async () => {
  const { mode, discarded, host } = fixture();
  const { promise: sent, resolve: started } = Promise.withResolvers();
  const { promise: answer, resolve: reply } = Promise.withResolvers();
  host.send = async ({ type }) => {
    if (type === "ping") return { type: "pong" };
    started();
    return answer;
  };
  await mode.start();
  await sent;
  await mode.stop();
  reply({ type: "selection", ids: [1, 2] });
  await mode.tabChanged();
  assert.deepEqual(discarded, []);
});

test("Stop also cancels a Start waiting for the helper", async () => {
  const { mode, state, host } = fixture();
  const { promise, resolve } = Promise.withResolvers();
  host.send = () => promise;
  const start = mode.start();
  await mode.stop();
  resolve({ type: "pong" });
  assert.equal(await start, false);
  assert.equal(state.enabled, false);
});

test("rechecks pin, audio, active state, and recency right before unloading", async () => {
  for (const change of [
    { pinned: true }, { audible: true }, { active: true }, { discarded: true },
    { lastAccessed: 1.5 }, { url: "https://different.invalid" }, { status: "loading" },
    { splitViewId: 2 },
  ]) {
    const { mode, records, discarded, state, host } = fixture();
    state.enabled = true;
    host.send = async () => {
      Object.assign(records.get(1), change);
      return { type: "selection", ids: [1] };
    };
    await mode.tabChanged();
    assert.deepEqual(discarded, [], JSON.stringify(change));
  }
});

test("approval is opt-in for the current page and can be revoked", async () => {
  const { mode, records, state } = fixture();
  delete state["approved:9"];
  assert.equal(await mode.approve(6), false);
  assert.equal(await mode.approve(9), true);
  assert.equal((await mode.status(9)).approved, true);
  records.get(9).url = "https://different.invalid";
  assert.equal((await mode.status(9)).approved, false);
  await mode.revoke(9);
  assert.equal(state["approved:9"], undefined);
  records.get(9).url = "brave://extensions/";
  assert.equal(await mode.approve(9), false);
});
