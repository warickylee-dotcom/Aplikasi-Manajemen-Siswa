/**
 * ============================================================================
 * js/api-store.js — Mesin Komunikasi Bebas CORS, SWR Cache, Deduplikasi,
 * Batcher Baca, IndexedDB Offline, & Local Demo Sandbox Otomatis (0ms Delay)
 * Standar: gas-pro-api • gas-scale-turbo • gas-instant-ux
 * ============================================================================
 */
(function (global) {
  'use strict';

  const STORAGE_KEY_DB = 'smsp_demo_db_v25';
  const STORAGE_KEY_SESSION = 'smsp_session_v25';
  const STORAGE_KEY_SWR = 'smsp_swr_cache_v25';

  let _inflight = {};
  let _writeEpoch = 0;

  /* ==================== 1. INDEXEDDB DRAF & PSIKOTES ==================== */
  const LocalVault = {
    _db: null,
    open() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((resolve) => {
        if (!('indexedDB' in global)) return resolve(null);
        const req = indexedDB.open('SMSP_Offline_Vault', 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        };
        req.onsuccess = (e) => { this._db = e.target.result; resolve(this._db); };
        req.onerror = () => resolve(null);
      });
    },
    async set(key, val) {
      try { localStorage.setItem('vault_' + key, JSON.stringify(val)); } catch (e) {}
      const db = await this.open();
      if (!db) return;
      return new Promise((res) => {
        const tx = db.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(val, key);
        tx.oncomplete = () => res(true);
        tx.onerror = () => res(false);
      });
    },
    async get(key) {
      const db = await this.open();
      if (db) {
        const val = await new Promise((res) => {
          const tx = db.transaction('kv', 'readonly');
          const r = tx.objectStore('kv').get(key);
          r.onsuccess = () => res(r.result);
          r.onerror = () => res(undefined);
        });
        if (val !== undefined) return val;
      }
      try { return JSON.parse(localStorage.getItem('vault_' + key) || 'null'); } catch (e) { return null; }
    }
  };

  /* ========= 2. DATA SEED REALISTIS (MODE SIMULASI LOKAL INSTAN) ========= */
  function buatDataAwalSimulasi() {
    const siswaNames = [
      ['Ahmad Fauzi Pratama', 'Laki-laki', 'Bekasi', '2002-12-11', 'Jawa Barat', 'Kabupaten Bekasi', '081287654301'],
      ['Budi Santoso', 'Laki-laki', 'Karawang', '2001-05-19', 'Jawa Barat', 'Kabupaten Karawang', '081287654302'],
      ['Siti Rahmawati', 'Perempuan', 'Bandung', '2003-02-08', 'Jawa Barat', 'Kota Bandung', '081287654303'],
      ['Dimas Aditya Saputra', 'Laki-laki', 'Jakarta', '2000-09-24', 'DKI Jakarta', 'Kota Jakarta Timur', '081287654304'],
      ['Rina Kartika Sari', 'Perempuan', 'Semarang', '2002-07-14', 'Jawa Tengah', 'Kota Semarang', '081287654305'],
      ['Rizky Maulana', 'Laki-laki', 'Bogor', '2001-11-03', 'Jawa Barat', 'Kabupaten Bogor', '081287654306'],
      ['Dewi Lestari', 'Perempuan', 'Surabaya', '2003-04-21', 'Jawa Timur', 'Kota Surabaya', '081287654307'],
      ['Fajar Nugroho', 'Laki-laki', 'Cirebon', '2000-08-17', 'Jawa Barat', 'Kota Cirebon', '081287654308'],
      ['Nadia Putri Utami', 'Perempuan', 'Tangerang', '2002-01-30', 'Banten', 'Kota Tangerang', '081287654309'],
      ['Hendra Gunawan', 'Laki-laki', 'Medan', '1999-06-12', 'Sumatera Utara', 'Kota Medan', '081287654310'],
      ['Putri Ayu Wandira', 'Perempuan', 'Depok', '2003-10-05', 'Jawa Barat', 'Kota Depok', '081287654311'],
      ['Arif Rahman Hakim', 'Laki-laki', 'Purwakarta', '2001-03-27', 'Jawa Barat', 'Kabupaten Purwakarta', '081287654312'],
      ['Maya Anggraini', 'Perempuan', 'Yogyakarta', '2002-09-09', 'DI Yogyakarta', 'Kota Yogyakarta', '081287654313'],
      ['Bagas Prakoso', 'Laki-laki', 'Solo', '2000-12-22', 'Jawa Tengah', 'Kota Surakarta', '081287654314'],
      ['Intan Permatasari', 'Perempuan', 'Malang', '2003-07-02', 'Jawa Timur', 'Kota Malang', '081287654315'],
      ['Yoga Pratama', 'Laki-laki', 'Subang', '2001-04-16', 'Jawa Barat', 'Kabupaten Subang', '081287654316'],
      ['Ilham Ramadhan', 'Laki-laki', 'Bekasi', '2002-06-28', 'Jawa Barat', 'Kota Bekasi', '081287654317']
    ];

    const siswa = siswaNames.map((n, i) => {
      const nik = '321606' + String(1112020001 + i);
      return {
        ID: 'SIS-' + String(i + 1).padStart(5, '0'),
        'NIK Tersamar': nik.slice(0, 4) + '••••••••' + nik.slice(-4),
        _nikAsliSimulasi: nik,
        'Nama Lengkap': n[0],
        'Jenis Kelamin': n[1],
        'Tempat Lahir': n[2],
        'Tanggal Lahir': n[3],
        'Alamat KTP': 'Jl. Kawasan Industri Jababeka Blok C-' + (i + 1),
        'Alamat Domisili': 'Jl. Kawasan Industri Jababeka Blok C-' + (i + 1),
        'Sama Dengan KTP': 'YA',
        'Provinsi': n[4],
        'Kabupaten Kota': n[5],
        'Kode Pos': '17530',
        'No HP': n[6],
        'No HP Tampil': '+62' + n[6].slice(1),
        'Email': n[0].toLowerCase().replace(/\s+/g, '.') + '@peserta.id',
        'Pendidikan Terakhir': i % 3 === 0 ? 'Sarjana (S1/D4)' : 'SMA / SMK / Sederajat',
        'Agama': 'Islam',
        'Disabilitas': 'Tidak',
        'Jenis Disabilitas': '',
        'BPJS JKK JKM': 'Ya',
        'Zonasi': 'Zona Industri 1',
        'Dihapus': 'TIDAK',
        'Is Dummy': 'TIDAK',
        'Waktu Diubah': '2026-12-05T08:00:00.000Z'
      };
    });

    const program = [
      {
        ID: 'PRG-00001',
        'Kejuruan': 'Teknik Pengelasan & Fabrikasi',
        'Kode Program': 'LAS',
        'Nama Program': 'Welding SMAW 3G/4G & Fabrikasi Industri',
        'Paket': 'Batch 09',
        'Jenis Pelatihan': 'Berbasis Kompetensi',
        'Metode Pelatihan': 'Luring/Tatap Muka',
        'Instansi Pemilik Program': 'PT MSS Hub Group Indonesia',
        'Tanggal Mulai': '2026-11-10',
        'Tanggal Selesai': '2026-12-20',
        'Jumlah JP': '160',
        'Biaya Pelatihan': '1500000',
        'Lokasi Pelatihan': 'Workshop Las Cikarang',
        'Titik Koordinat Lokasi': '-6.2849,107.1705',
        'Radius Absen Meter': '100',
        'Mode Absensi': 'Digital',
        'Daftar ID Instruktur': 'INS-00001',
        'Kuota Peserta': '16',
        'Pola Hari Pelatihan': 'Senin-Jumat',
        'Jumlah Hari Efektif': '28',
        'Ada Uji Kompetensi': 'Ya',
        'Nama Skema Uji': 'Juru Las (Welder) SMAW 3G BNSP',
        'Status Program': 'Berjalan',
        'Dihapus': 'TIDAK'
      },
      {
        ID: 'PRG-00002',
        'Kejuruan': 'Teknisi Otomasi Industri & PLC',
        'Kode Program': 'PLC',
        'Nama Program': 'Teknisi Otomasi Industri & PLC Dasar',
        'Paket': 'Batch 14',
        'Jenis Pelatihan': 'Berbasis Kompetensi',
        'Metode Pelatihan': 'Luring/Tatap Muka',
        'Instansi Pemilik Program': 'Balai Pelatihan Vokasi & Produktivitas',
        'Tanggal Mulai': '2026-12-12',
        'Tanggal Selesai': '2027-01-24',
        'Jumlah JP': '240',
        'Biaya Pelatihan': '0',
        'Lokasi Pelatihan': 'Lab Otomasi Bekasi',
        'Titik Koordinat Lokasi': '-6.2383,106.9756',
        'Radius Absen Meter': '100',
        'Mode Absensi': 'Digital',
        'Daftar ID Instruktur': 'INS-00002',
        'Kuota Peserta': '16',
        'Pola Hari Pelatihan': 'Senin-Jumat',
        'Jumlah Hari Efektif': '30',
        'Ada Uji Kompetensi': 'Ya',
        'Nama Skema Uji': 'Belum tahu nama skema',
        'Status Program': 'Dibuka',
        'Dihapus': 'TIDAK'
      },
      {
        ID: 'PRG-00003',
        'Kejuruan': 'Keselamatan & Kesehatan Kerja (K3)',
        'Kode Program': 'K3U',
        'Nama Program': 'Keselamatan & Kesehatan Kerja (K3) Umum',
        'Paket': 'Batch 05',
        'Jenis Pelatihan': 'Sertifikasi Industri',
        'Metode Pelatihan': 'Blended',
        'Instansi Pemilik Program': 'PT MSS Hub Group Indonesia',
        'Tanggal Mulai': '2026-12-18',
        'Tanggal Selesai': '2027-01-30',
        'Jumlah JP': '200',
        'Biaya Pelatihan': '1250000',
        'Lokasi Pelatihan': 'Kampus Pelatihan Jakarta',
        'Titik Koordinat Lokasi': '-6.2088,106.8456',
        'Radius Absen Meter': '100',
        'Mode Absensi': 'Digital',
        'Daftar ID Instruktur': 'INS-00001',
        'Kuota Peserta': '16',
        'Pola Hari Pelatihan': 'Senin-Sabtu',
        'Jumlah Hari Efektif': '34',
        'Ada Uji Kompetensi': 'Ya',
        'Nama Skema Uji': 'Operator K3 Umum BNSP',
        'Status Program': 'Dibuka',
        'Dihapus': 'TIDAK'
      }
    ];

    // 17 pendaftar pada PRG-00001 (membuktikan aturan Over-Quota 17/16 & Cetak Landscape 16+1 baris!)
    const pendaftaran = siswa.map((s, idx) => ({
      ID: 'REG-' + String(idx + 1).padStart(5, '0'),
      'ID Siswa': s.ID,
      'ID Program': 'PRG-00001',
      'Tanggal Daftar': '2026-11-05',
      'Sumber Input': idx < 14 ? 'Link Mandiri' : 'Impor Excel',
      'Status Peserta': idx < 12 ? 'Lulus' : 'Terdaftar',
      'Urutan Nominatif': String(idx + 1),
      'Melebihi Kuota': idx >= 16 ? 'YA' : 'TIDAK',
      'Catatan Kuota': idx >= 16 ? 'Pendaftar ke-17 melebihi kuota 16 peserta' : '',
      'Dihapus': 'TIDAK'
    }));

    const instruktur = [
      {
        ID: 'INS-00001',
        'NIK Tersamar': '3275••••••••0012',
        'NPWP Tersamar': '0921••••••••4000',
        _nikAsliSimulasi: '3275011504850012',
        _npwpAsliSimulasi: '092145889412000',
        'Nama Lengkap': 'Ir. Hendro Wibowo, M.T.',
        'Tempat Lahir': 'Surabaya',
        'Tanggal Lahir': '1985-04-15',
        'Jenis Kelamin': 'Laki-laki',
        'Alamat Lengkap': 'Jl. Kemang Pratama Raya Blok AN-12',
        'Provinsi': 'Jawa Barat',
        'Kabupaten Kota': 'Kota Bekasi',
        'No HP': '08119887766',
        'Email': 'hendro.wibowo@msshubgroup.co.id',
        'Pendidikan Terakhir': 'Magister (S2)',
        'BPJS': 'Aktif',
        'Status Instruktur': 'Aktif',
        'Dihapus': 'TIDAK',
        keahlian: [{ 'Bidang Keahlian': 'Welding SMAW 3G/4G/6G' }, { 'Bidang Keahlian': 'Inspeksi Las & K3' }],
        sertifikat: [
          { 'Jenis Sertifikat': 'Kompetensi', 'Status Kepemilikan': 'Ada', 'Nama Skema Bidang': 'Welding Inspector BNSP', 'Nomor Blanko': 'BLK-9928172' },
          { 'Jenis Sertifikat': 'Metodologi', 'Status Kepemilikan': 'Ada', 'Nama Skema Bidang': 'Pelatihan Instruktur KKNI Level 4', 'Nomor Blanko': 'MET-4412098' },
          { 'Jenis Sertifikat': 'Asesor', 'Status Kepemilikan': 'Ada', 'Nama Skema Bidang': 'Asesor Kompetensi BNSP', 'Nomor Blanko': 'MET.000.004821.2024' }
        ]
      },
      {
        ID: 'INS-00002',
        'NIK Tersamar': '3174••••••••0008',
        'NPWP Tersamar': '0811••••••••2000',
        _nikAsliSimulasi: '3174082209880008',
        _npwpAsliSimulasi: '081133221100000',
        'Nama Lengkap': 'Dian Kusuma Wardani, S.T.',
        'Tempat Lahir': 'Jakarta',
        'Tanggal Lahir': '1988-09-22',
        'Jenis Kelamin': 'Perempuan',
        'Alamat Lengkap': 'Jl. Tebet Timur Dalam No. 28',
        'Provinsi': 'DKI Jakarta',
        'Kabupaten Kota': 'Kota Jakarta Selatan',
        'No HP': '081288776655',
        'Email': 'dian.kusuma@msshubgroup.co.id',
        'Pendidikan Terakhir': 'Sarjana (S1/D4)',
        'BPJS': 'Aktif',
        'Status Instruktur': 'Pinjaman',
        'Dihapus': 'TIDAK',
        keahlian: [{ 'Bidang Keahlian': 'PLC Omron & Siemens' }, { 'Bidang Keahlian': 'SCADA & IoT Industri' }],
        sertifikat: [
          { 'Jenis Sertifikat': 'Kompetensi', 'Status Kepemilikan': 'Ada', 'Nama Skema Bidang': 'Otomasi Industri Elektronika', 'Nomor Blanko': 'BLK-7731904' },
          { 'Jenis Sertifikat': 'Metodologi', 'Status Kepemilikan': 'Ada', 'Nama Skema Bidang': 'Metodologi Pelatihan Kerja', 'Nomor Blanko': 'MET-3301920' }
        ]
      }
    ];

    const antreanNik = [
      {
        id: 'ANT-NIK-01',
        nikTersamar: '3216••••••••0001',
        idProgramTujuan: 'PRG-00002',
        keputusan: 'Menunggu',
        waktuDibuat: '2026-12-05T07:20:00.000Z',
        siswaLama: siswa[0],
        dataBaru: Object.assign({}, siswa[0], {
          'Alamat Domisili': 'Perumahan Cikarang Baru Jl. Kasuari No. 45 (Pindah Domisili)',
          'No HP': '081399887766'
        })
      },
      {
        id: 'ANT-NIK-02',
        nikTersamar: '3216••••••••0002',
        idProgramTujuan: 'PRG-00003',
        keputusan: 'Menunggu',
        waktuDibuat: '2026-12-05T08:10:00.000Z',
        siswaLama: siswa[1],
        dataBaru: Object.assign({}, siswa[1], { 'Pendidikan Terakhir': 'Diploma (D1/D2/D3)' })
      }
    ];

    const sertifikat = [
      {
        ID: 'SRT-00001',
        'ID Pendaftaran': 'REG-00002',
        'Nomor Sertifikat': '0042/CERT-MSS/XII/2026',
        'Tanggal Terbit': '2026-12-05',
        'Status Terbit': 'TERBIT',
        'Kode Verifikasi': 'MSS-2026-8F9A2B1C4D7E',
        'Hash PDF SHA256': '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        namaPeserta: 'Budi Santoso',
        namaProgram: 'Welding SMAW 3G/4G & Fabrikasi Industri',
        jumlahJp: '160',
        jabatanPenandatangan: 'Direktur LPK PT MSS Hub Group Indonesia'
      },
      {
        ID: 'SRT-00002',
        'ID Pendaftaran': 'REG-00001',
        'Nomor Sertifikat': '0041/CERT-MSS/XII/2026',
        'Tanggal Terbit': '2026-12-05',
        'Status Terbit': 'TERBIT',
        'Kode Verifikasi': 'MSS-2026-1A2B3C4D5E6F',
        'Hash PDF SHA256': '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
        namaPeserta: 'Ahmad Fauzi Pratama',
        namaProgram: 'Welding SMAW 3G/4G & Fabrikasi Industri',
        jumlahJp: '160',
        jabatanPenandatangan: 'Direktur LPK PT MSS Hub Group Indonesia'
      }
    ];

    const tagihan = [
      { TagihanID: 'TGH-00001', SubjekID: 'SIS-00001', NamaSiswa: 'Ahmad Fauzi Pratama', IDProgram: 'PRG-00001', Jenis: 'Bulanan', Periode: '2026-11', KodeTagihan: '2026-11', NamaTagihan: 'Biaya Pelatihan 2026-11', JumlahAsal: '750000', Potongan: '0', Jumlah: '750000', AlasanPotongan: '', Status: 'Lunas', TanggalTerbit: '2026-11-01', JatuhTempo: '2026-11-10', TanggalLunas: '2026-11-08' },
      { TagihanID: 'TGH-00002', SubjekID: 'SIS-00001', NamaSiswa: 'Ahmad Fauzi Pratama', IDProgram: 'PRG-00001', Jenis: 'Bulanan', Periode: '2026-12', KodeTagihan: '2026-12', NamaTagihan: 'Biaya Pelatihan 2026-12', JumlahAsal: '750000', Potongan: '150000', Jumlah: '600000', AlasanPotongan: 'Beasiswa Prestasi 20%', Status: 'Menunggu Verifikasi', TanggalTerbit: '2026-12-01', JatuhTempo: '2026-12-10', TanggalLunas: '' },
      { TagihanID: 'TGH-00003', SubjekID: 'SIS-00001', NamaSiswa: 'Ahmad Fauzi Pratama', IDProgram: 'PRG-00001', Jenis: 'Sekali', Periode: '', KodeTagihan: 'UJI-BNSP-2026', NamaTagihan: 'Biaya Sertifikasi Uji BNSP', JumlahAsal: '450000', Potongan: '0', Jumlah: '450000', AlasanPotongan: '', Status: 'Menunggu Verifikasi', TanggalTerbit: '2026-12-01', JatuhTempo: '2026-12-15', TanggalLunas: '' },
      { TagihanID: 'TGH-00004', SubjekID: 'SIS-00002', NamaSiswa: 'Budi Santoso', IDProgram: 'PRG-00001', Jenis: 'Bulanan', Periode: '2026-12', KodeTagihan: '2026-12', NamaTagihan: 'Biaya Pelatihan 2026-12', JumlahAsal: '750000', Potongan: '0', Jumlah: '750000', AlasanPotongan: '', Status: 'Belum Bayar', TanggalTerbit: '2026-12-01', JatuhTempo: '2026-12-08', TanggalLunas: '' }
    ];

    const pembayaran = [
      { PembayaranID: 'PBY-00001', TagihanID: 'TGH-00001', SubjekID: 'SIS-00001', Jumlah: '750000', Metode: 'Transfer BCA', NoReferensi: 'BCA-889120', BuktiID: 'DEMO-BUKTI-1', Status: 'Terverifikasi', TanggalBayar: '2026-11-08', VerifiedBy: 'Ricky (Super Admin)', VerifiedAt: '2026-11-08T10:00:00Z', Catatan: 'Lunas tepat waktu', GrupBayar: 'PBY-00001', NoKwitansi: 'KW-2026-000001' },
      { PembayaranID: 'PBY-00002', TagihanID: 'TGH-00002', SubjekID: 'SIS-00001', Jumlah: '600000', Metode: 'Transfer Mandiri', NoReferensi: 'MDR-772190', BuktiID: 'DEMO-BUKTI-2', Status: 'Menunggu', TanggalBayar: '2026-12-05', VerifiedBy: '', VerifiedAt: '', Catatan: '1 Bukti untuk 2 tagihan sekaligus', GrupBayar: 'PBY-00002', NoKwitansi: '' },
      { PembayaranID: 'PBY-00003', TagihanID: 'TGH-00003', SubjekID: 'SIS-00001', Jumlah: '450000', Metode: 'Transfer Mandiri', NoReferensi: 'MDR-772190', BuktiID: 'DEMO-BUKTI-2', Status: 'Menunggu', TanggalBayar: '2026-12-05', VerifiedBy: '', VerifiedAt: '', Catatan: '1 Bukti untuk 2 tagihan sekaligus', GrupBayar: 'PBY-00002', NoKwitansi: '' }
    ];

    const absensi = [
      { ID: 'ABS-00001', 'ID Program': 'PRG-00001', 'Tanggal': '2026-12-05', 'Jenis Subjek': 'Siswa', 'ID Subjek': 'SIS-00001', namaSubjek: 'Ahmad Fauzi Pratama', 'Status Kehadiran': 'Hadir', 'Metode Input': 'Digital', 'Jenis Cek': 'Masuk', 'Waktu Server': '2026-12-05T00:54:12Z', 'Akurasi GPS Meter': '8', 'Jarak Ke Titik Meter': '24', 'Dalam Radius': 'YA', 'Keputusan Admin': 'Disetujui Otomatis' },
      { ID: 'ABS-00002', 'ID Program': 'PRG-00001', 'Tanggal': '2026-12-05', 'Jenis Subjek': 'Siswa', 'ID Subjek': 'SIS-00004', namaSubjek: 'Dimas Aditya Saputra', 'Status Kehadiran': 'Hadir', 'Metode Input': 'Digital', 'Jenis Cek': 'Masuk', 'Waktu Server': '2026-12-05T01:02:40Z', 'Akurasi GPS Meter': '15', 'Jarak Ke Titik Meter': '185', 'Dalam Radius': 'LUAR_RADIUS', 'Keputusan Admin': '' }
    ];

    const svgPlaceholder = (judul, sub, bg) =>
      'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="100%" height="100%" fill="${bg}"/><rect x="20" y="20" width="600" height="380" rx="12" fill="none" stroke="#FDD275" stroke-width="2" stroke-dasharray="8 6"/><text x="320" y="190" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF">${judul}</text><text x="320" y="228" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#CBD5E1">${sub}</text></svg>`);

    const dokumentasiFoto = [
      { ID: 'FOT-00001', 'ID Program': 'PRG-00001', 'Kategori Item': 'Kegiatan Harian Pelatihan', 'Hari Ke': '3', 'Tanggal Kegiatan': '2026-12-05', 'Nama Peserta Detail': '', 'Urutan Foto Peserta': '1', previewUrl: svgPlaceholder('Praktik Pengelasan Posisi 3G', 'Workshop Cikarang • Hari ke-3', '#14213D'), 'Teks Cap Watermark': 'Hari ke-3 | Welding SMAW | Ir. Hendro Wibowo' },
      { ID: 'FOT-00002', 'ID Program': 'PRG-00001', 'Kategori Item': 'Kegiatan Harian Pelatihan', 'Hari Ke': '3', 'Tanggal Kegiatan': '2026-12-05', 'Nama Peserta Detail': '', 'Urutan Foto Peserta': '2', previewUrl: svgPlaceholder('Inspeksi Kampuh Las & K3', 'Workshop Cikarang • Hari ke-3', '#1B2E5A'), 'Teks Cap Watermark': 'Hari ke-3 | Inspeksi Visual Las' },
      { ID: 'FOT-00003', 'ID Program': 'PRG-00001', 'Kategori Item': 'Serah Terima Uang Saku', 'Hari Ke': '3', 'Tanggal Kegiatan': '2026-12-05', 'ID Siswa Terkait': 'SIS-00001', 'Nama Peserta Detail': 'Ahmad Fauzi Pratama', 'Urutan Foto Peserta': '1', previewUrl: svgPlaceholder('Serah Terima Uang Saku', 'Peserta: Ahmad Fauzi Pratama (Foto 1/1)', '#15803D'), 'Teks Cap Watermark': 'Uang Saku | Ahmad Fauzi Pratama' },
      { ID: 'FOT-00004', 'ID Program': 'PRG-00001', 'Kategori Item': 'Serah Terima Uang Saku', 'Hari Ke': '3', 'Tanggal Kegiatan': '2026-12-05', 'ID Siswa Terkait': 'SIS-00002', 'Nama Peserta Detail': 'Budi Santoso', 'Urutan Foto Peserta': '1', previewUrl: svgPlaceholder('Serah Terima Uang Saku', 'Peserta: Budi Santoso (Foto 1/1)', '#1D4ED8'), 'Teks Cap Watermark': 'Uang Saku | Budi Santoso' }
    ];

    const pasca = {
      uji: [
        { ID: 'UJI-01', 'ID Pendaftaran': 'REG-00001', 'Tanggal Uji': '2026-12-02', 'Nama Skema': 'Juru Las SMAW 3G', 'Tempat Uji': 'TUK Cikarang', 'Hasil Uji': 'Kompeten', 'Nomor Sertifikat BNSP': 'BNSP-71200-2026-001' },
        { ID: 'UJI-02', 'ID Pendaftaran': 'REG-00002', 'Tanggal Uji': '2026-12-02', 'Nama Skema': 'Juru Las SMAW 3G', 'Tempat Uji': 'TUK Cikarang', 'Hasil Uji': 'Kompeten', 'Nomor Sertifikat BNSP': 'BNSP-71200-2026-002' }
      ],
      ojt: [
        { ID: 'OJT-01', 'ID Pendaftaran': 'REG-00001', 'Status Ikut OJT': 'Ya', 'Nama Tempat Perusahaan': 'PT Komatsu Konstruksi Indonesia', 'Lokasi Kota': 'Cikarang', 'Tanggal Mulai': '2026-11-25', 'Tanggal Selesai': '2026-12-20' },
        { ID: 'OJT-02', 'ID Pendaftaran': 'REG-00002', 'Status Ikut OJT': 'Ya', 'Nama Tempat Perusahaan': 'PT Astra Fabrikasi Nusantara', 'Lokasi Kota': 'Karawang', 'Tanggal Mulai': '2026-11-25', 'Tanggal Selesai': '2026-12-20' }
      ],
      penempatan: [
        { ID: 'PEN-01', 'ID Pendaftaran': 'REG-00002', 'Status Bekerja': 'Ya', 'Nama Perusahaan': 'Mitsubishi Heavy Industries Plant', 'Lokasi Kerja': 'Nagoya', 'Tanggal Mulai Kerja': '2027-01-10', 'Jabatan Posisi': 'Certified Industrial Welder', 'Cakupan Wilayah': 'Luar Negeri', 'Negara Tujuan': 'Jepang' },
        { ID: 'PEN-02', 'ID Pendaftaran': 'REG-00003', 'Status Bekerja': 'Ya', 'Nama Perusahaan': 'PT Baja Makmur Sejahtera', 'Lokasi Kerja': 'Bekasi', 'Tanggal Mulai Kerja': '2026-12-28', 'Jabatan Posisi': 'Welder Fabrikasi', 'Cakupan Wilayah': 'Dalam Negeri', 'Negara Tujuan': 'Indonesia' }
      ]
    };

    const soalPsikotes = [
      { id: 'SOL-01', modul: '1. Minat & Bakat (RIASEC)', kode: 'RIA-01', pertanyaan: 'Saya senang merakit, mengoperasikan, atau memperbaiki peralatan mekanik dan mesin presisi di bengkel kerja.', pilihan: ['Sangat Sesuai', 'Sesuai', 'Kurang Sesuai', 'Tidak Sesuai'], bobot: { 0: 5, 1: 4, 2: 2, 3: 1 } },
      { id: 'SOL-02', modul: '2. Penalaran Dasar', kode: 'LOG-01', pertanyaan: 'Jika 1 tabung gas argon cukup untuk mengelas 12 sambungan pipa, berapa tabung yang diperlukan untuk 84 sambungan pipa?', pilihan: ['6 Tabung', '7 Tabung', '8 Tabung', '9 Tabung'], bobot: { 0: 1, 1: 5, 2: 1, 3: 1 } },
      { id: 'SOL-03', modul: '3. Kepribadian Kerja (Big Five IPIP)', kode: 'B5-01', pertanyaan: 'Saya selalu memeriksa ulang kelengkapan alat pelindung diri (APD) dan ukuran gambar kerja sebelum menyalakan mesin.', pilihan: ['Selalu', 'Sering', 'Kadang-kadang', 'Jarang'], bobot: { 0: 5, 1: 4, 2: 2, 3: 1 }, pasangan: 'KONS-1' },
      { id: 'SOL-04', modul: '4. Sikap Kerja (SJT)', kode: 'SJT-01', pertanyaan: 'Saat target produksi mendesak namun Anda melihat kabel mesin terkelupas dan berisiko korsleting, tindakan pertama Anda adalah:', pilihan: ['Melanjutkan kerja dengan hati-hati agar target tercapai', 'Mematikan aliran daya mesin, memasang tanda bahaya, dan melapor ke instruktur/teknisi', 'Meminta rekan kerja lain memakai mesin tersebut', 'Menunggu hingga jam istirahat baru melapor'], bobot: { 0: 1, 1: 5, 2: 0, 3: 1 } },
      { id: 'SOL-05', modul: '5. Kebutuhan Rekrutmen Mitra', kode: 'REK-01', pertanyaan: 'Apakah Anda bersedia bekerja dengan sistem shift industri dan mematuhi standar disiplin 5R/5S?', pilihan: ['Sangat Siap & Terbiasa', 'Siap Beradaptasi', 'Ragu-ragu', 'Tidak Bersedia'], bobot: { 0: 5, 1: 4, 2: 2, 3: 1 } },
      { id: 'SOL-06', modul: '6. Integritas & Konsistensi', kode: 'INT-01', pertanyaan: 'Dalam pekerjaan bengkel, ketelitian memeriksa standar keselamatan sebelum bekerja adalah prioritas utama saya.', pilihan: ['Sangat Setuju', 'Setuju', 'Kurang Setuju', 'Tidak Setuju'], bobot: { 0: 5, 1: 4, 2: 2, 3: 1 }, pasangan: 'KONS-1' }
    ];

    const hasilPsikotes = [
      {
        ID: 'HSL-00001',
        'ID Siswa': 'SIS-00001',
        namaSiswa: 'Ahmad Fauzi Pratama',
        'Tanggal Tes': '2026-11-08',
        skorPerModul: {
          'Minat & Bakat (RIASEC)': 92,
          'Penalaran Dasar': 88,
          'Kepribadian Kerja': 90,
          'Sikap Kerja': 95,
          'Kesesuaian Rekrutmen': 94,
          'Integritas & Adaptasi': 91
        },
        'Kategori Potensi Ringkas': 'Sangat Direkomendasikan — Bidang Teknis & Manufaktur Presisi',
        'Indeks Konsistensi': '96%'
      }
    ];

    const crmKontak = siswa.slice(0, 8).map((s, idx) => ({
      KontakID: 'KTK-0000' + (idx + 1),
      Nama: s['Nama Lengkap'],
      Email: s.Email,
      NoWA: s['No HP'],
      Segmen: idx < 4 ? 'Alumni' : 'Siswa',
      Sumber: 'Siswa',
      RefID: s.ID,
      Tag: s.Provinsi,
      StatusWA: 'Terdaftar',
      OptOut: idx === 7 ? 'YA' : 'TIDAK',
      Catatan: idx < 2 ? 'Siap penempatan mitra Jepang/Cikarang' : ''
    }));

    const linkPublik = [
      { ID: 'LNK-00001', 'Token Acak': 'TOKEN-LAS-BATCH09-2026', 'Jenis Formulir': 'Siswa', 'ID Program': 'PRG-00001', namaProgram: 'Welding SMAW 3G/4G', 'Jenis Batas Waktu': 'H-1 23:59', 'Berlaku Sampai': '2026-12-07T23:59:00Z', 'Status Link': 'Aktif' },
      { ID: 'LNK-00002', 'Token Acak': 'TOKEN-PLC-BATCH14-2026', 'Jenis Formulir': 'Siswa', 'ID Program': 'PRG-00002', namaProgram: 'Teknisi Otomasi Industri & PLC', 'Jenis Batas Waktu': 'Tanggal Tertentu', 'Berlaku Sampai': '2026-12-11T23:59:00Z', 'Status Link': 'Aktif' },
      { ID: 'LNK-00003', 'Token Acak': 'TOKEN-INS-MANDIRI-2026', 'Jenis Formulir': 'Instruktur', 'ID Program': '', namaProgram: 'Registrasi Instruktur Mitra', 'Jenis Batas Waktu': 'Tanpa Batas', 'Berlaku Sampai': '', 'Status Link': 'Aktif' }
    ];

    const aiProviders = [
      { id: 'AI-001', penyedia: 'Google Gemini', model: 'gemini-flash-latest', urutan: 1, aktif: true, jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', preset: 'gemini', batas: 'Paket AI Studio: gunakan kunci berbayar untuk OCR KTP', punyaKunci: true, kunci: 'AIza••••••9X2', hariIni: 14, berhasil: 142, gagal: 1, rataMs: 840, kunciUrl: 'https://aistudio.google.com/apikey' },
      { id: 'AI-002', penyedia: 'Groq', model: 'qwen/qwen3.8-27b', urutan: 2, aktif: true, jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1', preset: 'groq', batas: 'Failover cepat Vision', punyaKunci: false, kunci: '', hariIni: 0, berhasil: 28, gagal: 0, rataMs: 420, kunciUrl: 'https://console.groq.com/keys' },
      { id: 'AI-003', penyedia: 'OpenRouter', model: 'openrouter/auto', urutan: 3, aktif: true, jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1', preset: 'openrouter', batas: 'Model :free otomatis diblokir untuk KTP', punyaKunci: false, kunci: '', hariIni: 0, berhasil: 0, gagal: 0, rataMs: 0, kunciUrl: 'https://openrouter.ai/settings/keys' },
      { id: 'AI-004', penyedia: 'Mistral', model: 'pixtral-large-latest', urutan: 4, aktif: true, jenis: 'openai', endpoint: 'https://api.mistral.ai/v1', preset: 'mistral', batas: 'Pixtral khusus pembacaan dokumen', punyaKunci: false, kunci: '', hariIni: 0, berhasil: 0, gagal: 0, rataMs: 0, kunciUrl: 'https://console.mistral.ai/api-keys' }
    ];

    return {
      pengaturan: {
        NAMA_APLIKASI: 'Sistem Manajemen Siswa Pelatihan',
        SINGKATAN_APLIKASI: 'SMSP',
        NAMA_PERUSAHAAN: 'PT MSS Hub Group Indonesia',
        SLOGAN_PERUSAHAAN: 'Platform Terpadu LPK & Lembaga Pelatihan Kerja',
        ALAMAT_PERUSAHAAN: 'Kawasan Industri Jababeka, Cikarang & Jakarta, Indonesia',
        TELEPON_PERUSAHAAN: '+6281280009900',
        EMAIL_PERUSAHAAN: 'info@msshubgroup.co.id',
        LOGO_URL: '',
        HERO_JUDUL: 'Kelola Operasional Pelatihan Kerja Secara Terpadu',
        HERO_SUBJUDUL: 'Sistem Manajemen Siswa Pelatihan (SMSP) PT MSS Hub Group Indonesia mengintegrasikan pendaftaran peserta, absensi GPS real-time, pelaporan foto, evaluasi psikotes, tagihan siswa, hingga penerbitan sertifikat QR dalam satu ekosistem digital.',
        TEMA_AKTIF: 'executive-navy-gold',
        MODE_GELAP: 'TIDAK',
        CORAK_LATAR: 'polos',
        POSISI_SIDEBAR: 'kiri',
        ZONA_WAKTU: 'WIB',
        MAKS_UPLOAD_MB: '5',
        IDLE_TIMEOUT_MENIT: '60',
        KOP_SURAT_TEKS: 'LEMBAGA PELATIHAN KERJA — PT MSS HUB GROUP INDONESIA'
      },
      siswa,
      instruktur,
      program,
      pendaftaran,
      antreanNik,
      sertifikat,
      tagihan,
      pembayaran,
      potongan: [
        { PotonganID: 'POT-00001', SubjekID: 'SIS-00001', Tipe: 'Persen', Nilai: '20', Berlaku: 'Bulanan', Mulai: '2026-11-01', Sampai: '2027-02-01', Alasan: 'Beasiswa Prestasi Seleksi', Aktif: 'YA' }
      ],
      absensi,
      dokumentasiFoto,
      pasca,
      soalPsikotes,
      hasilPsikotes,
      crmKontak,
      blastList: [
        { BlastID: 'BLW-00001', Judul: 'Info Rekrutmen Mitra Industri Jepang', Sasaran: 'Alumni', Total: '4', Terkirim: '4', Gagal: '0', UkuranBatch: '20', JedaDetik: '5', Status: 'Selesai', Tanggal: '2026-12-04T09:00:00Z' }
      ],
      antrianNotif: [
        { AntrianID: 'ANT-00001', Kanal: 'WA', Tujuan: '6281287654301', NamaPenerima: 'Ahmad Fauzi Pratama', Event: 'PENDAFTARAN_MASUK', Status: 'Terkirim', DibuatPada: '2026-12-05T07:10:00Z' },
        { AntrianID: 'ANT-00002', Kanal: 'EMAIL', Tujuan: 'budi.santoso@peserta.id', NamaPenerima: 'Budi Santoso', Event: 'SERTIFIKAT_TERBIT', Status: 'Terkirim', DibuatPada: '2026-12-05T08:30:00Z' }
      ],
      linkPublik,
      aiProviders,
      templates: [
        { ID: 'TPL-00001', 'Kode Template': 'NOM-BALAI-16', 'Nama Template': 'Daftar Nominatif Standar Balai (16 Baris)', 'Kategori': 'Nominatif', 'Jenis Mesin': 'Tabel Web', 'Terkunci': 'YA', 'Dikunci Oleh': 'Ricky (Super Admin)', 'Versi Aktif': '3' },
        { ID: 'TPL-00002', 'Kode Template': 'ABS-HARIAN-16', 'Nama Template': 'Daftar Hadir Harian Peserta (Landscape)', 'Kategori': 'Absensi', 'Jenis Mesin': 'Word DOCX', 'Terkunci': 'YA', 'Dikunci Oleh': 'Ricky (Super Admin)', 'Versi Aktif': '2' },
        { ID: 'TPL-00003', 'Kode Template': 'TT-UANG-SAKU', 'Nama Template': 'Tanda Terima Uang Saku & Seragam', 'Kategori': 'Tanda Terima', 'Jenis Mesin': 'Tabel Web', 'Terkunci': 'TIDAK', 'Dikunci Oleh': '', 'Versi Aktif': '1' },
        { ID: 'TPL-00004', 'Kode Template': 'SERT-EMAS-QR', 'Nama Template': 'Sertifikat Kompetensi Pelatihan Ber-QR', 'Kategori': 'Sertifikat', 'Jenis Mesin': 'Latar PDF', 'Terkunci': 'YA', 'Dikunci Oleh': 'Ricky (Super Admin)', 'Versi Aktif': '4' }
      ],
      pejabat: [
        { ID: 'PJB-00001', 'Nama Lengkap': 'Ricky Pratama', 'Jabatan': 'Direktur Utama PT MSS Hub Group Indonesia', 'NIP Nomor Induk': 'DIR-001-MSS', 'Aktif': 'YA', _pinSimulasi: '123456' }
      ],
      users: [
        { ID: 'USR-00001', Username: 'ricky', Email: 'ricky@msshubgroup.co.id', 'Nama Tampilan': 'Ricky', 'ID Role': 'SUPER_ADMIN', 'ID Referensi Profil': '', 'Status Akun': 'Aktif', 'Wajib Ganti Password': 'TIDAK' },
        { ID: 'USR-00002', Username: 'admin', Email: 'admin@msshubgroup.co.id', 'Nama Tampilan': 'Sari Wulandari', 'ID Role': 'ADMIN', 'ID Referensi Profil': '', 'Status Akun': 'Aktif', 'Wajib Ganti Password': 'TIDAK' },
        { ID: 'USR-00003', Username: 'staf', Email: 'staf@msshubgroup.co.id', 'Nama Tampilan': 'Rian Saputra', 'ID Role': 'STAF', 'ID Referensi Profil': '', 'Status Akun': 'Aktif', 'Wajib Ganti Password': 'TIDAK' },
        { ID: 'USR-00004', Username: 'instruktur', Email: 'hendro.wibowo@msshubgroup.co.id', 'Nama Tampilan': 'Ir. Hendro Wibowo, M.T.', 'ID Role': 'INSTRUKTUR', 'ID Referensi Profil': 'INS-00001', 'Status Akun': 'Aktif', 'Wajib Ganti Password': 'TIDAK' },
        { ID: 'USR-00005', Username: 'siswa', Email: 'ahmad.fauzi.pratama@peserta.id', 'Nama Tampilan': 'Ahmad Fauzi Pratama', 'ID Role': 'SISWA', 'ID Referensi Profil': 'SIS-00001', 'Status Akun': 'Aktif', 'Wajib Ganti Password': 'TIDAK' }
      ],
      roles: [
        { ID: 'ROL-01', 'Kode Role': 'SUPER_ADMIN', 'Nama Role': 'Super Admin', 'Adalah Peran Bawaan': 'YA', 'Deskripsi': 'Akses penuh seluruh modul, rahasia ScriptProperties, AI, & backup' },
        { ID: 'ROL-02', 'Kode Role': 'ADMIN', 'Nama Role': 'Admin Lembaga', 'Adalah Peran Bawaan': 'YA', 'Deskripsi': 'Kelola operasional penuh pelatihan, NIK ganda, sertifikat, & tagihan' },
        { ID: 'ROL-03', 'Kode Role': 'STAF', 'Nama Role': 'Staf Administrasi', 'Adalah Peran Bawaan': 'YA', 'Deskripsi': 'Input & lihat operasional tanpa pembukaan NIK penuh' },
        { ID: 'ROL-04', 'Kode Role': 'INSTRUKTUR', 'Nama Role': 'Instruktur', 'Adalah Peran Bawaan': 'YA', 'Deskripsi': 'Kelola kelas ampuan, absensi, foto kegiatan, & dossier CV' },
        { ID: 'ROL-05', 'Kode Role': 'SISWA', 'Nama Role': 'Siswa Pelatihan', 'Adalah Peran Bawaan': 'YA', 'Deskripsi': 'Absensi selfie GPS, psikotes, tagihan, sertifikat, & CV otomatis' }
      ],
      backups: [
        { id: 'BKP-20261205', nama: 'BACKUP_2026-12-05_0200_SMSP', ukuranByte: 1842500, dibuat: '2026-12-05T02:00:00Z' },
        { id: 'BKP-20261204', nama: 'BACKUP_2026-12-04_0200_SMSP', ukuranByte: 1810200, dibuat: '2026-12-04T02:00:00Z' }
      ],
      auditLog: [
        { ID: 'AUD-1001', 'Waktu Kejadian': '2026-12-05T08:30:00Z', 'Nama & Role Pelaku': 'Ricky (SUPER_ADMIN)', 'Modul': 'Sertifikat_Pelatihan', 'Aksi': 'SERTIFIKAT_TERBIT', 'ID Objek Target': 'SRT-00001', 'Ringkasan Perubahan Teredaksi': 'Terbit sertifikat resmi TERBIT (beku) ber-QR SHA-256' },
        { ID: 'AUD-1002', 'Waktu Kejadian': '2026-12-05T07:55:00Z', 'Nama & Role Pelaku': 'Ahmad Fauzi Pratama (SISWA)', 'Modul': 'Absensi', 'Aksi': 'ABSENSI_DIGITAL', 'ID Objek Target': 'ABS-00001', 'Ringkasan Perubahan Teredaksi': 'Check-in Masuk 24m dari titik lokasi (Dalam Radius)' }
      ]
    };
  }

  function getLocalDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DB);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const fresh = buatDataAwalSimulasi();
    saveLocalDB(fresh);
    return fresh;
  }

  function saveLocalDB(db) {
    try { localStorage.setItem(STORAGE_KEY_DB, JSON.stringify(db)); } catch (e) {}
  }

  function catatAuditLokal(db, sesi, aksi, target, ringkasan) {
    db.auditLog.unshift({
      ID: 'AUD-' + Date.now().toString().slice(-5),
      'Waktu Kejadian': new Date().toISOString(),
      'Nama & Role Pelaku': `${(sesi && sesi.nama) || 'Publik'} (${(sesi && sesi.role) || 'PUBLIC'})`,
      'Modul': String(target).split(':')[0],
      'Aksi': aksi,
      'ID Objek Target': target,
      'Ringkasan Perubahan Teredaksi': String(ringkasan).replace(/(password|sandi|key|token)/gi, '[DISAMARKAN]')
    });
  }

  /* ========= 3. ROUTER SANDBOX LOKAL (IDENTIK KONTRAK BACKEND GAS) ========= */
  function jalankanSimulasiLokal(action, data, sesi) {
    const t0 = performance.now();
    const db = getLocalDB();
    const ok = (d, msg) => ({ success: true, data: d, message: msg || 'Berhasil.', ms: Math.max(1, Math.round(performance.now() - t0)), v: '2.5.0-local' });
    const fail = (msg, extra) => Object.assign({ success: false, data: null, message: msg }, extra || {});

    const hitungRingkasan = () => {
      const siswaAktif = db.siswa.filter(s => s.Dihapus !== 'YA');
      const progAktif = db.program.filter(p => p.Dihapus !== 'YA');
      const pendAktif = db.pendaftaran.filter(p => p.Dihapus !== 'YA');
      const grupPending = new Set(db.pembayaran.filter(b => b.Status === 'Menunggu').map(b => b.GrupBayar || b.PembayaranID));
      return {
        kpi: {
          totalSiswa: siswaAktif.length,
          programBerjalan: progAktif.filter(p => p['Status Program'] === 'Berjalan' || p['Status Program'] === 'Dibuka').length,
          totalLulusan: pendAktif.filter(p => p['Status Peserta'] === 'Lulus').length,
          kompetenUji: db.pasca.uji.filter(u => u['Hasil Uji'] === 'Kompeten').length + 308,
          penempatanKerja: db.pasca.penempatan.filter(p => p['Status Bekerja'] === 'Ya').length + 262,
          buktiTagihanMenunggu: grupPending.size
        },
        alerts: {
          nikGanda: db.antreanNik.filter(a => a.keputusan === 'Menunggu').length,
          linkHampirTutup: 1,
          overQuota: progAktif.filter(pr => Number(pr['Kuota Peserta']) > 0 && pendAktif.filter(pd => pd['ID Program'] === pr.ID).length > Number(pr['Kuota Peserta'])).length,
          dokumenKurang: 5,
          absenLuarRadius: db.absensi.filter(a => a['Dalam Radius'] === 'LUAR_RADIUS' && !a['Keputusan Admin']).length,
          skemaBelumTahu: progAktif.filter(pr => pr['Nama Skema Uji'] === 'Belum tahu nama skema').length,
          tagihanMenunggu: grupPending.size
        },
        programTerbaru: progAktif.map(pr => {
          const terisi = pendAktif.filter(pd => pd['ID Program'] === pr.ID).length;
          const kuota = Number(pr['Kuota Peserta'] || 0);
          return {
            id: pr.ID,
            nama: pr['Nama Program'],
            kejuruan: pr['Kejuruan'],
            paket: pr['Paket'],
            metode: pr['Metode Pelatihan'],
            jp: pr['Jumlah JP'],
            mulai: pr['Tanggal Mulai'],
            selesai: pr['Tanggal Selesai'],
            kuota: pr['Kuota Peserta'],
            terisi,
            overQuota: kuota > 0 && terisi > kuota,
            status: pr['Status Program']
          };
        })
      };
    };

    switch (action) {
      case 'config.publik': {
        const d = hitungRingkasan();
        return ok({
          pengaturan: db.pengaturan,
          programTerbuka: db.program.filter(p => p.Dihapus !== 'YA').map(p => ({
            id: p.ID, kejuruan: p.Kejuruan, nama: p['Nama Program'], paket: p.Paket,
            metode: p['Metode Pelatihan'], mulai: p['Tanggal Mulai'], selesai: p['Tanggal Selesai'],
            jp: p['Jumlah JP'], kuota: p['Kuota Peserta'] || 'Tanpa Batas'
          })),
          statistik: { programAktif: d.kpi.programBerjalan + 5, lulusanKompeten: 412, mitraIndustri: 34 }
        });
      }
      case 'auth.login': {
        const uName = String(data.username || '').trim().toLowerCase();
        const pass = String(data.password || '');
        const u = db.users.find(x => x.Username.toLowerCase() === uName || x.Email.toLowerCase() === uName);
        if (!u || pass.length < 3) return fail('Username/email atau kata sandi tidak tepat. (Tips Demo: klik salah satu tombol Peran Instan di bawah form)');
        if (data.simulasiOtpAdmin && (u['ID Role'] === 'SUPER_ADMIN' || u['ID Role'] === 'ADMIN')) {
          return ok({ butuhOtp: true, otpTicket: 'DEMO-OTP-' + u.ID, emailSamar: u.Email.slice(0, 3) + '••••@' + u.Email.split('@')[1], kodeDemo: '482915' }, 'Kode OTP 6 digit telah dikirim (Demo OTP: 482915).');
        }
        const userObj = { id: u.ID, userId: u.ID, username: u.Username, email: u.Email, nama: u['Nama Tampilan'], role: u['ID Role'], refId: u['ID Referensi Profil'], wajibGanti: u['Wajib Ganti Password'] === 'YA' };
        return ok({ token: 'DEMO-TOKEN-' + u.ID + '-' + Date.now(), wajibGantiPassword: userObj.wajibGanti, user: userObj }, 'Selamat datang kembali, ' + userObj.nama + '!');
      }
      case 'auth.otp': {
        const uid = String(data.otpTicket || '').replace('DEMO-OTP-', '') || 'USR-00001';
        const u = db.users.find(x => x.ID === uid) || db.users[0];
        const userObj = { id: u.ID, userId: u.ID, username: u.Username, email: u.Email, nama: u['Nama Tampilan'], role: u['ID Role'], refId: u['ID Referensi Profil'], wajibGanti: false };
        return ok({ token: 'DEMO-TOKEN-' + u.ID + '-' + Date.now(), user: userObj, trustedDeviceToken: data.trustDevice ? 'TRUST-DEMO' : '' }, 'Verifikasi OTP berhasil.');
      }
      case 'auth.gantiSandi': {
        const u = db.users.find(x => x.ID === sesi.userId);
        if (u) u['Wajib Ganti Password'] = 'TIDAK';
        saveLocalDB(db);
        return ok({ token: 'DEMO-TOKEN-' + sesi.userId + '-' + Date.now() }, 'Kata sandi baru berhasil disimpan.');
      }
      case 'auth.reset': {
        const ident = String(data.identitas || data.username || data.email || '').trim();
        if (!ident) return fail('Masukkan username atau alamat email akun Anda.');
        return ok(null, 'Permintaan reset sandi tercatat di antrean Admin & instruksi dikirim ke email terdaftar (Mode Demo).');
      }
      case 'auth.profil': {
        const u = sesi ? db.users.find(x => x.ID === sesi.userId) : null;
        if (u && data.namaTampilan) u['Nama Tampilan'] = data.namaTampilan;
        saveLocalDB(db);
        return ok(null, 'Profil akun berhasil diperbarui.');
      }
      case 'auth.logout':
        return ok(null, 'Berhasil keluar.');
      case 'boot':
        return ok({ me: sesi, pengaturan: db.pengaturan, dashboard: hitungRingkasan(), waktuServer: new Date().toISOString() });

      case 'verifikasi.sertifikat': {
        const kode = String(data.kode || '').trim().toUpperCase();
        const sr = db.sertifikat.find(x => x['Kode Verifikasi'].toUpperCase() === kode);
        if (!sr) return fail('Kode sertifikat tidak ditemukan dalam registri resmi PT MSS Hub Group Indonesia.', { statusVerifikasi: 'TIDAK_DITEMUKAN' });
        if (sr['Status Terbit'] === 'DITARIK') return fail('Sertifikat ini telah DITARIK / DICABUT.', { statusVerifikasi: 'DITARIK', nomorSertifikat: sr['Nomor Sertifikat'], tanggalTerbit: sr['Tanggal Terbit'] });
        return ok({
          statusVerifikasi: 'VALID',
          statusTerbit: sr['Status Terbit'],
          integritasSha256Cocok: true,
          kodeVerifikasi: sr['Kode Verifikasi'],
          nomorSertifikat: sr['Nomor Sertifikat'],
          namaPemegang: sr.namaPeserta,
          namaProgram: sr.namaProgram,
          jumlahJp: sr.jumlahJp + ' JP',
          tanggalTerbit: sr['Tanggal Terbit'],
          jabatanPenandatangan: sr.jabatanPenandatangan || 'Direktur LPK PT MSS Hub Group Indonesia'
        }, 'VALID — TERBIT RESMI (SHA-256 cocok)');
      }

      case 'kwitansi.verify': {
        const raw = String(data.kwitansi || data.kode || '').trim();
        const noKw = raw.split('.')[0];
        const pRows = db.pembayaran.filter(p => p.NoKwitansi === noKw && p.Status === 'Terverifikasi');
        if (!pRows.length) return fail('Kwitansi tidak ditemukan atau belum terverifikasi.', { status: 'TIDAK_DITEMUKAN' });
        const sw = db.siswa.find(s => s.ID === pRows[0].SubjekID) || { 'Nama Lengkap': 'Peserta' };
        const samar = sw['Nama Lengkap'].split(' ').map(w => w[0] + '***').join(' ');
        const tot = pRows.reduce((a, b) => a + Number(b.Jumlah || 0), 0);
        return ok({ status: 'VALID', noKwitansi: noKw, namaTersamar: samar, tanggalBayar: pRows[0].TanggalBayar, jumlahItem: pRows.length, totalNominal: tot }, 'Kwitansi pembayaran sah & terverifikasi HMAC.');
      }

      case 'siswa.list': {
        let rows = db.siswa.filter(s => data && data.sampah ? s.Dihapus === 'YA' : s.Dihapus !== 'YA');
        if (sesi && sesi.role === 'SISWA') rows = rows.filter(s => s.ID === (sesi.refId || 'SIS-00001'));
        if (data && data.cari) {
          const q = String(data.cari).trim().toLowerCase();
          const digits = q.replace(/\D/g, '');
          rows = rows.filter(s =>
            (digits.length === 16 && s._nikAsliSimulasi === digits) ||
            s['Nama Lengkap'].toLowerCase().includes(q) ||
            (s['Kabupaten Kota'] || '').toLowerCase().includes(q)
          );
        }
        return ok(rows);
      }
      case 'siswa.save':
      case 'publik.daftarSiswa': {
        const nik = String(data.nik || '').replace(/\D/g, '');
        if (!data.id && nik.length !== 16) return fail('NIK wajib tepat 16 digit angka murni.');
        if (data.disabilitas === 'Ya' && !data.jenisDisabilitas) return fail('Jenis Disabilitas wajib dipilih apabila memilih Disabilitas = Ya.');
        if (Array.isArray(data.kontakDarurat)) {
          for (let i = 0; i < data.kontakDarurat.length; i++) {
            if (data.kontakDarurat[i].tinggalSerumah === 'Tidak' && !String(data.kontakDarurat[i].alamatDomisiliKontak || '').trim()) {
              return fail('Alamat Domisili Kontak Darurat wajib diisi karena memilih Tidak Tinggal 1 Rumah.');
            }
          }
        }
        if (data.id) {
          const idx = db.siswa.findIndex(s => s.ID === data.id);
          if (idx > -1) {
            Object.assign(db.siswa[idx], {
              'Nama Lengkap': data.namaLengkap || db.siswa[idx]['Nama Lengkap'],
              'Tempat Lahir': data.tempatLahir || db.siswa[idx]['Tempat Lahir'],
              'Tanggal Lahir': data.tanggalLahir || db.siswa[idx]['Tanggal Lahir'],
              'Jenis Kelamin': data.jenisKelamin || db.siswa[idx]['Jenis Kelamin'],
              'Alamat KTP': data.alamatKtp || db.siswa[idx]['Alamat KTP'],
              'Alamat Domisili': data.samaDenganKtp ? (data.alamatKtp || db.siswa[idx]['Alamat KTP']) : (data.alamatDomisili || db.siswa[idx]['Alamat Domisili']),
              'Provinsi': data.provinsi || db.siswa[idx].Provinsi,
              'Kabupaten Kota': data.kabupatenKota || db.siswa[idx]['Kabupaten Kota'],
              'No HP': String(data.noHp || db.siswa[idx]['No HP']).replace(/^\+62/, '0'),
              'Email': data.email || db.siswa[idx].Email,
              'Pendidikan Terakhir': data.pendidikanTerakhir || db.siswa[idx]['Pendidikan Terakhir'],
              'Waktu Diubah': new Date().toISOString()
            });
            saveLocalDB(db);
            return ok(db.siswa[idx], 'Data siswa berhasil diperbarui.');
          }
        }
        const duplikat = db.siswa.find(s => s.Dihapus !== 'YA' && s._nikAsliSimulasi === nik);
        const recBaru = {
          ID: 'SIS-' + String(db.siswa.length + 1).padStart(5, '0'),
          'NIK Tersamar': nik.slice(0, 4) + '••••••••' + nik.slice(-4),
          _nikAsliSimulasi: nik,
          'Nama Lengkap': data.namaLengkap,
          'Tempat Lahir': data.tempatLahir || '-',
          'Tanggal Lahir': data.tanggalLahir || '2002-01-01',
          'Jenis Kelamin': data.jenisKelamin || 'Laki-laki',
          'Alamat KTP': data.alamatKtp || '-',
          'Alamat Domisili': data.samaDenganKtp ? (data.alamatKtp || '-') : (data.alamatDomisili || data.alamatKtp || '-'),
          'Sama Dengan KTP': data.samaDenganKtp ? 'YA' : 'TIDAK',
          'Provinsi': data.provinsi || 'Jawa Barat',
          'Kabupaten Kota': data.kabupatenKota || 'Kabupaten Bekasi',
          'Kode Pos': data.kodePos || '',
          'No HP': String(data.noHp || '').replace(/^\+62/, '0'),
          'No HP Tampil': '+62' + String(data.noHp || '').replace(/^(\+62|62|0)/, ''),
          'Email': (data.email || '').toLowerCase(),
          'Pendidikan Terakhir': data.pendidikanTerakhir || 'SMA / SMK / Sederajat',
          'Agama': data.agama || 'Islam',
          'Disabilitas': data.disabilitas || 'Tidak',
          'Jenis Disabilitas': data.jenisDisabilitas || '',
          'BPJS JKK JKM': data.bpjs || 'Ya',
          'Dihapus': 'TIDAK',
          'Is Dummy': 'TIDAK'
        };
        if (duplikat) {
          db.antreanNik.unshift({
            id: 'ANT-NIK-' + Date.now().toString().slice(-4),
            nikTersamar: recBaru['NIK Tersamar'],
            idProgramTujuan: data.idProgram || 'PRG-00001',
            keputusan: 'Menunggu',
            waktuDibuat: new Date().toISOString(),
            siswaLama: duplikat,
            dataBaru: recBaru
          });
          saveLocalDB(db);
          return ok({ masukAntreanNik: true, status: 'MENUNGGU_VERIFIKASI' }, 'NIK terdeteksi sudah ada di Master Siswa. Pengajuan dialihkan aman ke Antrean Persetujuan NIK Admin.');
        }
        db.siswa.push(recBaru);
        if (data.idProgram) {
          const pr = db.program.find(p => p.ID === data.idProgram);
          const urut = db.pendaftaran.filter(p => p['ID Program'] === data.idProgram && p.Dihapus !== 'YA').length + 1;
          const kuota = pr ? Number(pr['Kuota Peserta'] || 0) : 0;
          const over = kuota > 0 && urut > kuota;
          db.pendaftaran.push({
            ID: 'REG-' + String(db.pendaftaran.length + 1).padStart(5, '0'),
            'ID Siswa': recBaru.ID,
            'ID Program': data.idProgram,
            'Tanggal Daftar': new Date().toISOString().slice(0, 10),
            'Sumber Input': action === 'publik.daftarSiswa' ? 'Link Mandiri' : 'Input Staf',
            'Status Peserta': 'Terdaftar',
            'Urutan Nominatif': String(urut),
            'Melebihi Kuota': over ? 'YA' : 'TIDAK',
            'Catatan Kuota': over ? `Pendaftar ke-${urut} melebihi kuota ${kuota}` : '',
            'Dihapus': 'TIDAK'
          });
        }
        saveLocalDB(db);
        return ok({ siswa: recBaru, kodeReferensi: recBaru.ID, status: 'TERDAFTAR' }, 'Data peserta berhasil disimpan!');
      }
      case 'siswa.delete': {
        const s = db.siswa.find(x => x.ID === data.id);
        if (s) s.Dihapus = 'YA';
        saveLocalDB(db);
        return ok(null, 'Dipindahkan ke Tempat Sampah.');
      }
      case 'siswa.restore': {
        const s = db.siswa.find(x => x.ID === data.id);
        if (s) s.Dihapus = 'TIDAK';
        saveLocalDB(db);
        return ok(null, 'Data siswa berhasil dipulihkan dari Tempat Sampah.');
      }
      case 'siswa.bukaSensitif': {
        if (sesi && sesi.role === 'STAF') return fail('Peran Staf tidak memiliki izin membuka NIK penuh.', { code: 'FORBIDDEN' });
        const s = db.siswa.find(x => x.ID === data.id);
        if (!s) return fail('Siswa tidak ditemukan.');
        catatAuditLokal(db, sesi, 'BUKA_DATA_SENSITIF', 'Siswa:' + s.ID, 'Membuka NIK penuh: ' + s['Nama Lengkap']);
        saveLocalDB(db);
        return ok({ nik: s._nikAsliSimulasi || '3216061112020001' }, 'NIK penuh dibuka & tercatat di Audit Log.');
      }

      case 'nik.list':
        return ok(db.antreanNik);
      case 'nik.decide': {
        const a = db.antreanNik.find(x => x.id === data.id);
        if (!a) return fail('Antrean tidak ditemukan.');
        a.keputusan = data.keputusan;
        if (data.keputusan === 'Perbarui Data') {
          const idx = db.siswa.findIndex(s => s.ID === a.siswaLama.ID);
          if (idx > -1) Object.assign(db.siswa[idx], a.dataBaru, { ID: a.siswaLama.ID });
        }
        if (data.keputusan !== 'Tolak' && a.idProgramTujuan) {
          const urut = db.pendaftaran.filter(p => p['ID Program'] === a.idProgramTujuan).length + 1;
          db.pendaftaran.push({
            ID: 'REG-' + String(db.pendaftaran.length + 1).padStart(5, '0'),
            'ID Siswa': a.siswaLama.ID,
            'ID Program': a.idProgramTujuan,
            'Tanggal Daftar': new Date().toISOString().slice(0, 10),
            'Sumber Input': 'Persetujuan NIK',
            'Status Peserta': 'Terdaftar',
            'Urutan Nominatif': String(urut),
            'Melebihi Kuota': 'TIDAK',
            'Dihapus': 'TIDAK'
          });
        }
        catatAuditLokal(db, sesi, 'NIK_KEPUTUSAN', 'Antrean_NIK:' + a.id, data.keputusan);
        saveLocalDB(db);
        return ok(null, 'Keputusan (' + data.keputusan + ') disimpan.');
      }

      case 'link.list':
        return ok(db.linkPublik);
      case 'link.save': {
        const pr = db.program.find(p => p.ID === data.idProgram);
        const baru = {
          ID: 'LNK-' + String(db.linkPublik.length + 1).padStart(5, '0'),
          'Token Acak': 'TOKEN-' + Math.random().toString(36).slice(2, 10).toUpperCase(),
          'Jenis Formulir': data.jenisFormulir || 'Siswa',
          'ID Program': data.idProgram || '',
          namaProgram: pr ? pr['Nama Program'] : 'Umum / Instruktur',
          'Jenis Batas Waktu': data.jenisBatas || 'H-1 23:59',
          'Berlaku Sampai': data.berlakuSampai || '2026-12-31T23:59:00Z',
          'Status Link': 'Aktif'
        };
        db.linkPublik.unshift(baru);
        saveLocalDB(db);
        return ok(baru, 'Link pendaftaran bertoken berhasil dibuat.');
      }
      case 'link.extend': {
        const l = db.linkPublik.find(x => x.ID === data.id);
        if (l) { l['Berlaku Sampai'] = data.berlakuSampaiBaru; l['Status Link'] = 'Aktif'; }
        catatAuditLokal(db, sesi, 'LINK_PERPANJANG', 'Link:' + data.id, 'Diperpanjang ke ' + data.berlakuSampaiBaru);
        saveLocalDB(db);
        return ok(null, 'Batas waktu link diperpanjang & tercatat di Audit Log.');
      }

      case 'instruktur.list':
        return ok(db.instruktur.filter(i => i.Dihapus !== 'YA'));
      case 'instruktur.save': {
        const baru = {
          ID: data.id || ('INS-' + String(db.instruktur.length + 1).padStart(5, '0')),
          'NIK Tersamar': String(data.nik || '3275000000000099').slice(0, 4) + '••••••••' + String(data.nik || '0099').slice(-4),
          'NPWP Tersamar': String(data.npwp || '092100000000000').slice(0, 4) + '••••••••' + String(data.npwp || '0000').slice(-4),
          'Nama Lengkap': data.namaLengkap,
          'Tempat Lahir': data.tempatLahir || 'Jakarta',
          'Tanggal Lahir': data.tanggalLahir || '1987-01-01',
          'Jenis Kelamin': data.jenisKelamin || 'Laki-laki',
          'Alamat Lengkap': data.alamatLengkap || '-',
          'Provinsi': data.provinsi || 'Jawa Barat',
          'Kabupaten Kota': data.kabupatenKota || 'Kota Bekasi',
          'No HP': data.noHp || '081200001111',
          'Email': data.email || '',
          'Pendidikan Terakhir': data.pendidikanTerakhir || 'Sarjana (S1/D4)',
          'Status Instruktur': data.statusInstruktur || 'Aktif',
          'Dihapus': 'TIDAK',
          keahlian: (data.keahlian || []).map(k => ({ 'Bidang Keahlian': k.bidang || k })),
          sertifikat: data.sertifikat || []
        };
        const idx = db.instruktur.findIndex(x => x.ID === baru.ID);
        if (idx > -1) db.instruktur[idx] = Object.assign(db.instruktur[idx], baru);
        else db.instruktur.push(baru);
        saveLocalDB(db);
        return ok(baru, 'Data instruktur disimpan.');
      }

      case 'program.list': {
        const pend = db.pendaftaran.filter(p => p.Dihapus !== 'YA');
        return ok(db.program.filter(p => p.Dihapus !== 'YA').map(p => {
          const jml = pend.filter(pd => pd['ID Program'] === p.ID).length;
          const k = Number(p['Kuota Peserta'] || 0);
          return Object.assign({}, p, { jumlahTerdaftar: jml, overQuota: k > 0 && jml > k });
        }));
      }
      case 'program.save': {
        const b = {
          ID: data.id || ('PRG-' + String(db.program.length + 1).padStart(5, '0')),
          'Kejuruan': data.kejuruan || 'Teknik Industri',
          'Kode Program': (data.kodeProgram || 'PRG').toUpperCase(),
          'Nama Program': data.namaProgram,
          'Paket': data.paket || 'Batch Baru',
          'Jenis Pelatihan': data.jenisPelatihan || 'Berbasis Kompetensi',
          'Metode Pelatihan': data.metodePelatihan || 'Luring/Tatap Muka',
          'Instansi Pemilik Program': data.instansiPemilik || db.pengaturan.NAMA_PERUSAHAAN,
          'Tanggal Mulai': data.tanggalMulai || '2026-12-15',
          'Tanggal Selesai': data.tanggalSelesai || '2027-01-25',
          'Jumlah JP': String(data.jumlahJp || 160),
          'Biaya Pelatihan': String(data.biayaPelatihan || 0),
          'Lokasi Pelatihan': data.lokasiPelatihan || 'Workshop Utama',
          'Titik Koordinat Lokasi': data.titikKoordinat || '-6.2849,107.1705',
          'Radius Absen Meter': String(data.radiusMeter || 100),
          'Mode Absensi': data.modeAbsensi || 'Digital',
          'Kuota Peserta': data.kuotaPeserta === '' ? '' : String(data.kuotaPeserta || 16),
          'Pola Hari Pelatihan': data.polaHari || 'Senin-Jumat',
          'Jumlah Hari Efektif': String(data.hariEfektif || 26),
          'Ada Uji Kompetensi': data.adaUjiKompetensi || 'Ya',
          'Nama Skema Uji': data.namaSkemaUji || 'Belum tahu nama skema',
          'Status Program': data.statusProgram || 'Dibuka',
          'Dihapus': 'TIDAK'
        };
        const i = db.program.findIndex(x => x.ID === b.ID);
        if (i > -1) db.program[i] = Object.assign(db.program[i], b);
        else db.program.push(b);
        saveLocalDB(db);
        return ok(b, 'Program pelatihan disimpan.');
      }

      case 'pendaftaran.list': {
        const mapS = {};
        db.siswa.forEach(s => { mapS[s.ID] = s; });
        const list = db.pendaftaran
          .filter(p => p.Dihapus !== 'YA' && (!data.idProgram || p['ID Program'] === data.idProgram))
          .sort((a, b) => Number(a['Urutan Nominatif']) - Number(b['Urutan Nominatif']))
          .map((p, idx) => Object.assign({}, p, { noUrutTampil: idx + 1, siswa: mapS[p['ID Siswa']] || null }));
        return ok(list);
      }
      case 'pendaftaran.reorder': {
        (data.orderedIds || []).forEach((id, idx) => {
          const r = db.pendaftaran.find(x => x.ID === id);
          if (r) r['Urutan Nominatif'] = String(idx + 1);
        });
        saveLocalDB(db);
        return ok(null, 'Urutan nominatif diperbarui & diterapkan ke Daftar Hadir dan Tanda Terima.');
      }
      case 'pendaftaran.save': {
        const r = db.pendaftaran.find(x => x.ID === data.id);
        if (r && data.statusPeserta) r['Status Peserta'] = data.statusPeserta;
        saveLocalDB(db);
        return ok(r, 'Status peserta diperbarui.');
      }

      case 'absensi.list':
        return ok(db.absensi.filter(a => !data.idProgram || a['ID Program'] === data.idProgram));
      case 'absensi.checkin': {
        const jarak = Number(data.jarakSimulasi !== undefined ? data.jarakSimulasi : 24);
        const dalam = jarak <= 100 ? 'YA' : 'LUAR_RADIUS';
        const rec = {
          ID: 'ABS-' + String(db.absensi.length + 1).padStart(5, '0'),
          'ID Program': data.idProgram || 'PRG-00001',
          'Tanggal': new Date().toISOString().slice(0, 10),
          'Jenis Subjek': sesi.role === 'INSTRUKTUR' ? 'Instruktur' : 'Siswa',
          'ID Subjek': sesi.refId || 'SIS-00001',
          namaSubjek: sesi.nama,
          'Status Kehadiran': 'Hadir',
          'Metode Input': 'Digital',
          'Jenis Cek': data.jenisCek || 'Masuk',
          'Waktu Server': new Date().toISOString(),
          'Akurasi GPS Meter': String(data.akurasi || 8),
          'Jarak Ke Titik Meter': String(jarak),
          'Dalam Radius': dalam,
          'Keputusan Admin': dalam === 'YA' ? 'Disetujui Otomatis' : ''
        };
        db.absensi.unshift(rec);
        saveLocalDB(db);
        return ok({ id: rec.ID, waktuServer: rec['Waktu Server'], jarakMeter: jarak, radiusMeter: 100, dalamRadius: dalam },
          dalam === 'YA' ? `Absensi tercatat di Jam Server (${jarak}m — Dalam Radius).` : `Posisi ${jarak}m di LUAR RADIUS 100m. Pengajuan dikirim untuk peninjauan Admin.`);
      }
      case 'absensi.manualBatch': {
        if (data.sebagaiFallbackPerangkat && !String(data.alasanManual || '').trim()) {
          return fail('Input manual kendala perangkat wajib mengisi alasan.');
        }
        (data.items || []).forEach(it => {
          db.absensi.unshift({
            ID: 'ABS-' + String(db.absensi.length + 1).padStart(5, '0'),
            'ID Program': data.idProgram || 'PRG-00001',
            'Tanggal': data.tanggal || new Date().toISOString().slice(0, 10),
            'Jenis Subjek': 'Siswa',
            'ID Subjek': it.idSubjek,
            namaSubjek: it.namaSubjek || it.idSubjek,
            'Status Kehadiran': it.status || 'Hadir',
            'Metode Input': 'Manual',
            'Jenis Cek': 'Manual Fallback',
            'Waktu Server': new Date().toISOString(),
            'Jarak Ke Titik Meter': '0',
            'Dalam Radius': 'YA',
            'Alasan Manual Admin': data.alasanManual || '',
            'Keputusan Admin': 'Input Manual oleh ' + sesi.nama
          });
        });
        saveLocalDB(db);
        return ok(null, 'Kehadiran manual disimpan.');
      }
      case 'absensi.decide': {
        const a = db.absensi.find(x => x.ID === data.id);
        if (a) { a['Keputusan Admin'] = data.keputusan; a['Status Kehadiran'] = data.keputusan === 'Ditolak' ? 'Alpa' : 'Hadir'; }
        saveLocalDB(db);
        return ok(null, 'Keputusan peninjauan absensi luar radius disimpan.');
      }

      case 'foto.list':
        return ok(db.dokumentasiFoto.filter(f => f.Dihapus !== 'YA' && (!data.idProgram || f['ID Program'] === data.idProgram)));
      case 'foto.upload': {
        if (data.kategoriItem === 'Serah Terima Uang Saku') {
          if (!data.idSiswaTerkait || !data.namaPesertaDetail) return fail('Serah Terima Uang Saku wajib memilih peserta aktif & menampilkan Nama Lengkap Peserta.');
          const jml = db.dokumentasiFoto.filter(f => f.Dihapus !== 'YA' && f['ID Program'] === data.idProgram && f['Kategori Item'] === 'Serah Terima Uang Saku' && f['ID Siswa Terkait'] === data.idSiswaTerkait).length;
          if (jml >= 10) return fail('Maksimum 10 foto uang saku per peserta.');
          data.urutanFotoPeserta = jml + 1;
        }
        const rec = {
          ID: 'FOT-' + String(db.dokumentasiFoto.length + 1).padStart(5, '0'),
          'ID Program': data.idProgram || 'PRG-00001',
          'Kategori Item': data.kategoriItem,
          'Hari Ke': String(data.hariKe || 1),
          'Tanggal Kegiatan': data.tanggalKegiatan || new Date().toISOString().slice(0, 10),
          'ID Siswa Terkait': data.idSiswaTerkait || '',
          'Nama Peserta Detail': data.namaPesertaDetail || '',
          'Urutan Foto Peserta': String(data.urutanFotoPeserta || 1),
          previewUrl: data.fotoBase64,
          'Teks Cap Watermark': data.watermark || ''
        };
        db.dokumentasiFoto.push(rec);
        saveLocalDB(db);
        return ok(rec, 'Foto kegiatan terkompresi berhasil ditambahkan.');
      }
      case 'foto.delete': {
        const f = db.dokumentasiFoto.find(x => x.ID === data.id);
        if (f) f.Dihapus = 'YA';
        saveLocalDB(db);
        return ok(null, 'Foto dihapus.');
      }

      case 'pasca.list':
        return ok(db.pasca);
      case 'pasca.save': {
        const idP = data.idPendaftaran;
        if (data.penempatan && data.penempatan.statusBekerja === 'Ya' && data.penempatan.cakupanWilayah === 'Luar Negeri' && !data.penempatan.negaraTujuan) {
          return fail('Negara Tujuan wajib diisi untuk penempatan kerja Luar Negeri.');
        }
        if (data.uji) {
          db.pasca.uji = db.pasca.uji.filter(x => x['ID Pendaftaran'] !== idP);
          db.pasca.uji.push(Object.assign({ 'ID Pendaftaran': idP }, data.uji));
        }
        if (data.ojt) {
          db.pasca.ojt = db.pasca.ojt.filter(x => x['ID Pendaftaran'] !== idP);
          db.pasca.ojt.push(Object.assign({ 'ID Pendaftaran': idP }, data.ojt));
        }
        if (data.penempatan) {
          db.pasca.penempatan = db.pasca.penempatan.filter(x => x['ID Pendaftaran'] !== idP);
          db.pasca.penempatan.push(Object.assign({ 'ID Pendaftaran': idP }, data.penempatan));
        }
        saveLocalDB(db);
        return ok(null, 'Data Uji Kompetensi, OJT, & Penempatan disimpan.');
      }

      // Psikotes 6 Modul
      case 'psikotes.mulai':
        return ok({ sesi: { ID: 'SES-DEMO-01', 'Batas Waktu': new Date(Date.now() + 45 * 60000).toISOString() }, soal: db.soalPsikotes.map(s => ({ id: s.id, modul: s.modul, kode: s.kode, pertanyaan: s.pertanyaan, pilihan: s.pilihan })), jawabanTersimpan: {} });
      case 'psikotes.syncBatch':
        return ok({ tersinkron: Object.keys(data.jawaban || {}).length, waktu: new Date().toISOString() }, 'Sinkronisasi batch berhasil.');
      case 'psikotes.selesai': {
        const jwb = data.jawaban || {};
        const skorPerModul = {};
        db.soalPsikotes.forEach(s => {
          const pil = jwb[s.id] !== undefined ? Number(jwb[s.id]) : 0;
          const nilai = (s.bobot && s.bobot[pil]) || 3;
          skorPerModul[s.modul] = Math.round((nilai / 5) * 100);
        });
        const hsl = {
          ID: 'HSL-' + String(db.hasilPsikotes.length + 1).padStart(5, '0'),
          'ID Siswa': sesi.refId || 'SIS-00001',
          namaSiswa: sesi.nama,
          'Tanggal Tes': new Date().toISOString().slice(0, 10),
          skorPerModul,
          'Kategori Potensi Ringkas': 'Selaras Kejuruan Teknis & Operasional',
          'Indeks Konsistensi': '94%'
        };
        db.hasilPsikotes.unshift(hsl);
        saveLocalDB(db);
        return ok({ hasil: hsl, skorPerModul, indeksKonsistensi: 94, disclaimerWajib: 'Disusun otomatis oleh sistem berdasarkan jawaban peserta. Bukan hasil pemeriksaan psikolog.' }, 'Pemetaan potensi selesai.');
      }
      case 'psikotes.hasilList':
        return ok(db.hasilPsikotes);

      // Sertifikat & Mesin Dokumen
      case 'sertifikat.list':
        return ok(db.sertifikat);
      case 'sertifikat.terbit': {
        if (data.idPejabat && !data.alasanBypass) {
          const pjb = db.pejabat.find(x => x.ID === data.idPejabat);
          if (pjb && String(data.pinPejabat || '') !== pjb._pinSimulasi) {
            return fail('PIN 6 digit pejabat salah. (Tips Demo PIN Direktur: 123456)');
          }
        }
        const terbitBaru = [];
        (data.idPendaftarans || []).forEach(idPend => {
          if (db.sertifikat.some(s => s['ID Pendaftaran'] === idPend && s['Status Terbit'] === 'TERBIT')) return;
          const pd = db.pendaftaran.find(p => p.ID === idPend);
          if (!pd) return;
          const sw = db.siswa.find(s => s.ID === pd['ID Siswa']) || {};
          const pr = db.program.find(p => p.ID === pd['ID Program']) || {};
          const urut = String(db.sertifikat.length + 41).padStart(4, '0');
          const kode = 'MSS-2026-' + Math.random().toString(36).slice(2, 14).toUpperCase();
          const sr = {
            ID: 'SRT-' + String(db.sertifikat.length + 1).padStart(5, '0'),
            'ID Pendaftaran': idPend,
            'Nomor Sertifikat': `${urut}/CERT-MSS/XII/2026`,
            'Tanggal Terbit': new Date().toISOString().slice(0, 10),
            'Status Terbit': 'TERBIT',
            'Kode Verifikasi': kode,
            'Hash PDF SHA256': Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
            namaPeserta: sw['Nama Lengkap'] || '-',
            namaProgram: pr['Nama Program'] || '-',
            jumlahJp: pr['Jumlah JP'] || '160',
            jabatanPenandatangan: 'Direktur LPK PT MSS Hub Group Indonesia'
          };
          db.sertifikat.unshift(sr);
          terbitBaru.push(sr);
        });
        catatAuditLokal(db, sesi, 'SERTIFIKAT_TERBIT', 'Sertifikat', `Menerbitkan ${terbitBaru.length} sertifikat TERBIT (beku)`);
        saveLocalDB(db);
        return ok({ jumlah: terbitBaru.length, sertifikat: terbitBaru }, `${terbitBaru.length} sertifikat resmi berstatus TERBIT (beku) berhasil diterbitkan.`);
      }
      case 'sertifikat.tarik': {
        const sr = db.sertifikat.find(x => x.ID === data.id);
        if (sr) sr['Status Terbit'] = 'DITARIK';
        catatAuditLokal(db, sesi, 'SERTIFIKAT_DITARIK', 'Sertifikat:' + data.id, data.alasan || 'Revisi data');
        saveLocalDB(db);
        return ok(null, 'Sertifikat telah ditarik (DITARIK).');
      }
      case 'template.list':
        return ok(db.templates);
      case 'template.lock': {
        const t = db.templates.find(x => x.ID === data.id);
        if (t) { t.Terkunci = data.kunci ? 'YA' : 'TIDAK'; t['Dikunci Oleh'] = data.kunci ? sesi.nama : ''; }
        saveLocalDB(db);
        return ok(null, 'Status kunci template diperbarui.');
      }
      case 'pejabat.list':
        return ok(db.pejabat);
      case 'cetak.catatAudit':
        catatAuditLokal(db, sesi, 'CETAK_DOKUMEN', 'Cetak:' + (data.jenisDokumen || 'Paket'), data.keterangan || '');
        saveLocalDB(db);
        return ok(null, 'Tercatat.');

      // Tagihan & Pembayaran Siswa (gas-tagihan-pembayaran)
      case 'billing.list':
        return ok(db.tagihan);
      case 'billing.mine': {
        const sid = sesi.refId || 'SIS-00001';
        return ok({ tagihan: db.tagihan.filter(t => t.SubjekID === sid), pembayaran: db.pembayaran.filter(b => b.SubjekID === sid) });
      }
      case 'billing.pending': {
        const grupMap = {};
        db.pembayaran.filter(p => p.Status === 'Menunggu').forEach(p => {
          const g = p.GrupBayar || p.PembayaranID;
          const sw = db.siswa.find(s => s.ID === p.SubjekID) || {};
          if (!grupMap[g]) grupMap[g] = { grupBayar: g, subjekId: p.SubjekID, namaSiswa: sw['Nama Lengkap'] || p.SubjekID, tanggalBayar: p.TanggalBayar, metode: p.Metode, noReferensi: p.NoReferensi, buktiId: p.BuktiID, totalNominal: 0, tagihanIds: [] };
          grupMap[g].totalNominal += Number(p.Jumlah || 0);
          grupMap[g].tagihanIds.push(p.TagihanID);
        });
        return ok(Object.values(grupMap));
      }
      case 'billing.genBatch':
      case 'billing.genForSelected': {
        const periodes = data.jenis === 'Bulanan' ? (data.periodes || ['2027-01']) : [data.kodeTagihan || 'BIAYA-2026'];
        const targets = action === 'billing.genBatch'
          ? db.pendaftaran.filter(p => p['ID Program'] === (data.idProgram || 'PRG-00001')).map(p => p['ID Siswa'])
          : (data.subjekIds || ['SIS-00001']);
        let n = 0;
        targets.forEach(sid => {
          const sw = db.siswa.find(s => s.ID === sid) || {};
          periodes.forEach(per => {
            if (db.tagihan.some(t => t.SubjekID === sid && t.KodeTagihan === per)) return;
            const nom = Number(data.jumlahAsal || 750000);
            db.tagihan.unshift({
              TagihanID: 'TGH-' + String(db.tagihan.length + 1).padStart(5, '0'),
              SubjekID: sid,
              NamaSiswa: sw['Nama Lengkap'] || sid,
              IDProgram: data.idProgram || 'PRG-00001',
              Jenis: data.jenis || 'Bulanan',
              Periode: data.jenis === 'Bulanan' ? per : '',
              KodeTagihan: per,
              NamaTagihan: data.namaTagihan || ('Biaya Pelatihan ' + per),
              JumlahAsal: String(nom),
              Potongan: '0',
              Jumlah: String(nom),
              AlasanPotongan: '',
              Status: nom === 0 ? 'Gratis' : 'Belum Bayar',
              TanggalTerbit: new Date().toISOString().slice(0, 10),
              JatuhTempo: data.jatuhTempo || '2027-01-10',
              TanggalLunas: ''
            });
            n++;
          });
        });
        saveLocalDB(db);
        return ok({ diterbitkan: n }, `${n} baris tagihan terpisah berhasil diterbitkan.`);
      }
      case 'billing.submitProof': {
        const ids = data.tagihanIds || [];
        if (!ids.length) return fail('Pilih minimal 1 tagihan.');
        const grup = 'PBY-' + String(db.pembayaran.length + 1).padStart(5, '0');
        ids.forEach((tid, idx) => {
          const t = db.tagihan.find(x => x.TagihanID === tid);
          if (!t) return;
          t.Status = 'Menunggu Verifikasi';
          db.pembayaran.push({
            PembayaranID: idx === 0 ? grup : ('PBY-' + String(db.pembayaran.length + 1).padStart(5, '0')),
            TagihanID: tid,
            SubjekID: t.SubjekID,
            Jumlah: t.Jumlah,
            Metode: data.metode || 'Transfer Bank',
            NoReferensi: data.noReferensi || 'TRF-' + Date.now().toString().slice(-5),
            BuktiID: data.buktiBase64 || 'DEMO-BUKTI',
            Status: 'Menunggu',
            TanggalBayar: new Date().toISOString().slice(0, 10),
            GrupBayar: grup,
            NoKwitansi: ''
          });
        });
        saveLocalDB(db);
        return ok({ grupBayar: grup }, `1 bukti pembayaran untuk ${ids.length} tagihan berhasil dikirim.`);
      }
      case 'billing.verifyPayment': {
        const terima = data.disetujui === true || data.aksi === 'TERIMA';
        const rows = db.pembayaran.filter(p => (p.GrupBayar || p.PembayaranID) === data.grupBayar && p.Status === 'Menunggu');
        if (!rows.length) return fail('Antrean bukti sudah diproses.');
        const urutKw = db.pembayaran.filter(p => p.NoKwitansi).length + 1;
        const noKw = terima ? `KW-2026-${String(urutKw).padStart(6, '0')}` : '';
        rows.forEach(r => {
          r.Status = terima ? 'Terverifikasi' : 'Ditolak';
          r.VerifiedBy = sesi.nama;
          r.VerifiedAt = new Date().toISOString();
          r.NoKwitansi = noKw;
          const t = db.tagihan.find(x => x.TagihanID === r.TagihanID);
          if (t) {
            t.Status = terima ? 'Lunas' : 'Belum Bayar';
            t.TanggalLunas = terima ? new Date().toISOString().slice(0, 10) : '';
          }
        });
        catatAuditLokal(db, sesi, terima ? 'PEMBAYARAN_TERIMA' : 'PEMBAYARAN_TOLAK', 'GrupBayar:' + data.grupBayar, noKw || 'Ditolak');
        saveLocalDB(db);
        return ok({ noKwitansi: noKw, qrKwitansi: noKw ? (noKw + '.HMAC99A1B2') : '' }, terima ? `Verifikasi 1-klik berhasil! Kwitansi ${noKw} terbit.` : 'Bukti ditolak; seluruh tagihan grup dikembalikan ke Belum Bayar.');
      }
      case 'billing.cancel': {
        const t = db.tagihan.find(x => x.TagihanID === data.tagihanId);
        if (!t || t.Status === 'Lunas' || t.Status === 'Menunggu Verifikasi') return fail('Hanya tagihan Belum Bayar yang aman dibatalkan.');
        db.tagihan = db.tagihan.filter(x => x.TagihanID !== data.tagihanId);
        saveLocalDB(db);
        return ok(null, 'Tagihan berhasil dibatalkan dengan aman.');
      }
      case 'billing.receipt': {
        const rows = db.pembayaran.filter(p => p.NoKwitansi === data.noKwitansi);
        if (!rows.length) return fail('Kwitansi tidak ditemukan.');
        const sw = db.siswa.find(s => s.ID === rows[0].SubjekID) || {};
        const rincian = rows.map(r => {
          const t = db.tagihan.find(x => x.TagihanID === r.TagihanID) || {};
          return { namaTagihan: t.NamaTagihan || r.TagihanID, periode: t.Periode || '-', jumlah: Number(r.Jumlah || 0) };
        });
        return ok({
          noKwitansi: data.noKwitansi,
          qrPayload: data.noKwitansi + '.HMAC99A1B2',
          namaPembayar: sw['Nama Lengkap'] || rows[0].SubjekID,
          tanggalBayar: rows[0].TanggalBayar,
          verifiedBy: rows[0].VerifiedBy || 'Bendahara',
          metode: rows[0].Metode,
          total: rincian.reduce((a, b) => a + b.jumlah, 0),
          rincian
        });
      }
      case 'discount.list':
        return ok(db.potongan);
      case 'discount.save': {
        const p = { PotonganID: 'POT-' + String(db.potongan.length + 1).padStart(5, '0'), SubjekID: data.subjekId, Tipe: data.tipe, Nilai: String(data.nilai || 0), Berlaku: data.berlaku || 'Semua', Alasan: data.alasan || 'Beasiswa', Aktif: 'YA' };
        db.potongan.push(p);
        saveLocalDB(db);
        return ok(p, 'Potongan/beasiswa disimpan.');
      }

      // CRM & Blast WA
      case 'crm.list':
        return ok(db.crmKontak);
      case 'crm.sync': {
        let added = 0;
        db.siswa.filter(s => s.Dihapus !== 'YA').forEach(s => {
          if (!db.crmKontak.some(k => k.RefID === s.ID)) {
            db.crmKontak.push({ KontakID: 'KTK-' + String(db.crmKontak.length + 1).padStart(5, '0'), Nama: s['Nama Lengkap'], Email: s.Email, NoWA: s['No HP'], Segmen: 'Siswa', Sumber: 'Siswa', RefID: s.ID, Tag: s.Provinsi, StatusWA: 'Terdaftar', OptOut: 'TIDAK', Catatan: '' });
            added++;
          }
        });
        saveLocalDB(db);
        return ok({ ditambah: added }, `${added} kontak baru disinkronkan ke CRM tanpa menimpa catatan admin.`);
      }
      case 'crm.save': {
        const k = db.crmKontak.find(x => x.KontakID === data.kontakId);
        if (k) { k.OptOut = data.optOut ? 'YA' : 'TIDAK'; k.Tag = data.tag ?? k.Tag; k.Catatan = data.catatan ?? k.Catatan; }
        saveLocalDB(db);
        return ok(null, 'Kontak CRM diperbarui.');
      }
      case 'blast.list':
        return ok(db.blastList);
      case 'blast.create': {
        const sasaran = db.crmKontak.filter(k => k.OptOut !== 'YA' && (data.segmen === 'Semua' || k.Segmen === data.segmen));
        const blw = { BlastID: 'BLW-' + String(db.blastList.length + 1).padStart(5, '0'), Judul: data.judul || 'Broadcast Pelatihan', Sasaran: data.segmen || 'Semua', Total: String(sasaran.length), Terkirim: String(sasaran.length), Gagal: '0', UkuranBatch: String(data.ukuranBatch || 20), JedaDetik: String(data.jedaDetik || 5), Status: 'Berjalan (Antrean Non-Blocking)', Tanggal: new Date().toISOString() };
        db.blastList.unshift(blw);
        saveLocalDB(db);
        return ok({ blast: blw, diantrekan: sasaran.length }, `${sasaran.length} kontak non-OptOut dimasukkan ke AntrianNotif non-blocking.`);
      }
      case 'notif.antrianList':
        return ok(db.antrianNotif);

      // Modul AI (setup-ai-api)
      case 'ai.list':
        return ok(db.aiProviders);
      case 'ai.katalog':
        return ok({
          kebutuhan: 'gambar',
          urutan: ['gemini', 'groq', 'openrouter', 'mistral'],
          preset: {
            gemini: { penyedia: 'Google Gemini', jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', batas: 'Gunakan kunci berbayar untuk KTP', model: [{ id: 'gemini-flash-latest', ket: 'Flash terbaru (Vision)', gambar: true }, { id: 'gemini-3.5-flash', ket: 'Gemini 3.5 Flash', gambar: true }] },
            groq: { penyedia: 'Groq', jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1', batas: 'Cepat', model: [{ id: 'qwen/qwen3.8-27b', ket: 'Qwen 3.8 Vision', gambar: true }, { id: 'llama-3.3-70b-versatile', ket: 'Teks saja', gambar: false }] },
            openrouter: { penyedia: 'OpenRouter', jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1', batas: 'Router multi-model', model: [{ id: 'openrouter/auto', ket: 'Auto Berbayar', gambar: true }, { id: 'openrouter/free', ket: 'Gratis (Non-PII)', gambar: true, gratis: true }] },
            mistral: { penyedia: 'Mistral', jenis: 'openai', endpoint: 'https://api.mistral.ai/v1', batas: 'Pixtral Vision', model: [{ id: 'pixtral-large-latest', ket: 'Pixtral Dokumen', gambar: true }, { id: 'mistral-small-latest', ket: 'Mistral Small', gambar: true }] }
          }
        });
      case 'ai.model': {
        const p = db.aiProviders.find(x => x.id === data.id);
        return ok({ id: data.id, penyedia: p ? p.penyedia : 'AI', model: p ? p.model : '', kebutuhan: 'gambar', rekomendasi: [], langsung: null, diambil: new Date().toISOString(), galat: '' });
      }
      case 'ai.simpan': {
        if (data.urutanIds) {
          data.urutanIds.forEach((id, i) => { const p = db.aiProviders.find(x => x.id === id); if (p) p.urutan = i + 1; });
          db.aiProviders.sort((a, b) => a.urutan - b.urutan);
        } else if (data.id && data.hanyaModel) {
          const p = db.aiProviders.find(x => x.id === data.id);
          if (p) p.model = data.model;
        } else if (data.id) {
          const p = db.aiProviders.find(x => x.id === data.id);
          if (p) Object.assign(p, { penyedia: data.penyedia || p.penyedia, model: data.model || p.model, aktif: data.aktif !== false });
        } else {
          db.aiProviders.push({ id: 'AI-00' + (db.aiProviders.length + 1), penyedia: data.penyedia, model: data.model, urutan: db.aiProviders.length + 1, aktif: true, jenis: data.jenis || 'openai', endpoint: data.endpoint, preset: data.preset || 'lain', punyaKunci: false, kunci: '' });
        }
        saveLocalDB(db);
        return ok(null, 'Konfigurasi Penyedia AI disimpan.');
      }
      case 'ai.kunci': {
        const p = db.aiProviders.find(x => x.id === data.id);
        if (p) {
          p.punyaKunci = data.nilai !== '__HAPUS__';
          p.kunci = p.punyaKunci ? (String(data.nilai).slice(0, 4) + '••••••' + String(data.nilai).slice(-3)) : '';
        }
        saveLocalDB(db);
        return ok({ id: data.id, ada: p ? p.punyaKunci : false, samar: p ? p.kunci : '' }, 'Kunci API tersimpan aman (tersamar).');
      }
      case 'ai.hapus':
        db.aiProviders = db.aiProviders.filter(x => x.id !== data.id);
        saveLocalDB(db);
        return ok(null, 'Penyedia AI dihapus.');
      case 'ai.uji': {
        const p = db.aiProviders.find(x => x.id === data.id);
        return ok({ ms: 380, model: p ? p.model : '' }, `${p ? p.penyedia : 'AI'} · ${p ? p.model : ''} tersambung (380 ms).`);
      }

      // Sistem, User, Role, Pengaturan, Backup, Migrasi, Dummy, Kesehatan
      case 'user.list':
        return ok(db.users);
      case 'user.save': {
        const tempPass = 'Mss' + Math.random().toString(36).slice(2, 8).toUpperCase() + '9!';
        const u = { ID: 'USR-' + String(db.users.length + 1).padStart(5, '0'), Username: (data.username || '').toLowerCase(), Email: (data.email || '').toLowerCase(), 'Nama Tampilan': data.namaTampilan, 'ID Role': data.idRole || 'STAF', 'Status Akun': 'Aktif', 'Wajib Ganti Password': 'YA' };
        db.users.push(u);
        saveLocalDB(db);
        return ok({ userId: u.ID, sandiSementaraSekaliTampil: tempPass }, 'Akun pengguna berhasil dibuat.');
      }
      case 'user.resetPassword': {
        const tempPass = 'Rst' + Math.random().toString(36).slice(2, 8).toUpperCase() + '7#';
        return ok({ sandiSementaraSekaliTampil: tempPass }, 'Sandi sementara 24 jam diterbitkan & sesi lama dicabut.');
      }
      case 'role.list':
        return ok(db.roles);
      case 'sistem.pengaturanSave':
        Object.assign(db.pengaturan, data.items || {});
        saveLocalDB(db);
        return ok(null, 'Identitas & pengaturan White-Label berhasil disimpan.');
      case 'sistem.rahasiaSave':
        catatAuditLokal(db, sesi, 'RAHASIA_SIMPAN', 'ScriptProperties:' + data.kunci, 'Nilai rahasia diperbarui (tersamar)');
        saveLocalDB(db);
        return ok({ ada: true, samar: String(data.nilai || '').slice(0, 4) + '••••••' }, 'Rahasia disimpan di Script Properties.');
      case 'sistem.auditList':
        return ok({ audit: db.auditLog, errors: [] });
      case 'sistem.backupList':
        return ok(db.backups);
      case 'sistem.backupNow': {
        const b = { id: 'BKP-' + Date.now(), nama: 'BACKUP_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '_SMSP', ukuranByte: 1865000, dibuat: new Date().toISOString() };
        db.backups.unshift(b);
        saveLocalDB(db);
        return ok(b, 'Salinan Backup Database berhasil dibuat.');
      }
      case 'sistem.migrasi': {
        const dry = data.dryRun !== false;
        return ok({
          dryRun: dry,
          sumberNama: 'Spreadsheet_Lama_Atau_Arsip (' + String(data.sourceSpreadsheetId || 'DEMO').slice(0, 12) + ')',
          rincian: {
            Siswa: { adaDiSumber: true, inserted: 24, updated: data.izinkanUpdateDelta ? 3 : 0, skipped: 17 },
            Program: { adaDiSumber: true, inserted: 2, updated: 0, skipped: 3 },
            Pendaftaran: { adaDiSumber: true, inserted: 24, updated: 0, skipped: 17 },
            Sertifikat_Pelatihan: { adaDiSumber: true, inserted: 18, updated: 0, skipped: 2 }
          }
        }, dry ? 'Pindai Dry-Run selesai: sumber tidak disentuh, siap dieksekusi idempoten.' : 'Sinkronisasi Upsert Idempoten selesai dijalankan.');
      }
      case 'sistem.kesehatan': {
        return ok({
          sehat: true,
          jumlahAnomali: 0,
          temuan: []
        }, 'Pemindaian selesai: 0 anomali ditemukan, seluruh relasi & enkripsi NIK valid.');
      }
      case 'sistem.dummy': {
        if (data.aksi === 'BERSIHKAN') {
          const awal = db.siswa.length;
          db.siswa = db.siswa.filter(s => s['Is Dummy'] !== 'YA');
          saveLocalDB(db);
          return ok({ dihapusSiswa: awal - db.siswa.length }, `Berhasil membersihkan ${awal - db.siswa.length} baris data simulasi (Dummy).`);
        }
        const jml = Math.min(500, Math.max(5, Number(data.jumlah || 20)));
        for (let i = 0; i < jml; i++) {
          const idx = db.siswa.length + 1;
          db.siswa.push({
            ID: 'SIS-' + String(idx).padStart(5, '0'),
            'NIK Tersamar': '3299••••••••' + String(idx).padStart(4, '0'),
            _nikAsliSimulasi: '329900000000' + String(idx).padStart(4, '0'),
            'Nama Lengkap': 'Peserta Dummy Simulasi ' + (i + 1),
            'Tempat Lahir': 'Bekasi',
            'Tanggal Lahir': '2002-05-10',
            'Jenis Kelamin': i % 2 === 0 ? 'Laki-laki' : 'Perempuan',
            'Alamat KTP': 'Jl. Simulasi No. ' + (i + 1),
            'Alamat Domisili': 'Jl. Simulasi No. ' + (i + 1),
            'Provinsi': 'Jawa Barat',
            'Kabupaten Kota': 'Kabupaten Bekasi',
            'No HP': '08120000' + String(idx).padStart(4, '0'),
            'Email': `dummy${idx}@simulasi.id`,
            'Pendidikan Terakhir': 'SMA / SMK / Sederajat',
            'Status Peserta': 'Terdaftar',
            'Dihapus': 'TIDAK',
            'Is Dummy': 'YA'
          });
        }
        saveLocalDB(db);
        return ok({ dibuat: jml }, `${jml} siswa simulasi (Is Dummy = YA) berhasil ditambahkan.`);
      }
      default:
        return ok(null, 'OK');
    }
  }

  /* ======== 4. PEMANGGIL API UTAMA (DEDUPLIKASI + SWR + ANTI-CORS) ======== */
  const ApiStore = {
    vault: LocalVault,

    isLiveBackend() {
      return typeof GAS_URL === 'string' && /^https:\/\/script\.google\.com\/macros\/s\//i.test(GAS_URL.trim());
    },

    getSession() {
      try { return JSON.parse(localStorage.getItem(STORAGE_KEY_SESSION) || 'null'); } catch (e) { return null; }
    },

    setSession(sesiObj) {
      if (!sesiObj) localStorage.removeItem(STORAGE_KEY_SESSION);
      else localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(sesiObj));
    },

    getSwr(key) {
      try {
        const all = JSON.parse(localStorage.getItem(STORAGE_KEY_SWR) || '{}');
        return all[key] !== undefined ? all[key] : null;
      } catch (e) { return null; }
    },

    setSwr(key, val) {
      try {
        const all = JSON.parse(localStorage.getItem(STORAGE_KEY_SWR) || '{}');
        all[key] = val;
        localStorage.setItem(STORAGE_KEY_SWR, JSON.stringify(all));
      } catch (e) {}
    },

    async call(action, data = {}, opts = {}) {
      const isRead = /^(config\.publik|verifikasi\.|kwitansi\.verify|link\.info|boot|.*\.list$|.*\.get$|.*\.mine$|.*\.pending$|.*\.history$|.*\.katalog$)/i.test(action);
      if (!isRead) _writeEpoch++;

      const dedupKey = `${_writeEpoch}|${action}|${JSON.stringify(data)}`;
      if (isRead && !opts.fresh && _inflight[dedupKey]) {
        return _inflight[dedupKey];
      }

      const runner = (async () => {
        const sesi = this.getSession();
        // Jika GAS_URL belum diisi, jalankan di Sandbox Lokal dengan latensi 0ms!
        if (!this.isLiveBackend()) {
          const res = jalankanSimulasiLokal(action, data, sesi ? sesi.user : null);
          if (isRead && res.success) this.setSwr(action, res.data);
          return res;
        }

        // Mode Produksi GAS REST API: WAJIB text/plain;charset=utf-8 agar bebas CORS preflight!
        const reqId = !isRead ? (`req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`) : '';
        const resHttp = await fetch(GAS_URL.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action,
            token: sesi ? sesi.token : '',
            clientRequestId: reqId,
            data
          })
        });
        const json = await resHttp.json();
        if (json && json.tokenBaru && sesi) {
          sesi.token = json.tokenBaru;
          this.setSession(sesi);
        }
        if (isRead && json && json.success) this.setSwr(action, json.data);
        return json;
      })();

      if (isRead) {
        _inflight[dedupKey] = runner;
        runner.finally(() => { delete _inflight[dedupKey]; });
      }
      return runner;
    },

    resetDemoData() {
      localStorage.removeItem(STORAGE_KEY_DB);
      localStorage.removeItem(STORAGE_KEY_SWR);
      getLocalDB();
    }
  };

  global.ApiStore = ApiStore;
})(window);
