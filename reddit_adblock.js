// ==UserScript==
// @name         remove ads from reddit
// @version      2.0.0
// @author       afreakk
// @match        *://*.reddit.com/*
// ==/UserScript==

// CSS, so promoted posts are hidden before they paint (the old 1 s poll let
// each one flash and then shifted the feed). Checked 2026-12-15: in-feed ads
// are <shreddit-ad-post class="promotedlink" promoted ...> in <shreddit-feed>;
// old.reddit uses .promotedlink too. Sidebar and comment-page ad slots were
// empty then, so they aren't targeted.
const style = document.createElement('style');
style.textContent = `
shreddit-ad-post,
.promotedlink
{ display: none !important; }`;
document.documentElement.appendChild(style);
