import React from 'react';
import { formatRupiah, formatDateTimeWib, messages } from '../../messages';
import { ClockIcon, InfoIcon } from '../common/Icons';

export const OfferBreakdown = ({ offer, className = '' }) => {
  if (!offer) return null;

  const itemTypeLabels = {
    service: 'Jasa Kerja',
    transport: 'Transportasi',
    material: 'Bahan / Part',
  };

  return (
    <div
      className={`w-full card-surface p-5 flex flex-col gap-5 ${className}`}
    >
      <div className="flex flex-col gap-1 pb-4 border-b border-hairline">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-forest-dark tabular-nums">
            Rincian Surat Penawaran <span className="text-sage-muted font-medium">(Versi #{offer.version})</span>
          </span>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-cream text-sage-muted border border-hairline font-medium">
            {offer.service_title}
          </span>
        </div>
        <p className="text-xs text-sage-muted">
          Diterbitkan oleh <span className="font-semibold text-forest-dark">{offer.provider.display_name}</span> &bull; Basis di {offer.provider.base_area_name}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-forest-dark">Lingkup Pekerjaan yang Disepakati</span>
        <div className="p-3.5 bg-cream rounded-lg border border-hairline text-sm text-forest-dark leading-relaxed">
          {offer.scope_description}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-forest-dark">Komponen Rincian Biaya</span>
        <div className="border border-hairline rounded-lg overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream border-b border-hairline text-forest-dark font-semibold">
              <tr>
                <th className="py-2.5 px-3">Uraian Komponen</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Jenis</th>
                <th className="py-2.5 px-3 text-center">Jml</th>
                <th className="py-2.5 px-3 text-right">Tarif Satuan</th>
                <th className="py-2.5 px-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-white">
              {offer.items.map((item, idx) => (
                <tr key={idx} className="hover:bg-cream/50 transition-colors">
                  <td className="py-2.5 px-3 font-medium text-forest-dark">
                    <div>{item.label}</div>
                    <span className="text-[11px] text-sage-muted sm:hidden">
                      {itemTypeLabels[item.item_type] || item.item_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-sage-muted hidden sm:table-cell">
                    {itemTypeLabels[item.item_type] || item.item_type}
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-forest-dark">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-sage-muted">
                    {formatRupiah(item.unit_price)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-forest-dark">
                    {formatRupiah(item.subtotal || item.quantity * item.unit_price)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-hairline bg-cream/70 font-semibold text-forest-dark">
              <tr>
                <td colSpan={3} className="py-3 px-3 text-sm">
                  Total Kesepakatan Awal
                </td>
                <td colSpan={2} className="py-3 px-3 text-right text-base font-bold text-forest tabular-nums">
                  {formatRupiah(offer.total_amount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="p-3.5 bg-cream rounded-lg border border-hairline flex flex-col gap-1 text-xs">
          <div className="flex items-center gap-1.5 text-forest-dark font-semibold">
            <ClockIcon className="w-3.5 h-3.5 text-forest" />
            <span>Rencana Jadwal Kerja</span>
          </div>
          <span className="text-forest-dark font-medium tabular-nums">
            {formatDateTimeWib(offer.planned_start_at)} s/d {formatDateTimeWib(offer.planned_end_at)}
          </span>
        </div>

        {offer.valid_until && (
          <div className="p-3.5 bg-cream rounded-lg border border-hairline flex flex-col gap-1 text-xs">
            <div className="flex items-center gap-1.5 text-forest-dark font-semibold">
              <InfoIcon className="w-3.5 h-3.5 text-turmeric" />
              <span>Masa Berlaku Penawaran</span>
            </div>
            <span className="text-sage-muted tabular-nums">
              Berlaku hingga <span className="font-semibold text-forest-dark">{formatDateTimeWib(offer.valid_until)}</span>
            </span>
          </div>
        )}
      </div>

      <div className="p-3.5 bg-cream rounded-lg border border-hairline text-xs text-sage-muted flex items-start gap-2">
        <InfoIcon className="w-4 h-4 text-forest shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {messages.disclaimer.payment} Perubahan biaya di lapangan akibat suku cadang tambahan hanya sah jika diajukan melalui persetujuan tertulis di sistem.
        </p>
      </div>
    </div>
  );
};
