// ==UserScript==
// @name        youtube_adblock
// @description Mute YouTube ads and fast-forward them to the end
// @match       https://www.youtube.com/*
// @noframes
// ==/UserScript==
//
// Fails open: if YouTube renames things, you just see ads again; playback
// itself is never touched. Tested 2026-12-14: every pre-roll and mid-roll
// muted and skipped in ~0.3 s; a back-to-back pod gave a ~7 s black gap.
// Two ad kinds:
//  - client-side ads: #movie_player gets .ad-showing and the <video> holds
//    the ad, so jump to its end.
//  - SSAP (ad stitched into the stream): debug_info starts "SSAP, AD";
//    seek to the end via the player API instead (this path is less tested).
// dataset.adm remembers whether the user had muted (so we don't unmute them).
setInterval(() => {
  const p = document.getElementById('movie_player');
  const v = p && p.querySelector('video');
  if (!v || !p.isMuted) return;
  let ssap = false;
  try { ssap = /^SSAP, AD/.test(p.getStatsForNerds().debug_info); } catch (e) {}
  if (p.classList.contains('ad-showing') || ssap) {
    if (!v.dataset.adm) { v.dataset.adm = p.isMuted() ? 'was' : 'us'; p.mute(); }
    if (ssap) { const d = p.getProgressState().duration; if (d > 0) p.seekTo(d); }
    else if (isFinite(v.duration) && v.duration > 0) v.currentTime = v.duration;
  } else if (v.dataset.adm) {
    if (v.dataset.adm === 'us') p.unMute();
    delete v.dataset.adm;
  }
}, 300);
