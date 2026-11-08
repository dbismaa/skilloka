import React, { useRef } from 'react';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  WashingMachineIcon,
  ScissorsIcon,
  AirVentIcon,
  CpuIcon,
  PipeIcon,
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
  const scrollRef = useRef(null);

  const getCategoryIcon = (slug) => {
    switch (slug) {
      case 'servis-mesin-cuci':
        return WashingMachineIcon;
      case 'jahit-permak':
        return ScissorsIcon;
      case 'servis-kulkas-ac':
        return AirVentIcon;
      case 'elektronik':
        return CpuIcon;
      case 'pompa-air':
        return PipeIcon;
      default:
        return WrenchIcon;
    }
  };

  const handleScroll = (offset) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    }
  };

  return (
    <div className={`relative w-full flex items-center ${className}`}>
      <button
        type="button"
        onClick={() => handleScroll(-220)}
        aria-label="Geser ke kiri"
        className="hidden md:flex absolute -left-3 z-10 w-8 h-8 rounded-full bg-surface border border-hairline hover:border-border text-ink-soft hover:text-ink shadow-sm items-center justify-center transition-colors"
      >
        <ChevronLeftIcon className="w-4 h-4" />
      </button>

      <div
        ref={scrollRef}
        className="w-full overflow-x-auto no-scrollbar flex items-stretch gap-2.5 py-1.5 px-0.5"
      >
        <button
          type="button"
          onClick={() => onSelectCategory(null)}
          className={`group flex items-center gap-2 px-3.5 py-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all duration-150 border select-none shrink-0 ${
            selectedCategory === null
              ? 'bg-paper border-brick text-ink shadow-[inset_0_-2px_0_0_#C2410C]'
              : 'bg-surface text-ink-soft hover:text-ink border-hairline hover:border-border hover:bg-paper/70'
          }`}
        >
          <div
            className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
              selectedCategory === null
                ? 'bg-brick text-white'
                : 'bg-paper text-ink-soft group-hover:text-ink border border-hairline'
            }`}
          >
            <WrenchIcon className="w-3.5 h-3.5" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-ink">Semua Kategori</span>
            {totalCount > 0 && (
              <span
                className={`tabular-nums text-[11px] px-1.5 py-0.2 rounded font-bold ${
                  selectedCategory === null
                    ? 'bg-brick/10 text-brick'
                    : 'bg-paper text-ink-soft border border-hairline'
                }`}
              >
                {totalCount}
              </span>
            )}
          </div>
        </button>

        {categories.map((cat) => {
          const isSelected = String(selectedCategory) === String(cat.id);
          const IconComp = getCategoryIcon(cat.slug);
          const count = countsByCategory[cat.id];

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`group flex items-center gap-2 px-3.5 py-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all duration-150 border select-none shrink-0 ${
                isSelected
                  ? 'bg-paper border-brick text-ink shadow-[inset_0_-2px_0_0_#C2410C]'
                  : 'bg-surface text-ink-soft hover:text-ink border-hairline hover:border-border hover:bg-paper/70'
              }`}
            >
              <div
                className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                  isSelected
                    ? 'bg-brick text-white'
                    : 'bg-paper text-ink-soft group-hover:text-ink border border-hairline'
                }`}
              >
                <IconComp className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-ink">{cat.name}</span>
                {count !== undefined && count !== null && (
                  <span
                    className={`tabular-nums text-[11px] px-1.5 py-0.2 rounded font-bold ${
                      isSelected
                        ? 'bg-brick/10 text-brick'
                        : 'bg-paper text-ink-soft border border-hairline'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => handleScroll(220)}
        aria-label="Geser ke kanan"
        className="hidden md:flex absolute -right-3 z-10 w-8 h-8 rounded-full bg-surface border border-hairline hover:border-border text-ink-soft hover:text-ink shadow-sm items-center justify-center transition-colors"
      >
        <ChevronRightIcon className="w-4 h-4" />
      </button>
    </div>
  );
};
