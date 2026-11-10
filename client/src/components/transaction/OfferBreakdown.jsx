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
      className={`w-full bg-surface border border-hairline rounded-md p-5 sm:p-6 flex flex-col gap-5 ${className}`}
    >
      <div className="flex flex-col gap-1 pb-4 border-b border-hairline">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-ink tracking-wider uppercase">
            RINCIAN SURAT PENAWARAN (VERSI #{offer.version})
          </span>
          <span className="text-xs px-2 py-0.5 rounded bg-paper text-ink-soft border border-hairline font-semibold">
            {offer.service_title}
          </span>
        </div>
        <p className="text-xs text-ink-soft">
          Diterbitkan oleh <b className="text-ink">{offer.provider.display_name}</b> &bull; Basis di {offer.provider.base_area_name}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-ink uppercase tracking-wider">Lingkup Pekerjaan yang Disepakati</span>
        <div className="p-3.5 bg-paper rounded-md border border-hairline text-sm text-ink leading-relaxed">
          {offer.scope_description}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-ink uppercase tracking-wider">Komponen Rincian Biaya</span>
        <div className="border border-hairline rounded-md overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-paper border-b border-hairline text-ink font-bold">
              <tr>
                <th className="py-2.5 px-3">Uraian Komponen</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Jenis</th>
                <th className="py-2.5 px-3 text-center">Jml</th>
                <th className="py-2.5 px-3 text-right">Tarif Satuan</th>
                <th className="py-2.5 px-3 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline bg-surface">
              {offer.items.map((item, idx) => (
                <tr key={idx} className="hover:bg-paper/40 transition-colors">
                  <td className="py-2.5 px-3 font-medium text-ink">
                    <div>{item.label}</div>
                    <span className="text-[10px] text-ink-soft sm:hidden">
                      {itemTypeLabels[item.item_type] || item.item_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-ink-soft hidden sm:table-cell">
                    {itemTypeLabels[item.item_type] || item.item_type}
                  </td>
                  <td className="py-2.5 px-3 text-center tabular-nums text-ink">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums text-ink-soft">
                    {formatRupiah(item.unit_price)}
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-ink">
                    {formatRupiah(item.subtotal || item.quantity * item.unit_price)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-hairline bg-paper/60 font-bold text-ink">
              <tr>
                <td colSpan={3} className="py-3 px-3 text-sm">
                  TOTAL KESEPAKATAN AWAL
                </td>
                <td colSpan={2} className="py-3 px-3 text-right text-base text-brick tabular-nums">
                  {formatRupiah(offer.total_amount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        <div className="p-3 bg-paper rounded-md border border-hairline flex flex-col gap-1 text-xs">
          <div className="flex items-center gap-1.5 text-ink font-semibold">
            <ClockIcon className="w-3.5 h-3.5 text-brick" />
            <span>Rencana Jadwal Kerja:</span>
          </div>
          <span className="text-ink font-medium">
            {formatDateTimeWib(offer.planned_start_at)} s/d {formatDateTimeWib(offer.planned_end_at)}
          </span>
        </div>

        {offer.valid_until && (
          <div className="p-3 bg-paper rounded-md border border-hairline flex flex-col gap-1 text-xs">
            <div className="flex items-center gap-1.5 text-ink font-semibold">
              <InfoIcon className="w-3.5 h-3.5 text-turmeric" />
              <span>Masa Berlaku Penawaran:</span>
            </div>
            <span className="text-ink-soft">
              Berlaku hingga <b className="text-ink">{formatDateTimeWib(offer.valid_until)}</b>
            </span>
          </div>
        )}
      </div>

      <div className="p-3 bg-paper rounded-md border border-hairline text-xs text-ink-soft flex items-start gap-2">
        <InfoIcon className="w-4 h-4 text-brick shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          {messages.disclaimer.payment} Perubahan biaya di lapangan akibat suku cadang tambahan hanya sah jika diajukan melalui persetujuan tertulis di sistem.
        </p>
      </div>
    </div>
  );
};
