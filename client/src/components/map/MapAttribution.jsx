import React from 'react';

export const MapAttribution = ({ className = '' }) => {
  return (
    <div
      className={`text-[11px] text-ink-soft bg-surface/90 px-2 py-1 rounded border border-hairline inline-block select-none ${className}`}
    >
      <span>Data peta </span>
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="text-brick font-semibold hover:underline"
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
};
