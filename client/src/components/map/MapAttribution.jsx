import React from 'react';

export const MapAttribution = ({ className = '' }) => {
  return (
    <div
      className={`text-[11px] text-sage-muted bg-white/90 px-2 py-1 rounded border border-sage-pastel inline-block select-none ${className}`}
    >
      <span>Data peta </span>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="text-forest font-semibold hover:underline"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
};
