// ==UserScript==
// @name        youtube_shorts_block
// @description Hide YouTube Shorts shelves, Shorts tiles and the Shorts sidebar entry
// @match       https://www.youtube.com/*
// @noframes
// ==/UserScript==
//
// CSS only: nothing is removed from the DOM (YouTube reuses its elements, so
// removing them can break the page), and new feed items are hidden as they
// render, with no polling. The feed is a flex-wrap, so hidden tiles reflow.
// Shorts you open directly (/shorts/...) still play.
// Selectors checked against the live home page 2026-12-15.
const css = `
ytd-rich-section-renderer:has(ytd-rich-shelf-renderer[is-shorts]),
ytd-reel-shelf-renderer,
grid-shelf-view-model:has(a[href^="/shorts/"]),
ytd-rich-item-renderer:has(a[href^="/shorts/"]),
ytd-video-renderer:has(a[href^="/shorts/"]),
ytd-guide-entry-renderer:has(a[href^="/shorts"]),
ytd-mini-guide-entry-renderer:has(a[href^="/shorts"])
{ display: none !important; }
`;
const s = document.createElement('style');
s.textContent = css;
document.documentElement.appendChild(s);
