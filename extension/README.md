# Coding Mode

## Quick setup

This setup is for Brave Flatpak on Linux. You need Python 3 and, if the helper
hasn't been built yet, Rust and Cargo.

1. Run `python3 scripts/setup_brave.py` from the Tabcapd folder.
2. Open `brave://extensions`, turn on **Developer mode**, and choose
   **Load unpacked**. Select the `extension` folder that setup prints.

Pin **Tabcapd** from Brave's extensions menu. Open it and look for **Helper
connected**. No extension IDs to copy, no terminal to leave open, and no new
Flatpak permissions to grant.

If you loaded an earlier unpacked copy, remove that entry in Brave and load
this folder again. This copy uses a fixed extension ID so setup can register
the helper without asking for it.

## Use Coding Mode

1. Open Tabcapd from the browser toolbar on a page you can safely reload.
2. Select **Mark this page safe to unload**. Repeat for the reference pages
   you want Tabcapd to manage. Approval is per page, not per site.
3. Select **Start Coding Mode**. Older approved background tabs can unload
   without closing; select one to reload it. **Stop Coding Mode** stops
   further unloading but doesn't reload tabs already unloaded.

Use **Keep this page loaded** to remove approval. Navigating or reloading
clears approval, and restarting the browser clears approvals and stops
Coding Mode. Don't mark pages that might contain unsaved work.

## Manual setup

For development without the setup script, build the helper with
`cargo build --locked`. In Chromium's extension manager
(for example, `brave://extensions`), enable Developer mode, choose
**Load unpacked**, and select this directory. Copy the extension ID from the
extension manager.

Register the following file as `dev.tabcapd.host.json` in the browser's
user-level [native messaging host directory](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging#native-messaging-host-location).
On Linux Brave installed natively, the directory is usually
`~/.config/BraveSoftware/Brave-Browser/NativeMessagingHosts/`. On Linux Brave
Flatpak, use
`~/.var/app/com.brave.Browser/config/BraveSoftware/Brave-Browser/NativeMessagingHosts/`
and place the executable in the app's private data directory, such as
`~/.var/app/com.brave.Browser/data/tabcapd/tabcapd`. This doesn't require
granting new Flatpak permissions.

```json
{
  "name": "dev.tabcapd.host",
  "description": "Tabcapd local helper",
  "path": "/absolute/path/to/tabcapd",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://YOUR_EXTENSION_ID/"]
}
```

Replace the example path with the executable's absolute path and the ID
with the unpacked extension's ID. Reopen the popup and look for
**Helper connected**. Remove the unpacked extension and the native host
manifest to disconnect them.

The extension keeps page approvals in browser session memory. The Rust helper
receives tab IDs, the times tabs were last used, and eligibility flags. It
doesn't receive page URLs, titles, or content.
