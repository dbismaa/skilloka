import React from 'react';
import { WashingMachineIcon, ScissorsIcon, CpuIcon, PipeIcon, WrenchIcon, ListIcon } from '../common/Icons';

const ICON_BY_SLUG = {
  'elektronik-rumah-tangga': WashingMachineIcon,
  'jahit-dan-permak': ScissorsIcon,
  'kebersihan-rumah': PipeIcon,
  'perbaikan-rumah': WrenchIcon,
  'jasa-digital': CpuIcon,
};

/** Deretan kategori berbentuk pil yang bisa digulir mendatar di layar sempit. */
export const CategoryChips = ({
  categories = [],
  selectedCategory = null,
  onSelectCategory,
  countsByCategory = {},
  totalCount = 0,
  className = '',
}) => {
  const chips = [
    { id: null, name: 'Semua', icon: ListIcon, count: totalCount || undefined },
    ...categories.map((c) => ({ id: c.id, name: c.name, icon: ICON_BY_SLUG[c.slug] || WrenchIcon, count: countsByCategory[c.id] })),
  ];

  return (
    <div className={`-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto ${className}`}>
      <div className="flex items-center gap-2 w-max sm:w-auto sm:flex-wrap py-1" role="group" aria-label="Kategori jasa">
        {chips.map(({ id, name, icon: Icon, count }) => {
          const active = id === null ? selectedCategory === null : String(selectedCategory) === String(id);
          return (
            <button
              key={id ?? 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(id)}
              className={`btn-tactile inline-flex items-center gap-2 pl-2 pr-3.5 min-h-[40px] rounded-full text-sm font-medium whitespace-nowrap border shrink-0 ${
                active ? 'bg-forest border-forest text-white shadow-xs' : 'bg-white border-hairline text-forest-dark hover:border-hairline-strong hover:bg-sage-pastel/50'
              }`}
            >
              <span className={`w-7 h-7 rounded-full flex items-center justify-center ${active ? 'bg-white/20' : 'bg-sage-pastel text-forest'}`}>
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span>{name}</span>
              {count !== undefined && count !== null && (
                <span className={`tabular-nums text-xs font-medium ${active ? 'text-white/80' : 'text-sage-muted'}`}>{count}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
