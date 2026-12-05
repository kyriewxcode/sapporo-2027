import React from 'react';
import { getSceneAvifSrc, getSceneThumbAvifSrc, type SceneVisual } from '../lib/scenes';

export type ScenePictureVariant = 'hero' | 'card' | 'thumb';

interface ScenePictureProps {
  scene: SceneVisual;
  variant: ScenePictureVariant;
  alt?: string;
  className?: string;
  objectPosition?: string;
}

export const ScenePicture: React.FC<ScenePictureProps> = ({
  scene,
  variant,
  alt,
  className,
  objectPosition,
}) => {
  const isHero = variant === 'hero';
  // Serve 100% full original pixel resolution for both hero and card views (zero downscaling).
  // Only the tiny 88x64px drawer thumbnail uses the 320w AVIF (3.6x native Retina pixels).
  const avifSrc =
    variant === 'thumb' ? getSceneThumbAvifSrc(scene.src) : getSceneAvifSrc(scene.src);

  return (
    <picture className="block h-full w-full">
      {avifSrc ? <source type="image/avif" srcSet={avifSrc} /> : null}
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
