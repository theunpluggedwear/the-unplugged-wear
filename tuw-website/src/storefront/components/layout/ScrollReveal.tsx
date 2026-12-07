'use client';

import { useEffect } from 'react';


const ATOMIC_TAGS = new Set([
  'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'A', 'BUTTON', 'IMG', 'PICTURE', 'VIDEO', 'SVG', 'svg', 'CANVAS',
  'IFRAME', 'FORM', 'TABLE', 'LABEL', 'INPUT', 'SELECT', 'TEXTAREA', 'BLOCKQUOTE', 'FIGURE', 'DL', 'PRE',
]);
const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'BR', 'HR', 'LINK', 'META']);
const MEDIA_TAGS = new Set(['IMG', 'PICTURE', 'VIDEO', 'FIGURE']);

const EXCLUDED = '[data-reveal-skip], [role="dialog"], dialog, .vfr-room, .tuw-reveal-item';

const SPLIT_HEIGHT_RATIO = 0.6;
const MIN_ITEM_HEIGHT = 40;
const MIN_UNIT_HEIGHT = 8;
const MAX_DEPTH = 12;
const STAGGER_MS = 80;
const MAX_STAGGER_STEPS = 6;
const SETTLE_FALLBACK_MS = 1800;
const FRESH_INSERT_MS = 1500;

function isHydrated(el: Element) {
  for (const key in el) if (key.startsWith('__reactFiber$')) return true;
  return false;
}

function isVisibleBox(rect: DOMRect) {
  return rect.width > 0 && rect.height >= MIN_UNIT_HEIGHT;
}

function isMediaUnit(el: HTMLElement) {
  if (MEDIA_TAGS.has(el.tagName)) return true;
  const media = el.querySelector('img, video, picture');
  return !!media && (el.textContent ?? '').trim().length < 40;
}

export default function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    const insertedAt = new WeakMap<Node, number>();
    let initialScanDone = false;

    const isFreshInsert = (el: HTMLElement) => {
      const now = performance.now();
      for (let node: HTMLElement | null = el; node && node.tagName !== 'MAIN'; node = node.parentElement) {
        const at = insertedAt.get(node);
        if (at !== undefined) return now - at < FRESH_INSERT_MS;
      }
      return false;
    };

    const reveal = (el: HTMLElement, delayMs = 0) => {
      if (el.dataset.reveal !== 'pending') return;
      observer.unobserve(el);
      if (delayMs) el.style.transitionDelay = `${delayMs}ms`;
      el.dataset.reveal = 'shown';
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        el.removeEventListener('transitionend', onEnd);
        el.dataset.reveal = 'done';
        el.style.removeProperty('transition-delay');
        delete el.dataset.revealKind;
      };
      const onEnd = (event: TransitionEvent) => {
        if (event.target === el && event.propertyName === 'opacity') finish();
      };
      el.addEventListener('transitionend', onEnd);
      window.setTimeout(finish, SETTLE_FALLBACK_MS + delayMs);
    };

    const revealInOrder = (els: HTMLElement[]) => {
      els
        .map((el) => ({ el, rect: el.getBoundingClientRect() }))
        .sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left)
        .forEach(({ el }, index) => reveal(el, Math.min(index, MAX_STAGGER_STEPS) * STAGGER_MS));
    };

    const observer = new IntersectionObserver(
      (entries) => revealInOrder(entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement)),
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    );

    const shouldSplit = (el: HTMLElement, rect: DOMRect, style: CSSStyleDeclaration, depth: number) => {
      if (depth >= MAX_DEPTH || ATOMIC_TAGS.has(el.tagName) || el.childElementCount === 0) return false;
      if (style.position === 'sticky') return true;
      if (rect.height > window.innerHeight * SPLIT_HEIGHT_RATIO) return true;
      if (!style.display.includes('grid') && !style.display.includes('flex')) return false;
      let items = 0;
      for (const child of el.children) {
        if (child.getBoundingClientRect().height >= MIN_ITEM_HEIGHT && ++items >= 2) return true;
      }
      return false;
    };

    const collect = (parent: Element, depth: number, units: HTMLElement[]) => {
      for (const child of parent.children) {
        if (!(child instanceof HTMLElement) && !(child instanceof SVGElement)) continue;
        const el = child as HTMLElement;
        if (IGNORED_TAGS.has(el.tagName) || el.dataset.reveal || el.matches(EXCLUDED)) continue;
        if (!isHydrated(el)) continue;
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.position === 'fixed' || style.position === 'absolute') continue;
        const rect = el.getBoundingClientRect();
        if (!isVisibleBox(rect)) continue;
        if (shouldSplit(el, rect, style, depth)) collect(el, depth + 1, units);
        else units.push(el);
      }
    };

    const scan = () => {
      const units: HTMLElement[] = [];
      document.querySelectorAll('main').forEach((main) => {
        if (!main.closest(EXCLUDED)) collect(main, 0, units);
      });

      const enterNow: HTMLElement[] = [];
      for (const el of units) {
        const rect = el.getBoundingClientRect();
        const sideways = rect.left >= window.innerWidth || rect.right <= 0;
        const onScreen = rect.top < window.innerHeight && rect.bottom > 0 && !sideways;
        if (sideways) {
          el.dataset.reveal = 'done';
          continue;
        }
        if (isMediaUnit(el)) el.dataset.revealKind = 'media';
        if (onScreen) {
          if (initialScanDone && isFreshInsert(el)) {
            el.dataset.reveal = 'pending';
            enterNow.push(el);
          } else {
            el.dataset.reveal = 'done';
            delete el.dataset.revealKind;
          }
        } else {
          el.dataset.reveal = 'pending';
          observer.observe(el);
        }
      }
      initialScanDone = true;

      if (enterNow.length) {
        requestAnimationFrame(() => requestAnimationFrame(() => revealInOrder(enterNow)));
      }
    };

    let timer: number | undefined;
    const scheduleScan = () => {
      if (timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        scan();
      }, 120);
    };
    const mutations = new MutationObserver((records) => {
      const now = performance.now();
      for (const record of records) record.addedNodes.forEach((node) => insertedAt.set(node, now));
      scheduleScan();
    });

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      const pending = target?.closest<HTMLElement>('[data-reveal="pending"]');
      if (pending) reveal(pending);
    };

    scan();
    mutations.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
    document.addEventListener('focusin', onFocusIn);
    window.addEventListener('scroll', scheduleScan, { passive: true });
    window.addEventListener('resize', scheduleScan);
    window.addEventListener('load', scheduleScan);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', scheduleScan);
      window.removeEventListener('resize', scheduleScan);
      window.removeEventListener('load', scheduleScan);
      mutations.disconnect();
      observer.disconnect();
      document.removeEventListener('focusin', onFocusIn);
      document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        el.removeAttribute('data-reveal');
        delete el.dataset.revealKind;
        el.style.removeProperty('transition-delay');
      });
    };
  }, []);

  return null;
}
