# Browser adapter

This directory is reserved for the browser extension. Brave, Chrome, and
Edge are the first targets. Firefox may need different extension packaging
and helper registration, but will use the same Rust tab policy.

The extension is not installable yet. It will mark tabs as eligible for
unloading and retain control of browser operations. The native host will not
receive tab contents or browsing history.
