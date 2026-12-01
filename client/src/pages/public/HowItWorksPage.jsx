import React from 'react';
import { Button } from '../../components/common/Button';
import { messages } from '../../messages';

export const HowItWorksPage = ({ onNavigate }) => {
  return (
    <div className="max-w-3xl mx-auto flex flex-col gap-7 animate-fade-in-up">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-forest-dark tracking-[-0.025em]">Cara Kerja SKILLOKA</h1>
        <p className="text-sm text-sage-muted leading-relaxed">
          Platform pencarian dan pemesanan jasa lokal yang mengutamakan kepastian jadwal, transparansi rincian biaya, dan perlindungan privasi pengguna.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="p-5 card-surface flex flex-col gap-1.5">
          <span className="text-xs font-medium text-forest tabular-nums">Langkah 01</span>
          <h2 className="text-base font-semibold text-forest-dark">Temukan Layanan & Kecamatan Anda</h2>
          <p className="text-sm text-sage-muted leading-relaxed">
            Gunakan kotak pencarian untuk memilih kategori jasa dan kecamatan tempat tinggal Anda. Peta jangkauan layanan didukung oleh OpenStreetMap untuk memastikan penyedia benar-benar menjangkau lokasi Anda.
          </p>
        </div>

        <div className="p-5 card-surface flex flex-col gap-1.5">
          <span className="text-xs font-medium text-forest tabular-nums">Langkah 02</span>
          <h2 className="text-base font-semibold text-forest-dark">Ajukan Pertanyaan Langsung (Direct Inquiry)</h2>
          <p className="text-sm text-sage-muted leading-relaxed">
            Kirimkan foto dan deskripsi kerusakan atau kebutuhan Anda langsung kepada mitra yang dipilih. Data alamat rumah Anda dijaga kerahasiaannya dan tidak dipublikasikan ke publik.
          </p>
        </div>

        <div className="p-5 card-surface flex flex-col gap-1.5">
          <span className="text-xs font-medium text-forest tabular-nums">Langkah 03</span>
          <h2 className="text-base font-semibold text-forest-dark">Sepakati Rincian Biaya Tertulis</h2>
          <p className="text-sm text-sage-muted leading-relaxed">
            Mitra akan mengirimkan penawaran resmi dengan rincian biaya jasa, biaya transportasi, dan estimasi bahan. Jadwal pekerjaan dikunci secara atomik setelah Anda menyetujui penawaran.
          </p>
        </div>

        <div className="p-5 card-surface flex flex-col gap-1.5">
          <span className="text-xs font-medium text-forest tabular-nums">Langkah 04</span>
          <h2 className="text-base font-semibold text-forest-dark">Pekerjaan Selesai & Pembayaran Langsung</h2>
          <p className="text-sm text-sage-muted leading-relaxed">
            Mitra datang ke lokasi atau Anda datang ke kios mitra. Setelah pekerjaan selesai dan Anda menyetujui hasilnya, pembayaran diselesaikan langsung dengan mitra sesuai kesepakatan tertulis.
          </p>
        </div>
      </div>

      <div className="p-4 bg-cream rounded-xl border border-hairline flex flex-col gap-1.5 text-xs text-sage-muted">
        <span className="font-semibold text-forest-dark">Pemberitahuan Pembayaran Terbuka</span>
        <p className="leading-relaxed">
          {messages.disclaimer.payment} SKILLOKA tidak menarik komisi otomatis atau menyediakan dompet digital internal pada fase MVP ini.
        </p>
      </div>

      <div className="flex justify-center pt-2">
        <Button variant="primary" size="lg" onClick={() => onNavigate && onNavigate('/jasa')}>
          Mulai Cari Jasa Sekarang
        </Button>
      </div>
    </div>
  );
};
