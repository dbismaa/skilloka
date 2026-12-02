import React from 'react';
import {
  WashingMachineIcon,
  ScissorsIcon,
  HomeIcon,
  CpuIcon,
  WrenchIcon,
} from '../common/Icons';

export const CategoryChips = ({
  categories = [],
  selectedCategory = null,
  onSelectCategory,
  countsByCategory = {},
  totalCount = 0,
  className = '',
}) => {
  const getCategoryIcon = (slug) => {
    switch (slug) {
      case 'elektronik-rumah-tangga':
      case 'servis-mesin-cuci':
        return WashingMachineIcon;
      case 'jahit-dan-permak':
      case 'jahit-permak':
        return ScissorsIcon;
      case 'kebersihan-rumah':
        return HomeIcon;
      case 'jasa-digital':
      case 'elektronik':
        return CpuIcon;
      case 'perbaikan-rumah':
      default:
        return WrenchIcon;
    }
  };

  return (
    <div
      role="region"
      aria-label="Filter kategori jasa"
      className={`w-full overflow-x-auto no-scrollbar flex items-stretch gap-2 py-1 ${className}`}
    >
      <button
        type="button"
        aria-pressed={selectedCategory === null}
        onClick={() => onSelectCategory(null)}
        className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors border shrink-0 cursor-pointer ${
          selectedCategory === null
            ? 'bg-brick text-white border-brick'
            : 'bg-surface text-ink hover:bg-paper border-hairline hover:border-border'
        }`}
      >
        <WrenchIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Semua</span>
        {totalCount > 0 && (
          <span
            className={`tabular-nums text-xs px-1.5 py-0.5 rounded font-semibold ${
              selectedCategory === null ? 'bg-white/20 text-white' : 'bg-paper text-ink-soft'
            }`}
          >
            {totalCount}
          </span>
        )}
      </button>

      {categories.map((cat) => {
        const isSelected = String(selectedCategory) === String(cat.id);
        const IconComp = getCategoryIcon(cat.slug);
        const count = countsByCategory[cat.id];

        return (
          <button
            key={cat.id}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelectCategory(cat.id)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors border shrink-0 cursor-pointer ${
              isSelected
                ? 'bg-brick text-white border-brick'
                : 'bg-surface text-ink hover:bg-paper border-hairline hover:border-border'
            }`}
          >
            <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{cat.name}</span>
            {count !== undefined && count !== null && (
              <span
                className={`tabular-nums text-xs px-1.5 py-0.5 rounded font-semibold ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-paper text-ink-soft'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
