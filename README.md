# tabcapd

A local tool designed to leave more RAM available while coding with a browser
open. The goal is to keep your most recently used reference tabs loaded and
unload older tabs you have marked safe to reload. Those tabs stay in the tab
bar and reload when you return to them.

The Rust policy selects older approved tabs to unload and keeps three recent
eligible tabs loaded by default. Active, pinned, audible, unapproved, and
already unloaded tabs are outside the budget. The policy is tested with sample
tab snapshots; it does not connect to or change the browser yet.

## Browser and desktop targets

The planned release targets Linux, macOS, and Windows. The first browser
targets are Brave, Google Chrome, and Microsoft Edge. Firefox is also
planned, with separate verification of its extension and local helper setup.
Safari and mobile browsers are not currently targeted.

The setup should install the local helper for the current user, guide them
through adding the extension, and let them control Coding Mode from the
browser toolbar without a terminal. Manual Coding Mode should remain
available when automatic memory-pressure sensing is unavailable.

## Checks

```bash
cargo fmt --check
cargo test --locked
```
