'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { blockedByPreference, type ResolvedMediaDefinition } from '@storefront/lib/media';
import {
  useHidePosterOnFirstFrame,
  usePauseOnReducedMotion,
  useVisibilityPlayback,
} from '@storefront/lib/media-playback';

interface SectionVideoProps {
  media: ResolvedMediaDefinition;
  rootMargin?: string;
  mediaClassName?: string;
  controlClassName?: string;
}

export default function SectionVideo({
  media,
  rootMargin = '400px 0px 400px 0px',
  mediaClassName = 'video-watermark-cloak',
  controlClassName = 'absolute bottom-4 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80',
}: SectionVideoProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPausedRef = useRef(false);
  const startedRef = useRef(false);
  const [attached, setAttached] = useState(false);
  const [showPoster, setShowPoster] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [canControl, setCanControl] = useState(false);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (!blockedByPreference()) setAttached(true);
      },
      { rootMargin, threshold: 0 },
    );
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [rootMargin]);

  useEffect(() => {
    if (!attached || startedRef.current) return;
    const video = videoRef.current;
    if (!video) return;
    startedRef.current = true;
    setCanControl(true);
    video.play().catch(() => {});
  }, [attached]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !attached) return;
    const syncPlaying = () => setPlaying(!video.paused);
    const onFailure = () => {
      setFailed(true);
      setShowPoster(true);
    };
    syncPlaying();
    if (video.error) onFailure();
    video.addEventListener('playing', syncPlaying);
    video.addEventListener('pause', syncPlaying);
    video.addEventListener('error', onFailure);
    const sources = video.querySelectorAll('source');
    sources.forEach((source) => source.addEventListener('error', onFailure));
    return () => {
      video.removeEventListener('playing', syncPlaying);
      video.removeEventListener('pause', syncPlaying);
      video.removeEventListener('error', onFailure);
      sources.forEach((source) => source.removeEventListener('error', onFailure));
    };
  }, [attached]);

  usePauseOnReducedMotion(videoRef, userPausedRef);

  const hidePoster = useCallback(() => setShowPoster(false), []);
  useHidePosterOnFirstFrame(videoRef, hidePoster);

  const canResume = useCallback(() => startedRef.current, []);
  useVisibilityPlayback(videoRef, { userPausedRef, canResume });

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      userPausedRef.current = false;
      startedRef.current = true;
      video.play().catch(() => {});
    } else {
      userPausedRef.current = true;
      video.pause();
    }
  };

  return (
    <div ref={wrapRef} className="absolute inset-0 z-0 overflow-hidden">
      {showPoster && (
        <picture className="absolute inset-0" aria-hidden="true">
          {media.poster.sources.map((source) => (
            <source key={source.type} srcSet={source.src} type={source.type} sizes="100vw" />
          ))}
          <img
            src={media.poster.fallbackSrc}
            alt=""
            width={media.poster.width}
            height={media.poster.height}
            loading="lazy"
            className={`h-full w-full object-cover ${mediaClassName}`}
          />
        </picture>
      )}
      <video
        ref={videoRef}
        className={`absolute inset-0 h-full w-full object-cover ${mediaClassName}`}
        loop
        muted
        playsInline
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => {
          setFailed(true);
          setShowPoster(true);
        }}
      >
        {attached &&
          media.sources.map((source) => (
            <source
              key={source.src}
              src={source.src}
              type={source.type}
              media={source.media}
              onError={() => {
                setFailed(true);
                setShowPoster(true);
              }}
            />
          ))}
      </video>
      {canControl && !failed && (
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={playing ? 'Pause background video' : 'Play background video'}
          aria-pressed={playing}
          className={controlClassName}
        >
          {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
