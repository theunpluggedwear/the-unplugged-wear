'use client';

import { useEffect, type RefObject } from 'react';

export function useHidePosterOnFirstFrame(
  videoRef: RefObject<HTMLVideoElement | null>,
  onHide: () => void,
): void {
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;
    const hide = () => {
      if (!cancelled) onHide();
    };
    video.addEventListener('playing', hide, { once: true });
    const withFrame = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (callback: () => void) => number;
    };
    withFrame.requestVideoFrameCallback?.(() => hide());
    return () => {
      cancelled = true;
    };
  }, [videoRef, onHide]);
}

export function useVisibilityPlayback(
  videoRef: RefObject<HTMLVideoElement | null>,
  options: {
    userPausedRef: RefObject<boolean>;
    canResume: () => boolean;
  },
): void {
  const { userPausedRef, canResume } = options;
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const resume = () => {
      if (!userPausedRef.current && canResume()) {
        video.play().catch(() => {});
      }
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) resume();
          else if (!video.paused) video.pause();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(video);
    const onVisibility = () => {
      if (document.hidden) {
        if (!video.paused) video.pause();
      } else {
        resume();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [videoRef, userPausedRef, canResume]);
}

export function usePauseOnReducedMotion(
  videoRef: RefObject<HTMLVideoElement | null>,
  userPausedRef: RefObject<boolean>,
): void {
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      if (!event.matches) return;
      (userPausedRef as { current: boolean }).current = true;
      const video = videoRef.current;
      if (video) {
        video.dataset.tuwUserPaused = '1';
        video.pause();
      }
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [videoRef, userPausedRef]);
}
