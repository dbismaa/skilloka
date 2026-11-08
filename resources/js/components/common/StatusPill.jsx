import React from 'react';
import { CheckIcon, ClockIcon, AlertCircleIcon, InfoIcon } from './Icons';
import { statusTranslations } from '../../messages';

export const StatusPill = ({ domain = 'booking', status, className = '' }) => {
  const domainDict = statusTranslations[domain] || {};
  const label = domainDict[status] || status;

  const isSuccess = ['completed', 'accepted', 'approved', 'active'].includes(status);
  const isWarning = ['pending', 'pending_review', 'submitted', 'on_the_way', 'in_progress', 'awaiting_customer_approval', 'quoted'].includes(status);
  const isDanger = ['cancelled', 'rejected', 'declined', 'suspended', 'disputed', 'expired'].includes(status);

  let colorClasses = 'bg-paper text-ink-soft border-hairline';
  let IconComponent = InfoIcon;

  if (isSuccess) {
    colorClasses = 'bg-leaf/10 text-leaf border-leaf/30';
    IconComponent = CheckIcon;
  } else if (isWarning) {
    colorClasses = 'bg-turmeric/10 text-turmeric border-turmeric/30';
    IconComponent = ClockIcon;
  } else if (isDanger) {
    colorClasses = 'bg-rust-red/10 text-rust-red border-rust-red/30';
    IconComponent = AlertCircleIcon;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border ${colorClasses} ${className}`}
    >
      <IconComponent className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
