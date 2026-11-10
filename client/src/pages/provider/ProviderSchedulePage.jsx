import React, { useState, useEffect } from 'react';
import { getProviderSchedule, updateProviderSchedule } from '../../api/provider';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { ArrowLeftIcon, PlusIcon, TrashIcon, ClockIcon } from '../../components/common/Icons';

export const ProviderSchedulePage = ({ onNavigate }) => {
    const { showToast: addToast } = useToast();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [reloadKey, setReloadKey] = useState(0);
    const [weekly, setWeekly] = useState([]);
    const [unavailabilities, setUnavailabilities] = useState([]);

    const [newBlockedDate, setNewBlockedDate] = useState('');
    const [newBlockedReason, setNewBlockedReason] = useState('');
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
        getProviderSchedule().then(data => {
            setWeekly(data.weekly);
            setUnavailabilities(data.unavailabilities);
            setLoading(false);
        }).catch(err => {
            setLoadError(err.message || 'Gagal memuat data.');
            setLoading(false);
        });
    }, [reloadKey]);

    const handleToggleDay = (index) => {
        const next = [...weekly];
        next[index].isOpen = !next[index].isOpen;
        setWeekly(next);
    };

    const handleTimeChange = (index, field, value) => {
        const next = [...weekly];
        next[index][field] = value;
        setWeekly(next);
    };

    const handleAddBlockedDate = (e) => {
        e.preventDefault();
        if (!newBlockedDate || !newBlockedReason.trim()) {
            addToast({ type: 'error', message: 'Tanggal libur dan alasan cuti wajib diisi.' });
            return;
        }

        const newEntry = {
            id: `blk-${Date.now()}`,
            date: newBlockedDate,
            reason: newBlockedReason
        };

        setUnavailabilities([...unavailabilities, newEntry]);
        setNewBlockedDate('');
        setNewBlockedReason('');
        addToast({ type: 'info', message: 'Tanggal libur ditambahkan ke daftar. Klik Simpan Perubahan Jadwal untuk menerapkan.' });
    };

    const handleRemoveBlockedDate = (id) => {
        setUnavailabilities(unavailabilities.filter(u => u.id !== id));
    };

    const handleSaveSchedule = () => {
        setSaving(true);
        updateProviderSchedule(weekly, unavailabilities)
            .then(() => {
                setSaving(false);
                addToast({
                    type: 'success',
                    message: 'Jadwal kerja mingguan dan tanggal libur berhasil disimpan.'
                });
            })
            .catch(() => {
                setSaving(false);
                addToast({ type: 'error', message: 'Gagal menyimpan perubahan jadwal.' });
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
            <div className="space-y-1 border-b border-hairline pb-4">
                <button 
                    type="button"
                    onClick={() => handleNav('/mitra')} 
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-brick mb-1"
                >
                    <ArrowLeftIcon className="w-4 h-4" />
                    Kembali ke Ringkasan Kios
                </button>
                <h1 className="text-2xl font-bold tracking-tight text-ink">Jadwal Operasional & Tanggal Libur</h1>
                <p className="text-xs text-ink-soft">Atur ketersediaan jam kerja mingguan serta tanggal blokir agar penawaran tidak bentrok dengan waktu istirahat</p>
            </div>

            <div className="bg-surface border border-hairline p-6 space-y-5">
                <div className="border-b border-hairline pb-3">
                    <h2 className="text-base font-bold text-ink">1. Jam Kerja Mingguan</h2>
                    <p className="text-xs text-ink-soft">Hari dan rentang jam pengerjaan yang tersedia untuk menerima order panggilan maupun kios.</p>
                </div>

                <div className="divide-y divide-hairline">
                    {weekly.map((day, idx) => (
                        <div key={day.day} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 w-36">
                                <input
                                    type="checkbox"
                                    id={`day-${idx}`}
                                    checked={day.isOpen}
                                    onChange={() => handleToggleDay(idx)}
                                    className="w-4 h-4 accent-brick"
                                />
                                <label htmlFor={`day-${idx}`} className={`text-sm font-bold ${day.isOpen ? 'text-ink' : 'text-ink-soft line-through'}`}>
                                    {day.day}
                                </label>
                            </div>

                            {day.isOpen ? (
                                <div className="flex items-center gap-2 text-xs">
                                    <ClockIcon className="w-4 h-4 text-ink-soft" />
                                    <input
                                        type="time"
                                        value={day.startTime}
                                        onChange={(e) => handleTimeChange(idx, 'startTime', e.target.value)}
                                        className="px-2 py-1 bg-paper border border-hairline focus:outline-none focus:ring-1 focus:ring-brick tabular-nums"
                                    />
                                    <span>s.d.</span>
                                    <input
                                        type="time"
                                        value={day.endTime}
                                        onChange={(e) => handleTimeChange(idx, 'endTime', e.target.value)}
                                        className="px-2 py-1 bg-paper border border-hairline focus:outline-none focus:ring-1 focus:ring-brick tabular-nums"
                                    />
                                    <span className="text-ink-soft">WIB</span>
                                </div>
                            ) : (
                                <span className="text-xs font-semibold px-2 py-0.5 bg-paper text-rust-red border border-hairline">
                                    Tutup / Istirahat
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <div className="bg-surface border border-hairline p-6 space-y-5">
                <div className="border-b border-hairline pb-3">
                    <h2 className="text-base font-bold text-ink">2. Blokir Tanggal Tidak Tersedia (Cuti / Libur)</h2>
                    <p className="text-xs text-ink-soft">Sistem secara otomatis menolak dan memperingatkan pelanggan jika memilih tanggal cuti Anda.</p>
                </div>

                <form onSubmit={handleAddBlockedDate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-paper p-4 border border-hairline">
                    <div className="sm:col-span-4">
                        <Input 
                            label="Pilih Tanggal Libur"
                            type="date"
                            value={newBlockedDate}
                            onChange={(e) => setNewBlockedDate(e.target.value)}
                            required
                        />
                    </div>
                    <div className="sm:col-span-6">
                        <Input 
                            label="Alasan Libur / Cuti"
                            placeholder="Contoh: Acara Keluarga / Servis Kendaraan"
                            value={newBlockedReason}
                            onChange={(e) => setNewBlockedReason(e.target.value)}
                            required
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <Button type="submit" variant="secondary" size="md" className="w-full">
                            <PlusIcon className="w-4 h-4 mr-1" />
                            Tambah
                        </Button>
                    </div>
                </form>

                <div className="space-y-2">
                    {unavailabilities.length === 0 ? (
                        <p className="text-xs text-ink-soft italic py-2">Belum ada tanggal libur yang diblokir.</p>
                    ) : (
                        unavailabilities.map((item) => (
                            <div key={item.id} className="flex items-center justify-between p-3 bg-paper border border-hairline text-xs">
                                <div>
                                    <p className="font-bold text-ink">{item.date}</p>
                                    <p className="text-ink-soft">{item.reason}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveBlockedDate(item.id)}
                                    className="p-1.5 text-ink-soft hover:text-rust-red transition-colors"
                                    title="Hapus Tanggal Libur"
                                >
                                    <TrashIcon className="w-4 h-4" />
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </div>

            <div className="flex justify-end pt-2">
                <Button 
                    type="button"
                    variant="primary"
                    size="md"
                    onClick={handleSaveSchedule}
                >
                    {saving ? 'Menyimpan...' : 'Simpan Perubahan Jadwal'}
                </Button>
            </div>
        </div>
    );
};
