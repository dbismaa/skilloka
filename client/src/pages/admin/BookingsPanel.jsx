import React from 'react';
import { formatDateTimeWib, formatRupiah, serviceModeLabels } from '../../messages';
import { FilterBar, ListPanel, StatusBadge, usePagedList } from './adminShared';

export const bookingStatuses = {
  confirmed: { label: 'Terkonfirmasi', tone: 'neutral' },
  on_the_way: { label: 'Mitra Menuju Lokasi', tone: 'warning' },
  in_progress: { label: 'Sedang Dikerjakan', tone: 'warning' },
  awaiting_buyer_approval: { label: 'Menunggu Persetujuan Hasil', tone: 'warning' },
  awaiting_customer_approval: { label: 'Menunggu Persetujuan Hasil', tone: 'warning' },
  completed: { label: 'Selesai', tone: 'success' },
  cancelled: { label: 'Dibatalkan', tone: 'danger' },
  disputed: { label: 'Dalam Sengketa', tone: 'danger' },
};

const statusOptions = [
  { value: 'all', label: 'Semua pesanan' },
  { value: 'confirmed', label: 'Terkonfirmasi' },
  { value: 'on_the_way', label: 'Mitra menuju lokasi' },
  { value: 'in_progress', label: 'Sedang dikerjakan' },
  { value: 'awaiting_buyer_approval', label: 'Menunggu persetujuan hasil' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
  { value: 'disputed', label: 'Dalam sengketa' },
];

export const BookingsPanel = ({ onNavigate }) => {
  const list = usePagedList('bookings', 'all');

  return (
    <ListPanel
      list={list}
      empty={{
        title: 'Tidak Ada Pesanan',
        description: 'Belum ada pesanan dengan status yang dipilih.',
      }}
      filter={
        <FilterBar
          label="Status pesanan"
          value={list.status}
          onChange={list.setStatus}
          options={statusOptions}
          total={list.total}
          loading={list.loading}
          unit="pesanan"
        />
      }
    >
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-forest-dark">
            <thead className="bg-cream text-xs font-semibold text-sage-muted border-b border-hairline">
              <tr>
                <th className="px-4 py-3">Kode SPK</th>
                <th className="px-4 py-3">Layanan</th>
                <th className="px-4 py-3">Pelanggan</th>
                <th className="px-4 py-3">Penyedia</th>
                <th className="px-4 py-3">Jadwal</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Biaya</th>
                <th className="px-4 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sage-pastel">
              {list.rows.map((b) => {
                const mode = b.service_mode_snapshot || b.service?.service_mode;
                return (
                  <tr key={b.id} className="hover:bg-cream/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-xs tabular-nums text-forest-dark whitespace-nowrap">
                      {b.booking_code || b.id}
                    </td>
                    <td className="px-4 py-3 font-semibold text-forest-dark min-w-[180px] max-w-[240px]">
                      <span className="line-clamp-2">{b.service_title_snapshot || b.service?.title}</span>
                    </td>
                    <td className="px-4 py-3 text-xs min-w-[130px]">
                      <span className="font-semibold block">{b.buyer?.full_name}</span>
                      <span className="text-sage-muted">{b.buyer?.phone}</span>
                    </td>
                    <td className="px-4 py-3 text-xs min-w-[160px]">
                      <span className="font-semibold block">
                        {b.provider_name_snapshot || b.provider?.display_name}
                      </span>
                      <span className="text-sage-muted">{b.provider?.base_area?.name}</span>
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{formatDateTimeWib(b.scheduled_start_at)}</td>
                    <td className="px-4 py-3 text-xs">
                      <span className="px-2 py-0.5 rounded bg-cream border border-sage-pastel text-sage-muted whitespace-nowrap">
                        {serviceModeLabels[mode] || mode}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge map={bookingStatuses} value={b.booking_status} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-forest tabular-nums whitespace-nowrap">
                      {formatRupiah(b.current_amount ?? b.agreed_amount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => onNavigate && onNavigate(`/pesanan/${b.id}`)}
                        className="px-2.5 py-1 text-xs font-semibold bg-cream hover:bg-sage-pastel rounded-full border border-sage-pastel transition-colors text-forest-dark whitespace-nowrap"
                      >
                        Lihat SPK
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ListPanel>
  );
};
