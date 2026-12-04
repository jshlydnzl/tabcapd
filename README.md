# tabcapd — Tab Cap Daemon

tabcapd is a local tool designed to free up RAM while you code with a browser
open. The idea is to keep recent reference tabs loaded and unload older tabs
you've marked safe to reload.

## Features

- **Keep recent tabs ready:** The selection policy leaves the three most recently
  used eligible tabs out of the unload list by default.
- **Protect important tabs:** Active, pinned, audible, unapproved, and already
  unloaded tabs are never selected.
- **Return to tabs later:** The planned browser extension will unload selected
  tabs without closing them, so they can reload when you return.

The selection policy is implemented. Automatic tab unloading is not available yet.

## Tech stack

Rust for the tab-selection policy and local helper.
