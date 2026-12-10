import React, { useState } from 'react';
import { Utensils } from 'lucide-react';

interface RecipeImageProps {
  imageUrl?: string;
  illustrationKey?: string;
  title: string;
  category: 'tradisional' | 'modern';
  className?: string;
}

function CulinaryIllustration({
  illustrationKey,
  category,
}: {
  illustrationKey?: string;
  category: 'tradisional' | 'modern';
}) {
  const isPasta = illustrationKey === 'pasta';
  const bgTone =
    category === 'tradisional'
      ? 'from-stone-100 via-zinc-100 to-emerald-50/60'
      : 'from-zinc-100 via-slate-100 to-emerald-50/70';

  return (
    <div
      className={`w-full h-full bg-gradient-to-br ${bgTone} flex flex-col items-center justify-center p-6 relative overflow-hidden`}
      aria-hidden="true"
    >
      {isPasta ? (
        <svg viewBox="0 0 240 180" className="w-44 h-36 text-zinc-800" fill="none">
          <ellipse cx="120" cy="112" rx="84" ry="38" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
          <ellipse cx="120" cy="108" rx="64" ry="26" fill="#FAF5EB" stroke="#E4E4E7" strokeWidth="1.5" />
          <path
            d="M78 106 C92 82, 114 82, 128 104 C140 84, 158 88, 164 106"
            stroke="#D97706"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M84 114 C102 92, 122 92, 138 114 C148 98, 158 102, 160 112"
            stroke="#F59E0B"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M92 120 C110 102, 132 102, 150 120"
            stroke="#B45309"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="106" cy="96" r="6" fill="#57534E" />
          <circle cx="136" cy="98" r="5" fill="#78716C" />
          <circle cx="122" cy="112" r="5.5" fill="#57534E" />
          <path d="M126 84 C132 72, 144 74, 140 86 C134 90, 126 88, 126 84 Z" fill="#15803D" />
          <path d="M98 88 C92 78, 102 74, 106 84 Z" fill="#16A34A" />
        </svg>
      ) : (
        <div className="flex flex-col items-center gap-2 text-zinc-500">
          <div className="w-12 h-12 rounded-full border border-zinc-200 bg-white flex items-center justify-center">
            <Utensils className="w-5 h-5 text-emerald-700" />
          </div>
        </div>
      )}
    </div>
  );
}

export const RecipeImage: React.FC<RecipeImageProps> = ({
  imageUrl,
  illustrationKey,
  title,
  category,
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (!imageUrl || hasError) {
    return (
      <div className={`w-full h-full overflow-hidden bg-zinc-100 ${className}`}>
        <CulinaryIllustration illustrationKey={illustrationKey} category={category} />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={title}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};
