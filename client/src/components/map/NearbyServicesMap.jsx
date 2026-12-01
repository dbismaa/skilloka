import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from '../../lib/leaflet';
import { MapAttribution } from './MapAttribution';
import { Button } from '../common/Button';
import { SearchIcon, StarIcon, XIcon } from '../common/Icons';
import { formatRupiah, formatDistanceKm, serviceModeLabels } from '../../messages';

const BRICK = '#46733A';
const INK = '#1E2B1A';
const DEFAULT_CENTER = [-6.5971, 106.7972];

/** Layanan dengan titik peta yang sama (mis. beberapa jasa dari satu mitra) digabung menjadi satu penanda. */
function groupByPoint(services) {
  const groups = new Map();
  for (const s of services) {
    const p = s.map_point;
    if (!p) continue;
    const key = `${p.latitude.toFixed(5)},${p.longitude.toFixed(5)},${p.kind}`;
    if (!groups.has(key)) groups.set(key, { key, lat: p.latitude, lng: p.longitude, kind: p.kind, items: [] });
    groups.get(key).items.push(s);
  }
  return [...groups.values()];
}

// Kios = kotak gelap (lokasi usaha yang pasti); panggilan = lingkaran bata (titik perkiraan wilayah mitra)
function markerIcon(kind, count, active) {
  const size = active ? 34 : 28;
  const shape = kind === 'workshop' ? '6px' : '50%';
  const bg = kind === 'workshop' ? INK : BRICK;
  return L.divIcon({
    className: '',
    html: `<div style="width:${size}px;height:${size}px;border-radius:${shape};background:${bg};border:2px solid #fff;
      box-shadow:0 1px 4px rgba(0,0,0,.35)${active ? `,0 0 0 4px ${bg}33` : ''};color:#fff;font:700 12px/1 system-ui,sans-serif;
      display:flex;align-items:center;justify-content:center;">${count > 1 ? count : ''}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const userIcon = () =>
  L.divIcon({
    className: '',
    html: '<div style="width:16px;height:16px;border-radius:50%;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 2px #2563EB55,0 1px 4px rgba(0,0,0,.4)"></div>',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });

/**
 * Peta "Lihat Sekitar": sebaran layanan, posisi pengguna, dan lingkaran jangkauan mitra yang dipilih.
 * - services   : kartu layanan dari API (memakai map_point, provider.service_radius_km, distance_km)
 * - userPoint  : { lat, lng } posisi pengguna / pusat wilayah terpilih (opsional)
 * - onSearchArea(bounds) : dipanggil saat pengguna menekan "Cari di area peta ini"
 * - fitKey     : ubah nilainya untuk meminta peta menyesuaikan tampilan ke hasil baru
 */
export const NearbyServicesMap = ({
  services = [],
  userPoint = null,
  userPointLabel = 'Lokasi Anda',
  onSearchArea,
  onOpenService,
  fitKey = 0,
  loading = false,
  className = '',
}) => {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const programmaticMove = useRef(false);
  const [selectedKey, setSelectedKey] = useState(null);
  const [moved, setMoved] = useState(false);

  const groups = useMemo(() => groupByPoint(services), [services]);
  const selected = groups.find((g) => g.key === selectedKey) || null;
  const withoutPoint = services.length - groups.reduce((n, g) => n + g.items.length, 0);

  // Buat peta satu kali
  useEffect(() => {
    if (!containerRef.current) return undefined;
    const map = L.map(containerRef.current, { center: DEFAULT_CENTER, zoom: 12, zoomControl: true, attributionControl: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    map.on('moveend', () => {
      if (programmaticMove.current) programmaticMove.current = false;
      else setMoved(true);
    });
    map.on('click', () => setSelectedKey(null));
    mapRef.current = map;
    // Ukuran wadah baru pasti setelah tata letak selesai (mis. saat berpindah dari tampilan daftar)
    const timer = setTimeout(() => map.invalidateSize(), 50);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Gambar ulang penanda setiap data / pilihan berubah
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    if (userPoint) {
      L.marker([userPoint.lat, userPoint.lng], { icon: userIcon(), keyboard: false, zIndexOffset: 1000 })
        .bindTooltip(userPointLabel, { direction: 'top', offset: [0, -8] })
        .addTo(layer);
    }
    for (const g of groups) {
      const active = g.key === selectedKey;
      const marker = L.marker([g.lat, g.lng], {
        icon: markerIcon(g.kind, g.items.length, active),
        title: g.items.map((s) => s.title).join(', '),
        zIndexOffset: active ? 500 : 0,
      }).addTo(layer);
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedKey(g.key);
      });
      // Lingkaran jangkauan hanya untuk layanan panggilan yang sedang dipilih
      if (active && g.kind === 'area') {
        const radiusKm = Math.max(...g.items.map((s) => Number(s.provider.service_radius_km) || 0));
        if (radiusKm > 0) {
          L.circle([g.lat, g.lng], { radius: radiusKm * 1000, color: BRICK, weight: 1.5, fillColor: BRICK, fillOpacity: 0.1, interactive: false }).addTo(layer);
        }
      }
    }
  }, [groups, selectedKey, userPoint, userPointLabel]);

  // Sesuaikan tampilan ke hasil pencarian baru (bukan saat pengguna sendiri yang menggeser peta)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const points = groups.map((g) => [g.lat, g.lng]);
    if (userPoint) points.push([userPoint.lat, userPoint.lng]);
    if (!points.length) return;
    programmaticMove.current = true;
    if (points.length === 1) map.setView(points[0], 14);
    else map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
    setMoved(false);
    setSelectedKey(null);
  }, [fitKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearchArea = () => {
    const map = mapRef.current;
    if (!map || !onSearchArea) return;
    const b = map.getBounds();
    setMoved(false);
    onSearchArea({ minLat: b.getSouth(), maxLat: b.getNorth(), minLng: b.getWest(), maxLng: b.getEast() });
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <div className="relative w-full h-[420px] sm:h-[520px] bg-cream border border-sage-pastel rounded-md overflow-hidden">
        <div ref={containerRef} className="w-full h-full" role="application" aria-label="Peta sebaran layanan di sekitar Anda" />

        {onSearchArea && moved && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[500]">
            <Button size="sm" variant="secondary" onClick={handleSearchArea} loading={loading} className="shadow-md whitespace-nowrap">
              <SearchIcon className="w-4 h-4" />
              <span>Cari di area peta ini</span>
            </Button>
          </div>
        )}

        <div className="absolute bottom-2 right-2 z-[400]">
          <MapAttribution />
        </div>

        {selected && (
          <div className="absolute inset-x-2 bottom-10 sm:bottom-12 z-[500] max-h-[55%] overflow-y-auto bg-white border border-sage-bar rounded-md shadow-lg">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-sage-pastel sticky top-0 bg-white">
              <span className="text-xs font-bold text-forest-dark truncate">
                {selected.items[0].provider.display_name}
                {selected.kind === 'workshop' ? ' · lokasi kios' : ' · perkiraan wilayah mitra'}
              </span>
              <button type="button" onClick={() => setSelectedKey(null)} className="p-1 rounded text-sage-muted hover:text-forest-dark" aria-label="Tutup">
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <ul className="divide-y divide-sage-pastel">
              {selected.items.map((s) => {
                const hasReviews = s.provider.reviews_count > 0;
                return (
                  <li key={s.id} className="p-3 flex items-center gap-3">
                    <img src={s.image_url} alt="" className="w-14 h-14 rounded object-cover bg-cream shrink-0" loading="lazy" />
                    <div className="min-w-0 flex-1 flex flex-col gap-0.5">
                      <span className="text-sm font-bold text-forest-dark line-clamp-2 leading-snug">{s.title}</span>
                      <span className="text-xs text-sage-muted">
                        {serviceModeLabels[s.service_mode] || s.service_mode}
                        {formatDistanceKm(s.distance_km) ? ` · ${formatDistanceKm(s.distance_km)}` : ''}
                      </span>
                      <span className="text-xs text-forest-dark flex items-center gap-2">
                        <b className="tabular-nums">Mulai {formatRupiah(s.base_price)}</b>
                        {hasReviews && (
                          <span className="inline-flex items-center gap-0.5 text-sage-muted">
                            <StarIcon className="w-3 h-3 text-amber-500" filled />
                            <span className="tabular-nums">{Number(s.provider.rating).toFixed(1)}</span>
                          </span>
                        )}
                      </span>
                    </div>
                    <Button size="sm" variant="primary" onClick={() => onOpenService && onOpenService(s.id)} className="shrink-0">
                      Lihat Detail
                    </Button>
                  </li>
                );
              })}
            </ul>
            {selected.kind === 'workshop' && selected.items[0].map_point.address && (
              <p className="px-3 py-2 text-xs text-sage-muted border-t border-sage-pastel">{selected.items[0].map_point.address}</p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sage-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-full bg-forest border border-white shadow" /> Jasa panggilan (titik perkiraan wilayah mitra)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] bg-forest-dark border border-white shadow" /> Kios / bengkel
        </span>
        {userPoint && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-blue-600 border border-white shadow" /> {userPointLabel}
          </span>
        )}
        {withoutPoint > 0 && <span>{withoutPoint} layanan belum memiliki titik di peta.</span>}
      </div>
    </div>
  );
};
