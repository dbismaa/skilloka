import React from 'react';
import { ShieldCheckIcon } from './Icons';
import { badgeLabels } from '../../messages';

export const ProviderBadge = ({ type = 'contact_verified', className = '' }) => {
  const label = badgeLabels[type] || type;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-leaf/10 text-leaf border border-leaf/20 ${className}`}
      title={label}
    >
      <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
