import React, { useId } from 'react';

interface NeerNetraLogoProps {
  size?: number;
  className?: string;
}

/**
 * Water-drop + eye inspired emblem for NeerNetra.
 * Uses unique gradient IDs via useId() plus solid fallback fills so it renders
 * reliably across Android Chrome, Safari, and multiple simultaneous instances.
 */
export const NeerNetraLogo: React.FC<NeerNetraLogoProps> = ({ size = 44, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const dropGradId = `nn-drop-${uid}`;
  const irisGradId = `nn-iris-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={dropGradId} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1D6B82" />
          <stop offset="55%" stopColor="#183D32" />
          <stop offset="100%" stopColor="#2F7A53" />
        </linearGradient>
        <linearGradient id={irisGradId} x1="25" y1="33" x2="39" y2="47" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B8E85" />
          <stop offset="100%" stopColor="#183D32" />
        </linearGradient>
      </defs>
      {/* Solid outer droplet backing (ensures crisp render on all mobile WebViews) */}
      <path
        d="M32 4C32 4 10 26.5 10 40.5C10 52.4 19.8 60 32 60C44.2 60 54 52.4 54 40.5C54 26.5 32 4 32 4Z"
        fill="#183D32"
      />
      {/* Gradient outer droplet overlay */}
      <path
        d="M32 4C32 4 10 26.5 10 40.5C10 52.4 19.8 60 32 60C44.2 60 54 52.4 54 40.5C54 26.5 32 4 32 4Z"
        fill={`url(#${dropGradId})`}
        stroke="#183D32"
        strokeWidth="1.2"
      />
      {/* Left specular highlight */}
      <path
        d="M27.5 15.5C21.5 23.2 16 32.1 16 40C16 44.8 18 49 21.5 51.8C19.5 48.2 18.8 44.2 19.2 39.8C19.8 33.1 24 24.4 27.5 15.5Z"
        fill="#A5D8E0"
        fillOpacity="0.48"
      />
      {/* Eye sclera */}
      <path
        d="M16.5 40C20.6 32.9 26.1 29.8 32 29.8C37.9 29.8 43.4 32.9 47.5 40C43.4 47.1 37.9 50.2 32 50.2C26.1 50.2 20.6 47.1 16.5 40Z"
        fill="#FAFAF7"
      />
      {/* Iris solid backing + gradient */}
      <circle cx="32" cy="40" r="6.8" fill="#2A746E" />
      <circle cx="32" cy="40" r="6.8" fill={`url(#${irisGradId})`} stroke="#183D32" strokeWidth="1" />
      {/* Pupil */}
      <circle cx="32" cy="40" r="3" fill="#0F261F" />
      {/* Highlight */}
      <circle cx="34.5" cy="37.5" r="1.5" fill="#FFFFFF" />
      {/* Subtle wave line beneath eye */}
      <path
        d="M22 52.4C25.8 50.2 29.2 53.8 33.2 52.2C36.8 50.8 39.6 51.8 42.2 53"
        stroke="#B9DEC8"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};
