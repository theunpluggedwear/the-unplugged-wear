export interface MediaSourceDef {
  src: string;
  type: string;
  media?: string;
  width: number;
  height: number;
}

export interface PosterSourceDef {
  src: string;
  type: string;
}

export interface PosterDef {
  sources: PosterSourceDef[];
  fallbackSrc: string;
  width: number;
  height: number;
}

export interface MediaDefinition {
  sources: MediaSourceDef[];
  poster: PosterDef;
  width: number;
  height: number;
}

export interface ResolvedMediaDefinition {
  sources: MediaSourceDef[];
  poster: PosterDef;
  width: number;
  height: number;
}

export function resolveMediaUrl(urlOrPath: string, baseUrl?: string): string {
  if (/^(?:https?:)?\/\//i.test(urlOrPath) || /^(?:data|blob):/i.test(urlOrPath)) {
    return urlOrPath;
  }
  const base = (baseUrl ?? process.env.NEXT_PUBLIC_MEDIA_BASE_URL ?? '').trim().replace(/\/+$/, '');
  const path = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`;
  return base ? `${base}${path}` : path;
}

export const HERO_MEDIA: MediaDefinition = {
  width: 1600,
  height: 800,
  sources: [
    {
      src: '/videos/hero-mobile-1280-crf26-v1.mp4',
      type: 'video/mp4',
      media: '(max-width: 767px)',
      width: 1280,
      height: 640,
    },
    {
      src: '/videos/hero-desktop-1600-crf24-v1.mp4',
      type: 'video/mp4',
      width: 1600,
      height: 800,
    },
  ],
  poster: {
    sources: [{ src: '/videos/posters/hero-gate-1600.avif', type: 'image/avif' }],
    fallbackSrc: '/videos/posters/hero-gate-1600.webp',
    width: 1600,
    height: 800,
  },
};

export function resolveMediaDefinition(definition: MediaDefinition, baseUrl?: string): ResolvedMediaDefinition {
  return {
    width: definition.width,
    height: definition.height,
    sources: definition.sources.map((source) => ({ ...source, src: resolveMediaUrl(source.src, baseUrl) })),
    poster: {
      ...definition.poster,
      sources: definition.poster.sources.map((source) => ({ ...source, src: resolveMediaUrl(source.src, baseUrl) })),
      fallbackSrc: resolveMediaUrl(definition.poster.fallbackSrc, baseUrl),
    },
  };
}

export function resolveHeroMedia(baseUrl?: string): ResolvedMediaDefinition {
  return resolveMediaDefinition(HERO_MEDIA, baseUrl);
}

export const ORDER_MEDIA: MediaDefinition = {
  width: 1280,
  height: 720,
  sources: [
    {
      src: '/videos/order-section-1280-crf27-v1.mp4',
      type: 'video/mp4',
      width: 1280,
      height: 720,
    },
  ],
  poster: {
    sources: [{ src: '/videos/posters/order-fabric-1280.avif', type: 'image/avif' }],
    fallbackSrc: '/videos/posters/order-fabric-1280.webp',
    width: 1280,
    height: 720,
  },
};

export function resolveOrderMedia(baseUrl?: string): ResolvedMediaDefinition {
  return resolveMediaDefinition(ORDER_MEDIA, baseUrl);
}

export const FOOTER_MEDIA: MediaDefinition = {
  width: 640,
  height: 360,
  sources: [
    {
      src: '/videos/footer-hoodie-640-crf28-v1.mp4',
      type: 'video/mp4',
      width: 640,
      height: 360,
    },
  ],
  poster: {
    sources: [{ src: '/videos/posters/footer-hoodie-640.avif', type: 'image/avif' }],
    fallbackSrc: '/videos/posters/footer-hoodie-640.webp',
    width: 640,
    height: 360,
  },
};

export function resolveFooterMedia(baseUrl?: string): ResolvedMediaDefinition {
  return resolveMediaDefinition(FOOTER_MEDIA, baseUrl);
}

type NavConnection = Navigator & {
  connection?: { saveData?: boolean; effectiveType?: string };
};

export function blockedByPreference(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
  const connection = (navigator as NavConnection).connection;
  if (connection?.saveData) return true;
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return true;
  return false;
}

export function buildHeroPlayScript(): string {
  return `(function(){try{
if(document.readyState!=="loading"){return;}
if((${blockedByPreference.toString()})()){return;}
var v=document.getElementById("tuw-hero-video");
if(!v){return;}
window.__tuwHeroPlayRequested=true;
var started=false;
function startPlay(){
if(started){return;}
if(v.dataset&&v.dataset.tuwUserPaused==="1"){return;}
if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){return;}
started=true;var p=v.play();if(p&&p.catch){p.catch(function(){});}
}
var c=navigator.connection;
if(c&&c.effectiveType==="3g"){
var img=document.querySelector("picture img");
if(img&&!img.complete){img.addEventListener("load",startPlay,{once:true});window.setTimeout(startPlay,10000);return;}
}
startPlay();
}catch(e){}})();`;
}
