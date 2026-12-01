import React, { useEffect, useRef } from 'react';
import '../../lib/leaflet';
import { MapAttribution } from './MapAttribution';
import { MapPinIcon } from '../common/Icons';

export const ServiceCoverageMap = ({
  centerLat = -6.5971,
  centerLon = 106.7974,
  radiusKm = 7,
  districts = [],
  baseArea = 'Kec. Bogor Tengah',
  className = '',
}) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || !window.L) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    try {
      const map = window.L.map(mapContainerRef.current, {
        center: [centerLat, centerLon],
        zoom: 12,
        zoomControl: true,
        attributionControl: false,
      });

      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const customIcon = window.L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="background-color: #46733A; width: 18px; height: 18px; border-radius: 50%; border: 2px solid #FFFFFF; box-shadow: 0 1px 3px rgba(0,0,0,0.3);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      window.L.marker([centerLat, centerLon], { icon: customIcon }).addTo(map);

      window.L.circle([centerLat, centerLon], {
        color: '#46733A',
        fillColor: '#46733A',
        fillOpacity: 0.12,
        radius: radiusKm * 1000,
        weight: 1.5,
      }).addTo(map);

      mapInstanceRef.current = map;
    } catch {}

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [centerLat, centerLon, radiusKm]);

  return (
    <div className={`w-full flex flex-col gap-3 ${className}`}>
      <div className="relative w-full h-64 sm:h-72 bg-cream border border-sage-pastel rounded-md overflow-hidden">
        <div ref={mapContainerRef} className="w-full h-full" />
        <div className="absolute bottom-2 right-2 z-[400]">
          <MapAttribution />
        </div>
      </div>

      <div className="p-4 card-surface flex flex-col gap-2">
        <div className="flex items-start gap-2 text-sm text-forest-dark">
          <MapPinIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-forest-dark">Pusat Pangkalan: </span>
            <span className="text-sage-muted">{baseArea} (titik koordinat tersamar demi privasi mitra)</span>
          </div>
        </div>

        {districts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-sage-muted pt-2 border-t border-sage-pastel">
            <span className="font-semibold text-forest-dark">Daftar Kecamatan Terlayani:</span>
            {districts.map((d, idx) => (
              <span key={idx} className="px-2 py-0.5 bg-cream rounded border border-sage-pastel text-forest-dark">
                {d}
              </span>
            ))}
          </div>
        )}

        <p className="text-xs text-sage-muted italic pt-1">
          Estimasi jangkauan ±{radiusKm} km (garis lurus), bukan jaminan kedatangan pasti. Jarak dan kesediaan dikonfirmasi saat penawaran.
        </p>
      </div>
    </div>
  );
};
