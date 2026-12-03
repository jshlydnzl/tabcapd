# tabcapd

A local tool designed to leave more RAM available while coding with Brave
open. The goal is to keep your most recently used reference tabs loaded and
unload older tabs you have marked safe to reload. Those tabs stay in the tab
bar and reload when you return to them.

Active, pinned, audible, and unapproved tabs are outside the tab budget. The
planned Rust policy will exchange only the tab metadata it needs with a small
browser extension. No browser integration is available yet.

## Desktop support

The planned desktop release targets Brave on Linux, macOS, and Windows. The
setup should install the local helper for the current user, guide them through
adding the extension, and let them control Coding Mode from the browser
toolbar without a terminal. Manual Coding Mode should remain available when
automatic memory-pressure sensing is unavailable.

## Check the scaffold

```bash
cargo fmt --check
cargo check --locked
```
