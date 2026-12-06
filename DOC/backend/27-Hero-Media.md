# Hero media — assets, encoding and delivery

Homepage hero video/poster definitions live in
`tuw-website/src/storefront/lib/media.ts`; playback lifecycle in
`tuw-website/src/app/_components/HeroMedia.tsx`. Local public assets are the
default. Set `NEXT_PUBLIC_MEDIA_BASE_URL` (see `tuw-website/.env.example`)
to prefix an alternate origin later; absolute URLs are never rewritten.

## Production assets (versioned, immutable-cache ready)

| file | origin | size |
|---|---|---|
| `public/videos/hero-mobile-1280-crf26-v1.mp4` | 1920×960 source → 1280×640, libx264 CRF 26 preset slow, High@4.2, faststart, no audio | 5,458,693 B |
| `public/videos/hero-desktop-1600-crf24-v1.mp4` | 1920×960 source → 1600×800, libx264 CRF 24 preset slow, High@4.2, faststart, no audio | 10,019,338 B |
| `public/videos/posters/hero-gate-1600.avif` | frame at t=2s, 1600×800, libaom-av1 CRF 38 speed 6 | 59,292 B |
| `public/videos/posters/hero-gate-1600.webp` | same frame, libwebp quality 65 | 136,592 B |

Original `public/videos/hero-video.mp4` (1920×960, moov at end, unused AAC
track) is retained untouched. Reproduce with FFmpeg 6.1.1 (essentials build):

```bash
ffmpeg -i hero-video.mp4 -map 0:v:0 -vf scale=1600:800:flags=lanczos -c:v libx264 -profile:v high -level 4.2 -pix_fmt yuv420p -crf 24 -preset slow -color_primaries bt709 -color_trc bt709 -colorspace bt709 -an -movflags +faststart hero-desktop-1600-crf24-v1.mp4
ffmpeg -i hero-video.mp4 -map 0:v:0 -vf scale=1280:640:flags=lanczos -c:v libx264 -profile:v high -level 4.2 -pix_fmt yuv420p -crf 26 -preset slow -color_primaries bt709 -color_trc bt709 -colorspace bt709 -an -movflags +faststart hero-mobile-1280-crf26-v1.mp4
ffmpeg -ss 2 -i hero-video.mp4 -frames:v 1 -vf scale=1600:800:flags=lanczos -c:v libaom-av1 -pix_fmt yuv420p -crf 38 -speed 6 hero-gate-1600.avif
ffmpeg -ss 2 -i hero-video.mp4 -frames:v 1 -vf scale=1600:800:flags=lanczos -c:v libwebp -quality 65 hero-gate-1600.webp
```

## Loading policy

SSR `<source media>` selection (mobile ≤767px, desktop above) with
`preload="none"`; a parse-time inline script calls `play()` only when
reduced-motion / Save-Data / 2G preferences allow it, so blocked
preferences transfer zero video bytes and the poster remains. Playback
pauses offscreen/hidden and resumes on return unless the visitor paused
manually. Media errors retain the poster without retry loops.

## Below-fold order-section video

`public/videos/order-section-1280-crf27-v1.mp4` (698,208 B) replaces the
below-fold `h4.mp4` background in the "Made When You Order It" section:
1280×720, libx264 CRF 27 preset slow, faststart, no audio (the source also
carried an unused AAC track and ~1 MB of free-box junk; the stream-copy
remux alone saves 34%). Poster frames `order-fabric-1280.avif` (7,249 B) /
`.webp` (24,182 B) come from t=2s. Definition: `ORDER_MEDIA` in `media.ts`;
lifecycle: `SectionVideo.tsx` — sources attach only within 400px of the
viewport, playback starts when meaningfully visible, and the shared
preference/visibility hooks in `media-playback.ts` keep pause semantics
identical to the hero. The original `h4.mp4` is retained untouched.

Deferred-image rules from the same pass: fitting-room stage images and
product-card images use native `loading="lazy"`; the fitting room decodes
only the current look plus the next two selections once within 300px of
the viewport (other looks decode on demand during transitions). Next.js
emits Link preload headers for eager shell images, so eager/lazy choices
are visible in the response `Link` header — keep non-critical images lazy.

Inline scripts in the storefront today: the introduction bootstrap
(`intro.ts`), the hero parse-time play script (`media.ts`
`buildHeroPlayScript`), and JSON-LD data blocks. If a Content-Security-Policy
is introduced later, these need per-script hashes (or nonces) scoped to
`script-src` — do not add a blanket `'unsafe-inline'`. No CSP exists in the
repo today; this is a documented prerequisite, not a configured policy.

## Future CDN requirements (not yet configured)

Byte-range (`206`) responses, correct content types, versioned immutable
URLs with `Cache-Control: public, max-age=31536000, immutable`. Ordinary
playback needs no CORS; only frame-capture/canvas use would. Do not proxy
media through the app server.
