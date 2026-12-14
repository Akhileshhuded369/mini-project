import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
}

export const AquaLogo: React.FC<LogoProps> = ({ className = '', size = 34 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="AquaPredict AI Logo"
    >
      <defs>
        <linearGradient id="aquaDropGrad" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00D9E8" />
          <stop offset="55%" stopColor="#168BFF" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      {/* Outer Water Droplet */}
      <path
        d="M24 4C24 4 9 20.5 9 30.5C9 38.5081 15.7157 44 24 44C32.2843 44 39 38.5081 39 30.5C39 20.5 24 4 24 4Z"
        stroke="url(#aquaDropGrad)"
        strokeWidth="2.4"
        fill="rgba(0, 217, 232, 0.08)"
      />
      {/* Topographical Contour Rings */}
      <path
        d="M15 31C17.5 27.5 21 26 24 26C27 26 30.5 27.5 33 31"
        stroke="#00D9E8"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M17.5 35C19.5 33 21.8 32 24 32C26.2 32 28.5 33 30.5 35"
        stroke="#10B981"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.9"
      />
      {/* AI Neural Nodes */}
      <circle cx="24" cy="18" r="2.2" fill="#F0FAFF" />
      <circle cx="18.5" cy="23.5" r="1.7" fill="#00D9E8" />
      <circle cx="29.5" cy="23.5" r="1.7" fill="#168BFF" />
      <path
        d="M24 20.2V26M24 18L19.8 22.3M24 18L28.2 22.3"
        stroke="#F0FAFF"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
};

