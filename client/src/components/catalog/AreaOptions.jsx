import React from 'react';

/**
 * Isi <select> kecamatan yang dikelompokkan per kota (<optgroup>), supaya kecamatan
 * dari kota berbeda tidak tercampur dalam satu daftar panjang.
 */
export const AreaOptions = ({ areas = [], cities = [] }) => {
  const groups = cities
    .map((city) => ({ city, districts: areas.filter((a) => String(a.parent_id) === String(city.id)) }))
    .filter((g) => g.districts.length > 0);
  const grouped = new Set(groups.flatMap((g) => g.districts.map((d) => d.id)));
  const others = areas.filter((a) => !grouped.has(a.id));

  return (
    <>
      {groups.map(({ city, districts }) => (
        <optgroup key={city.id} label={city.name}>
          {districts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </optgroup>
      ))}
      {others.map((a) => (
        <option key={a.id} value={a.id}>
          {a.name}
        </option>
      ))}
    </>
  );
};
