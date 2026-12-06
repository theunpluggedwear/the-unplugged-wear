'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { blockedByPreference, buildHeroPlayScript, resolveHeroMedia } from '@storefront/lib/media';
import {
  useHidePosterOnFirstFrame,
  usePauseOnReducedMotion,
  useVisibilityPlayback,
} from '@storefront/lib/media-playback';

export default function HeroMedia() {
  const media = resolveHeroMedia();
  const videoRef = useRef<HTMLVideoElement>(null);
  const userPausedRef = useRef(false);
  const startedRef = useRef(false);
  const [showPoster, setShowPoster] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [canControl, setCanControl] = useState(false);

  useEffect(() => {
    if (blockedByPreference()) return;
    const video = videoRef.current;
    if (!video) return;
    startedRef.current = true;
    setCanControl(true);
    const alreadyRequested = Boolean((window as Window & { __tuwHeroPlayRequested?: boolean }).__tuwHeroPlayRequested);
    if (!alreadyRequested) video.play().catch(() => {});
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const syncPlaying = () => setPlaying(!video.paused);
    const onFailure = () => {
      setFailed(true);
      setShowPoster(true);
    };
    syncPlaying();
    if (video.networkState === 3 || video.error) onFailure();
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
  }, []);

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
      delete video.dataset.tuwUserPaused;
      startedRef.current = true;
      video.play().catch(() => {});
    } else {
      userPausedRef.current = true;
      video.dataset.tuwUserPaused = '1';
      video.pause();
    }
  };

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden">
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
            fetchPriority="high"
            className="h-full w-full object-cover video-watermark-cloak"
          />
        </picture>
      )}
      <video
        id="tuw-hero-video"
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover video-watermark-cloak"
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
        {media.sources.map((source) => (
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
      <script dangerouslySetInnerHTML={{ __html: buildHeroPlayScript() }} />
      {canControl && !failed && (
        <button
          type="button"
          onClick={togglePlayback}
          aria-label={playing ? 'Pause background video' : 'Play background video'}
          aria-pressed={playing}
          className="absolute bottom-4 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
        >
          {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}
