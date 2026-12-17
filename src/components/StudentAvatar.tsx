import { useState } from 'react';
import type { AvatarKey } from '../types';
import { getAvatarEmoji } from '../utils/robotixLogic';

interface StudentAvatarProps {
  avatar: AvatarKey | string;
  photoUrl?: string | null;
  alt?: string;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
}

export function StudentAvatar({
  avatar,
  photoUrl,
  alt = 'Avatar élève',
  sizeClass = 'w-10 h-10',
  textClass = 'text-2xl',
  roundedClass = 'rounded-xl',
}: StudentAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanPhoto = typeof photoUrl === 'string' ? photoUrl.trim() : '';
  const showPhoto = Boolean(cleanPhoto) && !imgFailed;

  if (showPhoto) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} bg-blue-50 border border-blue-200 overflow-hidden shrink-0`}
      >
        <img
          src={cleanPhoto}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} ${roundedClass} ${textClass} bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0`}
    >
      {getAvatarEmoji(avatar)}
    </div>
  );
}
