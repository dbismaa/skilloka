import React, { useState } from 'react';
import { SearchIcon } from '../common/Icons';
import { Button } from '../common/Button';
import { AreaOptions } from './AreaOptions';
import { serviceModeLabels } from '../../messages';

export const SearchBar = ({
  initialKeyword = '',
  initialCategory = '',
  initialArea = '',
  initialMode = '',
  categories = [],
  areas = [],
  cities = [],
  onSearch,
  className = '',
}) => {
  const [keyword, setKeyword] = useState(initialKeyword);
  const [category, setCategory] = useState(initialCategory);
  const [area, setArea] = useState(initialArea);
  const [mode, setMode] = useState(initialMode);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSearch) {
      onSearch({
        keyword,
        category_id: category,
        area_id: area,
        service_mode: mode,
      });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`w-full bg-surface border border-hairline rounded-md p-3 sm:p-4 flex flex-col gap-3 ${className}`}
    >
      <div className="relative w-full">
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Cari jasa (misal: servis mesin cuci, permak jeans)..."
          className="w-full min-h-[46px] pl-10 pr-4 py-2.5 text-base text-ink bg-paper/60 border border-border focus:border-brick rounded-md transition-colors placeholder:text-ink-soft/70 focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2"
        />
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-soft">
          <SearchIcon className="w-5 h-5 text-ink-soft" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <select
          value={area}
          aria-label="Kecamatan"
          onChange={(e) => setArea(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2"
        >
          <option value="">Semua Kecamatan</option>
          <AreaOptions areas={areas} cities={cities} />
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2"
        >
          <option value="">Semua Kategori Jasa</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-brick focus-visible:outline-offset-2"
        >
          <option value="">Semua Mode Layanan</option>
          {Object.entries(serviceModeLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex justify-end pt-1">
        <Button type="submit" variant="primary" size="md" className="w-full sm:w-auto px-6">
          <SearchIcon className="w-4 h-4 text-white" />
          <span>Cari Jasa</span>
        </Button>
      </div>
    </form>
  );
};
