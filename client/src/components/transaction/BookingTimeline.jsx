import React from 'react';
import { formatDateTimeWib, statusTranslations } from '../../messages';
import { CheckIcon, ClockIcon, WrenchIcon, MapPinIcon } from '../common/Icons';

export const BookingTimeline = ({ booking, className = '' }) => {
  if (!booking) return null;

  const logs = booking.timeline || [];

  const getStatusIcon = (status) => {
    switch (status) {
      case 'confirmed':
        return CheckIcon;
      case 'on_the_way':
        return MapPinIcon;
      case 'in_progress':
        return WrenchIcon;
      case 'awaiting_buyer_approval':
      case 'completed':
        return CheckIcon;
      default:
        return ClockIcon;
    }
  };

  return (
    <div
      className={`w-full card-surface p-5 flex flex-col gap-4 ${className}`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-hairline">
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-forest-dark">
            Riwayat Perjalanan Pesanan
          </span>
          <span className="text-xs text-sage-muted">
            Kode: <span className="font-semibold text-forest-dark tabular-nums">{booking.booking_code}</span>
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-forest/10 text-forest border border-forest/20">
          {statusTranslations.booking[booking.status] || booking.status}
        </span>
      </div>

      <div className="relative pl-6 sm:pl-8 flex flex-col gap-5 my-1">
        <div className="absolute left-2.5 sm:left-3.5 top-2 bottom-2 w-0.5 bg-hairline" />

        {logs.map((log, idx) => {
          const IconComp = getStatusIcon(log.status);
          const isLatest = idx === logs.length - 1;

          return (
            <div key={idx} className="relative flex flex-col gap-1">
              <div
                className={`absolute -left-6 sm:-left-8 top-0.5 w-5 h-5 rounded-full flex items-center justify-center border-2 border-white ${
                  isLatest
                    ? 'bg-forest text-white shadow-[0_0_0_2px_#46733A]'
                    : 'bg-leaf text-white'
                }`}
              >
                <IconComp className="w-3 h-3" />
              </div>

              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xs font-semibold text-forest-dark">
                  {statusTranslations.booking[log.status] || log.status}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-cream text-sage-muted border border-hairline font-medium">
                  Oleh: {log.actor}
                </span>
                <span className="text-xs text-sage-muted tabular-nums">
                  {formatDateTimeWib(log.timestamp)}
                </span>
              </div>

              {log.note && (
                <p className="text-xs text-sage-muted leading-relaxed bg-cream/70 p-2.5 rounded-lg border border-hairline mt-1">
                  {log.note}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
