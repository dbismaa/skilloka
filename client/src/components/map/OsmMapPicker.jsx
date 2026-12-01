import React, { useEffect, useRef, useState } from 'react';
import '../../lib/leaflet';
import { MapAttribution } from './MapAttribution';
import { Button } from '../common/Button';
import { AlertModal } from '../common/AlertModal';
import { MapPinIcon, SearchIcon, AlertCircleIcon } from '../common/Icons';
import { proxyOsmReverse, proxyOsmSearch } from '../../api/buyer';

export const OsmMapPicker = ({
  initialLat = -6.5971,
  initialLon = 106.806,
  onLocationChange,
  className = '',
}) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const [currentLat, setCurrentLat] = useState(initialLat);
  const [currentLon, setCurrentLon] = useState(initialLon);
  const [searchQuery, setSearchQuery] = useState('');
  const [geocodingBusy, setGeocodingBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Geser pin untuk menentukan titik tepat');
  const [alertModal, setAlertModal] = useState({ isOpen: false, title: '', message: '' });

  useEffect(() => {
    if (!mapContainerRef.current || !window.L) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    try {
      const map = window.L.map(mapContainerRef.current, {
        center: [currentLat, currentLon],
        zoom: 16,
        zoomControl: true,
        attributionControl: false,
      });

      window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const customPin = window.L.divIcon({
        className: 'custom-draggable-pin',
        html: `<div style="background-color: #46733A; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.4); cursor: grab;"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });

      const marker = window.L.marker([currentLat, currentLon], {
        icon: customPin,
        draggable: true,
      }).addTo(map);

      marker.on('dragend', async () => {
        const position = marker.getLatLng();
        const lat = Number(position.lat.toFixed(5));
        const lon = Number(position.lng.toFixed(5));
        setCurrentLat(lat);
        setCurrentLon(lon);
        setStatusMessage('Mencari nama jalan...');
        try {
          const res = await proxyOsmReverse(lat, lon);
          setStatusMessage(res.display_name || 'Titik berhasil diperbarui');
          if (onLocationChange) {
            onLocationChange({
              latitude: lat,
              longitude: lon,
              addressText: res.display_name,
              districtSuggestion: res.district_suggestion,
              matchedAreaId: res.matched_area_id,
            });
          }
        } catch {
          setGeocodingBusy(true);
          setStatusMessage('Layanan peta sedang sibuk, silakan ketik alamat');
          if (onLocationChange) {
            onLocationChange({
              latitude: lat,
              longitude: lon,
            });
          }
        }
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    } catch {}

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setAlertModal({
        isOpen: true,
        title: 'Deteksi Lokasi Tidak Didukung',
        message: 'Browser Anda tidak mendukung deteksi lokasi otomatis.',
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setCurrentLat(lat);
        setCurrentLon(lon);
        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.setView([lat, lon], 16);
          markerRef.current.setLatLng([lat, lon]);
        }
        setStatusMessage('Mencari nama jalan...');
        try {
          const res = await proxyOsmReverse(lat, lon);
          setStatusMessage(res.display_name || 'Titik berhasil diperbarui');
          if (onLocationChange) {
            onLocationChange({
              latitude: lat,
              longitude: lon,
              addressText: res.display_name,
              districtSuggestion: res.district_suggestion,
              matchedAreaId: res.matched_area_id,
            });
          }
        } catch {
          setGeocodingBusy(true);
          setStatusMessage('Layanan peta sedang sibuk, silakan ketik alamat');
        }
      },
      () => {
        setAlertModal({
          isOpen: true,
          title: 'Izin Lokasi Ditolak',
          message: 'Izin akses lokasi ditolak oleh peramban atau GPS perangkat Anda sedang tidak aktif.',
        });
      }
    );
  };

  // Pencarian sengaja bukan <form>: komponen ini dipakai di dalam formulir lain, dan form bersarang tidak sah di HTML
  const handleSearchAddress = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!searchQuery.trim() || searchQuery.trim().length < 3) {
      setAlertModal({
        isOpen: true,
        title: 'Pencarian Jalan',
        message: 'Ketik minimal 3 karakter untuk mencari nama jalan di peta.',
      });
      return;
    }

    setSearching(true);
    setStatusMessage('Mencari alamat...');
    try {
      const results = await proxyOsmSearch(searchQuery.trim());
      if (results && results.length > 0) {
        const first = results[0];
        const lat = Number(first.lat);
        const lon = Number(first.lon);
        setCurrentLat(lat);
        setCurrentLon(lon);
        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.setView([lat, lon], 16);
          markerRef.current.setLatLng([lat, lon]);
        }
        setStatusMessage(first.display_name);
        if (onLocationChange) {
          onLocationChange({
            latitude: lat,
            longitude: lon,
            addressText: first.display_name,
            districtSuggestion: first.district_suggestion,
            matchedAreaId: first.matched_area_id,
          });
        }
      } else {
        setStatusMessage('Alamat tidak ditemukan di OpenStreetMap.');
      }
    } catch (err) {
      setGeocodingBusy(true);
      setStatusMessage(err.message || 'Layanan peta sedang sibuk, silakan ketik alamat');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className={`w-full flex flex-col gap-3 ${className}`}>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div role="search" className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            aria-label="Cari alamat di peta"
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearchAddress(e)}
            placeholder="Cari nama jalan atau patokan (min. 3 huruf)..."
            className="w-full min-h-[40px] pl-9 pr-16 py-2 text-xs text-forest-dark bg-white border border-sage-bar focus:border-forest rounded-md transition-colors placeholder:text-sage-muted/70"
          />
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-sage-muted">
            <SearchIcon className="w-4 h-4" />
          </div>
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={searching}
            className="absolute inset-y-1 right-1 px-3 bg-cream border border-sage-bar text-forest-dark hover:text-forest rounded text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {searching ? '...' : 'Cari'}
          </button>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleUseMyLocation}
          className="shrink-0 text-xs py-2 px-3"
        >
          <MapPinIcon className="w-3.5 h-3.5 text-forest" />
          <span>Gunakan Lokasi Saya</span>
        </Button>
      </div>

      <div className="relative w-full h-64 sm:h-72 bg-cream border border-sage-pastel rounded-md overflow-hidden">
        <div ref={mapContainerRef} className="w-full h-full" />
        <div className="absolute bottom-2 right-2 z-[400]">
          <MapAttribution />
        </div>
      </div>

      <div className="p-3.5 card-surface flex items-start gap-2.5 text-xs text-forest-dark">
        <MapPinIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
        <div className="flex flex-col gap-0.5 flex-1">
          <span className="font-semibold text-forest-dark">Posisi Pin Saat Ini:</span>
          <span className="text-sage-muted leading-relaxed">{statusMessage}</span>
          <span className="text-[11px] text-sage-muted/70 tabular-nums">
            Koordinat: {currentLat}, {currentLon}
          </span>
        </div>
      </div>

      {geocodingBusy && (
        <div className="p-3 bg-cream border border-turmeric/40 rounded-md flex items-center gap-2 text-xs text-turmeric font-medium">
          <AlertCircleIcon className="w-4 h-4 text-turmeric shrink-0" />
          <span>Layanan peta sedang sibuk, silakan ketik alamat dan patokan rumah secara manual di form bawah.</span>
        </div>
      )}

      <AlertModal
        isOpen={alertModal.isOpen}
        title={alertModal.title}
        message={alertModal.message}
        onClose={() => setAlertModal({ isOpen: false, title: '', message: '' })}
      />
    </div>
  );
};
