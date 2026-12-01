import React, { useState } from 'react';
import { SearchIcon, MapPinIcon } from '../common/Icons';
import { AreaOptions } from './AreaOptions';

/**
 * Bilah pencarian mengambang (dipakai di beranda, menimpa batas bawah hero).
 * Di ponsel isian tersusun ke bawah; di layar lebar menjadi satu baris berbentuk pil.
 */
export const SearchBar = ({
  initialKeyword = '',
  initialCategory = '',
  initialArea = '',
  categories = [],
  areas = [],
  cities = [],
  onSearch,
  className = '',
}) => {
  const [keyword, setKeyword] = useState(initialKeyword);
  const [category, setCategory] = useState(initialCategory);
  const [area, setArea] = useState(initialArea);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (onSearch) onSearch({ keyword, category_id: category, area_id: area, service_mode: '' });
  };

  const field = 'w-full min-h-[46px] bg-white text-sm text-forest-dark rounded-full border border-transparent focus:border-forest transition-colors';

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={`bg-sage-bar p-2.5 rounded-2xl lg:rounded-full shadow-floating grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_auto] gap-2 ${className}`}
    >
      <div className="relative sm:col-span-2 lg:col-span-1">
        <SearchIcon className="w-5 h-5 text-sage-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Cari jasa, mis. servis AC"
          aria-label="Kata kunci jasa"
          className={`${field} pl-12 pr-4 placeholder:text-sage-muted/70`}
        />
      </div>

      <div className="relative">
        <MapPinIcon className="w-4 h-4 text-sage-muted absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Kecamatan" className={`${field} pl-10 pr-4`}>
          <option value="">Semua kecamatan</option>
          <AreaOptions areas={areas} cities={cities} />
        </select>
      </div>

      <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kategori jasa" className={`${field} px-4`}>
        <option value="">Semua kategori</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>

      <button
        type="submit"
        className="sm:col-span-2 lg:col-span-1 min-h-[48px] px-7 rounded-full bg-forest hover:bg-forest-hover text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
      >
        <SearchIcon className="w-4 h-4" />
        Cari Jasa
      </button>
    </form>
  );
};
