import React, { useState, useEffect } from 'react';
import { getProviderSchedule, updateProviderSchedule } from '../../api/provider';
import { formatDateWib } from '../../messages';
import { useToast } from '../../context/ToastContext';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { LoadingSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorState } from '../../components/common/ErrorState';
import { ArrowLeftIcon, PlusIcon, TrashIcon, ClockIcon, InfoIcon } from '../../components/common/Icons';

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
        if (unavailabilities.some((u) => u.date === newBlockedDate)) {
            addToast({ type: 'error', message: 'Tanggal tersebut sudah ada di daftar libur.' });
            return;
        }

        const newEntry = {
            id: `blk-${Date.now()}`,
            date: newBlockedDate,
            reason: newBlockedReason.trim()
        };

        setUnavailabilities([...unavailabilities, newEntry]);
        setNewBlockedDate('');
        setNewBlockedReason('');
        addToast({ type: 'info', message: 'Tanggal libur ditambahkan ke daftar. Belum berlaku sampai Anda menekan Simpan Perubahan Jadwal.' });
    };

    const handleRemoveBlockedDate = (id) => {
        setUnavailabilities(unavailabilities.filter(u => u.id !== id));
    };

    const handleSaveSchedule = () => {
        if (saving) return;
        const invalidDay = weekly.find((d) => d.isOpen && (!d.startTime || !d.endTime || d.endTime <= d.startTime));
        if (invalidDay) {
            addToast({ type: 'error', message: `Jam tutup hari ${invalidDay.day} harus setelah jam buka.` });
            return;
        }
        setSaving(true);
        updateProviderSchedule(weekly, unavailabilities)
            .then((data) => {
                setWeekly(data.weekly);
                setUnavailabilities(data.unavailabilities);
                setSaving(false);
                addToast({
                    type: 'success',
                    message: 'Jadwal kerja mingguan dan tanggal libur berhasil disimpan.'
                });
            })
            .catch((err) => {
                setSaving(false);
                addToast({ type: 'error', message: err.message || 'Gagal menyimpan perubahan jadwal.' });
                // Sebagian perubahan bisa saja sudah tersimpan sebelum gagal
                setReloadKey((k) => k + 1);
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
                <h1 className="text-2xl font-bold tracking-tight text-forest-dark">Jadwal Operasional & Tanggal Libur</h1>
                <p className="text-xs text-sage-muted">Atur jam kerja mingguan dan tanggal libur. Sistem memakai keduanya untuk menolak jadwal yang tidak bisa Anda layani.</p>
            </div>

            <div className="bg-cream border border-hairline p-4 flex items-start gap-2.5 text-xs text-sage-muted leading-relaxed rounded-xl">
                <InfoIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
                <div className="space-y-1.5 min-w-0">
                    <p className="font-semibold text-forest-dark">Cara sistem memakai jadwal ini</p>
                    <ul className="list-disc pl-4 space-y-1">
                        <li>Permintaan pelanggan dengan waktu di luar jam kerja mingguan, atau pada hari yang Anda tandai tutup, ditolak otomatis.</li>
                        <li>Permintaan pelanggan yang jatuh pada tanggal libur ditolak otomatis, dan pelanggan diminta memilih tanggal lain.</li>
                        <li>Penawaran Anda sendiri juga ditolak bila jadwalnya jatuh pada tanggal libur atau bentrok dengan pesanan yang masih berjalan. Jam kerja mingguan tidak membatasi penawaran, jadi Anda tetap bisa menawarkan waktu khusus di luar jam buka.</li>
                        <li>Selama jadwal mingguan belum pernah disimpan, Anda dianggap fleksibel: pelanggan boleh meminta hari dan jam apa pun, kecuali tanggal libur.</li>
                    </ul>
                </div>
            </div>

            <div className="card-surface p-5 sm:p-6 space-y-5">
                <div className="border-b border-hairline pb-3">
                    <h2 className="text-base font-semibold text-forest-dark">1. Jam Kerja Mingguan</h2>
                    <p className="text-xs text-sage-muted">Hari tanpa centang dianggap tutup. Seluruh jam memakai WIB.</p>
                </div>

                <div className="divide-y divide-hairline">
                    {weekly.map((day, idx) => (
                        <div key={day.day} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 sm:w-36">
                                <input
                                    type="checkbox"
                                    id={`day-${idx}`}
                                    checked={day.isOpen}
                                    onChange={() => handleToggleDay(idx)}
                                    className="w-4 h-4 accent-forest"
                                />
                                <label htmlFor={`day-${idx}`} className={`text-sm font-semibold ${day.isOpen ? 'text-forest-dark' : 'text-sage-muted line-through'}`}>
                                    {day.day}
                                </label>
                            </div>

                            {day.isOpen ? (
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <ClockIcon className="w-4 h-4 text-sage-muted" />
                                    <input
                                        type="time"
                                        value={day.startTime}
                                        onChange={(e) => handleTimeChange(idx, 'startTime', e.target.value)}
                                        className="px-2.5 py-1.5 bg-cream border border-hairline-strong focus:outline-none focus:border-forest tabular-nums rounded-lg"
                                    />
                                    <span>s.d.</span>
                                    <input
                                        type="time"
                                        value={day.endTime}
                                        onChange={(e) => handleTimeChange(idx, 'endTime', e.target.value)}
                                        className="px-2.5 py-1.5 bg-cream border border-hairline-strong focus:outline-none focus:border-forest tabular-nums rounded-lg"
                                    />
                                    <span className="text-sage-muted">WIB</span>
                                </div>
                            ) : (
                                <span className="text-xs font-medium px-2.5 py-0.5 bg-cream text-rust-red border border-hairline rounded-full">
                                    Tutup / Istirahat
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <div className="card-surface p-5 sm:p-6 space-y-5">
                <div className="border-b border-hairline pb-3">
                    <h2 className="text-base font-semibold text-forest-dark">2. Blokir Tanggal Tidak Tersedia (Cuti / Libur)</h2>
                    <p className="text-xs text-sage-muted">Tiap tanggal diblokir sehari penuh (00.00–23.59 WIB). Permintaan pelanggan dan penawaran Anda pada tanggal ini ditolak otomatis. Pesanan yang sudah terkonfirmasi tidak ikut berubah.</p>
                </div>

                <form onSubmit={handleAddBlockedDate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-cream p-4 border border-hairline rounded-lg">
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
                        <p className="text-xs text-sage-muted italic py-2">Belum ada tanggal libur yang diblokir.</p>
                    ) : (
                        unavailabilities.map((item) => (
                            <div key={item.id} className="flex items-center justify-between p-3 bg-cream border border-sage-pastel text-xs rounded-2xl">
                                <div>
                                    <p className="font-bold text-forest-dark">
                                        {item.date ? formatDateWib(`${item.date}T12:00:00+07:00`) : '-'}
                                        {String(item.id).startsWith('blk-') && (
                                            <span className="ml-2 font-semibold text-turmeric">Belum disimpan</span>
                                        )}
                                    </p>
                                    <p className="text-sage-muted break-words">{item.reason}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveBlockedDate(item.id)}
                                    className="p-1.5 text-sage-muted hover:text-rust-red transition-colors"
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
                    loading={saving}
                    className="w-full sm:w-auto"
                    onClick={handleSaveSchedule}
                >
                    {saving ? 'Menyimpan...' : 'Simpan Perubahan Jadwal'}
                </Button>
            </div>
        </div>
    );
};
