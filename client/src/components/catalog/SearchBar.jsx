import React, { useState, useId } from 'react';
import { SearchIcon } from '../common/Icons';
import { Button } from '../common/Button';
import { serviceModeLabels } from '../../messages';

export const SearchBar = ({
  initialKeyword = '',
  initialCategory = '',
  initialArea = '',
  initialMode = '',
  categories = [],
  areas = [],
  onSearch,
  className = '',
}) => {
  const [keyword, setKeyword] = useState(initialKeyword);
  const [category, setCategory] = useState(initialCategory);
  const [area, setArea] = useState(initialArea);
  const [mode, setMode] = useState(initialMode);

  const kwId = useId();
  const areaId = useId();
  const catId = useId();
  const modeId = useId();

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
    <search>
      <form
        onSubmit={handleSubmit}
        className={`w-full bg-surface border border-hairline rounded-xl p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 ${className}`}
      >
        <div className="relative flex-1 min-w-0">
          <label htmlFor={kwId} className="visually-hidden">
            Kata kunci layanan
          </label>
          <input
            id={kwId}
            name="q"
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            placeholder="Cari servis mesin cuci, tukang atap, jahit..."
            className="w-full min-h-[44px] pl-10 pr-3 py-2 text-base text-ink bg-paper/60 border border-border focus:border-brick rounded-lg transition-colors placeholder:text-ink-soft/70"
          />
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink-soft">
            <SearchIcon className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex items-center gap-2">
          <div className="lg:w-44">
            <label htmlFor={areaId} className="visually-hidden">
              Kecamatan
            </label>
            <select
              id={areaId}
              name="area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-lg transition-colors"
            >
              <option value="">Semua Kecamatan</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:w-44">
            <label htmlFor={catId} className="visually-hidden">
              Kategori jasa
            </label>
            <select
              id={catId}
              name="kategori"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-lg transition-colors"
            >
              <option value="">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:w-40">
            <label htmlFor={modeId} className="visually-hidden">
              Mode layanan
            </label>
            <select
              id={modeId}
              name="mode"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm text-ink bg-paper/60 border border-border focus:border-brick rounded-lg transition-colors"
            >
              <option value="">Semua Mode</option>
              {Object.entries(serviceModeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <Button type="submit" variant="primary" size="md" className="w-full lg:w-auto px-5 shrink-0">
          <SearchIcon className="w-4 h-4 text-white" aria-hidden="true" />
          <span>Cari Jasa</span>
        </Button>
      </form>
    </search>
  );
};
