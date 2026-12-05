# tabcapd — Tab Cap Daemon

tabcapd is a local tool designed to free up RAM while you code with a browser
open. Coding Mode leaves recent reference tabs loaded and unloads older ones
you've marked safe to reload.

[Try Tabcapd in Brave](extension/README.md#quick-setup)

## Features

- **Start and stop from the toolbar:** Coding Mode is off until you turn it on.
- **Keep recent tabs ready:** The three most recently used eligible background
  tabs stay loaded.
- **Protect important tabs:** Active, pinned, audible, unapproved, and already
  unloaded tabs are never selected.
- **Return to tabs later:** Unloaded tabs stay in the tab bar and reload when
  you return to them.

## Tech stack

Rust for the local helper and tab-selection policy; JavaScript for the browser
extension.
