import React, { useState, useEffect } from 'react';
import { getProviderCoverage, updateProviderCoverage } from '../../api/provider';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { ArrowLeftIcon, MapPinIcon, CheckCircleIcon } from '../../components/common/Icons';

export const ProviderCoveragePage = ({ onNavigate }) => {
    const { showToast: addToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [districts, setDistricts] = useState([]);
    const [radiusKm, setRadiusKm] = useState(10);
    const [baseAddress, setBaseAddress] = useState('');
    const [saving, setSaving] = useState(false);

    const handleNav = (path) => {
        if (onNavigate) {
            onNavigate(path);
        } else {
            window.location.href = path;
        }
    };

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        getProviderCoverage().then(data => {
            setDistricts(data.districts);
            setRadiusKm(data.radiusKm);
            setBaseAddress(data.baseAddress);
            setLoading(false);
        }).catch(err => {
            setLoadError(err.message || 'Gagal memuat data.');
            setLoading(false);
        });
    }, [reloadKey]);

    const handleToggleDistrict = (index) => {
        const next = [...districts];
        next[index].active = !next[index].active;
        setDistricts(next);
    };

    const handleSave = () => {
        const activeCount = districts.filter(d => d.active).length;
        if (activeCount === 0) {
            addToast({ type: 'warning', message: 'Pilih minimal 1 kecamatan wilayah layanan Anda.' });
            return;
        }

        setSaving(true);
        updateProviderCoverage(districts, radiusKm)
            .then(() => {
                setSaving(false);
                addToast({
                    type: 'success',
                    message: 'Pengaturan wilayah layanan dan radius berhasil diperbarui.'
                });
            })
            .catch(() => {
                setSaving(false);
                addToast({ type: 'error', message: 'Gagal menyimpan wilayah layanan.' });
            });
    };

    if (loading) {
        return (
            <div className="w-full space-y-6">
                <LoadingSkeleton lines={4} />
                <LoadingSkeleton lines={8} />
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="w-full">
                <ErrorState message={loadError} onRetry={() => setReloadKey((k) => k + 1)} />
            </div>
        );
    }

    return (
        <div className="w-full space-y-8">
            <div className="space-y-1 border-b border-sage-pastel pb-4">
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra')} 
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-sage-muted hover:text-forest mb-1"
                >
                    <ArrowLeftIcon className="w-4 h-4" />
                    Kembali ke Ringkasan Kios
                </button>
                <h1 className="text-2xl font-bold tracking-tight text-forest-dark">Cakupan Wilayah Layanan Panggilan</h1>
                <p className="text-xs text-sage-muted">Tentukan kecamatan dan radius jarak maksimal panggilan teknisi untuk layanan onsite</p>
            </div>

            <div className="card-surface p-5 space-y-2">
                <span className="text-xs font-medium text-forest">Titik Pusat Pangkalan / Kios</span>
                <p className="text-base font-semibold text-forest-dark flex items-center gap-1.5">
                    <MapPinIcon className="w-4 h-4 text-forest" />
                    {baseAddress}
                </p>
                <p className="text-xs text-sage-muted">
                    *Alamat pangkalan fisik digunakan sebagai acuan perhitungan perkiraan jarak panggilan teknisi menuju alamat pelanggan.
                </p>
            </div>

            <div className="card-surface p-5 sm:p-6 space-y-5">
                <div className="border-b border-hairline pb-3">
                    <h2 className="text-base font-semibold text-forest-dark">1. Radius Maksimal Panggilan (Kilometer)</h2>
                    <p className="text-xs text-sage-muted">Jarak perkiraan terjauh dari titik pangkalan yang bersedia Anda layani dengan biaya transport wajar.</p>
                </div>

                <div className="space-y-3 max-w-md">
                    <div className="flex items-center justify-between text-sm">
                        <span className="text-sage-muted">Radius Panggilan:</span>
                        <span className="font-bold text-forest text-lg tabular-nums">{radiusKm} km</span>
                    </div>
                    <input 
                        type="range"
                        min="3"
                        max="25"
                        step="1"
                        value={radiusKm}
                        onChange={(e) => setRadiusKm(Number(e.target.value))}
                        className="w-full accent-forest cursor-pointer"
                    />
                    <div className="flex justify-between text-[11px] text-sage-muted">
                        <span>3 km (Sekitar Pangkalan)</span>
                        <span>15 km</span>
                        <span>25 km (Antar Kecamatan)</span>
                    </div>
                </div>
            </div>

            <div className="card-surface p-5 sm:p-6 space-y-5">
                <div className="border-b border-hairline pb-3">
                    <h2 className="text-base font-semibold text-forest-dark">2. Saringan Kecamatan yang Dilayani (Area Pilot)</h2>
                    <p className="text-xs text-sage-muted">Centang kecamatan yang masuk dalam cakupan kerja harian Anda.</p>
                </div>

                <div className="divide-y divide-hairline">
                    {districts.map((item, idx) => (
                        <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <input
                                    type="checkbox"
                                    id={item.id}
                                    checked={item.active}
                                    onChange={() => handleToggleDistrict(idx)}
                                    className="w-4 h-4 mt-0.5 accent-forest"
                                />
                                <div>
                                    <label htmlFor={item.id} className="text-sm font-semibold text-forest-dark cursor-pointer">
                                        Kecamatan {item.name}
                                    </label>
                                    <p className="text-xs text-sage-muted mt-0.5">{item.notes}</p>
                                </div>
                            </div>

                            <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full shrink-0 ${item.active ? 'text-leaf bg-leaf/10 border border-leaf/25' : 'text-sage-muted bg-cream border border-hairline'}`}>
                                {item.active ? 'Aktif Dilayani' : 'Di Luar Jangkauan'}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-cream border border-hairline p-4 text-xs text-sage-muted space-y-1 rounded-xl">
                <p className="font-semibold text-forest-dark flex items-center gap-1.5">
                    <CheckCircleIcon className="w-4 h-4 text-leaf" />
                    Transparansi Peta OpenStreetMap untuk Calon Pelanggan
                </p>
                <p className="leading-relaxed">
                    Halaman profil jasa Anda di katalog publik menampilkan lingkaran perkiraan jangkauan (<span className="tabular-nums">{radiusKm} km</span>) berpusat di kecamatan pangkalan tanpa mempublikasikan koordinat privat rumah Anda.
                </p>
            </div>

            <div className="flex justify-end pt-2">
                <Button 
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleSave}
                >
                    {saving ? 'Menyimpan...' : 'Simpan Pengaturan Wilayah'}
                </Button>
            </div>
        </div>
    );
};
