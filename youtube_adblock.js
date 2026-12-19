// ==UserScript==
// @name        youtube_adblock
// @description Mute YouTube ads and fast-forward them to the end
// @match       https://www.youtube.com/*
// @noframes
// ==/UserScript==
//
// Fails open: if YouTube renames things, you just see ads again.
// Tested 2026-12-14/15: pre-rolls and mid-rolls muted and skipped in ~1 s;
// a back-to-back pod left ~7 s of blank player between ads (the end card,
// see skipEndCap; added 2026-12-19, not yet seen working on a live card).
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

// After an ad in a pod, YouTube may show a timed end card (advertiser logo,
// "Skip"): a LAYOUT_TYPE_ENDCAP layout, not video, so seeking can't end
// it. A script click on its skip button doesn't work: the player checks
// event.isTrusted and reports "onAbnormalityDetected" instead. So do what the
// button does after that check: onAdUxClicked('skip-button', <card layoutId>).
//
// That call skips whichever ad step is playing, so send it exactly once per
// card, only for the visible card (matched by headline) and only when the
// card has its own skip button. Wait 1-2 s like a person would. The layoutId
// comes from the player response: pre-roll cards are there; a mid-roll card
// whose ad break was fetched later may not be, and is then left alone.
const capDone = new Set();
let capSeen = null;
function skipEndCap(p) {
  const cap = [...p.querySelectorAll('.ytp-video-interstitial-buttoned-centered-layout')]
    .find(e => e.offsetWidth && [...e.querySelectorAll('.ytp-skip-ad-button')].some(b => b.offsetWidth));
  if (!cap || !p.onAdUxClicked) { capSeen = null; return; }
  if (!capSeen) capSeen = Date.now() + 1000 + Math.random() * 1000;
  if (Date.now() < capSeen) return;
  capSeen = Infinity; // one attempt per card
  const caps = new Map();
  const walk = o => {
    if (!o || typeof o !== 'object') return;
    const m = o.adLayoutMetadata;
    if (m?.layoutType === 'LAYOUT_TYPE_ENDCAP')
      caps.set(m.layoutId, o.renderingContent?.videoInterstitialButtonedCenteredLayoutRenderer?.headline?.content);
    for (const k in o) walk(o[k]);
  };
  try { walk(p.getPlayerResponse()); } catch (e) { return; }
  const h = cap.querySelector('[class*="__headline"]')?.textContent.trim();
  let ids = [...caps].filter(([, t]) => t && t.trim() === h).map(([id]) => id);
  if (ids.length !== 1) ids = caps.size === 1 ? [...caps.keys()] : [];
  const id = ids[0];
  if (!id || capDone.has(id)) return;
  capDone.add(id);
  p.onAdUxClicked('skip-button', id);
}

setInterval(() => {
  const p = document.getElementById('movie_player');
  const v = p && p.querySelector('video');
  if (!v || !p.isMuted) return;
  skipEndCap(p);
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
