import React from 'react';
import { CheckIcon, ClockIcon, AlertCircleIcon, InfoIcon } from './Icons';
import { statusTranslations } from '../../messages';

export const StatusPill = ({ domain = 'booking', status, className = '' }) => {
  const domainDict = statusTranslations[domain] || {};
  const label = domainDict[status] || status;

  const isSuccess = ['completed', 'accepted', 'approved', 'active', 'published', 'resolved'].includes(status);
  const isWarning = ['pending', 'pending_review', 'submitted', 'on_the_way', 'in_progress', 'awaiting_buyer_approval', 'quoted', 'open'].includes(status);
  const isDanger = ['cancelled', 'rejected', 'declined', 'suspended', 'disputed', 'expired', 'closed'].includes(status);

  let colorClasses = 'bg-cream text-sage-muted border-hairline';
  let IconComponent = InfoIcon;

  if (isSuccess) {
    colorClasses = 'bg-leaf/10 text-leaf border-leaf/25';
    IconComponent = CheckIcon;
  } else if (isWarning) {
    colorClasses = 'bg-turmeric/10 text-turmeric border-turmeric/25';
    IconComponent = ClockIcon;
  } else if (isDanger) {
    colorClasses = 'bg-rust-red/10 text-rust-red border-rust-red/25';
    IconComponent = AlertCircleIcon;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${colorClasses} ${className}`}
    >
      <IconComponent className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
