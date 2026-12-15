// ==UserScript==
// @name         remove ads from outlook
// @version      2.0.0
// @author       afreakk
// @match        https://outlook.live.com/*
// ==/UserScript==

// CSS, not DOM removal: the message list is a React (react-virtuoso) list.
// Matches all of outlook.live.com: opening Calendar and then Mail switches
// in-app without a page load, so a /mail/* match would miss it.
// Checked 2026-12-15: the "Ad" row sits in the list's header slot (first child
// of the viewport, above data-testid="virtuoso-item-list"), not among the mail
// rows. It has no ad-specific attribute (only hashed classes); its one stable
// hook is the ad-options "..." button (data-icon-name="MoreHorizontalRegular"),
// which mail rows don't have. :not() guards against hiding the whole list if
// the header slot is ever absent. No side-panel or banner ad slot was present.
const style = document.createElement('style');
style.id = 'gm-outlook-adblock';
style.textContent = `
[data-testid="virtuoso-scroller"] > [data-viewport-type] > div:first-child:not([data-testid="virtuoso-item-list"]):has([data-icon-name="MoreHorizontalRegular"])
{ display: none !important; }`;
document.documentElement.appendChild(style);
