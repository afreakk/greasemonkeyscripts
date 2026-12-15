// ==UserScript==
// @name        youtube_adblock
// @description Mute YouTube ads and fast-forward them to the end
// @match       https://www.youtube.com/*
// @noframes
// ==/UserScript==
//
// Fails open: if YouTube renames things, you just see ads again.
// Tested 2026-12-14/15: pre-rolls and mid-rolls muted and skipped in ~1 s;
// a back-to-back pod left ~7 s of blank player between ads.
//
// While #movie_player has .ad-showing, the <video> holds only the ad, so
// jumping to its end skips it. Exception: SSAP ads are stitched into the
// content stream, so that jump would skip the real video; for those we only
// mute. (debug_info looks like "USDAI, SABR, ..."; the stream type is not
// the first token, so match "SSAP" anywhere.)
//
// We only unmute what we muted: dataset.adm is 'us' if we muted, 'was' if the
// user already had. KEY persists "we muted" in localStorage, because YouTube
// saves mute state across page loads: leaving mid-ad would otherwise leave
// the next page muted.
const KEY = 'yt-adblock-muted';

// Sponsored tiles in the feed, banner ads and the watch-page companion ad:
// hide with CSS (the feed is a flex-wrap, so the other tiles reflow).
const style = document.createElement('style');
style.textContent = `
ytd-rich-item-renderer:has(ytd-ad-slot-renderer),
ytd-ad-slot-renderer,
ytd-in-feed-ad-layout-renderer,
ytd-banner-promo-renderer,
ytd-statement-banner-renderer,
#masthead-ad,
#player-ads
{ display: none !important; }`;
document.documentElement.appendChild(style);

setInterval(() => {
  const p = document.getElementById('movie_player');
  const v = p && p.querySelector('video');
  if (!v || !p.isMuted) return;
  if (p.classList.contains('ad-showing')) {
    if (!v.dataset.adm) {
      v.dataset.adm = p.isMuted() ? 'was' : 'us';
      if (v.dataset.adm === 'us') localStorage.setItem(KEY, '1');
      p.mute();
    }
    let ssap = false;
    try { ssap = /\bSSAP\b/.test(p.getStatsForNerds().debug_info); } catch (e) {}
    if (!ssap && isFinite(v.duration) && v.duration > 0) v.currentTime = v.duration;
  } else if (v.dataset.adm || localStorage.getItem(KEY)) {
    if (v.dataset.adm !== 'was') p.unMute();
    delete v.dataset.adm;
    localStorage.removeItem(KEY);
  }
}, 100);
