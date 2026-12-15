// ==UserScript==
// @name         BankID WebAuthn Fix
// @match        *://app.bankid.no/*
// @run-at       document-start
// ==/UserScript==

// WORKAROUND: BankID hangs on its loading animation in qutebrowser. Its
// login bundle sees window.PublicKeyCredential, then awaits
// PublicKeyCredential.getClientCapabilities() with no timeout, and in
// QtWebEngine 6.14 that promise never settles. Without the global, BankID
// skips WebAuthn and uses the normal flow. Checked 2026-12-15; drop it
// once QtWebEngine's capability calls resolve.
// `delete` reaches the real window: qutebrowser's GM proxy only shadows
// assignments.
delete window.PublicKeyCredential;
