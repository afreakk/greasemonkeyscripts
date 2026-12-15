// ==UserScript==
// @name         Sponsorblock
// @version      1.5.1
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

// A segment you seek into yourself (say, to see an outro's end cards) is
// left alone until playback leaves it; segments you play into are skipped.
// Landing within 1 s of a segment's start doesn't count, so restarting a
// video still skips its intro. Seeks during ads (youtube_adblock) don't count.
const allowed = new WeakMap(); // <video> -> "videoID@start" you sought into
const ourSeek = new WeakSet();
const watched = new WeakSet();
const watchSeeks = (v, player) => {
    if (watched.has(v)) return;
    watched.add(v);
    v.addEventListener('seeking', () => {
        allowed.delete(v);
        if (ourSeek.delete(v) || player.classList.contains('ad-showing')) return;
        const videoID = player.getVideoData().video_id;
        const segments = segmentsByID.get(videoID);
        if (!Array.isArray(segments)) return;
        for (const [start, end] of segments) {
            if (v.currentTime > start + 1 && v.currentTime < end) allowed.set(v, `${videoID}@${start}`);
        }
    });
};

// Pair each <video> with its own player (#movie_player on watch and embed
// pages, #shorts-player, the home-page hover preview) and that player's
// video ID. #movie_player stays alive with the last watch video after you
// leave the watch page, so using its ID for every <video> skipped Shorts
// with the old video's segments. Paused players and ads are left alone.
const skipSegments = () => {
    for (const player of document.querySelectorAll('.html5-video-player')) {
        const v = player.querySelector('video');
        if (!v || v.paused || v.seeking || player.classList.contains('ad-showing')) continue;
        if (typeof player.getVideoData !== 'function') continue;
        watchSeeks(v, player);
        const videoID = player.getVideoData().video_id;
        const segments = videoID && segmentsFor(videoID);
        if (!segments) continue;
        const inside = ([start, end]) => v.currentTime >= start && v.currentTime < end;
        const ok = segments.find((seg) => `${videoID}@${seg[0]}` === allowed.get(v));
        if (!ok || !inside(ok)) allowed.delete(v);
        // Follow back-to-back or overlapping segments in one jump.
        let t = v.currentTime;
        for (let moved = true; moved;) {
            moved = false;
            for (const [start, end, category] of segments) {
                if (t >= start && t < end && `${videoID}@${start}` !== allowed.get(v)) {
                    console.log(`Sponsorblock: skipped ${category} in ${videoID} @${t} from ${start} to ${end}`);
                    t = end;
                    moved = true;
                }
            }
        }
        if (t !== v.currentTime) {
            ourSeek.add(v);
            v.currentTime = t;
            return;
        }
        for (const [start] of segments) {
            const timeToSponsor = (start - v.currentTime) / v.playbackRate;
            if (timeToSponsor > 0 && timeToSponsor < delay / 1000 && !lookahead) {
                lookahead = setTimeout(() => { lookahead = null; skipSegments(); }, timeToSponsor * 1000);
            }
        }
    }
};
setInterval(skipSegments, delay);
