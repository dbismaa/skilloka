import React from 'react';

export const LoadingSkeleton = ({ count = 3, className = '' }) => {
  return (
    <div className={`w-full flex flex-col gap-4 ${className}`}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="w-full card-surface p-4 flex flex-col gap-3 animate-pulse"
        >
          <div className="w-full h-44 bg-sage-pastel/60 rounded-lg" />
          <div className="w-3/4 h-5 bg-sage-pastel/70 rounded" />
          <div className="w-1/2 h-4 bg-sage-pastel/50 rounded" />
          <div className="pt-3 border-t border-hairline flex justify-between items-center">
            <div className="w-24 h-5 bg-sage-pastel/60 rounded" />
            <div className="w-20 h-4 bg-sage-pastel/50 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
};
