import React from 'react';
import { getSceneAvifSrc, getSceneAvifSrcSet, type SceneVisual } from '../lib/scenes';

export type ScenePictureVariant = 'hero' | 'card' | 'thumb';

interface ScenePictureProps {
  scene: SceneVisual;
  variant: ScenePictureVariant;
  alt?: string;
  className?: string;
  objectPosition?: string;
}

const VARIANT_SIZES: Record<Exclude<ScenePictureVariant, 'hero'>, string> = {
  // Desktop 3-col cards are ~320-380px CSS (2x Retina = 640-760px -> 768w AVIF);
  // Mobile 1-col cards on 3x DPR (~360px * 3 = 1080px) -> 1280w full-res AVIF.
  card: '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 360px',
  // Drawer mini-thumbnails are 88x64px CSS (3x Retina = 264px -> 320w AVIF).
  thumb: '88px',
};

export const ScenePicture: React.FC<ScenePictureProps> = ({
  scene,
  variant,
  alt,
  className,
  objectPosition,
}) => {
  const isHero = variant === 'hero';
  const avifSrcSet = isHero ? getSceneAvifSrc(scene.src) : getSceneAvifSrcSet(scene.src);
  const sizes = isHero ? undefined : VARIANT_SIZES[variant];

  return (
    <picture className="block h-full w-full">
      {avifSrcSet ? <source type="image/avif" srcSet={avifSrcSet} sizes={sizes} /> : null}
      <img
        src={scene.src}
        alt={alt ?? scene.alt}
        loading={isHero ? 'eager' : 'lazy'}
        decoding={isHero ? 'sync' : 'async'}
        fetchPriority={isHero ? 'high' : 'auto'}
        className={className}
        style={{ objectPosition: objectPosition ?? scene.position }}
      />
    </picture>
  );
};
