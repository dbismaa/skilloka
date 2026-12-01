import React, { useState } from 'react';
import { ChevronDownIcon, ChevronRightIcon } from '../../components/common/Icons';
import { formatDateTimeWib } from '../../messages';
import { ListPanel, usePagedList } from './adminShared';

const actionLabels = {
  approve_provider_onboarding: 'Menyetujui pengajuan mitra',
  reject_provider_onboarding: 'Menolak pengajuan mitra',
  moderate_service_listing: 'Mengubah status layanan',
  resolve_dispute: 'Menerbitkan putusan sengketa',
  resolve_service_report: 'Menutup laporan layanan',
};

const entityLabels = {
  provider_profile: 'Mitra',
  service: 'Layanan',
  dispute: 'Sengketa',
  service_report: 'Laporan layanan',
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const formatValue = (value) => {
  if (value === null || value === undefined || value === '') return '(kosong)';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (typeof value === 'string') return ISO_DATE.test(value) ? formatDateTimeWib(value) : value;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Hanya kunci yang nilainya berbeda antara data sebelum dan sesudah. */
const diffRows = (before, after) => {
  const a = isPlainObject(before) ? before : {};
  const b = isPlainObject(after) ? after : {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .filter((key) => JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null))
    .map((key) => ({ key, from: a[key], to: b[key] }));
};

const AuditRow = ({ log }) => {
  const [open, setOpen] = useState(false);
  const changes = diffRows(log.before_data, log.after_data);
  const panelId = `audit-diff-${log.id}`;

  return (
    <li className="min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-paper/40 transition-colors"
      >
        <span className="mt-0.5 text-ink-soft shrink-0">
          {open ? <ChevronDownIcon className="w-4 h-4" /> : <ChevronRightIcon className="w-4 h-4" />}
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-ink break-words">
            {actionLabels[log.action] || log.action}
          </span>
          <span className="text-xs text-ink-soft break-words">
            {entityLabels[log.entity_type] || log.entity_type} #{log.entity_id} oleh{' '}
            <strong className="text-ink">{log.admin?.full_name || `Admin #${log.admin_id}`}</strong>
          </span>
          <span className="text-[11px] text-ink-soft tabular-nums">
            {formatDateTimeWib(log.created_at)} - IP {log.ip_address || 'tidak tercatat'} - {changes.length} perubahan
          </span>
        </span>
      </button>

      {open && (
        <div id={panelId} className="px-4 pb-4 pl-11">
          {changes.length === 0 ? (
            <p className="text-xs text-ink-soft">Tidak ada perbedaan data yang tercatat pada tindakan ini.</p>
          ) : (
            <dl className="bg-paper border border-hairline rounded divide-y divide-hairline text-xs">
              {changes.map((c) => (
                <div key={c.key} className="px-3 py-2 flex flex-col sm:flex-row sm:items-baseline gap-x-3 gap-y-0.5">
                  <dt className="font-mono font-bold text-ink sm:w-48 shrink-0 break-all">{c.key}</dt>
                  <dd className="min-w-0 break-words">
                    <span className="text-ink-soft line-through decoration-ink-soft/50">{formatValue(c.from)}</span>
                    <span className="text-ink-soft mx-1.5" aria-label="menjadi">
                      &rarr;
                    </span>
                    <span className="font-semibold text-ink">{formatValue(c.to)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </li>
  );
};

export const AuditPanel = () => {
  const list = usePagedList('audit-logs', '');

  return (
    <ListPanel
      list={list}
      empty={{
        title: 'Log Audit Masih Kosong',
        description:
          'Setiap persetujuan mitra, moderasi layanan, penutupan laporan, dan putusan sengketa akan tercatat di sini.',
      }}
      filter={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold text-ink">Jejak tindakan administrator, terbaru di atas</span>
          <span className="text-xs text-ink-soft tabular-nums">
            {list.loading ? 'Memuat...' : `${list.total} catatan`}
          </span>
        </div>
      }
    >
      <ul className="bg-surface border border-hairline rounded-lg overflow-hidden shadow-sm divide-y divide-hairline">
        {list.rows.map((log) => (
          <AuditRow key={log.id} log={log} />
        ))}
      </ul>
    </ListPanel>
  );
};
