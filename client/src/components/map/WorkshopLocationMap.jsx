import React, { useEffect, useRef } from 'react';
import '../../lib/leaflet';
import { MapAttribution } from './MapAttribution';
import { MapPinIcon, ExternalLinkIcon } from '../common/Icons';

export const WorkshopLocationMap = ({
  lat = -6.6022,
  lon = 106.8015,
  workshopAddress = 'Jl. Suryakencana No. 112, Bogor',
  providerName = 'Penjahit Barokah',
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
        center: [lat, lon],
        zoom: 15,
        zoomControl: true,
        attributionControl: false,
      });

      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const customIcon = window.L.divIcon({
        className: 'custom-workshop-pin',
        html: `<div style="background-color: #C2410C; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #FFFFFF; box-shadow: 0 2px 4px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: bold;">K</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      window.L.marker([lat, lon], { icon: customIcon })
        .addTo(map)
        .bindPopup(`<b>${providerName}</b><br><span style="font-size:12px">${workshopAddress}</span>`);

      mapInstanceRef.current = map;
    } catch {}

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [lat, lon, workshopAddress, providerName]);

  const mapExternalUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;

  return (
    <div className={`w-full flex flex-col gap-3 ${className}`}>
      <div className="relative w-full h-64 sm:h-72 bg-paper border border-hairline rounded-md overflow-hidden">
        <div ref={mapContainerRef} className="w-full h-full" />
        <div className="absolute bottom-2 right-2 z-[400]">
          <MapAttribution />
        </div>
      </div>

      <div className="p-3.5 bg-surface border border-hairline rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <MapPinIcon className="w-5 h-5 text-brick shrink-0 mt-0.5" />
          <div className="flex flex-col">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Alamat Kios Resmi</span>
            <span className="text-sm font-medium text-ink">{workshopAddress}</span>
          </div>
        </div>

        <a
          href={mapExternalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-brick bg-paper hover:bg-hairline/60 border border-hairline rounded-md shrink-0 transition-colors duration-150"
        >
          <span>Buka di aplikasi peta</span>
          <ExternalLinkIcon className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};
