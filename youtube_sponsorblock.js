// ==UserScript==
// @name         Sponsorblock
// @version      1.4.0
// @description  Skip sponsor, self-promotion, intro and outro segments automatically
// @author       afreakk
// @author          vongaisberg
// @match        *://*.youtube.com/*
// @exclude      *://*.youtube.com/subscribe_embed?*
// ==/UserScript==
const delay = 1000;
const retryAfterFailureMs = 30000;
const categories = ['sponsor', 'selfpromo', 'intro', 'outro']; // server default is sponsor only

const tryFetchSkipSegments = async (videoID) => {
    try {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(videoID));
        const prefix = [...new Uint8Array(digest)]
            .map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 4);
        const r = await fetch(`https://sponsor.ajay.app/api/skipSegments/${prefix}?categories=${encodeURIComponent(JSON.stringify(categories))}`);
        if (r.status === 404) return []; // no video with this hash prefix has segments
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const entry = (await r.json()).find((e) => e.videoID === videoID);
        return entry ? entry.segments.filter((a) => a.actionType === 'skip').map((a) => [...a.segment, a.category]) : [];
    } catch (e) {
        console.log(`Sponsorblock: failed fetching skipSegments for ${videoID}, reason: ${e}`);
        return null;
    }
};

const segmentsByID = new Map(); // videoID -> [[start, end, category], ...] or 'pending'
const failedAt = new Map();
let lookahead = null; // at most one early re-check pending

// Returns the segments if known; otherwise starts one fetch and returns null.
const segmentsFor = (videoID) => {
    const known = segmentsByID.get(videoID);
    if (known) return known === 'pending' ? null : known;
    if (Date.now() - (failedAt.get(videoID) || 0) < retryAfterFailureMs) return null;
    segmentsByID.set(videoID, 'pending');
    tryFetchSkipSegments(videoID).then((segments) => {
        if (segments) segmentsByID.set(videoID, segments);
        else { segmentsByID.delete(videoID); failedAt.set(videoID, Date.now()); }
    });
    return null;
};

// Pair each <video> with its own player (#movie_player on watch and embed
// pages, #shorts-player, the home-page hover preview) and that player's
// video ID. #movie_player stays alive with the last watch video after you
// leave the watch page, so using its ID for every <video> skipped Shorts
// with the old video's segments. Paused players and ads are left alone.
const skipSegments = () => {
    for (const player of document.querySelectorAll('.html5-video-player')) {
        const v = player.querySelector('video');
        if (!v || v.paused || player.classList.contains('ad-showing')) continue;
        if (typeof player.getVideoData !== 'function') continue;
        const videoID = player.getVideoData().video_id;
        const segments = videoID && segmentsFor(videoID);
        if (!segments) continue;
        for (const [start, end, category] of segments) {
            if (v.currentTime >= start && v.currentTime < end) {
                console.log(`Sponsorblock: skipped ${category} in ${videoID} @${v.currentTime} from ${start} to ${end}`);
                v.currentTime = end;
                return;
            }
            const timeToSponsor = (start - v.currentTime) / v.playbackRate;
            if (timeToSponsor > 0 && timeToSponsor < delay / 1000 && !lookahead) {
                lookahead = setTimeout(() => { lookahead = null; skipSegments(); }, timeToSponsor * 1000);
            }
        }
    }
};
setInterval(skipSegments, delay);
