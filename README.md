# Greasemonkey scripts
Made for qutebrowser, but probably works other places also


`youtube_adblock.js` expects the browser's own host blocking to be off on
youtube.com: blocking YouTube's ad pings makes it show the "ad blocking isn't
allowed" popup. In qutebrowser:
`config.set('content.blocking.enabled', False, '*://*.youtube.com/*')`.
