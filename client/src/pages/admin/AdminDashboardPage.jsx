import React, { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/common/Button';
import { ErrorState } from '../../components/common/ErrorState';
import { formatRupiah } from '../../messages';
import { fetchAdminDashboard } from '../../api/admin';
import { ProvidersPanel } from './ProvidersPanel';
import { ServicesPanel } from './ServicesPanel';
import { ReportsPanel } from './ReportsPanel';
import { BookingsPanel } from './BookingsPanel';
import { DisputesPanel } from './DisputesPanel';
import { AuditPanel } from './AuditPanel';

const DEFAULT_TAB = 'bookings';

const tabs = [
  { id: 'bookings', label: 'Pesanan' },
  { id: 'disputes', label: 'Sengketa', countKey: 'active_disputes' },
  { id: 'providers', label: 'Antrean Mitra', countKey: 'pending_onboarding' },
  { id: 'services', label: 'Moderasi Layanan' },
  { id: 'reports', label: 'Laporan Layanan', countKey: 'open_reports' },
  { id: 'audit', label: 'Log Audit' },
];

const panels = {
  bookings: BookingsPanel,
  disputes: DisputesPanel,
  providers: ProvidersPanel,
  services: ServicesPanel,
  reports: ReportsPanel,
  audit: AuditPanel,
};

const isTab = (value) => typeof value === 'string' && Object.hasOwn(panels, value);

const readTab = (searchParams) => {
  if (!searchParams) return new URLSearchParams(window.location.search).get('tab');
  return typeof searchParams.get === 'function' ? searchParams.get('tab') : searchParams.tab;
};

const MetricCard = ({ label, value, hint, alert = false, hintClass = 'text-sage-muted', valueClass = 'text-2xl' }) => (
  <div className="card-surface p-4 flex flex-col justify-between min-w-0 h-full">
    <span className="text-xs text-sage-muted font-medium">{label}</span>
    <span className={`${valueClass} font-bold tabular-nums tracking-[-0.02em] mt-1.5 break-words ${alert ? 'text-forest' : 'text-forest-dark'}`}>
      {value ?? '-'}
    </span>
    <span className={`text-[11px] mt-2 ${hintClass}`}>{hint}</span>
  </div>
);

export const AdminDashboardPage = ({ onNavigate, searchParams }) => {
  const requestedTab = readTab(searchParams);
  const [activeTab, setActiveTab] = useState(isTab(requestedTab) ? requestedTab : DEFAULT_TAB);
  const [metrics, setMetrics] = useState(null);
  const [metricsError, setMetricsError] = useState(null);

  const loadMetrics = useCallback(async () => {
    try {
      const data = await fetchAdminDashboard();
      setMetrics(data?.metrics || null);
      setMetricsError(null);
    } catch (err) {
      setMetricsError(err.message);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    if (isTab(requestedTab)) setActiveTab(requestedTab);
  }, [requestedTab]);

  const selectTab = (tab) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    window.history.replaceState(window.history.state, '', url);
  };

  const m = metrics || {};
  const ActivePanel = panels[activeTab];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6 animate-fade-in-up">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-forest mb-1">
            <span className="w-2 h-2 rounded-full bg-forest" />
            <span>Pusat Kendali Operasional</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">Panel Administrator</h1>
          <p className="text-sm text-sage-muted mt-1">
            Pengawasan alur transaksi, moderasi onboarding kios mitra, dan jaminan kepatuhan platform.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => onNavigate && onNavigate('/')}>
            Lihat Beranda Pelanggan
          </Button>
          <Button variant="primary" onClick={() => onNavigate && onNavigate('/mitra')}>
            Lihat Kios Mitra
          </Button>
        </div>
      </div>

      {metricsError && !metrics ? (
        <ErrorState title="Ringkasan Gagal Dimuat" message={metricsError} onRetry={loadMetrics} />
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
          <MetricCard label="Total Mitra" value={m.total_providers} hint="Terdaftar resmi" />
          <MetricCard
            label="Antrean Mitra"
            value={m.pending_onboarding}
            alert={m.pending_onboarding > 0}
            hint="Verifikasi berkas"
          />
          <MetricCard label="Layanan Listing" value={m.total_services} hint="Seluruh katalog" />
          <MetricCard label="Total Booking" value={m.total_bookings} hint="Seluruh transaksi" />
          <MetricCard
            label="Sengketa / Komplain"
            value={m.active_disputes}
            alert={m.active_disputes > 0}
            hint={!metrics ? 'Memuat...' : m.active_disputes > 0 ? 'Perlu atensi' : 'Kondisi aman'}
            hintClass={m.active_disputes > 0 ? 'text-forest font-semibold' : 'text-leaf font-semibold'}
          />
          <MetricCard
            label="Laporan Layanan"
            value={m.open_reports}
            alert={m.open_reports > 0}
            hint="Belum ditinjau"
          />
          <MetricCard
            label="Estimasi GMV"
            value={metrics ? formatRupiah(m.total_gmv) : null}
            alert
            valueClass="text-lg"
            hint="Order selesai"
          />
        </div>
      )}

      <div
        role="tablist"
        aria-label="Bagian panel administrator"
        className="flex items-center gap-2 border-b border-sage-pastel pb-px overflow-x-auto"
      >
        {tabs.map((tab) => {
          const count = tab.countKey ? m[tab.countKey] : undefined;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`admin-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls="admin-tabpanel"
              onClick={() => selectTab(tab.id)}
              className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                selected ? 'border-forest text-forest' : 'border-transparent text-sage-muted hover:text-forest-dark'
              }`}
            >
              {tab.label}
              {typeof count === 'number' ? ` (${count})` : ''}
            </button>
          );
        })}
      </div>

      <div id="admin-tabpanel" role="tabpanel" aria-labelledby={`admin-tab-${activeTab}`}>
        <ActivePanel key={activeTab} onNavigate={onNavigate} onChanged={loadMetrics} />
      </div>
    </div>
  );
};
