import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERO_MEDIA, ORDER_MEDIA, blockedByPreference, buildHeroPlayScript, resolveHeroMedia, resolveMediaUrl, resolveOrderMedia } from '../src/storefront/lib/media.ts';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => readFileSync(join(repoRoot, relative), 'utf8');

describe('media URL resolution', () => {
  test('relative asset paths pass through without a configured origin', () => {
    assert.equal(resolveMediaUrl('/videos/hero.mp4'), '/videos/hero.mp4');
    assert.equal(resolveMediaUrl('videos/hero.mp4'), '/videos/hero.mp4');
  });

  test('a configured origin prefixes relative paths exactly once', () => {
    assert.equal(
      resolveMediaUrl('/videos/hero.mp4', 'https://cdn.example.com/'),
      'https://cdn.example.com/videos/hero.mp4',
    );
    assert.equal(
      resolveMediaUrl('videos/hero.mp4', 'https://cdn.example.com/media'),
      'https://cdn.example.com/media/videos/hero.mp4',
    );
  });

  test('absolute URLs (CMS-managed media) are preserved verbatim, query included', () => {
    const absolute = 'https://images.example.com/hero.jpg?auto=format&w=1200';
    assert.equal(resolveMediaUrl(absolute, 'https://cdn.example.com'), absolute);
    assert.equal(resolveMediaUrl('//cdn2.example.com/a.mp4'), '//cdn2.example.com/a.mp4');
  });

  test('relative paths keep query strings when an origin is configured', () => {
    assert.equal(
      resolveMediaUrl('/videos/hero.mp4?v=3', 'https://cdn.example.com'),
      'https://cdn.example.com/videos/hero.mp4?v=3',
    );
  });
});

describe('hero media definition', () => {
  test('selects the mobile encode below the md breakpoint, desktop above', () => {
    assert.equal(HERO_MEDIA.sources.length, 2);
    assert.match(HERO_MEDIA.sources[0].media, /max-width: 767px/);
    assert.match(HERO_MEDIA.sources[0].src, /hero-mobile-1280-crf26-v1\.mp4$/);
    assert.equal(HERO_MEDIA.sources[1].media, undefined);
    assert.match(HERO_MEDIA.sources[1].src, /hero-desktop-1600-crf24-v1\.mp4$/);
    for (const source of HERO_MEDIA.sources) assert.equal(source.type, 'video/mp4');
  });

  test('poster offers AVIF first with a WebP fallback and real dimensions', () => {
    assert.equal(HERO_MEDIA.poster.sources[0].type, 'image/avif');
    assert.match(HERO_MEDIA.poster.fallbackSrc, /hero-gate-1600\.webp$/);
    assert.equal(HERO_MEDIA.poster.width, 1600);
    assert.equal(HERO_MEDIA.poster.height, 800);
  });

  test('resolved media applies the origin to video and poster alike', () => {
    const resolved = resolveHeroMedia('https://cdn.example.com/media/');
    assert.equal(resolved.sources[0].src, 'https://cdn.example.com/media/videos/hero-mobile-1280-crf26-v1.mp4');
    assert.equal(resolved.poster.sources[0].src, 'https://cdn.example.com/media/videos/posters/hero-gate-1600.avif');
    assert.equal(resolved.poster.fallbackSrc, 'https://cdn.example.com/media/videos/posters/hero-gate-1600.webp');
  });
});

describe('hero media lifecycle', () => {
  const src = read('src/app/_components/HeroMedia.tsx');

  test('poster hides on the first presented frame, not merely on canplay', () => {
    const hooks = read('src/storefront/lib/media-playback.ts');
    assert.ok(hooks.includes('requestVideoFrameCallback'));
    assert.ok(hooks.includes("addEventListener('playing'"));
    assert.ok(src.includes('useHidePosterOnFirstFrame'));
  });

  test('visibility lifecycle pauses offscreen/hidden and resumes without reload', () => {
    const hooks = read('src/storefront/lib/media-playback.ts');
    assert.ok(hooks.includes('IntersectionObserver'));
    assert.ok(hooks.includes('visibilitychange'));
    assert.equal((src.match(/\.load\(\)/g) || []).length, 0, 'playback starts via play() only; no repeated load() resets');
  });

  test('reduced-motion and data-saver visitors never attach the video', () => {
    const media = read('src/storefront/lib/media.ts');
    assert.ok(media.includes("matchMedia('(prefers-reduced-motion: reduce)')"));
    assert.ok(media.includes('saveData'));
    assert.ok(media.includes('effectiveType'));
  });

  test('a keyboard-accessible pause control exists', () => {
    assert.ok(src.includes('Pause background video'));
    assert.ok(src.includes('Play background video'));
    assert.ok(src.includes('aria-pressed'));
  });

  test('LegacyHome delegates to HeroMedia and keeps no direct video reference', () => {
    const page = read('src/app/_components/LegacyHome.tsx');
    assert.ok(page.includes('<HeroMedia />'));
    assert.ok(!page.includes('/videos/hero-video.mp4'));
    assert.ok(!page.includes('HERO_VIDEO_SRC'));
  });
});

describe('below-fold order-section media', () => {
  test('definition resolves through the same origin rules as the hero', () => {
    assert.equal(ORDER_MEDIA.sources.length, 1);
    assert.match(ORDER_MEDIA.sources[0].src, /order-section-1280-crf27-v1\.mp4$/);
    assert.equal(ORDER_MEDIA.poster.sources[0].type, 'image/avif');
    const resolved = resolveOrderMedia('https://cdn.example.com/media/');
    assert.equal(resolved.sources[0].src, 'https://cdn.example.com/media/videos/order-section-1280-crf27-v1.mp4');
    assert.equal(resolved.poster.fallbackSrc, 'https://cdn.example.com/media/videos/posters/order-fabric-1280.webp');
  });

  test('parse-time hero script is generated from the shared preference gate', () => {
    const script = buildHeroPlayScript();
    assert.ok(script.includes('saveData'));
    assert.ok(script.includes('effectiveType'));
    assert.ok(script.includes('__tuwHeroPlayRequested'));
  });

  test('preference gate is shared between hero and section implementations', () => {
    assert.equal(typeof blockedByPreference, 'function');
    assert.ok(read('src/app/_components/HeroMedia.tsx').includes('blockedByPreference'));
    assert.ok(read('src/app/_components/SectionVideo.tsx').includes('blockedByPreference'));
  });

  test('section video attaches sources only near the viewport', () => {
    const src = read('src/app/_components/SectionVideo.tsx');
    assert.ok(src.includes("rootMargin = '400px 0px 400px 0px'"));
    assert.ok(src.includes('attached &&'));
    assert.ok(src.includes('preload="none"'));
    assert.ok(src.includes('loading="lazy"'));
    assert.ok(src.includes('useVisibilityPlayback'));
  });

  test('hero uses the shared playback hooks without changing its policy surface', () => {
    const src = read('src/app/_components/HeroMedia.tsx');
    assert.ok(src.includes('useVisibilityPlayback'));
    assert.ok(src.includes('useHidePosterOnFirstFrame'));
    assert.ok(src.includes('usePauseOnReducedMotion'));
    assert.ok(src.includes('buildHeroPlayScript()'));
    assert.ok(src.includes('preload="none"'));
  });
});

describe('deferred below-fold images', () => {
  test('fitting room bounds preparation to the current look and likely next picks', () => {
    const src = read('src/storefront/components/commerce/VirtualFittingRoom.tsx');
    assert.ok(src.includes('nearRoom'));
    assert.ok(src.includes("rootMargin: '300px 0px 300px 0px'"));
    assert.ok(src.includes('cards[1]?.image'));
    assert.equal((src.match(/loading="lazy"/g) || []).length >= 3, true);
  });

  test('product cards lazy-load their images', () => {
    assert.ok(read('src/storefront/components/commerce/ProductCard.tsx').includes('loading="lazy"'));
  });
});

describe('cart loading shell', () => {
  test('loading state occupies the empty-state card shell', () => {
    const src = read('src/app/cart/page.tsx');
    assert.ok(src.includes('Loading your bag…'));
    assert.ok(src.includes('mt-6 h-14'), 'loading shell reserves the final button row height');
    assert.ok(src.includes('rounded-3xl bg-white border'), 'loading shell mirrors the final card');
  });
});
