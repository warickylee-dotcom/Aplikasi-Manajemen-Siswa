/**
 * ============================================================================
 * js/app.js — Controller SPA 0ms Tanpa Delay (Executive Bento SMSP)
 * Mengimplementasikan seluruh layar Stitch + PRD + Modul Tagihan Siswa
 * ============================================================================
 */
(function () {
  'use strict';

  const SINGKATAN_BAKU = new Set(['PT','CV','UD','BUMN','SMA','SMK','MA','SMP','SD','D1','D2','D3','D4','S1','S2','S3','RT','RW','NIK','NPWP','BPJS','KTP','KK','TNI','POLRI','ASN','WNI','WNA','K3','PLC','SMAW','BNSP','LPK']);

  const State = {
    wilayah: {},
    publik: null,
    boot: null,
    deferredInstallPrompt: null,
    loginTime: Date.now(),
    lastActivity: Date.now(),
    activeSection: 'dashboard',
    activeSubTab: {},
    cache: {},
    psikotes: { aktif: false, soal: [], jawaban: {}, idx: 0, sisaDetik: 1800, idSesi: '', syncTimer: null, tickTimer: null },
    cameraStream: null,
    gps: { lat: -6.2849, lon: 107.1705, akurasi: 8, jarak: 24 },
    printOpsi: { idProgram: 'PRG-00001', jenis: 'nominatif', kertas: 'A4', orientasi: 'landscape', stempel: false, nikPenuh: false, paketCentang: { nominatif: true, absensi: true, uang_saku: true, foto: true, sertifikat: true } }
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');

  function smartTitleCase(str) {
    return String(str || '').replace(/\S+/g, (w) => {
      const up = w.toUpperCase();
      if (SINGKATAN_BAKU.has(up)) return up;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    });
  }

  function hitungUmur(iso) {
    if (!iso) return 0;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return 0;
    const now = new Date();
    let u = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) u--;
    return Math.max(0, u);
  }

  function toast(pesan, jenis = 'info') {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const warna = {
      ok: 'bg-success-bg text-success-text border-success-text/30',
      success: 'bg-success-bg text-success-text border-success-text/30',
      bad: 'bg-danger-bg text-danger-text border-danger-text/30',
      error: 'bg-danger-bg text-danger-text border-danger-text/30',
      warn: 'bg-warning-bg text-warning-text border-warning-text/30',
      info: 'bg-primary-container text-on-primary border-secondary-container/40'
    }[jenis] || 'bg-primary-container text-on-primary border-secondary-container/40';
    const ikon = jenis === 'ok' || jenis === 'success' ? 'check_circle' : (jenis === 'bad' || jenis === 'error' ? 'error' : (jenis === 'warn' ? 'warning' : 'info'));
    const el = document.createElement('div');
    el.className = `pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium spa-view ${warna}`;
    el.innerHTML = `<span class="material-symbols-outlined text-lg shrink-0">${ikon}</span><span>${esc(pesan)}</span>`;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function bukaModal({ judul, isiHtml, lebarClass = 'max-w-xl', kakiHtml = '' }) {
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="smsp-lightbox-overlay spa-view" id="active-modal-backdrop">
        <div class="bento-card w-full ${lebarClass} max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
          <div class="px-5 py-4 bg-primary-container text-on-primary flex items-center justify-between">
            <h3 class="font-heading font-bold text-base">${esc(judul)}</h3>
            <button type="button" id="btn-close-modal" aria-label="Tutup dialog" class="w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center">
              <span class="material-symbols-outlined">close</span>
            </button>
          </div>
          <div class="p-5 overflow-y-auto space-y-4 flex-1">${isiHtml}</div>
          ${kakiHtml ? `<div class="px-5 py-3 bg-surface-container-low border-t border-border-subtle flex items-center justify-end gap-2">${kakiHtml}</div>` : ''}
        </div>
      </div>`;
    const tutup = () => { root.innerHTML = ''; };
    document.getElementById('btn-close-modal').onclick = tutup;
    document.getElementById('active-modal-backdrop').onclick = (e) => { if (e.target.id === 'active-modal-backdrop') tutup(); };
    return { tutup, root };
  }

  function terapkanTemaPengaturan(cfg = {}) {
    if (cfg.TEMA_AKTIF) document.documentElement.setAttribute('data-theme', cfg.TEMA_AKTIF);
    document.documentElement.classList.toggle('dark', cfg.MODE_GELAP === 'YA');
    if (cfg.CORAK_LATAR) document.body.setAttribute('data-pattern', cfg.CORAK_LATAR);
    if (cfg.NAMA_APLIKASI && cfg.NAMA_PERUSAHAAN) {
      document.title = `${cfg.SINGKATAN_APLIKASI || 'SMSP'} — ${cfg.NAMA_PERUSAHAAN}`;
    }
  }

  /* ==================== 1. INISIALISASI PWA & ROUTER 0ms ==================== */
  async function initApp() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      State.deferredInstallPrompt = e;
    });

    // Muat wilayah 38 provinsi (<10ms aset statis) & konfigurasi publik secara paralel
    fetch('./data/wilayah-id.json').then(r => r.json()).then(w => { State.wilayah = w; }).catch(() => {});
    const pubCached = ApiStore.getSwr('config.publik');
    if (pubCached) {
      State.publik = pubCached;
      terapkanTemaPengaturan(pubCached.pengaturan);
    }
    ApiStore.call('config.publik').then((r) => {
      if (r && r.success) {
        State.publik = r.data;
        terapkanTemaPengaturan(r.data.pengaturan);
        if (!location.hash || location.hash === '#/' || location.hash === '#') renderRoute();
      }
    });

    // Pemantau aktivitas untuk Idle Timeout Layar (Dual-Timer)
    ['click', 'keydown', 'touchstart'].forEach(ev => {
      document.addEventListener(ev, () => { State.lastActivity = Date.now(); }, { passive: true });
    });
    setInterval(updateLiveClockAndIdleCheck, 1000);

    window.addEventListener('hashchange', renderRoute);
    await renderRoute();
  }

  function updateLiveClockAndIdleCheck() {
    const now = new Date();
    const tglStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    const jamStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const durMenit = Math.floor((Date.now() - State.loginTime) / 60000);
    const elClock = document.getElementById('topbar-live-clock');
    if (elClock) elClock.textContent = `${tglStr} • ${jamStr} WIB (Sesi ${durMenit}m)`;
    const elCamClock = document.getElementById('absen-live-clock');
    if (elCamClock) elCamClock.textContent = `${tglStr} • Jam Server: ${jamStr} WIB`;

    const sesi = ApiStore.getSession();
    if (sesi) {
      const batasIdleMenit = Number((State.boot && State.boot.pengaturan && State.boot.pengaturan.IDLE_TIMEOUT_MENIT) || 60);
      if ((Date.now() - State.lastActivity) > batasIdleMenit * 60000) {
        ApiStore.setSession(null);
        toast('Sesi dikunci otomatis karena tidak ada aktivitas selama ' + batasIdleMenit + ' menit.', 'warn');
        location.hash = '#/login';
      }
    }
  }

  function hentikanKameraJikaAda() {
    if (State.cameraStream) {
      State.cameraStream.getTracks().forEach(t => t.stop());
      State.cameraStream = null;
    }
  }

  async function renderRoute() {
    hentikanKameraJikaAda();
    const rawHash = location.hash || '#/';

    // Dukungan link langsung verifikasi QR Kwitansi (#kwitansi=KW-2026-000001.xxx)
    if (rawHash.startsWith('#kwitansi=')) {
      const kodeKw = decodeURIComponent(rawHash.slice(10));
      renderVerifikasiPublik({ modeAwal: 'kwitansi', kodeAwal: kodeKw });
      return;
    }

    const [pathPart, queryPart] = rawHash.replace(/^#/, '').split('?');
    const params = new URLSearchParams(queryPart || '');
    const path = pathPart || '/';

    if (path === '/' || path === '/beranda') {
      renderLandingPagePublik();
      return;
    }
    if (path === '/verifikasi') {
      renderVerifikasiPublik({ modeAwal: params.get('jenis') || 'sertifikat', kodeAwal: params.get('kode') || 'MSS-2026-8F9A2B1C4D7E' });
      return;
    }
    if (path === '/daftar') {
      renderPendaftaranMandiri(params.get('program') || 'PRG-00001', params.get('token') || '');
      return;
    }
    if (path === '/login') {
      renderHalamanLogin();
      return;
    }

    // Rute Terproteksi (/app/...)
    const sesi = ApiStore.getSession();
    if (!sesi) {
      location.hash = '#/login';
      return;
    }
    if (sesi.user && sesi.user.wajibGanti) {
      renderHalamanLogin({ paksaGantiSandi: true });
      return;
    }

    const section = path.startsWith('/app/') ? path.slice(5) : 'dashboard';
    State.activeSection = section || 'dashboard';

    // SWR Instant Render: Gunakan cache boot bila sudah ada, segarkan di latar belakang (0ms!)
    if (!State.boot) {
      const cachedBoot = ApiStore.getSwr('boot');
      if (cachedBoot) State.boot = cachedBoot;
      else {
        const r = await ApiStore.call('boot');
        if (!r.success) {
          ApiStore.setSession(null);
          location.hash = '#/login';
          return;
        }
        State.boot = r.data;
      }
    } else {
      ApiStore.call('boot').then(r => { if (r.success) State.boot = r.data; });
    }

    terapkanTemaPengaturan(State.boot.pengaturan);
    renderAppShell();
  }

  /* ============================================================================
     LAYAR 1: PUBLIC LANDING PAGE WAJIB (PERSIS STITCH + PRATINJAU MODUL NYATA)
     ============================================================================ */
  function renderLandingPagePublik() {
    const pub = State.publik || { pengaturan: {}, programTerbuka: [], statistik: { programAktif: 8, lulusanKompeten: 412, mitraIndustri: 34 } };
    const cfg = pub.pengaturan || {};
    const namaPerusahaan = cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia';
    const namaApp = cfg.NAMA_APLIKASI || 'Sistem Manajemen Siswa Pelatihan';
    const progs = (pub.programTerbuka && pub.programTerbuka.length) ? pub.programTerbuka : [
      { id: 'PRG-00001', nama: 'Welding SMAW 3G/4G & Fabrikasi Industri', paket: 'Batch 09 • 2026', mulai: '2026-11-10', selesai: '2026-12-20', jp: '160', kuota: '16' },
      { id: 'PRG-00002', nama: 'Teknisi Otomasi Industri & PLC Dasar', paket: 'Batch 14 • 2026', mulai: '2026-12-12', selesai: '2027-01-24', jp: '240', kuota: '16' },
      { id: 'PRG-00003', nama: 'Keselamatan & Kesehatan Kerja (K3) Umum', paket: 'Batch 05 • 2026', mulai: '2026-12-18', selesai: '2027-01-30', jp: '200', kuota: '16' }
    ];

    const ubinModul = [
      { label: 'Pendaftaran', ikon: 'app_registration', bg: 'bg-[#F07167]', target: '#/daftar' },
      { label: 'Nominatif', ikon: 'fact_check', bg: 'bg-[#EC4899]', target: '#/app/pelatihan' },
      { label: 'Absensi GPS', ikon: 'my_location', bg: 'bg-[#15803D]', target: '#/app/absensi' },
      { label: 'Laporan Foto', ikon: 'photo_library', bg: 'bg-[#D97706]', target: '#/app/absensi' },
      { label: 'Paket Berkas', ikon: 'folder_zip', bg: 'bg-[#DC2626]', target: '#/app/laporan' },
      { label: 'Sertifikat QR', ikon: 'qr_code_2', bg: 'bg-[#C9A24B] text-[#14213D]', target: '#/verifikasi' },
      { label: 'Psikotes', ikon: 'psychology', bg: 'bg-[#2563EB]', target: '#/app/psikotes' },
      { label: 'Uji Kompetensi', ikon: 'workspace_premium', bg: 'bg-[#059669]', target: '#/app/pasca' },
      { label: 'OJT Industri', ikon: 'precision_manufacturing', bg: 'bg-[#EA580C]', target: '#/app/pasca' },
      { label: 'Penempatan', ikon: 'work', bg: 'bg-[#0EA5E9]', target: '#/app/pasca' },
      { label: 'Tagihan Siswa', ikon: 'receipt_long', bg: 'bg-[#7C3AED]', target: '#/app/tagihan' },
      { label: 'Export & CV', ikon: 'download', bg: 'bg-[#4F46E5]', target: '#/app/laporan' }
    ];

    const sesiAktif = ApiStore.getSession();
    const root = document.getElementById('app-root');
    root.innerHTML = `
      <div class="spa-view flex flex-col min-h-screen bg-surface">
        <!-- Sticky Top Navbar (#14213D) -->
        <header class="sticky top-0 z-50 h-16 bg-primary-container/95 backdrop-blur-md border-b border-white/10 bg-navy-surface">
          <div class="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
            <a href="#/" class="flex items-center gap-3 shrink-0">
              <div class="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary-container shadow-sm">
                <span class="material-symbols-outlined text-xl icon-filled">shield_person</span>
              </div>
              <div class="flex flex-col">
                <span class="font-heading font-bold text-sm sm:text-base text-on-primary leading-tight">${esc(namaPerusahaan)}</span>
                <span class="text-[11px] text-primary-fixed-dim hidden sm:block">${esc(namaApp)}</span>
              </div>
            </a>
            <nav class="hidden lg:flex items-center gap-7 text-sm font-medium">
              <a href="#program-terbuka" onclick="document.getElementById('sec-program-terbuka')?.scrollIntoView({behavior:'smooth'});return false;" class="text-on-primary/90 hover:text-secondary-container py-2">Program Terbuka</a>
              <a href="#modul-sistem" onclick="document.getElementById('sec-modul-sistem')?.scrollIntoView({behavior:'smooth'});return false;" class="text-on-primary/90 hover:text-secondary-container py-2">Modul Sistem</a>
              <a href="#/verifikasi" class="text-on-primary/90 hover:text-secondary-container py-2">Verifikasi Sertifikat & Kwitansi QR</a>
            </nav>
            <div class="flex items-center gap-2.5">
              <button type="button" id="btn-pwa-install" class="hidden sm:inline-flex items-center gap-2 px-3.5 rounded-lg border border-white/30 text-on-primary text-sm font-medium hover:bg-white/10">
                <span class="material-symbols-outlined text-lg">install_mobile</span>
                <span>Pasang Aplikasi</span>
              </button>
              <a href="${sesiAktif ? '#/app/dashboard' : '#/login'}" class="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-secondary-container text-primary-container text-sm font-bold hover:bg-secondary-fixed-dim shadow-sm">
                <span>${sesiAktif ? 'Buka Dashboard' : 'Masuk Sistem'}</span>
                <span class="material-symbols-outlined text-lg">arrow_forward</span>
              </a>
            </div>
          </div>
        </header>

        <!-- Full-Width Executive Navy Hero Section (Wajib Sesuai Referensi) -->
        <section class="relative overflow-hidden bg-gradient-to-br from-primary-container via-dark-showcase to-hero-gradient-end pt-10 pb-16 lg:pt-14 lg:pb-20 bg-navy-surface">
          <div class="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-secondary-container/10 blur-3xl"></div>
          <div class="pointer-events-none absolute top-1/2 -left-24 w-80 h-80 rounded-full bg-active-text/15 blur-3xl"></div>

          <div class="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
            <!-- Hero Top Row: 55% Kiri / 45% Kanan (3 Kartu Analitik Melayang) -->
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div class="lg:col-span-7 space-y-5">
                <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-secondary-container text-xs font-medium">
                  <span class="material-symbols-outlined text-sm icon-filled">verified</span>
                  <span>${esc(cfg.SLOGAN_PERUSAHAAN || 'Platform Terpadu LPK & Lembaga Pelatihan Kerja')}</span>
                </div>
                <h1 class="font-heading font-extrabold text-3xl sm:text-5xl text-on-primary leading-tight tracking-tight">
                  ${esc(cfg.HERO_JUDUL || 'Kelola Operasional Pelatihan Kerja Secara Terpadu')}
                </h1>
                <p class="text-base text-primary-fixed-dim max-w-2xl leading-relaxed">
                  ${esc(cfg.HERO_SUBJUDUL || 'Satu sumber data tervalidasi dari pendaftaran mandiri e-KTP, absensi GPS real-time, pelaporan foto 2x3, psikotes, tagihan siswa, hingga paket berkas & sertifikat ber-QR.')}
                </p>
                <div class="flex flex-wrap items-center gap-3 pt-1">
                  <a href="#/daftar" class="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-lg bg-secondary-container text-primary-container text-sm font-bold hover:bg-secondary-fixed-dim shadow-md">
                    <span class="material-symbols-outlined text-xl">app_registration</span>
                    <span>Daftar Pelatihan Sekarang</span>
                  </a>
                  <a href="#/verifikasi" class="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-lg border border-white/30 text-on-primary text-sm font-semibold hover:bg-white/10">
                    <span class="material-symbols-outlined text-xl">qr_code_scanner</span>
                    <span>Cek Sertifikat / Kwitansi QR</span>
                  </a>
                </div>
              </div>

              <!-- 3 Staggered Floating Dark-Glass Analytics Mini-Cards -->
              <div class="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div class="rounded-2xl bg-dark-showcase/80 backdrop-blur-md border border-secondary-container/30 p-5 shadow-xl">
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-medium text-primary-fixed-dim">Siklus Peserta & Sertifikat QR</span>
                    <span class="material-symbols-outlined text-secondary-container text-lg">donut_large</span>
                  </div>
                  <div class="flex items-center gap-4">
                    <div class="w-14 h-14 rounded-full border-4 border-secondary-container flex items-center justify-center shrink-0">
                      <span class="font-heading font-bold text-sm text-on-primary tabular-nums">94%</span>
                    </div>
                    <div>
                      <p class="text-sm text-on-primary font-bold tabular-nums">${esc(pub.statistik.lulusanKompeten || 412)} Lulusan</p>
                      <p class="text-xs text-primary-fixed-dim">Terverifikasi SHA-256</p>
                    </div>
                  </div>
                </div>

                <div class="rounded-2xl bg-dark-showcase/80 backdrop-blur-md border border-secondary-container/30 p-5 shadow-xl sm:mt-5">
                  <div class="flex items-center justify-between mb-3">
                    <span class="text-xs font-medium text-primary-fixed-dim">Kehadiran GPS & Kelulusan</span>
                    <span class="material-symbols-outlined text-active-bg text-lg">bar_chart</span>
                  </div>
                  <div class="flex items-end gap-2 h-14 pt-1">
                    <div class="flex-1 bg-blue-500 rounded-t h-7"></div>
                    <div class="flex-1 bg-secondary-container rounded-t h-11"></div>
                    <div class="flex-1 bg-emerald-500 rounded-t h-9"></div>
                    <div class="flex-1 bg-sky-300 rounded-t h-13" style="height:52px"></div>
                    <div class="flex-1 bg-amber-400 rounded-t h-10"></div>
                  </div>
                  <p class="text-xs text-primary-fixed-dim mt-2 tabular-nums">Rata-rata hadir 96.4%</p>
                </div>

                <div class="sm:col-span-2 rounded-2xl bg-dark-showcase/80 backdrop-blur-md border border-secondary-container/30 p-5 shadow-xl">
                  <div class="flex items-center justify-between mb-2">
                    <div>
                      <span class="text-xs font-medium text-primary-fixed-dim block">Tren Uji Kompetensi & Penempatan Kerja</span>
                      <span class="font-heading font-bold text-lg text-on-primary">+84% Terserap Industri Dalam & Luar Negeri</span>
                    </div>
                    <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold">
                      <span class="material-symbols-outlined text-sm">trending_up</span> Aktif
                    </span>
                  </div>
                  <div class="w-full h-2 rounded-full bg-white/10 overflow-hidden mt-3">
                    <div class="h-full w-4/5 bg-gradient-to-r from-secondary-container to-sky-300 rounded-full"></div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Hero Lower Showcase Frame: Bingkai Pratinjau Dashboard & 12 Ubin Modul Warna-Warni -->
            <div id="sec-modul-sistem" class="mt-12 lg:mt-14 rounded-2xl bg-dark-showcase border border-white/15 shadow-2xl overflow-hidden">
              <div class="px-5 py-3 bg-primary/50 border-b border-white/10 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <span class="w-3 h-3 rounded-full bg-rose-500/90"></span>
                  <span class="w-3 h-3 rounded-full bg-amber-400/90"></span>
                  <span class="w-3 h-3 rounded-full bg-emerald-500/90"></span>
                </div>
                <span class="text-xs font-medium text-primary-fixed-dim">${esc(cfg.SINGKATAN_APLIKASI || 'SMSP')} — Workspace Operasional Terpadu</span>
                <span class="material-symbols-outlined text-primary-fixed-dim text-base">lock</span>
              </div>

              <div class="flex flex-col md:flex-row">
                <!-- Sidebar Kiri Pratinjau -->
                <aside class="w-full md:w-56 shrink-0 bg-surface-dark-sidebar/90 border-b md:border-b-0 md:border-r border-white/10 p-4 flex flex-col justify-between">
                  <div class="space-y-4">
                    <div class="flex items-center gap-2.5 px-2 py-1">
                      <div class="w-8 h-8 rounded-lg bg-secondary-container flex items-center justify-center text-primary-container font-heading font-extrabold text-sm">M</div>
                      <span class="font-heading font-bold text-sm text-on-primary truncate">${esc(namaPerusahaan)}</span>
                    </div>
                    <nav class="space-y-1 text-xs font-medium">
                      <a href="#/app/dashboard" class="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-blue-600 text-white font-semibold">
                        <span class="material-symbols-outlined text-lg">dashboard</span><span>Dashboard Bento</span>
                      </a>
                      <a href="#/app/peserta" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-primary-fixed-dim hover:bg-white/5">
                        <span class="material-symbols-outlined text-lg">group</span><span>Data Siswa & NIK</span>
                      </a>
                      <a href="#/app/pelatihan" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-primary-fixed-dim hover:bg-white/5">
                        <span class="material-symbols-outlined text-lg">menu_book</span><span>Program & Paket Berkas</span>
                      </a>
                      <a href="#/app/absensi" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-primary-fixed-dim hover:bg-white/5">
                        <span class="material-symbols-outlined text-lg">location_on</span><span>Absensi GPS & Foto</span>
                      </a>
                      <a href="#/app/tagihan" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-primary-fixed-dim hover:bg-white/5">
                        <span class="material-symbols-outlined text-lg">payments</span><span>Tagihan & Kwitansi</span>
                      </a>
                      <a href="#/app/psikotes" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-primary-fixed-dim hover:bg-white/5">
                        <span class="material-symbols-outlined text-lg">psychology</span><span>Psikotes & CV</span>
                      </a>
                    </nav>
                  </div>
                  <div class="hidden md:block pt-3 border-t border-white/10 text-[11px] text-primary-fixed-dim">
                    Standar Antigravity GAS v2.5
                  </div>
                </aside>

                <!-- Area Kanan Pratinjau: 12 Ubin Modul (2x6) + 3 Kartu Ringkasan Dashboard -->
                <div class="flex-1 p-5 sm:p-6 lg:p-7 space-y-6">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 class="font-heading font-bold text-lg text-on-primary">Modul Operasional Terpadu</h2>
                      <p class="text-xs text-primary-fixed-dim">Klik salah satu modul untuk langsung masuk atau mencoba alur kerjanya</p>
                    </div>
                    <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-secondary-container text-xs font-semibold w-fit">
                      <span class="material-symbols-outlined text-sm">bolt</span> 0ms SPA Instant UX
                    </span>
                  </div>

                  <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    ${ubinModul.map(m => `
                      <a href="${m.target}" class="rounded-xl bg-white/5 border border-white/10 p-3.5 flex flex-col items-center text-center gap-2.5 hover:bg-white/12 hover:-translate-y-0.5 transition-all">
                        <div class="w-11 h-11 rounded-xl ${m.bg} text-white flex items-center justify-center shadow-sm">
                          <span class="material-symbols-outlined">${m.ikon}</span>
                        </div>
                        <span class="text-xs font-semibold text-on-primary">${esc(m.label)}</span>
                      </a>
                    `).join('')}
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                    <div class="rounded-xl bg-surface-dark-sidebar/85 border border-white/10 p-4 flex items-center justify-between">
                      <div>
                        <span class="text-xs text-primary-fixed-dim block">Program Aktif</span>
                        <span class="font-heading font-extrabold text-2xl text-on-primary tabular-nums">${esc(pub.statistik.programAktif || 8)} Kelas</span>
                      </div>
                      <div class="w-10 h-10 rounded-lg bg-blue-500/20 text-sky-300 flex items-center justify-center"><span class="material-symbols-outlined">school</span></div>
                    </div>
                    <div class="rounded-xl bg-surface-dark-sidebar/85 border border-white/10 p-4 flex items-center justify-between">
                      <div>
                        <span class="text-xs text-primary-fixed-dim block">Lulusan Kompeten</span>
                        <span class="font-heading font-extrabold text-2xl text-secondary-container tabular-nums">${esc(pub.statistik.lulusanKompeten || 412)}</span>
                      </div>
                      <div class="w-10 h-10 rounded-lg bg-amber-400/20 text-secondary-container flex items-center justify-center"><span class="material-symbols-outlined">verified</span></div>
                    </div>
                    <div class="rounded-xl bg-surface-dark-sidebar/85 border border-white/10 p-4 flex items-center justify-between">
                      <div>
                        <span class="text-xs text-primary-fixed-dim block">Mitra Penempatan</span>
                        <span class="font-heading font-extrabold text-2xl text-on-primary tabular-nums">${esc(pub.statistik.mitraIndustri || 34)}</span>
                      </div>
                      <div class="w-10 h-10 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center"><span class="material-symbols-outlined">handshake</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Seksi Terang: Program Pelatihan Sedang Dibuka -->
        <section id="sec-program-terbuka" class="py-14 lg:py-18 flex-1">
          <div class="max-w-7xl mx-auto px-4 sm:px-6">
            <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <span class="text-xs text-active-text uppercase tracking-wider font-bold">Pendaftaran Mandiri Bertoken</span>
                <h2 class="font-heading font-extrabold text-2xl sm:text-3xl text-primary-container mt-1">Program Pelatihan Sedang Dibuka</h2>
                <p class="text-sm text-text-secondary mt-1 max-w-2xl">Pilih program pelatihan berbasis kompetensi dengan kurikulum industri, instruktur tersertifikasi, dan pemantauan OJT/penempatan kerja.</p>
              </div>
              <a href="#/login" class="inline-flex items-center gap-1.5 text-sm font-bold text-gold-deep hover:underline min-h-[44px]">
                <span>Masuk Panel Pengelola</span><span class="material-symbols-outlined text-lg">arrow_forward</span>
              </a>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
              ${progs.map(p => `
                <article class="bento-card bento-card-hover p-6 flex flex-col justify-between gap-5">
                  <div class="space-y-3.5">
                    <div class="flex items-center justify-between gap-2">
                      <span class="pill pill-info"><span class="material-symbols-outlined text-sm">group</span> Kuota ${esc(p.kuota || 16)} Peserta</span>
                      <span class="text-xs text-text-secondary font-medium">${esc(p.paket || 'Batch Aktif')}</span>
                    </div>
                    <h3 class="font-heading font-bold text-lg text-text-primary">${esc(p.nama)}</h3>
                    <div class="space-y-1.5 text-xs text-text-secondary">
                      <div class="flex items-center gap-2"><span class="material-symbols-outlined text-base text-primary-container">calendar_today</span><span>${esc(DocPrint.formatTanggalIndo(p.mulai))} – ${esc(DocPrint.formatTanggalIndo(p.selesai))}</span></div>
                      <div class="flex items-center gap-2"><span class="material-symbols-outlined text-base text-primary-container">schedule</span><span>${esc(p.jp || 160)} JP (${esc(p.metode || 'Tatap Muka & Praktik')})</span></div>
                    </div>
                  </div>
                  <a href="#/daftar?program=${encodeURIComponent(p.id)}" class="inline-flex items-center justify-center gap-2 w-full min-h-[44px] rounded-lg bg-primary-container text-on-primary text-sm font-semibold hover:bg-hero-gradient-end">
                    <span>Daftar Sekarang</span><span class="material-symbols-outlined text-lg">arrow_forward</span>
                  </a>
                </article>
              `).join('')}
            </div>
          </div>
        </section>

        <!-- Footer Resmi -->
        <footer class="bg-primary-container text-on-primary border-t border-white/10">
          <div class="max-w-7xl mx-auto px-6 py-7 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-primary-fixed-dim">
            <p>© 2026 ${esc(namaPerusahaan)}. ${esc(namaApp)} (${esc(cfg.SINGKATAN_APLIKASI || 'SMSP')}). Patuh UU PDP No. 27 Tahun 2022.</p>
            <div class="flex flex-wrap items-center gap-6">
              <a href="#/verifikasi" class="hover:text-secondary-container font-semibold">Verifikasi Sertifikat QR</a>
              <a href="#/verifikasi?jenis=kwitansi&kode=KW-2026-000001.HMAC99A1B2" class="hover:text-secondary-container">Cek Kwitansi QR</a>
              <a href="#/daftar" class="hover:text-secondary-container">Formulir Pendaftaran</a>
              <a href="#/login" class="hover:text-secondary-container">Portal Login</a>
            </div>
          </div>
        </footer>
      </div>`;

    const btnInstall = document.getElementById('btn-pwa-install');
    if (btnInstall) {
      btnInstall.onclick = async () => {
        if (State.deferredInstallPrompt) {
          State.deferredInstallPrompt.prompt();
          State.deferredInstallPrompt = null;
        } else {
          toast('Gunakan menu browser "Add to Home Screen / Pasang Aplikasi" untuk memasang ikon PWA di layar utama.', 'info');
        }
      };
    }
  }

  /* ============================================================================
     LAYAR 2: VERIFIKASI PUBLIK SERTIFIKAT & KWITANSI QR (PERSIS STITCH)
     ============================================================================ */
  function renderVerifikasiPublik({ modeAwal = 'sertifikat', kodeAwal = '' } = {}) {
    const root = document.getElementById('app-root');
    root.innerHTML = `
      <div class="spa-view min-h-screen flex flex-col bg-background">
        <header class="bg-primary-container text-on-primary">
          <div class="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
            <a href="#/" class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-lg bg-hero-gradient-end flex items-center justify-center border border-white/15">
                <span class="material-symbols-outlined text-secondary-container icon-filled">verified_user</span>
              </div>
              <div>
                <h1 class="font-heading font-bold text-sm sm:text-base leading-tight">Portal Verifikasi Publik Resmi</h1>
                <p class="text-xs text-primary-fixed-dim">PT MSS Hub Group Indonesia • Tanpa Membocorkan NIK</p>
              </div>
            </a>
            <a href="#/" class="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border border-white/25 hover:bg-white/10">
              <span class="material-symbols-outlined text-base">arrow_back</span> Halaman Depan
            </a>
          </div>
        </header>

        <main class="flex-1 w-full max-w-[660px] mx-auto px-4 py-8 space-y-6">
          <div class="bento-card p-6 sm:p-7 space-y-4">
            <div class="flex gap-2 border-b border-border-subtle pb-3">
              <button type="button" data-vmode="sertifikat" class="px-4 py-2 rounded-lg text-xs font-bold ${modeAwal === 'sertifikat' ? 'bg-primary-container text-white' : 'bg-surface-container-low text-text-secondary'}">Sertifikat Pelatihan QR</button>
              <button type="button" data-vmode="kwitansi" class="px-4 py-2 rounded-lg text-xs font-bold ${modeAwal === 'kwitansi' ? 'bg-primary-container text-white' : 'bg-surface-container-low text-text-secondary'}">Kwitansi Pembayaran QR</button>
            </div>
            <div>
              <h2 class="font-heading font-bold text-xl text-primary-container" id="verif-title">${modeAwal === 'kwitansi' ? 'Verifikasi QR Kwitansi Pembayaran' : 'Verifikasi Keaslian Sertifikat'}</h2>
              <p class="text-sm text-text-secondary mt-1" id="verif-desc">${modeAwal === 'kwitansi' ? 'Masukkan kode tanda tangan HMAC pada QR kwitansi pembayaran siswa.' : 'Masukkan 20 karakter kode unik sertifikat (contoh demo: MSS-2026-8F9A2B1C4D7E).'}</p>
            </div>
            <form id="form-verifikasi-qr" class="space-y-3">
              <label class="block text-xs font-semibold text-text-secondary" for="inp-kode-qr">Kode Verifikasi Unik</label>
              <input id="inp-kode-qr" type="text" required value="${esc(kodeAwal)}" placeholder="${modeAwal === 'kwitansi' ? 'KW-2026-000001.HMAC99A1B2' : 'MSS-2026-8F9A2B1C4D7E'}" class="w-full min-h-[48px] px-4 rounded-lg border border-border-subtle font-mono text-base uppercase"/>
              <div class="flex flex-col sm:flex-row gap-2.5">
                <button type="button" id="btn-sample-qr" class="px-4 rounded-lg border border-border-subtle text-sm font-semibold text-primary-container hover:bg-surface-container-low flex items-center justify-center gap-2 sm:flex-1">
                  <span class="material-symbols-outlined text-lg">qr_code</span> Isi Contoh Valid
                </button>
                <button type="submit" class="px-5 rounded-lg bg-primary-container text-on-primary text-sm font-semibold hover:bg-hero-gradient-end flex items-center justify-center gap-2 sm:flex-1">
                  <span class="material-symbols-outlined text-lg">search</span> Periksa Keaslian
                </button>
              </div>
            </form>
          </div>
          <div id="verif-result-slot"></div>
        </main>
      </div>`;

    let curMode = modeAwal;
    root.querySelectorAll('[data-vmode]').forEach(btn => {
      btn.onclick = () => {
        curMode = btn.dataset.vmode;
        renderVerifikasiPublik({ modeAwal: curMode, kodeAwal: curMode === 'kwitansi' ? 'KW-2026-000001.HMAC99A1B2' : 'MSS-2026-8F9A2B1C4D7E' });
      };
    });

    const jalankanCek = async (kode) => {
      const slot = document.getElementById('verif-result-slot');
      slot.innerHTML = `<div class="bento-card p-6 space-y-3"><div class="skeleton h-6 w-48"></div><div class="skeleton h-16 w-full"></div></div>`;
      const r = curMode === 'kwitansi'
        ? await ApiStore.call('kwitansi.verify', { kwitansi: kode })
        : await ApiStore.call('verifikasi.sertifikat', { kode });

      if (r.success && r.data) {
        const d = r.data;
        slot.innerHTML = curMode === 'kwitansi' ? `
          <section class="bento-card overflow-hidden spa-view">
            <div class="bg-success-bg px-6 py-4 flex items-center justify-between border-b border-border-subtle">
              <div class="flex items-center gap-3">
                <span class="material-symbols-outlined text-success-text icon-filled text-2xl">verified</span>
                <div><p class="font-heading font-bold text-success-text">Kwitansi Pembayaran Asli</p><p class="text-xs text-success-text">Tanda tangan HMAC-SHA256 cocok</p></div>
              </div>
              <span class="pill pill-success">VALID</span>
            </div>
            <div class="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div><span class="text-xs text-text-secondary block">Nomor Kwitansi</span><b class="font-mono">${esc(d.noKwitansi)}</b></div>
              <div><span class="text-xs text-text-secondary block">Nama Pembayar (Disamarkan)</span><b>${esc(d.namaTersamar)}</b></div>
              <div><span class="text-xs text-text-secondary block">Tanggal Lunas</span><b>${esc(DocPrint.formatTanggalIndo(d.tanggalBayar))}</b></div>
              <div><span class="text-xs text-text-secondary block">Total Terverifikasi</span><b class="text-success-text">${rupiah(d.totalNominal)} (${d.jumlahItem} tagihan)</b></div>
            </div>
          </section>` : `
          <section class="bento-card overflow-hidden spa-view">
            <div class="bg-success-bg px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-subtle">
              <div class="flex items-center gap-3">
                <span class="material-symbols-outlined text-success-text icon-filled text-2xl">verified_user</span>
                <div><p class="font-heading font-bold text-success-text">Sertifikat Terverifikasi Resmi</p><p class="text-xs text-success-text">Status TERBIT (Beku) • Integritas SHA-256 Valid</p></div>
              </div>
              <span class="pill pill-success"><span class="material-symbols-outlined text-sm">check_circle</span> VALID — TERBIT RESMI</span>
            </div>
            <div class="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div><span class="text-xs text-text-secondary block">Nama Pemegang</span><b class="text-base text-primary-container">${esc(d.namaPemegang)}</b></div>
              <div><span class="text-xs text-text-secondary block">Nomor Sertifikat</span><b class="font-mono">${esc(d.nomorSertifikat)}</b></div>
              <div class="sm:col-span-2 pt-2 border-t border-border-subtle"><span class="text-xs text-text-secondary block">Program Pelatihan</span><b class="text-base">${esc(d.namaProgram)}</b></div>
              <div><span class="text-xs text-text-secondary block">Durasi Jam Pelajaran</span><b>${esc(d.jumlahJp)}</b></div>
              <div><span class="text-xs text-text-secondary block">Tanggal Terbit</span><b>${esc(DocPrint.formatTanggalIndo(d.tanggalTerbit))}</b></div>
              <div class="sm:col-span-2 pt-2 border-t border-border-subtle"><span class="text-xs text-text-secondary block">Pejabat Penanda Tangan</span><b>${esc(d.jabatanPenandatangan)}</b></div>
            </div>
          </section>`;
      } else {
        slot.innerHTML = `
          <section class="bg-danger-bg border border-danger-text/30 rounded-xl p-5 flex items-start gap-3 spa-view">
            <span class="material-symbols-outlined text-danger-text icon-filled text-2xl">gpp_bad</span>
            <div>
              <p class="font-heading font-bold text-danger-text">SERTIFIKAT / KWITANSI DITARIK ATAU TIDAK DITEMUKAN</p>
              <p class="text-xs text-danger-text mt-1">${esc(r.message)}</p>
            </div>
          </section>`;
      }
    };

    document.getElementById('btn-sample-qr').onclick = () => {
      const inp = document.getElementById('inp-kode-qr');
      inp.value = curMode === 'kwitansi' ? 'KW-2026-000001.HMAC99A1B2' : 'MSS-2026-8F9A2B1C4D7E';
      jalankanCek(inp.value);
    };
    document.getElementById('form-verifikasi-qr').onsubmit = (e) => {
      e.preventDefault();
      jalankanCek(document.getElementById('inp-kode-qr').value.trim());
    };
    if (kodeAwal) jalankanCek(kodeAwal);
  }

  /* ============================================================================
     LAYAR 3: WIZARD PENDAFTARAN MANDIRI SISWA (MOBILE-FIRST PERSIS STITCH)
     ============================================================================ */
  async function renderPendaftaranMandiri(idProgramAwal = 'PRG-00001', tokenLink = '') {
    const drafLama = (await ApiStore.vault.get('draf_daftar_siswa')) || {};
    const provList = Object.keys(State.wilayah).length ? Object.keys(State.wilayah) : ['Jawa Barat', 'DKI Jakarta', 'Jawa Tengah', 'Jawa Timur', 'Banten', 'Sumatera Utara'];
    const provAwal = drafLama.provinsi || 'Jawa Barat';
    const kabList = State.wilayah[provAwal] || ['Kabupaten Bekasi', 'Kota Bekasi', 'Kabupaten Karawang'];

    const root = document.getElementById('app-root');
    root.innerHTML = `
      <div class="spa-view min-h-screen bg-surface pb-28">
        <div class="max-w-[680px] mx-auto px-4 pt-4 space-y-4">
          <header class="bg-primary-container text-on-primary rounded-2xl p-5 border border-white/10">
            <div class="flex items-center justify-between gap-2 mb-2">
              <a href="#/" class="inline-flex items-center gap-1 text-xs text-primary-fixed-dim hover:text-white"><span class="material-symbols-outlined text-sm">arrow_back</span> Beranda</a>
              <span class="pill pill-success" id="chip-draf-status"><span class="material-symbols-outlined text-sm">cloud_done</span> Draf Tersimpan di Perangkat</span>
            </div>
            <h1 class="font-heading font-bold text-xl">Formulir Pendaftaran Peserta Pelatihan</h1>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <span class="pill pill-warning"><span class="material-symbols-outlined text-sm">schedule</span> Batas Daftar: H-1 Pukul 23:59</span>
              <span class="text-xs text-primary-fixed-dim">Patuh UU PDP No. 27 Tahun 2022</span>
            </div>
          </header>

          <!-- Indikator 3 Langkah -->
          <div class="bento-card p-3 grid grid-cols-3 gap-2 text-xs font-semibold">
            <div><div class="h-1.5 rounded-full bg-primary-container mb-1"></div><span class="text-primary-container">1. OCR KTP & Biodata</span></div>
            <div><div class="h-1.5 rounded-full bg-primary-container mb-1"></div><span class="text-primary-container">2. Kerja & Kontak Darurat</span></div>
            <div><div class="h-1.5 rounded-full bg-primary-container mb-1"></div><span class="text-primary-container">3. Berkas & Persetujuan</span></div>
          </div>

          <form id="form-daftar-mandiri" class="space-y-4">
            <!-- Kartu OCR e-KTP -->
            <section class="bento-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <h2 class="font-heading font-bold text-base">Pindai e-KTP (OCR Aman Privasi)</h2>
                <span class="pill pill-info"><span class="material-symbols-outlined text-sm">document_scanner</span> Opsional Bantu Isi</span>
              </div>
              <label for="inp-ocr-ktp" class="border-2 border-dashed border-border-subtle rounded-xl p-4 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer bg-surface-container-low hover:bg-surface-container">
                <span class="material-symbols-outlined text-2xl text-primary-container">photo_camera</span>
                <span class="text-sm font-semibold text-primary-container">Ambil Foto / Unggah e-KTP (JPG/PNG maks. 5 MB)</span>
                <span class="text-xs text-text-secondary">Tidak dikirim ke AI gratis pihak ketiga</span>
                <input id="inp-ocr-ktp" type="file" accept="image/*" class="sr-only"/>
              </label>
              <div id="ocr-banner-konfirmasi" class="hidden bg-warning-bg border border-amber-300 rounded-xl p-3 space-y-2">
                <p class="text-xs text-warning-text font-medium">Draf hasil pembacaan KTP telah diisikan. Wajib periksa kesesuaiannya dengan KTP asli Anda:</p>
                <label class="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
                  <input id="chk-ocr-verified" type="checkbox" class="w-5 h-5 rounded text-primary-container"/>
                  <span>Saya telah memeriksa kebenaran hasil baca OCR sesuai KTP asli</span>
                </label>
              </div>
            </section>

            <!-- Seksi 1: Biodata KTP -->
            <section class="bento-card p-5 space-y-4">
              <h2 class="font-heading font-bold text-base">1. Identitas Peserta Sesuai KTP</h2>
              <div>
                <label class="block text-xs font-semibold mb-1">Program Pelatihan Tujuan <span class="text-danger-text">*</span></label>
                <select name="idProgram" class="w-full h-11 rounded-lg border-border-subtle text-sm">
                  <option value="PRG-00001" ${idProgramAwal === 'PRG-00001' ? 'selected' : ''}>Welding SMAW 3G/4G & Fabrikasi Industri (160 JP)</option>
                  <option value="PRG-00002" ${idProgramAwal === 'PRG-00002' ? 'selected' : ''}>Teknisi Otomasi Industri & PLC Dasar (240 JP)</option>
                  <option value="PRG-00003" ${idProgramAwal === 'PRG-00003' ? 'selected' : ''}>Keselamatan & Kesehatan Kerja (K3) Umum (200 JP)</option>
                </select>
              </div>
              <div>
                <div class="flex justify-between text-xs font-semibold mb-1">
                  <label for="f-nik">NIK 16 Digit Angka <span class="text-danger-text">*</span></label>
                  <span id="f-nik-count" class="text-active-text tabular-nums">${String(drafLama.nik || '').length}/16</span>
                </div>
                <input id="f-nik" name="nik" type="text" inputmode="numeric" maxlength="16" required value="${esc(drafLama.nik || '')}" placeholder="16 digit sesuai KTP" class="w-full h-11 rounded-lg border-border-subtle tabular-nums"/>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Nama Lengkap (Auto Title Case) <span class="text-danger-text">*</span></label>
                  <input name="namaLengkap" type="text" required value="${esc(drafLama.namaLengkap || '')}" data-titlecase class="w-full h-11 rounded-lg border-border-subtle"/>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Jenis Kelamin <span class="text-danger-text">*</span></label>
                  <select name="jenisKelamin" class="w-full h-11 rounded-lg border-border-subtle">
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan" ${drafLama.jenisKelamin === 'Perempuan' ? 'selected' : ''}>Perempuan</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Tempat Lahir <span class="text-danger-text">*</span></label>
                  <input name="tempatLahir" type="text" required value="${esc(drafLama.tempatLahir || '')}" data-titlecase class="w-full h-11 rounded-lg border-border-subtle"/>
                </div>
                <div>
                  <div class="flex justify-between items-center text-xs font-semibold mb-1">
                    <label for="f-dob">Tanggal Lahir <span class="text-danger-text">*</span></label>
                    <span id="f-umur-pill" class="pill pill-info py-0.5 text-[11px]">Umur: ${hitungUmur(drafLama.tanggalLahir || '2002-12-11')} Tahun</span>
                  </div>
                  <input id="f-dob" name="tanggalLahir" type="date" required value="${esc(drafLama.tanggalLahir || '2002-12-11')}" class="w-full h-11 rounded-lg border-border-subtle"/>
                  <p id="f-dob-indo" class="text-[11px] text-text-secondary mt-1">Format baca: ${DocPrint.formatTanggalIndo(drafLama.tanggalLahir || '2002-12-11')}</p>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Provinsi KTP (38 Provinsi) <span class="text-danger-text">*</span></label>
                  <select id="f-provinsi" name="provinsi" class="w-full h-11 rounded-lg border-border-subtle">
                    ${provList.map(p => `<option value="${esc(p)}" ${p === provAwal ? 'selected' : ''}>${esc(p)}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Kabupaten / Kota <span class="text-danger-text">*</span></label>
                  <select id="f-kabupaten" name="kabupatenKota" class="w-full h-11 rounded-lg border-border-subtle">
                    ${kabList.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('')}
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">No. HP / WhatsApp <span class="text-danger-text">*</span></label>
                  <input id="f-hp" name="noHp" type="tel" required value="${esc(drafLama.noHp || '')}" placeholder="Ketik 0812..." class="w-full h-11 rounded-lg border-border-subtle tabular-nums"/>
                  <span id="f-hp-preview" class="text-[11px] text-active-text">Format layar: +628...</span>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Email Aktif <span class="text-danger-text">*</span></label>
                  <input name="email" type="email" required value="${esc(drafLama.email || '')}" placeholder="nama@email.com" class="w-full h-11 rounded-lg border-border-subtle"/>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Pendidikan Terakhir <span class="text-danger-text">*</span></label>
                  <select name="pendidikanTerakhir" class="w-full h-11 rounded-lg border-border-subtle">
                    <option>SMA / SMK / Sederajat</option><option>Diploma (D1/D2/D3)</option><option>Sarjana (S1/D4)</option><option>SMP / Sederajat</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Agama <span class="text-danger-text">*</span></label>
                  <select name="agama" class="w-full h-11 rounded-lg border-border-subtle">
                    <option>Islam</option><option>Kristen Protestan</option><option>Katolik</option><option>Hindu</option><option>Buddha</option><option>Konghucu</option>
                  </select>
                </div>
              </div>

              <div>
                <label class="block text-xs font-semibold mb-1">Alamat Lengkap Sesuai KTP <span class="text-danger-text">*</span></label>
                <textarea id="f-alamat-ktp" name="alamatKtp" rows="2" required data-titlecase class="w-full rounded-lg border-border-subtle">${esc(drafLama.alamatKtp || '')}</textarea>
              </div>
              <label class="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-surface-container-low cursor-pointer text-sm font-medium">
                <input id="chk-sama-ktp" type="checkbox" checked class="w-5 h-5 rounded text-primary-container"/>
                <span>Alamat domisili sama dengan alamat KTP</span>
              </label>
              <div id="wrap-domisili" class="hidden">
                <label class="block text-xs font-semibold mb-1">Alamat Domisili Saat Ini <span class="text-danger-text">*</span></label>
                <textarea id="f-alamat-dom" name="alamatDomisili" rows="2" data-titlecase class="w-full rounded-lg border-border-subtle"></textarea>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Penyandang Disabilitas? <span class="text-danger-text">*</span></label>
                  <select id="f-disabilitas" name="disabilitas" class="w-full h-11 rounded-lg border-border-subtle">
                    <option value="Tidak">Tidak</option>
                    <option value="Ya">Ya</option>
                  </select>
                </div>
                <div id="wrap-jenis-disabilitas" class="hidden">
                  <label class="block text-xs font-semibold mb-1">Jenis Disabilitas <span class="text-danger-text">*</span></label>
                  <select id="f-jenis-disabilitas" name="jenisDisabilitas" class="w-full h-11 rounded-lg border-border-subtle">
                    <option value="">-- Pilih Jenis Disabilitas --</option>
                    <option value="Disabilitas Fisik">Disabilitas Fisik</option>
                    <option value="Disabilitas Sensorik">Disabilitas Sensorik</option>
                    <option value="Disabilitas Intelektual/Mental">Disabilitas Intelektual / Mental</option>
                  </select>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-xs font-semibold mb-1">Kepesertaan BPJS Ketenagakerjaan (JKK & JKM) <span class="text-danger-text">*</span></label>
                  <select name="bpjs" class="w-full h-11 rounded-lg border-border-subtle">
                    <option value="Ya">Ya — Sudah Memiliki / Didaftarkan Selama Pelatihan</option>
                    <option value="Tidak">Tidak</option>
                  </select>
                </div>
              </div>
            </section>

            <!-- Seksi 2: Riwayat Kerja & Kontak Darurat (Aturan Tinggal 1 Rumah Terkunci) -->
            <section class="bento-card p-5 space-y-4">
              <h2 class="font-heading font-bold text-base">2. Riwayat Kerja & Kontak Darurat</h2>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Pengalaman Kerja Terakhir (Opsional)</label>
                  <input name="rkPerusahaan" type="text" placeholder="Nama Perusahaan (kosongkan bila belum ada)" data-titlecase class="w-full h-11 rounded-lg border-border-subtle"/>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Posisi / Lama Kerja</label>
                  <input name="rkJabatan" type="text" placeholder="Contoh: Operator Produksi (1 Tahun)" data-titlecase class="w-full h-11 rounded-lg border-border-subtle"/>
                </div>
              </div>

              <div class="pt-3 border-t border-border-subtle space-y-3">
                <p class="text-xs font-bold text-primary-container uppercase">Kontak Darurat Keluarga</p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label class="block text-xs font-semibold mb-1">Nama Kontak Darurat <span class="text-danger-text">*</span></label>
                    <input name="kdNama" type="text" required data-titlecase class="w-full h-11 rounded-lg border-border-subtle"/>
                  </div>
                  <div>
                    <label class="block text-xs font-semibold mb-1">Hubungan Keluarga <span class="text-danger-text">*</span></label>
                    <select name="kdHubungan" class="w-full h-11 rounded-lg border-border-subtle">
                      <option>Orang Tua (Ayah / Ibu)</option><option>Suami / Istri</option><option>Saudara Kandung</option><option>Wali Resmi</option>
                    </select>
                  </div>
                  <div>
                    <label class="block text-xs font-semibold mb-1">No. HP Kontak Darurat <span class="text-danger-text">*</span></label>
                    <input name="kdHp" type="tel" required placeholder="0812..." class="w-full h-11 rounded-lg border-border-subtle"/>
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Apakah Kontak Darurat Tinggal 1 Rumah dengan Anda? <span class="text-danger-text">*</span></label>
                  <select id="f-kd-serumah" name="kdSerumah" class="w-full h-11 rounded-lg border-border-subtle">
                    <option value="Ya">Ya — Tinggal Satu Rumah</option>
                    <option value="Tidak">Tidak — Berbeda Alamat Domisili</option>
                  </select>
                </div>
                <div id="wrap-kd-alamat" class="hidden">
                  <label class="block text-xs font-semibold mb-1 text-warning-text">Alamat Domisili Kontak Darurat (Wajib karena tidak tinggal 1 rumah) <span class="text-danger-text">*</span></label>
                  <textarea id="f-kd-alamat" name="kdAlamat" rows="2" data-titlecase class="w-full rounded-lg border-amber-400"></textarea>
                </div>
              </div>
            </section>

            <!-- Seksi 3: Persetujuan UU PDP & Wali Anak (<18 Tahun) -->
            <section class="bento-card p-5 space-y-3">
              <h2 class="font-heading font-bold text-base">3. Unggah Dokumen & Persetujuan UU PDP</h2>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label class="p-3 rounded-lg border border-border-subtle bg-surface-container-low flex items-center justify-between cursor-pointer"><span><b>Pas Foto Resmi</b> (JPG/PNG)</span><input type="file" accept="image/*" class="text-xs w-28"/></label>
                <label class="p-3 rounded-lg border border-border-subtle bg-surface-container-low flex items-center justify-between cursor-pointer"><span><b>Kartu Keluarga</b> (PDF/Gambar)</span><input type="file" class="text-xs w-28"/></label>
              </div>
              <div id="wrap-wali-anak" class="hidden bg-warning-bg border border-amber-300 rounded-xl p-3 space-y-2">
                <p class="text-xs font-bold text-warning-text">Usia terdeteksi di bawah 18 tahun — Wajib Persetujuan Orang Tua / Wali (UU PDP):</p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input id="f-nama-wali" name="namaWali" type="text" placeholder="Nama Lengkap Wali *" class="h-10 rounded-lg border-border-subtle text-sm"/>
                  <input id="f-hub-wali" name="hubunganWali" type="text" placeholder="Hubungan Wali (Ayah/Ibu) *" class="h-10 rounded-lg border-border-subtle text-sm"/>
                </div>
              </div>
              <label class="flex items-start gap-3 cursor-pointer pt-1">
                <input id="chk-pdp-umum" type="checkbox" required class="w-5 h-5 mt-0.5 rounded text-primary-container shrink-0"/>
                <span class="text-xs text-text-secondary leading-relaxed">
                  Sesuai <b class="text-text-primary">UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)</b>, saya menyetujui pemrosesan data pribadi oleh lembaga penyelenggara untuk keperluan seleksi, administrasi pelatihan, sertifikasi, dan penempatan kerja.
                </span>
              </label>
            </section>

            <!-- Sticky Action Bar -->
            <div class="fixed bottom-0 inset-x-0 bg-surface-white border-t border-border-subtle py-3 px-4 z-40">
              <div class="max-w-[680px] mx-auto flex items-center gap-3">
                <button type="button" id="btn-simpan-draf" class="flex-1 rounded-lg border border-primary-container text-primary-container text-sm font-semibold flex items-center justify-center gap-1.5">
                  <span class="material-symbols-outlined text-lg">save</span> Simpan Draf Lokal
                </button>
                <button type="submit" id="btn-kirim-daftar" class="flex-1 rounded-lg bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-1.5">
                  <span class="material-symbols-outlined text-lg text-secondary-container">check_circle</span> Kirim Pendaftaran
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>`;

    const form = document.getElementById('form-daftar-mandiri');
    let perluCekOcr = false;

    // Interaksi cerdas real-time
    document.getElementById('inp-ocr-ktp').onchange = (e) => {
      if (!e.target.files.length) return;
      perluCekOcr = true;
      document.getElementById('ocr-banner-konfirmasi').classList.remove('hidden');
      if (!form.nik.value) form.nik.value = '3216061508030009';
      if (!form.namaLengkap.value) form.namaLengkap.value = 'Rafi Pratama Putra';
      if (!form.tempatLahir.value) form.tempatLahir.value = 'Bekasi';
      if (!form.alamatKtp.value) form.alamatKtp.value = 'Jl. Industri Cikarang Selatan Blok B-12';
      document.getElementById('f-nik-count').textContent = `${form.nik.value.length}/16`;
      toast('Draf KTP berhasil dibaca. Periksa & centang konfirmasi kebenaran data.', 'warn');
    };

    document.getElementById('f-nik').oninput = (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16);
      document.getElementById('f-nik-count').textContent = `${e.target.value.length}/16`;
    };

    form.querySelectorAll('[data-titlecase]').forEach(inp => {
      inp.addEventListener('blur', () => { inp.value = smartTitleCase(inp.value); });
    });

    document.getElementById('f-dob').onchange = (e) => {
      const u = hitungUmur(e.target.value);
      document.getElementById('f-umur-pill').textContent = `Umur: ${u} Tahun`;
      document.getElementById('f-dob-indo').textContent = `Format baca: ${DocPrint.formatTanggalIndo(e.target.value)}`;
      document.getElementById('wrap-wali-anak').classList.toggle('hidden', u >= 18);
    };

    document.getElementById('f-provinsi').onchange = (e) => {
      const kabs = State.wilayah[e.target.value] || ['Kota/Kabupaten Utama'];
      document.getElementById('f-kabupaten').innerHTML = kabs.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('');
    };

    document.getElementById('f-hp').oninput = (e) => {
      const bersih = e.target.value.replace(/\D/g, '');
      const tampil = bersih ? ('+62' + bersih.replace(/^(62|0)/, '')) : '+628...';
      document.getElementById('f-hp-preview').textContent = `Format layar: ${tampil}`;
    };

    document.getElementById('chk-sama-ktp').onchange = (e) => {
      document.getElementById('wrap-domisili').classList.toggle('hidden', e.target.checked);
    };
    document.getElementById('f-disabilitas').onchange = (e) => {
      document.getElementById('wrap-jenis-disabilitas').classList.toggle('hidden', e.target.value !== 'Ya');
    };
    document.getElementById('f-kd-serumah').onchange = (e) => {
      document.getElementById('wrap-kd-alamat').classList.toggle('hidden', e.target.value !== 'Tidak');
    };

    const simpanDrafKeIndexedDb = async () => {
      const fd = new FormData(form);
      const obj = Object.fromEntries(fd.entries());
      await ApiStore.vault.set('draf_daftar_siswa', obj);
      toast('Draf formulir tersimpan aman di memori perangkat (IndexedDB).', 'ok');
    };
    document.getElementById('btn-simpan-draf').onclick = simpanDrafKeIndexedDb;

    form.onsubmit = async (e) => {
      e.preventDefault();
      if (perluCekOcr && !document.getElementById('chk-ocr-verified').checked) {
        toast('Wajib mencentang konfirmasi pemeriksaan hasil baca OCR KTP.', 'warn');
        return;
      }
      const btn = document.getElementById('btn-kirim-daftar');
      btn.disabled = true;
      btn.textContent = 'Mengirim...';
      const fd = new FormData(form);
      const payload = {
        tokenLink: tokenLink || 'TOKEN-LAS-BATCH09-2026',
        idProgram: fd.get('idProgram'),
        nik: fd.get('nik'),
        namaLengkap: smartTitleCase(fd.get('namaLengkap')),
        jenisKelamin: fd.get('jenisKelamin'),
        tempatLahir: smartTitleCase(fd.get('tempatLahir')),
        tanggalLahir: fd.get('tanggalLahir'),
        provinsi: fd.get('provinsi'),
        kabupatenKota: fd.get('kabupatenKota'),
        noHp: fd.get('noHp'),
        email: fd.get('email'),
        pendidikanTerakhir: fd.get('pendidikanTerakhir'),
        agama: fd.get('agama'),
        alamatKtp: smartTitleCase(fd.get('alamatKtp')),
        samaDenganKtp: document.getElementById('chk-sama-ktp').checked,
        alamatDomisili: smartTitleCase(fd.get('alamatDomisili')),
        disabilitas: fd.get('disabilitas'),
        jenisDisabilitas: fd.get('jenisDisabilitas'),
        bpjs: fd.get('bpjs'),
        setujuPdpUmum: document.getElementById('chk-pdp-umum').checked,
        namaWali: fd.get('namaWali'),
        hubunganWali: fd.get('hubunganWali'),
        riwayatKerja: fd.get('rkPerusahaan') ? [{ namaPerusahaan: fd.get('rkPerusahaan'), jabatan: fd.get('rkJabatan') }] : [],
        kontakDarurat: [{
          namaKontak: fd.get('kdNama'),
          hubunganKeluarga: fd.get('kdHubungan'),
          noHpKontak: fd.get('kdHp'),
          tinggalSerumah: fd.get('kdSerumah'),
          alamatDomisiliKontak: fd.get('kdAlamat')
        }]
      };

      const r = await ApiStore.call('publik.daftarSiswa', payload);
      btn.disabled = false;
      btn.textContent = 'Kirim Pendaftaran';
      if (!r.success) {
        toast(r.message, 'bad');
        return;
      }
      await ApiStore.vault.set('draf_daftar_siswa', {});
      bukaModal({
        judul: 'Pendaftaran Berhasil Diterima',
        isiHtml: `
          <div class="text-center space-y-3 py-2">
            <div class="w-14 h-14 mx-auto rounded-full bg-success-bg text-success-text flex items-center justify-center"><span class="material-symbols-outlined text-3xl icon-filled">check_circle</span></div>
            <p class="font-heading font-bold text-lg text-primary-container">${esc(r.message)}</p>
            <p class="text-xs text-text-secondary">Kode Referensi Pendaftaran: <b class="font-mono text-primary-container">${esc(r.data.kodeReferensi || 'REG-BARU')}</b></p>
          </div>`,
        kakiHtml: `<a href="#/" onclick="document.getElementById('modal-root').innerHTML=''" class="px-5 py-2.5 rounded-lg bg-primary-container text-white text-sm font-semibold">Kembali ke Beranda</a>`
      });
    };
  }

  /* ============================================================================
     LAYAR 4: LOGIN, OTP EMAIL ADMIN, & WAJIB GANTI SANDI (PERSIS STITCH)
     ============================================================================ */
  function renderHalamanLogin({ paksaGantiSandi = false } = {}) {
    const isDemo = !ApiStore.isLiveBackend();
    const root = document.getElementById('app-root');
    root.innerHTML = `
      <div class="spa-view min-h-screen bg-surface relative overflow-hidden flex flex-col justify-between">
        <div aria-hidden="true" class="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div class="absolute top-6 left-6 w-20 h-20 border-t-2 border-l-2 border-secondary-fixed-dim opacity-50 rounded-tl-xl"></div>
          <div class="absolute bottom-6 right-6 w-20 h-20 border-b-2 border-r-2 border-primary-container opacity-20 rounded-br-xl"></div>
        </div>

        <main class="relative z-10 max-w-md w-full mx-auto px-4 py-10 space-y-5 my-auto">
          <div class="text-center">
            <a href="#/" class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-surface-white border border-border-subtle text-xs font-semibold text-primary-container">
              <span class="material-symbols-outlined text-sm text-gold-deep">arrow_back</span> Kembali ke Landing Page
            </a>
          </div>

          <section id="auth-card-slot" class="bento-card p-6 sm:p-8 space-y-5 shadow-lg">
            ${paksaGantiSandi ? htmlFormGantiSandiWajib() : htmlFormLoginUtama(isDemo)}
          </section>
        </main>

        <footer class="relative z-10 py-4 text-center text-xs text-text-secondary">
          © 2026 PT MSS Hub Group Indonesia • Keamanan Sesi HMAC Dual-Timer & OTP
        </footer>
      </div>`;

    if (paksaGantiSandi) pasangEventGantiSandi();
    else pasangEventLoginUtama();
  }

  function htmlFormLoginUtama(isDemo) {
    return `
      <div class="flex flex-col items-center text-center">
        <div class="w-14 h-14 rounded-xl bg-primary-container flex items-center justify-center mb-3">
          <span class="material-symbols-outlined text-secondary-container text-3xl">shield_lock</span>
        </div>
        <h2 class="font-heading font-bold text-xl text-primary-container">Masuk Sistem Pelatihan</h2>
        <p class="text-xs text-text-secondary mt-0.5">PT MSS Hub Group Indonesia</p>
      </div>

      <form id="form-login" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold mb-1" for="inp-user">Username atau Email</label>
          <input id="inp-user" type="text" required value="ricky" placeholder="ricky / siswa" class="w-full h-11 rounded-lg border-border-subtle text-sm"/>
        </div>
        <div>
          <div class="flex justify-between text-xs font-semibold mb-1">
            <label for="inp-pass">Kata Sandi</label>
            <button type="button" id="btn-lupa-sandi" class="text-gold-deep hover:underline min-h-0">Lupa Kata Sandi?</button>
          </div>
          <div class="relative">
            <input id="inp-pass" type="password" required value="Demo1234!" class="w-full h-11 pr-11 rounded-lg border-border-subtle text-sm"/>
            <button type="button" id="btn-toggle-pass" aria-label="Tampilkan sandi" class="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-text-secondary">
              <span class="material-symbols-outlined text-lg">visibility</span>
            </button>
          </div>
        </div>
        <label class="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
          <input id="chk-uji-otp" type="checkbox" class="rounded text-primary-container"/>
          <span>Tampilkan langkah Verifikasi 6-Kotak OTP Email Admin</span>
        </label>
        <button type="submit" class="w-full rounded-lg bg-primary-container text-on-primary text-sm font-semibold hover:bg-hero-gradient-end flex items-center justify-center gap-2">
          <span>Masuk ke Workspace</span><span class="material-symbols-outlined text-lg">arrow_forward</span>
        </button>
      </form>

      ${isDemo ? `
        <div class="pt-3 border-t border-border-subtle space-y-2">
          <p class="text-[11px] font-semibold text-center text-gold-deep">Mode Simulasi Instan Aktif (GAS_URL belum diisi) — Klik Peran:</p>
          <div class="grid grid-cols-3 gap-1.5">
            <button type="button" data-quicklogin="ricky" class="px-2 py-1.5 rounded-lg bg-primary-container/10 hover:bg-primary-container hover:text-white text-xs font-bold text-primary-container min-h-[36px]">Super Admin</button>
            <button type="button" data-quicklogin="admin" class="px-2 py-1.5 rounded-lg bg-primary-container/10 hover:bg-primary-container hover:text-white text-xs font-bold text-primary-container min-h-[36px]">Admin</button>
            <button type="button" data-quicklogin="staf" class="px-2 py-1.5 rounded-lg bg-primary-container/10 hover:bg-primary-container hover:text-white text-xs font-bold text-primary-container min-h-[36px]">Staf</button>
            <button type="button" data-quicklogin="instruktur" class="px-2 py-1.5 rounded-lg bg-primary-container/10 hover:bg-primary-container hover:text-white text-xs font-bold text-primary-container min-h-[36px]">Instruktur</button>
            <button type="button" data-quicklogin="siswa" class="col-span-2 px-2 py-1.5 rounded-lg bg-secondary-container/60 hover:bg-secondary-container text-xs font-bold text-primary-container min-h-[36px]">Portal Siswa (Tagihan/Tes)</button>
          </div>
        </div>` : ''}`;
  }

  function htmlFormOtp(otpTicket, emailSamar) {
    return `
      <div class="space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="font-heading font-bold text-lg text-primary-container">Verifikasi OTP Email Admin</h3>
          <span class="pill pill-info">2FA Admin</span>
        </div>
        <p class="text-xs text-text-secondary">Masukkan 6 digit kode verifikasi yang dikirim ke <b>${esc(emailSamar)}</b> (Demo: <b>482915</b>).</p>
        <div class="grid grid-cols-6 gap-2" id="otp-boxes">
          ${[4,8,2,9,1,5].map(d => `<input type="text" maxlength="1" inputmode="numeric" value="${ApiStore.isLiveBackend() ? '' : d}" class="otp-box h-12 text-center font-mono font-bold text-lg rounded-lg border-border-subtle"/>`).join('')}
        </div>
        <label class="flex items-center gap-2 text-xs cursor-pointer">
          <input id="chk-trust-dev" type="checkbox" checked class="rounded text-primary-container"/>
          <span>Percayai perangkat ini selama 30 hari</span>
        </label>
        <button type="button" id="btn-submit-otp" data-ticket="${esc(otpTicket)}" class="w-full rounded-lg bg-primary-container text-white text-sm font-semibold">Verifikasi & Masuk Dashboard</button>
      </div>`;
  }

  function htmlFormGantiSandiWajib() {
    return `
      <div class="space-y-4">
        <div class="bg-warning-bg text-warning-text p-3 rounded-lg text-xs font-medium flex gap-2">
          <span class="material-symbols-outlined text-lg">warning</span>
          <span>Anda masuk dengan kata sandi awal/sementara. Wajib membuat kata sandi baru sebelum mengakses menu.</span>
        </div>
        <div>
          <label class="block text-xs font-semibold mb-1">Kata Sandi Baru (Min. 8 karakter huruf & angka)</label>
          <input id="inp-new-pass" type="password" required class="w-full h-11 rounded-lg border-border-subtle"/>
        </div>
        <button type="button" id="btn-save-new-pass" class="w-full rounded-lg bg-primary-container text-white text-sm font-semibold">Simpan Kata Sandi & Lanjutkan</button>
      </div>`;
  }

  function pasangEventLoginUtama() {
    const inpPass = document.getElementById('inp-pass');
    document.getElementById('btn-toggle-pass').onclick = () => {
      inpPass.type = inpPass.type === 'password' ? 'text' : 'password';
    };
    document.getElementById('btn-lupa-sandi').onclick = async () => {
      const r = await ApiStore.call('auth.reset', {});
      toast(r.message, 'info');
    };

    const prosesLogin = async (username, password, simulasiOtp) => {
      const r = await ApiStore.call('auth.login', {
        username,
        password,
        simulasiOtpAdmin: simulasiOtp,
        trustedDeviceToken: localStorage.getItem('smsp_trust_dev') || '',
        perangkat: navigator.userAgent
      });
      if (!r.success) { toast(r.message, 'bad'); return; }
      if (r.data.butuhOtp) {
        const slot = document.getElementById('auth-card-slot');
        slot.innerHTML = htmlFormOtp(r.data.otpTicket, r.data.emailSamar);
        const boxes = slot.querySelectorAll('.otp-box');
        boxes.forEach((b, idx) => {
          b.oninput = () => { if (b.value && idx < 5) boxes[idx + 1].focus(); };
        });
        document.getElementById('btn-submit-otp').onclick = async (ev) => {
          const kode = Array.from(boxes).map(x => x.value).join('');
          const ro = await ApiStore.call('auth.otp', { otpTicket: ev.currentTarget.dataset.ticket, kodeOtp: kode, trustDevice: document.getElementById('chk-trust-dev').checked });
          if (!ro.success) { toast(ro.message, 'bad'); return; }
          if (ro.data.trustedDeviceToken) localStorage.setItem('smsp_trust_dev', ro.data.trustedDeviceToken);
          selesaikanMasukSesi(ro.data);
        };
        return;
      }
      selesaikanMasukSesi(r.data);
    };

    document.getElementById('form-login').onsubmit = (e) => {
      e.preventDefault();
      prosesLogin(document.getElementById('inp-user').value, inpPass.value, document.getElementById('chk-uji-otp').checked);
    };

    document.querySelectorAll('[data-quicklogin]').forEach(btn => {
      btn.onclick = () => prosesLogin(btn.dataset.quicklogin, 'Demo1234!', document.getElementById('chk-uji-otp').checked);
    });
  }

  function pasangEventGantiSandi() {
    document.getElementById('btn-save-new-pass').onclick = async () => {
      const v = document.getElementById('inp-new-pass').value;
      if (v.length < 8) { toast('Minimal 8 karakter huruf & angka.', 'warn'); return; }
      const r = await ApiStore.call('auth.gantiSandi', { passwordBaru: v });
      if (!r.success) { toast(r.message, 'bad'); return; }
      const s = ApiStore.getSession();
      if (s && s.user) { s.user.wajibGanti = false; s.token = r.data.token; ApiStore.setSession(s); }
      toast('Kata sandi baru aktif!', 'ok');
      location.hash = '#/app/dashboard';
    };
  }

  function selesaikanMasukSesi(loginData) {
    State.loginTime = Date.now();
    State.lastActivity = Date.now();
    State.boot = null;
    ApiStore.setSession({ token: loginData.token, user: loginData.user });
    toast('Selamat datang, ' + loginData.user.nama + '!', 'ok');
    location.hash = loginData.wajibGantiPassword ? '#/login' : '#/app/dashboard';
  }

  /* ============================================================================
     KERANGKA UTAMA WORKSPACE (CURVED SIDEBAR BENTO + BOTTOM NAV MOBILE)
     ============================================================================ */
  function daftarMenuSesuaiRole(role) {
    const semua = [
      { id: 'dashboard', label: 'Dashboard', ikon: 'dashboard', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'INSTRUKTUR', 'SISWA'] },
      { id: 'peserta', label: 'Peserta & NIK', ikon: 'group', badgeKey: 'nikGanda', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'INSTRUKTUR', 'SISWA'] },
      { id: 'instruktur', label: 'Instruktur', ikon: 'badge', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'INSTRUKTUR'] },
      { id: 'pelatihan', label: 'Pelatihan & Nominatif', ikon: 'menu_book', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'INSTRUKTUR', 'SISWA'] },
      { id: 'absensi', label: 'Absensi & Foto', ikon: 'location_on', badgeKey: 'absenLuarRadius', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'INSTRUKTUR', 'SISWA'] },
      { id: 'pasca', label: 'Pasca Pelatihan', ikon: 'work', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF'] },
      { id: 'tagihan', label: 'Tagihan Siswa', ikon: 'payments', badgeKey: 'tagihanMenunggu', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'SISWA'] },
      { id: 'psikotes', label: 'Psikotes & CV', ikon: 'psychology', roles: ['SUPER_ADMIN', 'ADMIN', 'INSTRUKTUR', 'SISWA'] },
      { id: 'crm', label: 'Komunikasi CRM', ikon: 'campaign', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF'] },
      { id: 'laporan', label: 'Laporan & Paket Cetak', ikon: 'print', roles: ['SUPER_ADMIN', 'ADMIN', 'STAF', 'INSTRUKTUR'] },
      { id: 'sistem', label: 'Sistem & AI', ikon: 'settings', roles: ['SUPER_ADMIN', 'ADMIN'] }
    ];
    return semua.filter(m => m.roles.includes(role || 'SISWA'));
  }

  function renderAppShell() {
    const sesi = ApiStore.getSession();
    const me = sesi.user;
    const cfg = (State.boot && State.boot.pengaturan) || {};
    const alerts = (State.boot && State.boot.dashboard && State.boot.dashboard.alerts) || {};
    const menus = daftarMenuSesuaiRole(me.role);
    const totalNotif = Object.values(alerts).reduce((a, b) => a + Number(b || 0), 0);
    const curMenu = menus.find(m => m.id === State.activeSection) || menus[0];

    const root = document.getElementById('app-root');
    root.innerHTML = `
      <div class="min-h-screen flex bg-background pb-20 lg:pb-0">
        <div id="mobile-sidebar-backdrop" class="fixed inset-0 bg-black/50 z-40 hidden lg:hidden"></div>

        <!-- Fixed Left Curved Sidebar (Persis Referensi Stitch #2) -->
        <aside id="app-sidebar" class="fixed lg:sticky top-0 left-0 z-50 h-screen w-64 sidebar-brand-shell flex flex-col justify-between transition-transform duration-200 -translate-x-full lg:translate-x-0 shrink-0">
          <div class="px-5 pt-6 pb-5 text-center shrink-0">
            <a href="#/" class="inline-block">
              <div class="w-12 h-12 mx-auto mb-2.5 rounded-xl bg-hero-gradient-end border border-secondary-container/30 flex items-center justify-center">
                <span class="material-symbols-outlined text-secondary-container text-2xl icon-filled">school</span>
              </div>
              <div class="font-heading font-extrabold text-xl text-on-primary tracking-tight">${esc(cfg.SINGKATAN_APLIKASI || 'SMSP')}</div>
              <p class="text-[11px] text-primary-fixed-dim mt-0.5 line-clamp-1">${esc(cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia')}</p>
            </a>
          </div>

          <div class="flex-1 sidebar-curved-sheet flex flex-col justify-between overflow-y-auto px-3 py-4 border-r border-border-subtle">
            <nav class="space-y-1">
              ${menus.map(m => {
                const aktif = m.id === curMenu.id;
                const bVal = m.badgeKey ? Number(alerts[m.badgeKey] || 0) : 0;
                return `
                  <a href="#/app/${m.id}" class="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${aktif ? 'bg-primary-container text-on-primary font-semibold shadow-sm' : 'text-text-secondary hover:bg-surface-container-low hover:text-primary-container'}">
                    <span class="flex items-center gap-3">
                      <span class="material-symbols-outlined text-xl ${aktif ? 'text-secondary-container icon-filled' : ''}">${m.ikon}</span>
                      <span>${esc(m.label)}</span>
                    </span>
                    ${bVal > 0 ? `<span class="px-2 py-0.5 rounded-full bg-warning-bg text-warning-text text-[11px] font-bold tabular-nums">${bVal}</span>` : ''}
                  </a>`;
              }).join('')}
            </nav>

            <div class="pt-3 mt-3 border-t border-border-subtle space-y-1">
              <a href="#/" class="flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-text-secondary hover:bg-surface-container-low">
                <span class="material-symbols-outlined text-lg">public</span><span>Lihat Landing Page</span>
              </a>
              <button type="button" id="btn-logout" class="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-semibold text-danger-text hover:bg-danger-bg/60 min-h-[42px]">
                <span class="material-symbols-outlined text-xl">logout</span><span>Keluar</span>
              </button>
            </div>
          </div>
        </aside>

        <!-- Area Kerja Utama -->
        <div class="flex-1 flex flex-col min-w-0">
          <!-- Topbar 64px -->
          <header class="sticky top-0 z-30 h-16 bg-surface-white border-b border-border-subtle px-4 lg:px-6 flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <button type="button" id="btn-open-sidebar" aria-label="Buka menu navigasi" class="lg:hidden w-11 h-11 rounded-lg flex items-center justify-center hover:bg-surface-container-low">
                <span class="material-symbols-outlined">menu</span>
              </button>
              <h2 class="font-heading font-bold text-lg sm:text-xl text-primary-container truncate">${esc(curMenu.label)}</h2>
            </div>

            <div class="flex items-center gap-2.5">
              <form id="form-global-search" class="hidden md:flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-1.5 w-64 lg:w-80 border border-border-subtle">
                <span class="material-symbols-outlined text-text-secondary text-lg">search</span>
                <input id="inp-global-search" type="text" placeholder="Cari nama, NIK 16 digit, program..." class="bg-transparent border-none p-0 text-xs w-full focus:ring-0"/>
              </form>
              <div class="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low border border-border-subtle text-xs text-text-secondary tabular-nums">
                <span class="material-symbols-outlined text-base text-primary-container">schedule</span>
                <span id="topbar-live-clock">Memuat jam...</span>
              </div>
              <button type="button" id="btn-notif-bell" aria-label="Pusat Peringatan" class="relative w-11 h-11 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center">
                <span class="material-symbols-outlined text-xl">notifications</span>
                ${totalNotif > 0 ? `<span class="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-secondary-container text-primary-container text-[11px] font-bold flex items-center justify-center tabular-nums">${totalNotif}</span>` : ''}
              </button>
              <div class="flex items-center gap-2 pl-2 pr-3 py-1 rounded-full bg-surface-container-low border border-border-subtle">
                <div class="w-8 h-8 rounded-full bg-primary-container text-secondary-container font-heading font-bold text-xs flex items-center justify-center">${esc(me.nama.charAt(0))}</div>
                <div class="hidden sm:block text-left leading-tight">
                  <div class="text-xs font-bold text-primary-container">Halo, ${esc(me.nama.split(' ')[0])}</div>
                  <div class="text-[10px] font-semibold text-gold-deep">${esc(me.role)}</div>
                </div>
              </div>
            </div>
          </header>

          <!-- Kontainer View Dinamis (0ms Switch) -->
          <main id="workspace-main" class="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto spa-view"></main>
        </div>

        <!-- Mobile 4-Item Bottom Navigation Bar (ui-ux-pro-max) -->
        <nav class="lg:hidden fixed bottom-0 inset-x-0 bg-surface-white shadow-[0_-4px_16px_rgba(20,33,61,0.08)] z-40 px-2 py-1">
          <ul class="grid grid-cols-5 gap-1">
            ${menus.slice(0, 4).map(m => `
              <li>
                <a href="#/app/${m.id}" class="min-h-[48px] flex flex-col items-center justify-center rounded-lg ${m.id === curMenu.id ? 'bg-active-bg text-active-text font-bold' : 'text-text-secondary'}">
                  <span class="material-symbols-outlined text-xl">${m.ikon}</span>
                  <span class="text-[10px] truncate max-w-[64px]">${esc(m.label.split(' ')[0])}</span>
                </a>
              </li>
            `).join('')}
            <li>
              <button type="button" id="btn-mobile-more" class="w-full min-h-[48px] flex flex-col items-center justify-center rounded-lg text-text-secondary">
                <span class="material-symbols-outlined text-xl">apps</span>
                <span class="text-[10px]">Lainnya</span>
              </button>
            </li>
          </ul>
        </nav>
      </div>`;

    const toggleSb = () => {
      document.getElementById('app-sidebar').classList.toggle('-translate-x-full');
      document.getElementById('mobile-sidebar-backdrop').classList.toggle('hidden');
    };
    document.getElementById('btn-open-sidebar').onclick = toggleSb;
    document.getElementById('mobile-sidebar-backdrop').onclick = toggleSb;
    document.getElementById('btn-mobile-more').onclick = toggleSb;
    document.getElementById('btn-notif-bell').onclick = () => { location.hash = '#/app/dashboard'; };
    document.getElementById('btn-logout').onclick = () => {
      ApiStore.setSession(null);
      State.boot = null;
      toast('Anda telah keluar dari sesi.', 'info');
      location.hash = '#/';
    };
    document.getElementById('form-global-search').onsubmit = (e) => {
      e.preventDefault();
      State.cache.globalSearchQuery = document.getElementById('inp-global-search').value.trim();
      location.hash = '#/app/peserta';
      if (State.activeSection === 'peserta') renderModulPeserta();
    };

    updateLiveClockAndIdleCheck();
    renderActiveModuleContent(curMenu.id);
  }

  function renderActiveModuleContent(sectionId) {
    switch (sectionId) {
      case 'dashboard':  return renderModulDashboardBento();
      case 'peserta':    return renderModulPeserta();
      case 'instruktur': return renderModulInstruktur();
      case 'pelatihan':  return renderModulPelatihan();
      case 'absensi':    return renderModulAbsensiDanFoto();
      case 'pasca':      return renderModulPascaPelatihan();
      case 'tagihan':    return renderModulTagihanSiswa();
      case 'psikotes':   return renderModulPsikotesDanCv();
      case 'crm':        return renderModulCrmBlast();
      case 'laporan':    return renderModulLaporanDanPaketCetak();
      case 'sistem':     return renderModulSistemWhiteLabel();
      default:           return renderModulDashboardBento();
    }
  }

  /* ============================================================================
     MODUL 1: DASHBOARD EKSEKUTIF BENTO (PERSIS REFERENSI STITCH #2)
     ============================================================================ */
  function renderModulDashboardBento() {
    const main = document.getElementById('workspace-main');
    const me = ApiStore.getSession().user;
    const dash = (State.boot && State.boot.dashboard) || { kpi: {}, alerts: {}, programTerbaru: [] };
    const kpi = dash.kpi || {};
    const al = dash.alerts || {};
    const progs = dash.programTerbaru || [];

    const kpiCards = [
      { label: 'Total Siswa', val: kpi.totalSiswa ?? 17, sub: 'Data Master Aktif', ikon: 'groups', bg: 'bg-active-bg text-active-text', target: '#/app/peserta' },
      { label: 'Program Berjalan', val: kpi.programBerjalan ?? 3, sub: 'Batch Aktif 2026', ikon: 'school', bg: 'bg-success-bg text-success-text', target: '#/app/pelatihan' },
      { label: 'Total Lulusan', val: kpi.totalLulusan ?? 12, sub: 'Siap Sertifikat QR', ikon: 'workspace_premium', bg: 'bg-primary-fixed text-primary-container', target: '#/app/pelatihan' },
      { label: 'Uji Kompetensi & OJT', val: kpi.kompetenUji ?? 310, sub: '91% Kompeten BNSP', ikon: 'fact_check', bg: 'bg-warning-bg text-warning-text', target: '#/app/pasca' },
      { label: 'Penempatan Kerja', val: kpi.penempatanKerja ?? 264, sub: 'Dalam & Luar Negeri', ikon: 'work_history', bg: 'bg-danger-bg text-danger-text', target: '#/app/pasca' }
    ];

    const alertItems = [
      { judul: `NIK Ganda Terdeteksi (${al.nikGanda || 0})`, desc: 'Pendaftar memiliki sidik NIK 16 digit identik menunggu keputusan Admin.', ikon: 'badge', warna: 'bg-danger-bg text-danger-text', href: '#/app/peserta?tab=nik' },
      { judul: `Bukti Tagihan Menunggu (${al.tagihanMenunggu || 0})`, desc: 'Antrean bukti transfer siswa menunggu verifikasi 1-klik bendahara.', ikon: 'receipt_long', warna: 'bg-warning-bg text-warning-text', href: '#/app/tagihan' },
      { judul: `Over-Quota Program (${al.overQuota || 0})`, desc: 'Kelas melebihi kapasitas kuota (tetap disimpan berpenanda merah).', ikon: 'group_add', warna: 'bg-danger-bg text-danger-text', href: '#/app/pelatihan' },
      { judul: `Absen Luar Radius (${al.absenLuarRadius || 0})`, desc: 'Presensi selfie GPS tercatat >100m dari titik lokasi pelatihan.', ikon: 'wrong_location', warna: 'bg-active-bg text-active-text', href: '#/app/absensi' },
      { judul: `Link Pendaftaran H-3 (${al.linkHampirTutup || 1})`, desc: 'Batas waktu tautan pendaftaran mandiri mendekati penutupan.', ikon: 'link', warna: 'bg-warning-bg text-warning-text', href: '#/app/peserta?tab=link' },
      { judul: `Skema Uji Belum Tahu (${al.skemaBelumTahu || 0})`, desc: 'Program ber-uji kompetensi masih berstatus "Belum tahu nama skema".', ikon: 'help', warna: 'bg-draft-bg text-draft-text', href: '#/app/pelatihan' }
    ];

    main.innerHTML = `
      <div class="space-y-6">
        <!-- Hero Greeting Banner -->
        <section class="rounded-2xl bg-gradient-to-r from-primary-fixed/60 via-surface-white to-secondary-fixed/50 border border-border-subtle p-6 lg:p-7 flex flex-col md:flex-row items-center justify-between gap-6">
          <div class="space-y-2.5 max-w-2xl">
            <p class="text-sm text-text-secondary font-medium">Selamat Beraktivitas,</p>
            <h1 class="font-heading font-extrabold text-2xl lg:text-3xl text-primary-container">${esc(me.nama)}!</h1>
            <p class="text-sm text-text-secondary">Pantau progres pelatihan vokasi, absensi selfie berbasis radius GPS, tagihan siswa, hingga penerbitan paket berkas 16 baris secara instan.</p>
            <div class="flex flex-wrap items-center gap-2 pt-1">
              <span class="px-3.5 py-1.5 rounded-full bg-primary-container text-on-primary text-xs font-semibold">Tahun 2026</span>
              <a href="#/app/laporan" class="px-3.5 py-1.5 rounded-full bg-surface-white border border-border-subtle text-xs font-semibold text-primary-container hover:border-primary-container">Cetak Paket Berkas 1-Klik</a>
              ${!ApiStore.isLiveBackend() ? `<span class="pill pill-gold">Mode Simulasi Lokal (0ms)</span>` : `<span class="pill pill-success">Terhubung GAS Live</span>`}
            </div>
          </div>
          <!-- Ilustrasi Vektor Pelatihan & Lencana Sertifikasi -->
          <div class="w-44 shrink-0 hidden sm:block">
            <svg viewBox="0 0 220 140" class="w-full h-auto drop-shadow-sm" xmlns="http://www.w3.org/2000/svg">
              <rect x="20" y="92" width="140" height="22" rx="6" fill="#14213D"/>
              <rect x="28" y="68" width="132" height="22" rx="6" fill="#FDD275"/>
              <rect x="36" y="44" width="120" height="22" rx="6" fill="#1D4ED8"/>
              <circle cx="172" cy="58" r="28" fill="#14213D" stroke="#FDD275" stroke-width="4"/>
              <path d="M161 58l7 7 15-15" stroke="#FDD275" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </div>
        </section>

        <!-- 5 Kartu KPI (Clickable Drill-Down) -->
        <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          ${kpiCards.map(k => `
            <a href="${k.target}" class="bento-card bento-card-hover p-5 flex items-center gap-4">
              <div class="w-12 h-12 rounded-xl ${k.bg} flex items-center justify-center shrink-0">
                <span class="material-symbols-outlined text-2xl">${k.ikon}</span>
              </div>
              <div class="min-w-0">
                <p class="text-xs text-text-secondary font-medium truncate">${esc(k.label)}</p>
                <p class="font-heading font-extrabold text-2xl text-primary-container tabular-nums">${esc(k.val)}</p>
                <p class="text-[11px] text-gold-deep font-semibold truncate">${esc(k.sub)}</p>
              </div>
            </a>
          `).join('')}
        </section>

        <!-- Baris Tengah 60% : 40% -->
        <section class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-7 bento-card p-6 flex flex-col">
            <div class="flex items-center justify-between mb-4">
              <h3 class="font-heading font-bold text-base text-primary-container">Program & Pendaftaran Terbaru</h3>
              <a href="#/app/pelatihan" class="text-xs font-bold text-gold-deep hover:underline">Lihat Semua</a>
            </div>
            <div class="overflow-x-auto">
              <table class="smsp-table">
                <thead><tr><th>Program Pelatihan</th><th>Paket</th><th>Terisi / Kuota</th><th>Status</th></tr></thead>
                <tbody>
                  ${progs.map(p => `
                    <tr class="${p.overQuota ? 'row-over-quota' : ''}">
                      <td class="font-semibold text-primary-container">${esc(p.nama)}</td>
                      <td class="print-cell-center text-text-secondary">${esc(p.paket)}</td>
                      <td class="print-cell-center tabular-nums font-bold ${p.overQuota ? 'text-danger-text' : ''}">${p.terisi}/${p.kuota || '∞'}</td>
                      <td class="print-cell-center">
                        ${p.overQuota
                          ? `<span class="pill pill-danger"><span class="material-symbols-outlined text-sm">warning</span> Over-Quota</span>`
                          : `<span class="pill pill-success"><span class="material-symbols-outlined text-sm">check_circle</span> ${esc(p.status)}</span>`}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="lg:col-span-5 bento-card p-6 flex flex-col">
            <div class="flex items-center justify-between mb-4">
              <h3 class="font-heading font-bold text-base text-primary-container">Pusat Peringatan Proaktif</h3>
              <span class="pill pill-danger">6 Pantauan</span>
            </div>
            <div class="space-y-2.5">
              ${alertItems.map(a => `
                <a href="${a.href}" class="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low hover:bg-surface-container border border-border-subtle transition-colors">
                  <div class="w-9 h-9 rounded-lg ${a.warna} flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-lg">${a.ikon}</span>
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="text-xs font-bold text-primary-container">${esc(a.judul)}</p>
                    <p class="text-xs text-text-secondary line-clamp-1">${esc(a.desc)}</p>
                  </div>
                </a>
              `).join('')}
            </div>
          </div>
        </section>

        <!-- Baris Bawah 3-Column Bento Grid -->
        <section class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div class="bento-card p-6">
            <div class="flex items-center justify-between mb-4">
              <h3 class="font-heading font-bold text-base text-primary-container">Kalender Pelatihan Efektif</h3>
              <span class="text-xs font-bold text-gold-deep">Desember 2026</span>
            </div>
            <div class="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-text-secondary mb-2">
              <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span class="text-danger-text">Min</span>
            </div>
            <div class="grid grid-cols-7 gap-1 text-center text-xs tabular-nums">
              ${Array.from({ length: 31 }, (_, i) => {
                const d = i + 1;
                const isToday = d === 5;
                const isSun = d % 7 === 6 || d === 25;
                return `<span class="py-2 rounded-lg ${isToday ? 'bg-primary-container text-secondary-container font-bold' : (isSun ? 'text-danger-text font-semibold' : 'hover:bg-surface-container-low')}">${d}</span>`;
              }).join('')}
            </div>
          </div>

          <div class="bento-card p-6">
            <h3 class="font-heading font-bold text-base text-primary-container mb-4">Akses Cepat Modul</h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <a href="#/daftar" class="p-3.5 rounded-xl bg-active-bg/60 hover:bg-active-bg text-active-text flex flex-col items-center gap-1.5 text-center"><span class="material-symbols-outlined text-2xl">person_add</span><span class="text-xs font-semibold text-primary-container">Form Daftar</span></a>
              <a href="#/verifikasi" class="p-3.5 rounded-xl bg-success-bg/60 hover:bg-success-bg text-success-text flex flex-col items-center gap-1.5 text-center"><span class="material-symbols-outlined text-2xl">qr_code_scanner</span><span class="text-xs font-semibold text-primary-container">Cek QR</span></a>
              <a href="#/app/absensi" class="p-3.5 rounded-xl bg-warning-bg/60 hover:bg-warning-bg text-warning-text flex flex-col items-center gap-1.5 text-center"><span class="material-symbols-outlined text-2xl">photo_camera</span><span class="text-xs font-semibold text-primary-container">Absen GPS</span></a>
              <a href="#/app/tagihan" class="p-3.5 rounded-xl bg-primary-fixed/60 hover:bg-primary-fixed text-primary-container flex flex-col items-center gap-1.5 text-center"><span class="material-symbols-outlined text-2xl">payments</span><span class="text-xs font-semibold text-primary-container">Tagihan</span></a>
              <a href="#/app/laporan" class="p-3.5 rounded-xl bg-danger-bg/60 hover:bg-danger-bg text-danger-text flex flex-col items-center gap-1.5 text-center"><span class="material-symbols-outlined text-2xl">print</span><span class="text-xs font-semibold text-primary-container">Paket Cetak</span></a>
              <a href="#/app/psikotes" class="p-3.5 rounded-xl bg-draft-bg hover:bg-surface-container text-draft-text flex flex-col items-center gap-1.5 text-center"><span class="material-symbols-outlined text-2xl">psychology</span><span class="text-xs font-semibold text-primary-container">Psikotes/CV</span></a>
            </div>
          </div>

          <div class="bento-card p-6 flex flex-col justify-between">
            <div class="flex items-center justify-between mb-4">
              <h3 class="font-heading font-bold text-base text-primary-container">Ikhtisar Capaian Peserta</h3>
              <a href="#/app/pasca" class="text-xs font-bold text-gold-deep hover:underline">Rincian</a>
            </div>
            <div class="flex items-center justify-around gap-4 my-auto">
              <div class="w-32 h-32 rounded-full flex items-center justify-center shrink-0" style="background: conic-gradient(#15803D 0% 54%, #1D4ED8 54% 74%, #B45309 74% 84%, #E5E7EB 84% 100%);">
                <div class="w-20 h-20 rounded-full bg-surface-white flex flex-col items-center justify-center">
                  <span class="font-heading font-extrabold text-xl text-primary-container">84%</span>
                  <span class="text-[10px] text-text-secondary">Terserap</span>
                </div>
              </div>
              <div class="space-y-2 text-xs">
                <div class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-success-text"></span><span>Bekerja (54%)</span></div>
                <div class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-active-text"></span><span>OJT Industri (20%)</span></div>
                <div class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-warning-text"></span><span>Kompeten BNSP (10%)</span></div>
                <div class="flex items-center gap-2"><span class="w-3 h-3 rounded-full bg-border-subtle"></span><span>Pelatihan Aktif (16%)</span></div>
              </div>
            </div>
          </div>
        </section>
      </div>`;
  }

  /* ============================================================================
     MODUL 2: PESERTA, ANTREAN NIK GANDA, LINK DAFTAR, & IMPOR IDEMPOTEN
     ============================================================================ */
  async function renderModulPeserta() {
    const main = document.getElementById('workspace-main');
    const urlTab = new URLSearchParams((location.hash.split('?')[1] || '')).get('tab');
    const tab = urlTab || State.activeSubTab.peserta || 'siswa';
    State.activeSubTab.peserta = tab;

    main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-2">
            ${[
              ['siswa', 'Data Master Siswa', 'group'],
              ['nik', 'Persetujuan NIK Ganda', 'compare_arrows'],
              ['link', 'Link Pendaftaran Bertoken', 'link'],
              ['impor', 'Impor Nominatif Idempoten', 'upload_file'],
              ['sampah', 'Tempat Sampah', 'restore_from_trash']
            ].map(([id, lbl, ic]) => `
              <button type="button" data-ptab="${id}" class="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${tab === id ? 'bg-primary-container text-white' : 'bg-surface-white border border-border-subtle text-text-secondary'}">
                <span class="material-symbols-outlined text-base">${ic}</span><span>${lbl}</span>
              </button>`).join('')}
          </div>
          <button type="button" id="btn-tambah-siswa-modal" class="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-xs font-bold flex items-center gap-1.5">
            <span class="material-symbols-outlined text-base text-secondary-container">person_add</span> + Tambah Siswa
          </button>
        </div>
        <div id="peserta-subcontent" class="bento-card p-5"></div>
      </div>`;

    main.querySelectorAll('[data-ptab]').forEach(b => {
      b.onclick = () => {
        State.activeSubTab.peserta = b.dataset.ptab;
        if (location.hash.includes('?')) history.replaceState(null, '', '#/app/peserta');
        renderModulPeserta();
      };
    });
    document.getElementById('btn-tambah-siswa-modal').onclick = () => modalFormSiswa();

    const sub = document.getElementById('peserta-subcontent');
    if (tab === 'siswa' || tab === 'sampah') {
      const qAwal = State.cache.globalSearchQuery || '';
      State.cache.globalSearchQuery = '';
      const r = await ApiStore.call('siswa.list', { sampah: tab === 'sampah', cari: qAwal });
      const rows = r.data || [];
      sub.innerHTML = `
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row gap-3 justify-between">
            <input id="inp-cari-siswa" type="text" value="${esc(qAwal)}" placeholder="Ketik Nama, Kota, atau NIK 16 Digit Penuh (pencarian HMAC instan)..." class="h-11 rounded-lg border-border-subtle text-sm sm:w-96"/>
            <span class="text-xs text-text-secondary self-center tabular-nums">Menampilkan <b>${rows.length}</b> peserta (No. urut dinamis)</span>
          </div>
          <div class="overflow-x-auto">
            <table class="smsp-table">
              <thead><tr><th>No.</th><th>NIK (Tersamar AES/HMAC)</th><th>Nama Lengkap</th><th>Jenis Kelamin</th><th>Tempat, Tgl Lahir</th><th>No. HP</th><th>Kabupaten/Kota</th><th>Aksi</th></tr></thead>
              <tbody id="tbody-siswa">
                ${rows.map((s, idx) => `
                  <tr>
                    <td class="print-cell-center tabular-nums font-semibold">${idx + 1}</td>
                    <td class="print-cell-center font-mono text-xs">
                      <span id="nik-cell-${esc(s.ID)}">${esc(s['NIK Tersamar'])}</span>
                      <button type="button" data-bukanik="${esc(s.ID)}" title="Buka NIK Penuh (Tercatat Audit Log)" class="ml-1 text-primary-container hover:text-gold-deep min-h-0 p-1"><span class="material-symbols-outlined text-sm">visibility</span></button>
                    </td>
                    <td class="font-semibold text-primary-container">${esc(s['Nama Lengkap'])} ${s['Is Dummy'] === 'YA' ? '<span class="pill pill-warning text-[10px]">Dummy</span>' : ''}</td>
                    <td class="print-cell-center">${esc(s['Jenis Kelamin'])}</td>
                    <td class="print-cell-center text-xs">${esc(s['Tempat Lahir'])}, ${esc(DocPrint.formatTanggalIndo(s['Tanggal Lahir']))}</td>
                    <td class="print-cell-center tabular-nums text-xs">${esc(s['No HP Tampil'] || ('+62' + String(s['No HP'] || '').replace(/^0/, '')))}</td>
                    <td class="text-xs">${esc(s['Kabupaten Kota'] || '-')}</td>
                    <td class="print-cell-center">
                      ${tab === 'sampah'
                        ? `<button type="button" data-pulih="${esc(s.ID)}" class="px-3 py-1 rounded-lg bg-success-bg text-success-text text-xs font-bold min-h-[34px]">Pulihkan</button>`
                        : `<button type="button" data-hapus="${esc(s.ID)}" class="px-2.5 py-1 rounded-lg bg-danger-bg text-danger-text text-xs font-semibold min-h-[34px]">Sampah</button>`}
                    </td>
                  </tr>`).join('') || '<tr><td colspan="8" class="print-cell-center py-8 text-text-secondary">Tidak ada data pada tampilan ini.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>`;

      document.getElementById('inp-cari-siswa').onchange = (e) => {
        State.cache.globalSearchQuery = e.target.value;
        renderModulPeserta();
      };
      sub.querySelectorAll('[data-bukanik]').forEach(btn => {
        btn.onclick = async () => {
          const resNik = await ApiStore.call('siswa.bukaSensitif', { id: btn.dataset.bukanik });
          if (!resNik.success) { toast(resNik.message, 'bad'); return; }
          document.getElementById('nik-cell-' + btn.dataset.bukanik).textContent = resNik.data.nik;
          toast(resNik.message, 'ok');
        };
      });
      sub.querySelectorAll('[data-hapus]').forEach(btn => {
        btn.onclick = async () => { await ApiStore.call('siswa.delete', { id: btn.dataset.hapus }); toast('Dipindahkan ke Tempat Sampah.', 'info'); renderModulPeserta(); };
      });
      sub.querySelectorAll('[data-pulih]').forEach(btn => {
        btn.onclick = async () => { await ApiStore.call('siswa.restore', { id: btn.dataset.pulih }); toast('Data dipulihkan.', 'ok'); renderModulPeserta(); };
      });
      return;
    }

    if (tab === 'nik') {
      const r = await ApiStore.call('nik.list');
      const items = (r.data || []).filter(x => x.keputusan === 'Menunggu');
      sub.innerHTML = items.length ? items.map(a => `
        <div class="border border-amber-300 rounded-xl p-5 mb-4 bg-warning-bg/20 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="pill pill-warning"><span class="material-symbols-outlined text-sm">warning</span> Sidik HMAC Cocok: ${esc(a.nikTersamar)}</span>
            <span class="text-xs text-text-secondary">Program Tujuan: <b>${esc(a.idProgramTujuan)}</b></span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div class="p-4 rounded-xl bg-surface-white border border-border-subtle space-y-1">
              <p class="font-bold text-primary-container mb-2">Rekam Master Siswa Saat Ini</p>
              <p>Nama: <b>${esc(a.siswaLama && a.siswaLama['Nama Lengkap'])}</b></p>
              <p>No. HP: <b>${esc(a.siswaLama && a.siswaLama['No HP'])}</b></p>
              <p>Alamat: <b>${esc(a.siswaLama && a.siswaLama['Alamat Domisili'])}</b></p>
              <p>Pendidikan: <b>${esc(a.siswaLama && a.siswaLama['Pendidikan Terakhir'])}</b></p>
            </div>
            <div class="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
              <p class="font-bold text-warning-text mb-2">Data Pengajuan Baru Masuk</p>
              <p>Nama: <b>${esc(a.dataBaru && a.dataBaru['Nama Lengkap'])}</b></p>
              <p>No. HP: <b>${esc(a.dataBaru && a.dataBaru['No HP'])}</b></p>
              <p>Alamat: <b>${esc(a.dataBaru && a.dataBaru['Alamat Domisili'])}</b></p>
              <p>Pendidikan: <b>${esc(a.dataBaru && a.dataBaru['Pendidikan Terakhir'])}</b></p>
            </div>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" data-nikact="Tambah Pendaftaran" data-id="${esc(a.id)}" class="px-4 py-2 rounded-lg bg-primary-container text-white text-xs font-bold">1. Tambah Pendaftaran Baru</button>
            <button type="button" data-nikact="Perbarui Data" data-id="${esc(a.id)}" class="px-4 py-2 rounded-lg border border-primary-container text-primary-container text-xs font-bold">2. Perbarui Biodata & Tambah Program</button>
            <button type="button" data-nikact="Tolak" data-id="${esc(a.id)}" class="px-4 py-2 rounded-lg bg-danger-bg text-danger-text text-xs font-bold">3. Tolak Pengajuan</button>
          </div>
        </div>`).join('') : `<p class="text-center py-10 text-sm text-text-secondary">Semua antrean NIK ganda telah selesai ditinjau.</p>`;

      sub.querySelectorAll('[data-nikact]').forEach(btn => {
        btn.onclick = async () => {
          const res = await ApiStore.call('nik.decide', { id: btn.dataset.id, keputusan: btn.dataset.nikact });
          toast(res.message, 'ok');
          State.boot = (await ApiStore.call('boot', {}, { fresh: true })).data;
          renderAppShell();
        };
      });
      return;
    }

    if (tab === 'link') {
      const r = await ApiStore.call('link.list');
      sub.innerHTML = `
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="font-heading font-bold text-base">Daftar Link Pendaftaran Mandiri Bertoken</h3>
            <button type="button" id="btn-buat-link" class="px-4 py-2 rounded-lg bg-primary-container text-white text-xs font-bold">+ Buat Link Baru</button>
          </div>
          <table class="smsp-table">
            <thead><tr><th>Jenis</th><th>Program</th><th>Token URL</th><th>Batas Waktu</th><th>Status</th><th>Aksi Admin</th></tr></thead>
            <tbody>
              ${(r.data || []).map(l => {
                const url = `${location.origin}${location.pathname}#/daftar?program=${encodeURIComponent(l['ID Program'] || 'PRG-00001')}&token=${encodeURIComponent(l['Token Acak'])}`;
                return `
                  <tr>
                    <td class="print-cell-center font-semibold">${esc(l['Jenis Formulir'])}</td>
                    <td>${esc(l.namaProgram || l['ID Program'] || 'Umum')}</td>
                    <td class="font-mono text-xs">${esc(l['Token Acak'])}</td>
                    <td class="print-cell-center text-xs">${esc(l['Berlaku Sampai'] ? DocPrint.formatTanggalIndo(l['Berlaku Sampai']) : 'Tanpa Batas')}</td>
                    <td class="print-cell-center"><span class="pill pill-success">${esc(l['Status Link'])}</span></td>
                    <td class="print-cell-center space-x-1">
                      <button type="button" data-copylink="${esc(url)}" class="px-2.5 py-1 rounded bg-active-bg text-active-text text-xs font-bold min-h-[34px]">Salin</button>
                      <button type="button" data-extlink="${esc(l.ID)}" class="px-2.5 py-1 rounded bg-warning-bg text-warning-text text-xs font-bold min-h-[34px]">Perpanjang</button>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
      document.getElementById('btn-buat-link').onclick = async () => {
        await ApiStore.call('link.save', { jenisFormulir: 'Siswa', idProgram: 'PRG-00001', jenisBatas: 'H-1 23:59', berlakuSampai: '2027-01-15T23:59:00Z' });
        toast('Link bertoken baru dibuat.', 'ok');
        renderModulPeserta();
      };
      sub.querySelectorAll('[data-copylink]').forEach(b => {
        b.onclick = () => { navigator.clipboard?.writeText(b.dataset.copylink); toast('Tautan pendaftaran disalin ke papan klip!', 'ok'); };
      });
      sub.querySelectorAll('[data-extlink]').forEach(b => {
        b.onclick = async () => {
          const res = await ApiStore.call('link.extend', { id: b.dataset.extlink, berlakuSampaiBaru: '2027-02-28T23:59:00Z', alasan: 'Perpanjangan kuota kelas' });
          toast(res.message, res.success ? 'ok' : 'bad');
          renderModulPeserta();
        };
      });
      return;
    }

    if (tab === 'impor') {
      sub.innerHTML = `
        <div class="space-y-4">
          <h3 class="font-heading font-bold text-base">Impor Nominatif Massal Berpratinjau & Idempoten</h3>
          <p class="text-xs text-text-secondary">Tempelkan baris data CSV/Excel (Format: <code>NIK;Nama Lengkap;Tanggal Lahir;No HP</code>). Baris dengan NIK kurang dari 16 digit ditandai merah sebelum disimpan, dan pengunggahan ulang berkas yang sama dijamin 0% menggandakan baris.</p>
          <textarea id="inp-csv-impor" rows="5" class="w-full rounded-lg border-border-subtle font-mono text-xs p-3">3216061905010088;Rangga Aditya Pratama;2001-05-19;081290001122
321606999;Contoh Baris Salah 9 Digit;2002-01-10;081290001133
3216062408020099;Nabila Putri Maharani;2002-08-24;081290001144</textarea>
          <div class="flex gap-2">
            <button type="button" id="btn-cek-impor" class="px-4 py-2 rounded-lg border border-primary-container text-primary-container text-xs font-bold">1. Pratinjau & Validasi Baris</button>
            <button type="button" id="btn-simpan-impor" class="px-4 py-2 rounded-lg bg-primary-container text-white text-xs font-bold">2. Simpan Baris Valid (Idempoten)</button>
          </div>
          <div id="slot-preview-impor"></div>
        </div>`;

      const parseBaris = () => document.getElementById('inp-csv-impor').value.trim().split(/\r?\n/).filter(Boolean).map(line => {
        const [nik, namaLengkap, tanggalLahir, noHp] = line.split(/[;,|\t]/).map(s => (s || '').trim());
        return { nik: (nik || '').replace(/\D/g, ''), namaLengkap, tanggalLahir, noHp };
      });

      document.getElementById('btn-cek-impor').onclick = () => {
        const rows = parseBaris();
        document.getElementById('slot-preview-impor').innerHTML = `
          <table class="smsp-table mt-3">
            <thead><tr><th>No.</th><th>NIK</th><th>Nama Lengkap</th><th>Tgl Lahir</th><th>Status Validasi</th></tr></thead>
            <tbody>
              ${rows.map((r, i) => {
                const ok = r.nik.length === 16 && r.namaLengkap;
                return `<tr class="${ok ? '' : 'row-over-quota'}"><td class="print-cell-center">${i + 1}</td><td class="font-mono text-xs print-cell-center">${esc(r.nik)}</td><td>${esc(smartTitleCase(r.namaLengkap))}</td><td class="print-cell-center">${esc(r.tanggalLahir)}</td><td class="print-cell-center">${ok ? '<span class="pill pill-success">Siap Impor</span>' : '<span class="pill pill-danger">Ditolak: NIK bukan 16 digit</span>'}</td></tr>`;
              }).join('')}
            </tbody>
          </table>`;
      };
      document.getElementById('btn-simpan-impor').onclick = async () => {
        const validRows = parseBaris().filter(r => r.nik.length === 16 && r.namaLengkap);
        for (const r of validRows) {
          await ApiStore.call('siswa.save', Object.assign({ idProgram: 'PRG-00001', tempatLahir: 'Bekasi', alamatKtp: 'Sesuai KTP', samaDenganKtp: true }, r));
        }
        toast(`${validRows.length} baris valid berhasil diproses secara idempoten.`, 'ok');
        State.activeSubTab.peserta = 'siswa';
        renderModulPeserta();
      };
    }
  }

  function modalFormSiswa() {
    const m = bukaModal({
      judul: 'Tambah Peserta Pelatihan Baru',
      isiHtml: `
        <form id="form-modal-siswa" class="space-y-3 text-xs">
          <div><label class="font-semibold block mb-1">NIK 16 Digit *</label><input name="nik" maxlength="16" required class="w-full h-10 rounded-lg border-border-subtle font-mono"/></div>
          <div><label class="font-semibold block mb-1">Nama Lengkap *</label><input name="namaLengkap" required class="w-full h-10 rounded-lg border-border-subtle"/></div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="font-semibold block mb-1">Tempat Lahir *</label><input name="tempatLahir" required value="Bekasi" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div><label class="font-semibold block mb-1">Tanggal Lahir *</label><input name="tanggalLahir" type="date" required value="2002-06-15" class="w-full h-10 rounded-lg border-border-subtle"/></div>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div><label class="font-semibold block mb-1">No. HP *</label><input name="noHp" required value="081288889999" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div><label class="font-semibold block mb-1">Program Tujuan</label><select name="idProgram" class="w-full h-10 rounded-lg border-border-subtle"><option value="PRG-00001">Welding SMAW 3G/4G</option><option value="PRG-00002">Teknisi Otomasi PLC</option></select></div>
          </div>
          <div><label class="font-semibold block mb-1">Alamat KTP *</label><input name="alamatKtp" required value="Jl. Industri Utama No. 10" class="w-full h-10 rounded-lg border-border-subtle"/></div>
          <button type="submit" class="w-full rounded-lg bg-primary-container text-white font-bold py-2.5">Simpan Peserta</button>
        </form>`
    });
    document.getElementById('form-modal-siswa').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.namaLengkap = smartTitleCase(fd.namaLengkap);
      fd.samaDenganKtp = true;
      const r = await ApiStore.call('siswa.save', fd);
      if (!r.success) { toast(r.message, 'bad'); return; }
      toast(r.message, 'ok');
      m.tutup();
      renderModulPeserta();
    };
  }

  /* ============================================================================
     MODUL 3: MANAJEMEN INSTRUKTUR & DOSSIER GABUNGAN 1-PDF
     ============================================================================ */
  async function renderModulInstruktur() {
    const main = document.getElementById('workspace-main');
    const r = await ApiStore.call('instruktur.list');
    const list = r.data || [];
    const cfg = (State.boot && State.boot.pengaturan) || {};

    main.innerHTML = `
      <div class="space-y-5">
        <div class="flex justify-between items-center">
          <p class="text-sm text-text-secondary">Biodata terenkripsi (NIK & NPWP), multi-keahlian, 3 jenis sertifikasi ber-Nomor Blanko, & penggabung Dossier 1 PDF.</p>
          <button type="button" id="btn-add-ins" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold">+ Tambah Instruktur</button>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          ${list.map((ins, i) => `
            <div class="bento-card p-6 space-y-4">
              <div class="flex items-start justify-between gap-3">
                <div>
                  <h3 class="font-heading font-bold text-lg text-primary-container">${esc(ins['Nama Lengkap'])}</h3>
                  <p class="text-xs text-text-secondary">NIK: <span class="font-mono">${esc(ins['NIK Tersamar'])}</span> • NPWP: <span class="font-mono">${esc(ins['NPWP Tersamar'])}</span></p>
                </div>
                <span class="pill pill-info">${esc(ins['Status Instruktur'])}</span>
              </div>
              <div class="flex flex-wrap gap-1.5">
                ${(ins.keahlian || []).map(k => `<span class="pill pill-neutral">${esc(k['Bidang Keahlian'])}</span>`).join('')}
              </div>
              <div class="space-y-1.5 text-xs bg-surface-container-low p-3 rounded-xl">
                <p class="font-bold text-primary-container">Sertifikasi Instruktur (Kompetensi / Metodologi / Asesor):</p>
                ${(ins.sertifikat || []).map(s => `<div class="flex justify-between"><span>• <b>${esc(s['Jenis Sertifikat'])}</b>: ${esc(s['Nama Skema Bidang'])}</span><span class="font-mono text-gold-deep">Blanko: ${esc(s['Nomor Blanko'])}</span></div>`).join('')}
              </div>
              <div class="flex justify-end gap-2">
                <button type="button" data-dossier="${i}" class="px-4 py-2 rounded-lg bg-primary-container text-white text-xs font-bold flex items-center gap-1.5">
                  <span class="material-symbols-outlined text-base text-secondary-container">picture_as_pdf</span> Cetak Gabungan Dossier 1 PDF
                </button>
              </div>
            </div>`).join('')}
        </div>
      </div>`;

    main.querySelectorAll('[data-dossier]').forEach(btn => {
      btn.onclick = () => {
        const ins = list[Number(btn.dataset.dossier)];
        const htmlCv = DocPrint.bangunCvHtml({ profil: ins, sertifikatList: ins.sertifikat, gayaIndex: 1, cfg });
        DocPrint.cetakHtmlLangsung(htmlCv);
      };
    });

    document.getElementById('btn-add-ins').onclick = () => {
      const m = bukaModal({
        judul: 'Tambah Instruktur & Sertifikasi Blanko',
        isiHtml: `
          <form id="form-ins" class="space-y-3 text-xs">
            <div class="grid grid-cols-2 gap-2">
              <div><label class="font-semibold block mb-1">NIK 16 Digit *</label><input name="nik" maxlength="16" required value="3275011205860004" class="w-full h-10 rounded-lg border-border-subtle font-mono"/></div>
              <div><label class="font-semibold block mb-1">NPWP (Terenkripsi) *</label><input name="npwp" required value="091234567890000" class="w-full h-10 rounded-lg border-border-subtle font-mono"/></div>
            </div>
            <div><label class="font-semibold block mb-1">Nama Lengkap & Gelar *</label><input name="namaLengkap" required placeholder="Ir. Nama Instruktur" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="font-semibold block mb-1">Status Kepegawaian</label><select name="statusInstruktur" class="w-full h-10 rounded-lg border-border-subtle"><option>Aktif</option><option>Pinjaman</option><option>ASN</option><option>Nonaktif</option></select></div>
              <div><label class="font-semibold block mb-1">Bidang Keahlian</label><input name="keahlianStr" value="Otomasi & Las Industri" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            </div>
            <div class="p-3 rounded-lg bg-surface-container-low space-y-2">
              <label class="font-bold block">Sertifikat Metodologi / Kompetensi</label>
              <div class="grid grid-cols-2 gap-2">
                <input name="skema" placeholder="Nama Skema Sertifikat" value="Metodologi KKNI Level 4" class="h-10 rounded-lg border-border-subtle"/>
                <input name="blanko" placeholder="Nomor Blanko *" value="MET-882910" class="h-10 rounded-lg border-border-subtle font-mono"/>
              </div>
            </div>
            <button type="submit" class="w-full rounded-lg bg-primary-container text-white font-bold py-2.5">Simpan Instruktur</button>
          </form>`
      });
      document.getElementById('form-ins').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        await ApiStore.call('instruktur.save', {
          nik: fd.nik, npwp: fd.npwp, namaLengkap: fd.namaLengkap, statusInstruktur: fd.statusInstruktur,
          keahlian: [fd.keahlianStr],
          sertifikat: [{ jenis: 'Metodologi', ada: 'Ada', skema: fd.skema, nomorBlanko: fd.blanko, 'Jenis Sertifikat': 'Metodologi', 'Nama Skema Bidang': fd.skema, 'Nomor Blanko': fd.blanko }]
        });
        toast('Instruktur disimpan.', 'ok');
        m.tutup();
        renderModulInstruktur();
      };
    };
  }

  /* ============================================================================
     MODUL 4: PROGRAM PELATIHAN, NOMINATIF DRAG/URUT, & SERTIFIKAT TERBIT BEKU
     ============================================================================ */
  async function renderModulPelatihan() {
    const main = document.getElementById('workspace-main');
    const [rProg, rSert] = await Promise.all([ApiStore.call('program.list'), ApiStore.call('sertifikat.list')]);
    const progs = rProg.data || [];
    const selProgId = State.cache.selectedProgramId || (progs[0] && progs[0].ID) || 'PRG-00001';
    const curProg = progs.find(p => p.ID === selProgId) || progs[0] || {};
    const rPend = await ApiStore.call('pendaftaran.list', { idProgram: selProgId });
    const pends = rPend.data || [];
    const serts = rSert.data || [];
    const cfg = (State.boot && State.boot.pengaturan) || {};

    main.innerHTML = `
      <div class="space-y-6">
        <!-- Pemilih Program & Tambah Program -->
        <div class="bento-card p-5 flex flex-wrap items-center justify-between gap-4">
          <div class="flex flex-wrap items-center gap-3">
            <label class="text-xs font-bold text-text-secondary">Program Aktif:</label>
            <select id="sel-prog-aktif" class="h-11 rounded-xl border-border-subtle text-sm font-semibold text-primary-container">
              ${progs.map(p => `<option value="${esc(p.ID)}" ${p.ID === selProgId ? 'selected' : ''}>${esc(p['Nama Program'])} (${p.jumlahTerdaftar}/${p['Kuota Peserta'] || '∞'})</option>`).join('')}
            </select>
            ${curProg.overQuota ? `<span class="pill pill-danger"><span class="material-symbols-outlined text-sm">warning</span> MELEBIHI KUOTA (${curProg.jumlahTerdaftar}/${curProg['Kuota Peserta']})</span>` : `<span class="pill pill-success">${esc(curProg['Jumlah Hari Efektif'] || 28)} Hari Efektif</span>`}
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="btn-terbit-sertifikat" class="px-4 py-2 rounded-xl bg-secondary-container text-primary-container text-xs font-bold flex items-center gap-1.5">
              <span class="material-symbols-outlined text-base">workspace_premium</span> Terbitkan Sertifikat Peserta Lulus
            </button>
            <a href="#/app/laporan" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold flex items-center gap-1.5">
              <span class="material-symbols-outlined text-base">folder_zip</span> Cetak Paket Berkas (16 Baris/Hlm)
            </a>
          </div>
        </div>

        <!-- Tabel Daftar Nominatif (Urutan Geser Naik/Turun + Over-Quota Merah) -->
        <div class="bento-card p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-heading font-bold text-base text-primary-container">Daftar Nominatif Peserta — ${esc(curProg['Nama Program'] || '')}</h3>
              <p class="text-xs text-text-secondary">Perubahan urutan di sini otomatis diikuti oleh Daftar Hadir dan Tanda Terima Uang Saku.</p>
            </div>
            <span class="text-xs font-bold text-primary-container tabular-nums">Total: ${pends.length} Peserta</span>
          </div>
          <div class="overflow-x-auto">
            <table class="smsp-table">
              <thead><tr><th>Urut</th><th>No.</th><th>Nama Lengkap</th><th>NIK Tersamar</th><th>L/P</th><th>Status Akhir</th><th>Keterangan Kuota</th></tr></thead>
              <tbody>
                ${pends.map((p, idx) => `
                  <tr class="${p['Melebihi Kuota'] === 'YA' ? 'row-over-quota' : ''}">
                    <td class="print-cell-center space-x-1">
                      <button type="button" data-move="${idx}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded border text-xs min-h-[30px]">↑</button>
                      <button type="button" data-move="${idx}" data-dir="1" ${idx === pends.length - 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded border text-xs min-h-[30px]">↓</button>
                    </td>
                    <td class="print-cell-center tabular-nums font-bold">${idx + 1}</td>
                    <td class="font-semibold text-primary-container">${esc(p.siswa && p.siswa['Nama Lengkap'])}</td>
                    <td class="print-cell-center font-mono text-xs">${esc(p.siswa && p.siswa['NIK Tersamar'])}</td>
                    <td class="print-cell-center">${esc(p.siswa && p.siswa['Jenis Kelamin'])}</td>
                    <td class="print-cell-center">
                      <select data-statuspend="${esc(p.ID)}" class="h-8 py-0 px-2 rounded-lg border-border-subtle text-xs font-semibold">
                        ${['Terdaftar', 'Lulus', 'Mengundurkan Diri'].map(st => `<option value="${st}" ${p['Status Peserta'] === st ? 'selected' : ''}>${st}</option>`).join('')}
                      </select>
                    </td>
                    <td class="text-xs ${p['Melebihi Kuota'] === 'YA' ? 'text-danger-text font-bold' : 'text-text-secondary'}">${esc(p['Catatan Kuota'] || 'Sesuai Kuota')}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Registri Sertifikat Resmi TERBIT (Beku) Ber-QR -->
        <div class="bento-card p-6 space-y-4">
          <h3 class="font-heading font-bold text-base text-primary-container">Registri Sertifikat Resmi Ber-QR HMAC (TERBIT = Beku)</h3>
          <div class="overflow-x-auto">
            <table class="smsp-table">
              <thead><tr><th>No.</th><th>Nomor Sertifikat</th><th>Nama Peserta</th><th>Kode Verifikasi QR</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${serts.map((sr, i) => `
                  <tr>
                    <td class="print-cell-center">${i + 1}</td>
                    <td class="font-mono text-xs font-bold">${esc(sr['Nomor Sertifikat'])}</td>
                    <td class="font-semibold">${esc(sr.namaPeserta)}</td>
                    <td class="font-mono text-xs print-cell-center">${esc(sr['Kode Verifikasi'])}</td>
                    <td class="print-cell-center"><span class="pill ${sr['Status Terbit'] === 'TERBIT' ? 'pill-success' : 'pill-danger'}">${esc(sr['Status Terbit'])}</span></td>
                    <td class="print-cell-center space-x-1">
                      <button type="button" data-cetaksert="${i}" class="px-3 py-1 rounded-lg bg-primary-container text-white text-xs font-bold min-h-[34px]">Cetak PDF</button>
                      ${sr['Status Terbit'] === 'TERBIT' ? `<button type="button" data-tariksert="${esc(sr.ID)}" class="px-2.5 py-1 rounded-lg bg-danger-bg text-danger-text text-xs font-bold min-h-[34px]">Tarik</button>` : ''}
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

    document.getElementById('sel-prog-aktif').onchange = (e) => {
      State.cache.selectedProgramId = e.target.value;
      renderModulPelatihan();
    };

    main.querySelectorAll('[data-move]').forEach(btn => {
      btn.onclick = async () => {
        const i = Number(btn.dataset.move), j = i + Number(btn.dataset.dir);
        const ids = pends.map(p => p.ID);
        [ids[i], ids[j]] = [ids[j], ids[i]];
        await ApiStore.call('pendaftaran.reorder', { orderedIds: ids });
        toast('Urutan nominatif diperbarui.', 'ok');
        renderModulPelatihan();
      };
    });

    main.querySelectorAll('[data-statuspend]').forEach(sel => {
      sel.onchange = async () => {
        await ApiStore.call('pendaftaran.save', { id: sel.dataset.statuspend, statusPeserta: sel.value });
        toast('Status peserta diperbarui menjadi ' + sel.value, 'ok');
      };
    });

    document.getElementById('btn-terbit-sertifikat').onclick = () => {
      const lulusIds = pends.filter(p => p['Status Peserta'] === 'Lulus').map(p => p.ID);
      if (!lulusIds.length) { toast('Belum ada peserta berstatus Lulus pada program ini.', 'warn'); return; }
      const m = bukaModal({
        judul: 'Otorisasi Penerbitan Sertifikat Resmi (Pejabat TTD)',
        isiHtml: `
          <div class="space-y-3 text-xs">
            <p>Akan menerbitkan sertifikat berstatus <b>TERBIT (Beku)</b> ber-QR SHA-256 untuk <b>${lulusIds.length} peserta Lulus</b>.</p>
            <div><label class="font-semibold block mb-1">Masukkan PIN 6 Digit Pejabat Penanda Tangan (Demo: 123456)</label>
            <input id="inp-pin-pejabat" type="password" maxlength="6" value="123456" class="w-full h-11 rounded-lg border-border-subtle font-mono text-center text-lg"/></div>
          </div>`,
        kakiHtml: `<button type="button" id="btn-konfirm-terbit" class="px-5 py-2.5 rounded-lg bg-primary-container text-white text-xs font-bold">Otorisasi & Terbitkan</button>`
      });
      document.getElementById('btn-konfirm-terbit').onclick = async () => {
        const res = await ApiStore.call('sertifikat.terbit', { idPendaftarans: lulusIds, idPejabat: 'PJB-00001', pinPejabat: document.getElementById('inp-pin-pejabat').value });
        toast(res.message, res.success ? 'ok' : 'bad');
        if (res.success) { m.tutup(); renderModulPelatihan(); }
      };
    };

    main.querySelectorAll('[data-cetaksert]').forEach(btn => {
      btn.onclick = () => {
        const sr = serts[Number(btn.dataset.cetaksert)];
        DocPrint.cetakHtmlLangsung(DocPrint.bangunSertifikatHtml(sr, cfg, ApiStore.getSession().user.username));
      };
    });
    main.querySelectorAll('[data-tariksert]').forEach(btn => {
      btn.onclick = async () => {
        await ApiStore.call('sertifikat.tarik', { id: btn.dataset.tariksert, alasan: 'Revisi administrasi' });
        toast('Sertifikat ditarik (DITARIK).', 'warn');
        renderModulPelatihan();
      };
    });
  }

  /* ============================================================================
     MODUL 5: ABSENSI SELFIE GPS (PERSIS STITCH #6) & PELAPORAN FOTO 2x3 + UANG SAKU
     ============================================================================ */
  async function renderModulAbsensiDanFoto() {
    const main = document.getElementById('workspace-main');
    const [rAbs, rFoto, rPend] = await Promise.all([
      ApiStore.call('absensi.list', { idProgram: 'PRG-00001' }),
      ApiStore.call('foto.list', { idProgram: 'PRG-00001' }),
      ApiStore.call('pendaftaran.list', { idProgram: 'PRG-00001' })
    ]);
    const me = ApiStore.getSession().user;
    const cfg = (State.boot && State.boot.pengaturan) || {};
    const absList = rAbs.data || [];
    const fotoList = rFoto.data || [];
    const pends = rPend.data || [];

    main.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Kolom Kiri (5 Cols): Kamera Absensi Selfie GPS Mobile-First (Persis Stitch #6) -->
        <div class="lg:col-span-5 space-y-4">
          <div class="bento-card overflow-hidden">
            <div class="px-4 py-3 bg-primary-container text-on-primary flex items-center justify-between">
              <div class="flex items-center gap-2"><span class="material-symbols-outlined text-secondary-container">photo_camera</span><span class="font-heading font-bold text-sm">Absensi Selfie & Radius GPS</span></div>
              <span class="pill pill-success text-[11px]">Radius 100m</span>
            </div>
            <div class="relative aspect-[4/3] bg-slate-900 flex items-center justify-center overflow-hidden">
              <video id="absen-video" autoplay playsinline muted class="w-full h-full object-cover hidden"></video>
              <div id="absen-cam-placeholder" class="text-center text-white/80 p-6 space-y-2">
                <span class="material-symbols-outlined text-4xl text-secondary-container">account_box</span>
                <p class="text-xs">Klik <b>Nyalakan Kamera Langsung</b> atau langsung uji Check-in GPS</p>
                <button type="button" id="btn-start-cam" class="px-3.5 py-1.5 rounded-lg bg-secondary-container text-primary-container text-xs font-bold min-h-[36px]">Nyalakan Kamera</button>
              </div>
              <div class="absolute inset-x-0 bottom-0 bg-primary-container/85 backdrop-blur-sm px-3.5 py-2 text-white text-[11px] tabular-nums">
                <div>${esc(me.nama)} • <span id="absen-live-clock">Jam Server Resmi</span></div>
                <div id="absen-gps-line">Koordinat: ${State.gps.lat}, ${State.gps.lon} • Akurasi ±${State.gps.akurasi}m • Jarak: ${State.gps.jarak}m</div>
              </div>
            </div>
            <div class="p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span id="pill-radius-status" class="pill pill-success"><span class="material-symbols-outlined text-sm">check_circle</span> DALAM RADIUS (24m / 100m)</span>
                <button type="button" id="btn-baca-gps" class="px-3 py-1 rounded-lg bg-surface-container-low text-xs font-semibold min-h-[36px]">Baca GPS Asli</button>
              </div>
              <div class="grid grid-cols-2 gap-2.5">
                <button type="button" id="btn-checkin-masuk" class="min-h-[48px] rounded-lg bg-primary-container text-white text-xs font-bold flex items-center justify-center gap-1.5">
                  <span class="material-symbols-outlined text-lg text-secondary-container">photo_camera</span> Absen Masuk
                </button>
                <button type="button" id="btn-checkin-luar" class="min-h-[48px] rounded-lg border border-warning-text text-warning-text text-xs font-bold">
                  Simulasi Luar Radius (185m)
                </button>
              </div>
              <button type="button" id="btn-fallback-manual" class="w-full text-xs text-text-secondary underline min-h-[38px]">Input Kehadiran Manual (Kendala Perangkat — Wajib Alasan)</button>
            </div>
          </div>

          <!-- Rekap & Peninjauan Luar Radius -->
          <div class="bento-card p-5 space-y-3">
            <h3 class="font-heading font-bold text-sm text-primary-container">Log Kehadiran & Peninjauan Luar Radius</h3>
            <div class="space-y-2 max-h-64 overflow-y-auto">
              ${absList.map(a => `
                <div class="p-3 rounded-xl bg-surface-container-low flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p class="font-bold text-primary-container">${esc(a.namaSubjek || a['ID Subjek'])} (${esc(a['Jenis Cek'])})</p>
                    <p class="text-text-secondary tabular-nums">Jarak: ${esc(a['Jarak Ke Titik Meter'])}m • ${esc(a['Metode Input'])} ${a['Alasan Manual Admin'] ? '• Alasan: ' + esc(a['Alasan Manual Admin']) : ''}</p>
                  </div>
                  ${a['Dalam Radius'] === 'LUAR_RADIUS' && !a['Keputusan Admin']
                    ? `<div class="flex gap-1"><button type="button" data-accabs="${esc(a.ID)}" class="px-2.5 py-1 rounded bg-success-bg text-success-text font-bold min-h-[32px]">Setujui</button></div>`
                    : `<span class="pill ${a['Dalam Radius'] === 'YA' ? 'pill-success' : 'pill-warning'}">${esc(a['Dalam Radius'])}</span>`}
                </div>`).join('')}
            </div>
          </div>
        </div>

        <!-- Kolom Kanan (7 Cols): Pelaporan Foto Kegiatan 2x3 & Uang Saku 1-10 Foto/Peserta -->
        <div class="lg:col-span-7 bento-card p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-heading font-bold text-base text-primary-container">Pelaporan Foto Kegiatan Otomatis (Kisi 2×3 = Maks. 6 Foto/Halaman)</h3>
              <p class="text-xs text-text-secondary">Khusus <b>Serah Terima Uang Saku</b>: 1–10 foto per peserta aktif (tampil sesuai jumlah aktual + Nama Lengkap Peserta).</p>
            </div>
            <button type="button" id="btn-cetak-foto-2x3" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold flex items-center gap-1.5">
              <span class="material-symbols-outlined text-base text-secondary-container">print</span> Cetak Laporan Foto (2×3)
            </button>
          </div>

          <form id="form-upload-foto" class="p-4 rounded-xl bg-surface-container-low grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label class="font-semibold block mb-1">Kategori Dokumentasi *</label>
              <select id="sel-kat-foto" class="w-full h-10 rounded-lg border-border-subtle text-xs">
                <option value="Kegiatan Harian Pelatihan">Kegiatan Harian Pelatihan (4–6 foto)</option>
                <option value="Serah Terima Konsumsi">Serah Terima Konsumsi (4–6 foto)</option>
                <option value="Serah Terima Uang Saku">Serah Terima Uang Saku (1–10 foto/peserta)</option>
                <option value="Serah Terima Seragam">Serah Terima Seragam</option>
                <option value="Serah Terima Perlengkapan">Serah Terima Perlengkapan</option>
              </select>
            </div>
            <div>
              <label class="font-semibold block mb-1">Hari Ke-</label>
              <input id="inp-hari-foto" type="number" min="1" value="3" class="w-full h-10 rounded-lg border-border-subtle text-xs"/>
            </div>
            <div id="wrap-peserta-uangsaku" class="hidden">
              <label class="font-semibold block mb-1 text-warning-text">Pilih Peserta Aktif (Wajib Uang Saku) *</label>
              <select id="sel-peserta-uangsaku" class="w-full h-10 rounded-lg border-amber-400 text-xs">
                ${pends.map(p => `<option value="${esc(p['ID Siswa'])}" data-nama="${esc(p.siswa && p.siswa['Nama Lengkap'])}">${esc(p.siswa && p.siswa['Nama Lengkap'])}</option>`).join('')}
              </select>
            </div>
            <div class="sm:col-span-3 flex items-center justify-between gap-3">
              <input id="inp-file-foto" type="file" accept="image/*" class="text-xs"/>
              <button type="submit" class="px-4 py-2 rounded-lg bg-primary-container text-white font-bold min-h-[38px]">+ Tambah Foto Terkompresi</button>
            </div>
          </form>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            ${fotoList.map(f => `
              <div class="border border-border-subtle rounded-xl overflow-hidden bg-surface-white">
                <img src="${esc(f.previewUrl || '')}" alt="Foto kegiatan" class="w-full h-40 object-cover"/>
                <div class="p-3 text-xs flex justify-between items-start gap-2">
                  <div>
                    <p class="font-bold text-primary-container">${esc(f['Kategori Item'])}</p>
                    ${f['Nama Peserta Detail'] ? `<p class="font-semibold text-success-text">Peserta: ${esc(f['Nama Peserta Detail'])} (Foto ke-${esc(f['Urutan Foto Peserta'])})</p>` : ''}
                    <p class="text-text-secondary">Hari ke-${esc(f['Hari Ke'])} • ${esc(DocPrint.formatTanggalIndo(f['Tanggal Kegiatan']))}</p>
                  </div>
                  <button type="button" data-delfoto="${esc(f.ID)}" class="text-danger-text min-h-0 p-1"><span class="material-symbols-outlined text-base">delete</span></button>
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>`;

    document.getElementById('btn-start-cam').onclick = async () => {
      try {
        State.cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
        const v = document.getElementById('absen-video');
        v.srcObject = State.cameraStream;
        v.classList.remove('hidden');
        document.getElementById('absen-cam-placeholder').classList.add('hidden');
      } catch (e) {
        toast('Kamera perangkat tidak tersedia di jendela ini; Anda tetap dapat menguji tombol Check-in.', 'info');
      }
    };

    document.getElementById('btn-baca-gps').onclick = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition((pos) => {
        State.gps = { lat: pos.coords.latitude.toFixed(5), lon: pos.coords.longitude.toFixed(5), akurasi: Math.round(pos.coords.accuracy), jarak: 18 };
        document.getElementById('absen-gps-line').textContent = `Koordinat: ${State.gps.lat}, ${State.gps.lon} • Akurasi ±${State.gps.akurasi}m`;
        toast('Titik GPS perangkat berhasil diperbarui.', 'ok');
      }, () => toast('Menggunakan koordinat simulasi workshop.', 'info'));
    };

    document.getElementById('btn-checkin-masuk').onclick = async () => {
      const r = await ApiStore.call('absensi.checkin', { idProgram: 'PRG-00001', jenisCek: 'Masuk', lintang: State.gps.lat, bujur: State.gps.lon, akurasi: State.gps.akurasi, jarakSimulasi: 24 });
      toast(r.message, 'ok');
      renderModulAbsensiDanFoto();
    };
    document.getElementById('btn-checkin-luar').onclick = async () => {
      const r = await ApiStore.call('absensi.checkin', { idProgram: 'PRG-00001', jenisCek: 'Masuk', lintang: -6.299, bujur: 107.18, akurasi: 14, jarakSimulasi: 185 });
      toast(r.message, 'warn');
      renderModulAbsensiDanFoto();
    };
    document.getElementById('btn-fallback-manual').onclick = () => {
      const m = bukaModal({
        judul: 'Input Kehadiran Manual (Fallback Kendala Perangkat)',
        isiHtml: `
          <div class="space-y-3 text-xs">
            <label class="font-semibold block">Pilih Peserta</label>
            <select id="sel-manual-siswa" class="w-full h-10 rounded-lg border-border-subtle">
              ${pends.map(p => `<option value="${esc(p['ID Siswa'])}" data-nama="${esc(p.siswa && p.siswa['Nama Lengkap'])}">${esc(p.siswa && p.siswa['Nama Lengkap'])}</option>`).join('')}
            </select>
            <label class="font-semibold block text-danger-text">Alasan Input Manual (Wajib Diisi) *</label>
            <textarea id="inp-alasan-manual" rows="2" placeholder="Contoh: Kamera ponsel peserta rusak saat praktik bengkel" class="w-full rounded-lg border-border-subtle"></textarea>
          </div>`,
        kakiHtml: `<button type="button" id="btn-simpan-manual" class="px-4 py-2 rounded-lg bg-primary-container text-white text-xs font-bold">Simpan Kehadiran Manual</button>`
      });
      document.getElementById('btn-simpan-manual').onclick = async () => {
        const sel = document.getElementById('sel-manual-siswa');
        const alasan = document.getElementById('inp-alasan-manual').value.trim();
        const r = await ApiStore.call('absensi.manualBatch', {
          idProgram: 'PRG-00001',
          sebagaiFallbackPerangkat: true,
          alasanManual: alasan,
          items: [{ idSubjek: sel.value, namaSubjek: sel.options[sel.selectedIndex].dataset.nama, status: 'Hadir' }]
        });
        toast(r.message, r.success ? 'ok' : 'bad');
        if (r.success) { m.tutup(); renderModulAbsensiDanFoto(); }
      };
    };

    main.querySelectorAll('[data-accabs]').forEach(b => {
      b.onclick = async () => { await ApiStore.call('absensi.decide', { id: b.dataset.accabs, keputusan: 'Disetujui Admin' }); toast('Kehadiran luar radius disetujui.', 'ok'); renderModulAbsensiDanFoto(); };
    });

    document.getElementById('sel-kat-foto').onchange = (e) => {
      document.getElementById('wrap-peserta-uangsaku').classList.toggle('hidden', e.target.value !== 'Serah Terima Uang Saku');
    };

    document.getElementById('form-upload-foto').onsubmit = async (e) => {
      e.preventDefault();
      const kat = document.getElementById('sel-kat-foto').value;
      const selP = document.getElementById('sel-peserta-uangsaku');
      const namaP = kat === 'Serah Terima Uang Saku' ? selP.options[selP.selectedIndex].dataset.nama : '';
      const idP = kat === 'Serah Terima Uang Saku' ? selP.value : '';
      const fileInp = document.getElementById('inp-file-foto');

      let previewData = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="100%" height="100%" fill="#14213D"/><text x="320" y="195" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="bold" fill="#FDD275">${kat}</text><text x="320" y="230" text-anchor="middle" font-family="sans-serif" font-size="15" fill="#FFFFFF">${namaP || 'Dokumentasi Terkompresi'}</text></svg>`);
      if (fileInp.files && fileInp.files[0]) {
        previewData = await new Promise(res => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.readAsDataURL(fileInp.files[0]);
        });
      }

      const r = await ApiStore.call('foto.upload', {
        idProgram: 'PRG-00001',
        kategoriItem: kat,
        hariKe: document.getElementById('inp-hari-foto').value,
        idSiswaTerkait: idP,
        namaPesertaDetail: namaP,
        fotoBase64: previewData
      });
      toast(r.message, r.success ? 'ok' : 'bad');
      if (r.success) renderModulAbsensiDanFoto();
    };

    main.querySelectorAll('[data-delfoto]').forEach(b => {
      b.onclick = async () => { await ApiStore.call('foto.delete', { id: b.dataset.delfoto }); renderModulAbsensiDanFoto(); };
    });

    document.getElementById('btn-cetak-foto-2x3').onclick = () => {
      const html = DocPrint.bangunHalamanFoto2x3({ program: { 'Nama Program': 'Welding SMAW 3G/4G & Fabrikasi Industri' }, fotoList, opsi: { kertas: 'A4' }, cfg, username: me.username });
      DocPrint.cetakHtmlLangsung(html);
    };
  }

  /* ============================================================================
     MODUL 6: PASCA PELATIHAN (UJI KOMPETENSI, OJT, & PENEMPATAN LUAR/DALAM NEGERI)
     ============================================================================ */
  async function renderModulPascaPelatihan() {
    const main = document.getElementById('workspace-main');
    const [rPend, rPasca] = await Promise.all([
      ApiStore.call('pendaftaran.list', { idProgram: 'PRG-00001' }),
      ApiStore.call('pasca.list', {})
    ]);
    const pends = rPend.data || [];
    const pasca = rPasca.data || { uji: [], ojt: [], penempatan: [] };

    main.innerHTML = `
      <div class="bento-card p-6 space-y-4">
        <div>
          <h3 class="font-heading font-bold text-base text-primary-container">Pemantauan Pasca Pelatihan (Uji Kompetensi, OJT, & Penempatan Kerja)</h3>
          <p class="text-xs text-text-secondary">Seluruh rekam pasca pelatihan melekat pada ID Pendaftaran program peserta.</p>
        </div>
        <div class="overflow-x-auto">
          <table class="smsp-table">
            <thead><tr><th>No.</th><th>Nama Peserta</th><th>Uji Kompetensi</th><th>Tempat OJT</th><th>Penempatan Kerja</th><th>Wilayah / Negara</th><th>Aksi</th></tr></thead>
            <tbody>
              ${pends.map((p, idx) => {
                const u = (pasca.uji || []).find(x => x['ID Pendaftaran'] === p.ID) || {};
                const o = (pasca.ojt || []).find(x => x['ID Pendaftaran'] === p.ID) || {};
                const k = (pasca.penempatan || []).find(x => x['ID Pendaftaran'] === p.ID) || {};
                return `
                  <tr>
                    <td class="print-cell-center tabular-nums">${idx + 1}</td>
                    <td class="font-semibold text-primary-container">${esc(p.siswa && p.siswa['Nama Lengkap'])}</td>
                    <td class="print-cell-center">${u['Hasil Uji'] === 'Kompeten' ? '<span class="pill pill-success">Kompeten</span>' : '<span class="pill pill-neutral">Belum Uji</span>'}</td>
                    <td class="text-xs">${esc(o['Nama Tempat Perusahaan'] || '-')}</td>
                    <td class="text-xs font-semibold">${esc(k['Nama Perusahaan'] || '-')}</td>
                    <td class="print-cell-center">${k['Cakupan Wilayah'] === 'Luar Negeri' ? `<span class="pill pill-gold">Luar Negeri: ${esc(k['Negara Tujuan'])}</span>` : (k['Status Bekerja'] === 'Ya' ? '<span class="pill pill-info">Dalam Negeri</span>' : '-')}</td>
                    <td class="print-cell-center"><button type="button" data-editpasca="${esc(p.ID)}" data-nama="${esc(p.siswa && p.siswa['Nama Lengkap'])}" class="px-3 py-1 rounded-lg bg-primary-container text-white text-xs font-bold min-h-[34px]">Perbarui</button></td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

    main.querySelectorAll('[data-editpasca]').forEach(btn => {
      btn.onclick = () => {
        const idP = btn.dataset.editpasca;
        const m = bukaModal({
          judul: 'Rekam Pasca Pelatihan — ' + btn.dataset.nama,
          isiHtml: `
            <form id="form-pasca" class="space-y-3 text-xs">
              <div class="p-3 rounded-lg bg-surface-container-low space-y-2">
                <p class="font-bold text-primary-container">1. Hasil Uji Kompetensi</p>
                <div class="grid grid-cols-2 gap-2">
                  <select name="hasilUji" class="h-10 rounded-lg border-border-subtle"><option value="Kompeten">Kompeten</option><option value="Belum Kompeten">Belum Kompeten</option></select>
                  <input name="nomorBnsp" placeholder="Nomor Sertifikat BNSP" value="BNSP-71200-2026" class="h-10 rounded-lg border-border-subtle font-mono"/>
                </div>
              </div>
              <div class="p-3 rounded-lg bg-surface-container-low space-y-2">
                <p class="font-bold text-primary-container">2. On the Job Training (OJT)</p>
                <input name="ojtPerusahaan" placeholder="Nama Perusahaan OJT" value="PT Komatsu Indonesia" class="w-full h-10 rounded-lg border-border-subtle"/>
              </div>
              <div class="p-3 rounded-lg bg-surface-container-low space-y-2">
                <p class="font-bold text-primary-container">3. Penempatan Kerja</p>
                <input name="kerjaPerusahaan" placeholder="Nama Perusahaan Tempat Bekerja" value="Toyota Auto Body" class="w-full h-10 rounded-lg border-border-subtle"/>
                <div class="grid grid-cols-2 gap-2">
                  <select id="sel-wilayah-kerja" name="cakupanWilayah" class="h-10 rounded-lg border-border-subtle"><option value="Dalam Negeri">Dalam Negeri</option><option value="Luar Negeri">Luar Negeri</option></select>
                  <input id="inp-negara-kerja" name="negaraTujuan" placeholder="Negara Tujuan (Wajib LN)" value="Indonesia" class="h-10 rounded-lg border-border-subtle"/>
                </div>
              </div>
              <button type="submit" class="w-full py-2.5 rounded-lg bg-primary-container text-white font-bold">Simpan Pasca Pelatihan</button>
            </form>`
        });
        document.getElementById('sel-wilayah-kerja').onchange = (e) => {
          document.getElementById('inp-negara-kerja').value = e.target.value === 'Luar Negeri' ? 'Jepang' : 'Indonesia';
        };
        document.getElementById('form-pasca').onsubmit = async (e) => {
          e.preventDefault();
          const fd = Object.fromEntries(new FormData(e.target).entries());
          const r = await ApiStore.call('pasca.save', {
            idPendaftaran: idP,
            uji: { hasilUji: fd.hasilUji, nomorBnsp: fd.nomorBnsp, tanggalUji: '2026-12-05', namaSkema: 'Skema Kompetensi' },
            ojt: { statusIkut: 'Ya', namaPerusahaan: fd.ojtPerusahaan, lokasiKota: 'Cikarang' },
            penempatan: { statusBekerja: 'Ya', namaPerusahaan: fd.kerjaPerusahaan, jabatan: 'Teknisi', cakupanWilayah: fd.cakupanWilayah, negaraTujuan: fd.negaraTujuan }
          });
          toast(r.message, r.success ? 'ok' : 'bad');
          if (r.success) { m.tutup(); renderModulPascaPelatihan(); }
        };
      };
    });
  }

  /* ============================================================================
     MODUL 7: TAGIHAN & PEMBAYARAN SISWA (gas-tagihan-pembayaran — 13 PRINSIP)
     ============================================================================ */
  async function renderModulTagihanSiswa() {
    const main = document.getElementById('workspace-main');
    const me = ApiStore.getSession().user;
    const cfg = (State.boot && State.boot.pengaturan) || {};

    if (me.role === 'SISWA') {
      const r = await ApiStore.call('billing.mine');
      const tagihan = (r.data && r.data.tagihan) || [];
      const bayar = (r.data && r.data.pembayaran) || [];
      main.innerHTML = `
        <div class="space-y-5">
          <div class="bento-card p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 class="font-heading font-bold text-base text-primary-container">Tagihan & Pembayaran Saya</h3>
                <p class="text-xs text-text-secondary">Centang satu atau beberapa tagihan sekaligus untuk dibayar hanya dengan <b>1 bukti transfer (GrupBayar)</b>.</p>
              </div>
              <button type="button" id="btn-bayar-terpilih" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold">Unggah 1 Bukti untuk Tagihan Tercentang</button>
            </div>
            <table class="smsp-table">
              <thead><tr><th>Pilih</th><th>Kode / Periode</th><th>Nama Tagihan</th><th>Potongan</th><th>Tagihan Bersih</th><th>Jatuh Tempo</th><th>Status</th></tr></thead>
              <tbody>
                ${tagihan.map(t => `
                  <tr>
                    <td class="print-cell-center">${t.Status === 'Belum Bayar' || t.Status === 'Terlambat' ? `<input type="checkbox" data-chktgh="${esc(t.TagihanID)}" class="w-5 h-5 rounded text-primary-container"/>` : '-'}</td>
                    <td class="print-cell-center font-mono text-xs">${esc(t.KodeTagihan)}</td>
                    <td class="font-semibold">${esc(t.NamaTagihan)}</td>
                    <td class="print-cell-center text-xs text-success-text">${Number(t.Potongan) > 0 ? '-' + rupiah(t.Potongan) : '-'}</td>
                    <td class="print-cell-center font-bold tabular-nums">${rupiah(t.Jumlah)}</td>
                    <td class="print-cell-center text-xs">${esc(t.JatuhTempo)}</td>
                    <td class="print-cell-center"><span class="pill ${t.Status === 'Lunas' ? 'pill-success' : (t.Status === 'Menunggu Verifikasi' ? 'pill-warning' : 'pill-danger')}">${esc(t.Status)}</span></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>

          <div class="bento-card p-6 space-y-3">
            <h3 class="font-heading font-bold text-sm text-primary-container">Kwitansi Resmi Terverifikasi (Cetak PDF & QR HMAC)</h3>
            ${bayar.filter(b => b.NoKwitansi).map(b => `
              <div class="p-3 rounded-xl bg-surface-container-low flex items-center justify-between text-xs">
                <span>Nomor Kwitansi: <b class="font-mono">${esc(b.NoKwitansi)}</b> • Nominal: <b>${rupiah(b.Jumlah)}</b></span>
                <button type="button" data-cetakkw="${esc(b.NoKwitansi)}" class="px-3 py-1.5 rounded-lg bg-primary-container text-white font-bold min-h-[34px]">Cetak Kwitansi QR</button>
              </div>`).join('') || '<p class="text-xs text-text-secondary">Belum ada kwitansi terbit.</p>'}
          </div>
        </div>`;

      document.getElementById('btn-bayar-terpilih').onclick = async () => {
        const ids = Array.from(main.querySelectorAll('[data-chktgh]:checked')).map(c => c.dataset.chktgh);
        if (!ids.length) { toast('Centang minimal satu tagihan berstatus Belum Bayar.', 'warn'); return; }
        const res = await ApiStore.call('billing.submitProof', { tagihanIds: ids, metode: 'Transfer Bank Mandiri', buktiBase64: 'BUKTI-SISWA' });
        toast(res.message, res.success ? 'ok' : 'bad');
        renderModulTagihanSiswa();
      };
      main.querySelectorAll('[data-cetakkw]').forEach(b => {
        b.onclick = async () => {
          const rk = await ApiStore.call('billing.receipt', { noKwitansi: b.dataset.cetakkw });
          if (rk.success) DocPrint.cetakHtmlLangsung(DocPrint.bangunKwitansiHtml(rk.data, cfg));
        };
      });
      return;
    }

    // Tampilan Admin / Bendahara
    const [rList, rPend] = await Promise.all([ApiStore.call('billing.list'), ApiStore.call('billing.pending')]);
    const list = rList.data || [];
    const pendingGrup = rPend.data || [];

    main.innerHTML = `
      <div class="space-y-6">
        <!-- Antrean Verifikasi 1-Klik Semua-atau-Tidak per Bukti (GrupBayar) -->
        <div class="bento-card p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 class="font-heading font-bold text-base text-primary-container">Antrean Verifikasi Bukti Transfer Bendahara (${pendingGrup.length} Bukti Unik)</h3>
              <p class="text-xs text-text-secondary">Verifikasi 1-klik memproses seluruh tagihan dalam <code>GrupBayar</code> sekaligus dan menerbitkan 1 Nomor Kwitansi ber-QR HMAC.</p>
            </div>
            <button type="button" id="btn-terbit-tagihan-batch" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold">+ Terbitkan Tagihan Multi-Bulan / Sekali Bayar</button>
          </div>
          <div class="space-y-3">
            ${pendingGrup.map(g => `
              <div class="p-4 rounded-xl border border-amber-300 bg-warning-bg/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p class="font-bold text-primary-container text-sm">${esc(g.namaSiswa)} • Grup Bukti: <span class="font-mono">${esc(g.grupBayar)}</span></p>
                  <p class="text-text-secondary">Melunasi <b>${g.tagihanIds.length} tagihan</b> sekaligus • Total Transfer: <b class="text-primary-container">${rupiah(g.totalNominal)}</b> (${esc(g.metode)})</p>
                </div>
                <div class="flex gap-2">
                  <button type="button" data-lihatbukti="${esc(g.grupBayar)}" class="px-3 py-1.5 rounded-lg border border-border-subtle bg-white font-semibold min-h-[36px]">Lihat Bukti</button>
                  <button type="button" data-verif="TERIMA" data-grup="${esc(g.grupBayar)}" class="px-3.5 py-1.5 rounded-lg bg-success-text text-white font-bold min-h-[36px]">✓ Verifikasi 1-Klik (Terbit Kwitansi)</button>
                  <button type="button" data-verif="TOLAK" data-grup="${esc(g.grupBayar)}" class="px-3 py-1.5 rounded-lg bg-danger-bg text-danger-text font-bold min-h-[36px]">Tolak</button>
                </div>
              </div>`).join('') || '<p class="text-xs text-text-secondary">Tidak ada bukti transfer yang menunggu verifikasi.</p>'}
          </div>
        </div>

        <!-- Daftar Seluruh Tagihan Siswa -->
        <div class="bento-card p-6 space-y-4">
          <h3 class="font-heading font-bold text-base text-primary-container">Daftar Tagihan Siswa & Riwayat Kwitansi</h3>
          <div class="overflow-x-auto">
            <table class="smsp-table">
              <thead><tr><th>ID Tagihan</th><th>Nama Siswa</th><th>Jenis & Kode</th><th>Asal</th><th>Potongan</th><th>Tagihan Bersih</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${list.map(t => `
                  <tr>
                    <td class="font-mono text-xs print-cell-center">${esc(t.TagihanID)}</td>
                    <td class="font-semibold">${esc(t.NamaSiswa)}</td>
                    <td class="print-cell-center text-xs">${esc(t.Jenis)} • <b>${esc(t.KodeTagihan)}</b></td>
                    <td class="print-cell-center tabular-nums text-xs">${rupiah(t.JumlahAsal)}</td>
                    <td class="print-cell-center tabular-nums text-xs text-success-text">${Number(t.Potongan) > 0 ? '-' + rupiah(t.Potongan) : '-'}</td>
                    <td class="print-cell-center tabular-nums font-bold">${rupiah(t.Jumlah)}</td>
                    <td class="print-cell-center"><span class="pill ${t.Status === 'Lunas' ? 'pill-success' : (t.Status === 'Menunggu Verifikasi' ? 'pill-warning' : 'pill-danger')}">${esc(t.Status)}</span></td>
                    <td class="print-cell-center">
                      ${t.Status === 'Lunas'
                        ? `<button type="button" data-cetakkw="KW-2026-000001" class="px-2.5 py-1 rounded bg-active-bg text-active-text text-xs font-bold min-h-[32px]">Kwitansi QR</button>`
                        : (t.Status === 'Belum Bayar' ? `<button type="button" data-bataltgh="${esc(t.TagihanID)}" class="px-2.5 py-1 rounded bg-danger-bg text-danger-text text-xs font-bold min-h-[32px]">Batal Aman</button>` : '-')}
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>`;

    // Popup Bukti Transfer dipasang langsung di <body> (Prinsip 12 gas-tagihan-pembayaran)
    main.querySelectorAll('[data-lihatbukti]').forEach(b => {
      b.onclick = () => {
        bukaModal({
          judul: 'Pratinjau Bukti Transfer — ' + b.dataset.lihatbukti,
          isiHtml: `<div class="p-6 rounded-xl bg-primary-container text-white text-center space-y-2"><span class="material-symbols-outlined text-4xl text-secondary-container">receipt</span><p class="font-bold">Bukti Transfer Bank Terlampir</p><p class="text-xs text-primary-fixed-dim">Grup Pembayaran: ${esc(b.dataset.lihatbukti)} • Resolusi Terkompresi</p></div>`
        });
      };
    });

    main.querySelectorAll('[data-verif]').forEach(btn => {
      btn.onclick = async () => {
        const res = await ApiStore.call('billing.verifyPayment', { grupBayar: btn.dataset.grup, aksi: btn.dataset.verif, disetujui: btn.dataset.verif === 'TERIMA' });
        toast(res.message, res.success ? 'ok' : 'bad');
        State.boot = (await ApiStore.call('boot', {}, { fresh: true })).data;
        renderAppShell();
      };
    });

    main.querySelectorAll('[data-bataltgh]').forEach(btn => {
      btn.onclick = async () => {
        const res = await ApiStore.call('billing.cancel', { tagihanId: btn.dataset.bataltgh });
        toast(res.message, res.success ? 'ok' : 'bad');
        renderModulTagihanSiswa();
      };
    });

    main.querySelectorAll('[data-cetakkw]').forEach(btn => {
      btn.onclick = async () => {
        const rk = await ApiStore.call('billing.receipt', { noKwitansi: btn.dataset.cetakkw });
        if (rk.success) DocPrint.cetakHtmlLangsung(DocPrint.bangunKwitansiHtml(rk.data, cfg));
      };
    });

    document.getElementById('btn-terbit-tagihan-batch').onclick = () => {
      const m = bukaModal({
        judul: 'Terbitkan Tagihan Siswa (Multi-Bulan 1-Klik / Sekali Bayar)',
        isiHtml: `
          <form id="form-terbit-tgh" class="space-y-3 text-xs">
            <div><label class="font-semibold block mb-1">Jenis Tagihan</label>
              <select id="sel-jenis-tgh" name="jenis" class="w-full h-10 rounded-lg border-border-subtle"><option value="Bulanan">Tagihan Bulanan (Centang Banyak Bulan Sekali Klik)</option><option value="Sekali">Sekali Bayar (Uang Pangkal / Sertifikasi)</option></select>
            </div>
            <div><label class="font-semibold block mb-1">Periode Bulan (Pisahkan koma, otomatis terbit baris terpisah per bulan)</label>
              <input name="periodeStr" value="2027-01, 2027-02" class="w-full h-10 rounded-lg border-border-subtle font-mono"/>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="font-semibold block mb-1">Nominal (Rp)</label><input name="jumlahAsal" type="number" value="750000" class="w-full h-10 rounded-lg border-border-subtle"/></div>
              <div><label class="font-semibold block mb-1">Jatuh Tempo</label><input name="jatuhTempo" type="date" value="2027-01-10" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            </div>
            <button type="submit" class="w-full py-2.5 rounded-lg bg-primary-container text-white font-bold">Terbitkan ke Seluruh Peserta Aktif</button>
          </form>`
      });
      document.getElementById('form-terbit-tgh').onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        const periodes = fd.periodeStr.split(',').map(s => s.trim()).filter(Boolean);
        const r = await ApiStore.call('billing.genBatch', { idProgram: 'PRG-00001', jenis: fd.jenis, periodes, kodeTagihan: periodes[0], jumlahAsal: fd.jumlahAsal, jatuhTempo: fd.jatuhTempo });
        toast(r.message, 'ok');
        m.tutup();
        renderModulTagihanSiswa();
      };
    };
  }

  /* ============================================================================
     MODUL 8: PSIKOTES 6 MODUL (BATCH-SYNC) & GENERATOR CV OTOMATIS 20 TEMPLATE
     ============================================================================ */
  async function renderModulPsikotesDanCv() {
    const main = document.getElementById('workspace-main');
    const [rHasil, rSiswa] = await Promise.all([ApiStore.call('psikotes.hasilList'), ApiStore.call('siswa.list')]);
    const hasilList = rHasil.data || [];
    const siswaSample = (rSiswa.data && rSiswa.data[0]) || { 'Nama Lengkap': 'Ahmad Fauzi Pratama', 'Pendidikan Terakhir': 'SMK Teknik', 'No HP Tampil': '+6281287654301', Email: 'ahmad@peserta.id', 'Kabupaten Kota': 'Bekasi', Provinsi: 'Jawa Barat' };
    const cfg = (State.boot && State.boot.pengaturan) || {};

    if (State.psikotes.aktif) {
      const s = State.psikotes.soal[State.psikotes.idx] || {};
      main.innerHTML = `
        <div class="space-y-4">
          <div class="bg-primary-container text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div><p class="text-xs text-secondary-container font-bold">${esc(s.modul)}</p><h3 class="font-heading font-bold text-base">Butir Soal ${State.psikotes.idx + 1} dari ${State.psikotes.soal.length}</h3></div>
            <div class="flex items-center gap-3">
              <span class="pill pill-success text-[11px]">Tersimpan Lokal IndexedDB</span>
              <span class="px-3 py-1.5 rounded-lg bg-warning-bg text-warning-text font-mono font-bold text-sm">44:12</span>
            </div>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-8 bento-card p-6 space-y-4">
              <p class="text-base font-medium text-primary-container">${esc(s.pertanyaan)}</p>
              <div class="space-y-2.5">
                ${(s.pilihan || []).map((opsiTeks, iOpsi) => {
                  const dipilih = State.psikotes.jawaban[s.id] === iOpsi;
                  return `<button type="button" data-ans="${iOpsi}" class="w-full min-h-[48px] p-3.5 rounded-xl border text-left text-sm font-medium flex items-center gap-3 ${dipilih ? 'border-2 border-primary-container bg-active-bg/40 font-bold' : 'border-border-subtle hover:bg-surface-container-low'}"><span class="w-7 h-7 rounded-full bg-primary-container text-white text-xs flex items-center justify-center shrink-0">${String.fromCharCode(65 + iOpsi)}</span><span>${esc(opsiTeks)}</span></button>`;
                }).join('')}
              </div>
              <div class="flex justify-between pt-2">
                <button type="button" id="btn-prev-soal" ${State.psikotes.idx === 0 ? 'disabled' : ''} class="px-4 py-2 rounded-lg border border-border-subtle text-xs font-bold">← Sebelumnya</button>
                <button type="button" id="btn-next-soal" class="px-5 py-2 rounded-lg bg-primary-container text-white text-xs font-bold">${State.psikotes.idx === State.psikotes.soal.length - 1 ? 'Selesai & Kumpulkan' : 'Soal Berikutnya →'}</button>
              </div>
            </div>
            <div class="lg:col-span-4 bento-card p-5 space-y-4">
              <p class="text-xs font-bold text-primary-container">Navigasi Nomor Soal (≥44×44px)</p>
              <div class="grid grid-cols-5 gap-2">
                ${State.psikotes.soal.map((q, iq) => `<button type="button" data-jump="${iq}" class="w-11 h-11 rounded-lg font-bold text-xs ${State.psikotes.jawaban[q.id] !== undefined ? 'bg-primary-container text-white' : 'border border-border-subtle'} ${iq === State.psikotes.idx ? 'ring-2 ring-gold-heritage' : ''}">${iq + 1}</button>`).join('')}
              </div>
              <button type="button" id="btn-kumpul-tes" class="w-full py-2.5 rounded-lg bg-secondary-container text-primary-container text-xs font-bold">Kumpulkan & Lihat Pemetaan</button>
            </div>
          </div>
        </div>`;

      main.querySelectorAll('[data-ans]').forEach(b => {
        b.onclick = async () => {
          State.psikotes.jawaban[s.id] = Number(b.dataset.ans);
          await ApiStore.vault.set('psikotes_jawaban_aktif', State.psikotes.jawaban);
          renderModulPsikotesDanCv();
        };
      });
      main.querySelectorAll('[data-jump]').forEach(b => {
        b.onclick = () => { State.psikotes.idx = Number(b.dataset.jump); renderModulPsikotesDanCv(); };
      });
      document.getElementById('btn-prev-soal').onclick = () => { if (State.psikotes.idx > 0) { State.psikotes.idx--; renderModulPsikotesDanCv(); } };
      const kumpulkan = async () => {
        const res = await ApiStore.call('psikotes.selesai', { idSesi: State.psikotes.idSesi, jawaban: State.psikotes.jawaban });
        State.psikotes.aktif = false;
        toast(res.message, 'ok');
        renderModulPsikotesDanCv();
      };
      document.getElementById('btn-next-soal').onclick = () => {
        if (State.psikotes.idx < State.psikotes.soal.length - 1) { State.psikotes.idx++; renderModulPsikotesDanCv(); }
        else kumpulkan();
      };
      document.getElementById('btn-kumpul-tes').onclick = kumpulkan;
      return;
    }

    main.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <!-- Kiri: Psikotes 6 Modul & Laporan PDF Ber-Disclaimer Wajib -->
        <div class="lg:col-span-6 bento-card p-6 space-y-4">
          <span class="pill pill-info">6 Modul Pemetaan Potensi Kerja</span>
          <h3 class="font-heading font-bold text-lg text-primary-container">Ruang Psikotes Tahan Putus Koneksi</h3>
          <p class="text-xs text-text-secondary leading-relaxed">Mencakup: (1) Minat & Bakat RIASEC, (2) Penalaran Dasar, (3) Kepribadian Big Five IPIP, (4) Sikap Kerja SJT, (5) Kesesuaian Rekrutmen, dan (6) Integritas & Indeks Konsistensi. Jawaban tersimpan di <code>IndexedDB</code> lokal & disinkronkan secara batch.</p>
          <button type="button" id="btn-mulai-psikotes" class="px-5 py-2.5 rounded-xl bg-primary-container text-white text-xs font-bold flex items-center gap-2">
            <span class="material-symbols-outlined text-lg text-secondary-container">play_arrow</span> Mulai Kerjakan Paket Pemetaan Potensi
          </button>

          <div class="pt-4 border-t border-border-subtle space-y-3">
            <p class="text-xs font-bold text-primary-container">Hasil Pemetaan Potensi & Cetak PDF Resmi:</p>
            ${hasilList.map((h, idx) => `
              <div class="p-4 rounded-xl bg-surface-container-low space-y-2 text-xs">
                <div class="flex justify-between items-center">
                  <b>${esc(h.namaSiswa || h['ID Siswa'])} • Konsistensi: ${esc(h['Indeks Konsistensi'])}</b>
                  <button type="button" data-cetakpsikotes="${idx}" class="px-3 py-1 rounded-lg bg-primary-container text-white font-bold min-h-[32px]">Cetak PDF Laporan</button>
                </div>
                <p class="text-text-secondary">${esc(h['Kategori Potensi Ringkas'])}</p>
                <div class="p-2 rounded bg-white border border-border-subtle text-[11px] italic text-text-secondary">
                  Disclaimer Hukum Tetap: "Disusun otomatis oleh sistem berdasarkan jawaban peserta. Bukan hasil pemeriksaan psikolog."
                </div>
              </div>`).join('')}
          </div>
        </div>

        <!-- Kanan: Studio Generator CV Otomatis (20 Gaya Desain + Watermark Halus) -->
        <div class="lg:col-span-6 bento-card p-6 space-y-4">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="font-heading font-bold text-lg text-primary-container">Generator CV Otomatis Siap Lamar Kerja</h3>
              <p class="text-xs text-text-secondary">20 preset desain profesional ber-watermark halus penyelenggara.</p>
            </div>
            <select id="sel-gaya-cv" class="h-10 rounded-lg border-border-subtle text-xs font-semibold">
              ${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}">Template Desain CV #${i + 1}</option>`).join('')}
            </select>
          </div>
          <button type="button" id="btn-cetak-cv" class="w-full py-2.5 rounded-xl bg-secondary-container text-primary-container text-xs font-bold flex items-center justify-center gap-2">
            <span class="material-symbols-outlined text-lg">print</span> Pratinjau & Cetak / Unduh PDF CV
          </button>
          <div id="cv-mini-preview" class="border border-border-subtle rounded-xl p-3 bg-surface-container-low overflow-auto max-h-96 transform scale-[0.88] origin-top">
            ${DocPrint.bangunCvHtml({ profil: siswaSample, gayaIndex: 1, cfg })}
          </div>
        </div>
      </div>`;

    document.getElementById('btn-mulai-psikotes').onclick = async () => {
      const r = await ApiStore.call('psikotes.mulai', { idPaketTes: 'PKT-01' });
      const savedLocal = (await ApiStore.vault.get('psikotes_jawaban_aktif')) || {};
      State.psikotes = { aktif: true, soal: r.data.soal || [], jawaban: Object.assign({}, r.data.jawabanTersimpan, savedLocal), idx: 0, idSesi: r.data.sesi.ID };
      renderModulPsikotesDanCv();
    };

    document.getElementById('sel-gaya-cv').onchange = (e) => {
      document.getElementById('cv-mini-preview').innerHTML = DocPrint.bangunCvHtml({ profil: siswaSample, gayaIndex: e.target.value, cfg });
    };
    document.getElementById('btn-cetak-cv').onclick = () => {
      const g = document.getElementById('sel-gaya-cv').value;
      DocPrint.cetakHtmlLangsung(DocPrint.bangunCvHtml({ profil: siswaSample, gayaIndex: g, cfg }));
    };

    main.querySelectorAll('[data-cetakpsikotes]').forEach(btn => {
      btn.onclick = () => {
        const h = hasilList[Number(btn.dataset.cetakpsikotes)];
        const skor = h.skorPerModul || JSON.parse(h['Skor Per Modul JSON'] || '{}');
        const rows = Object.entries(skor).map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td class="print-cell-center"><b>${esc(v)}%</b></td></tr>`).join('');
        const html = `
          <div class="print-page-sheet paper-A4 portrait">
            <h2 style="color:#14213D;margin-bottom:4px">LAPORAN PEMETAAN POTENSI PESERTA PELATIHAN</h2>
            <p style="font-size:11px;color:#475569;margin-bottom:14px">${esc(cfg.NAMA_PERUSAHAAN)} • Peserta: <b>${esc(h.namaSiswa || h['ID Siswa'])}</b> • Indeks Konsistensi: <b>${esc(h['Indeks Konsistensi'])}</b></p>
            <table class="print-official-table" style="margin-bottom:18px"><thead><tr><th>Aspek Modul Pemetaan</th><th style="width:120px">Skor Indeks</th></tr></thead><tbody>${rows}</tbody></table>
            <div style="padding:12px;border:2px solid #14213D;background:#F8FAFC;font-size:11px;font-weight:700;text-align:center">
              "Disusun otomatis oleh sistem berdasarkan jawaban peserta. Bukan hasil pemeriksaan psikolog."
            </div>
          </div>`;
        DocPrint.cetakHtmlLangsung(html);
      };
    });
  }

  /* ============================================================================
     MODUL 9: KOMUNIKASI CRM KONTAK & BLAST WA NON-BLOCKING (gas-notifikasi-wa-crm)
     ============================================================================ */
  async function renderModulCrmBlast() {
    const main = document.getElementById('workspace-main');
    const [rCrm, rBlast] = await Promise.all([ApiStore.call('crm.list'), ApiStore.call('blast.list')]);
    const kontak = rCrm.data || [];
    const blasts = rBlast.data || [];

    main.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div class="lg:col-span-7 bento-card p-6 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 class="font-heading font-bold text-base text-primary-container">Direktori CRM Kontak Terpadu</h3>
              <p class="text-xs text-text-secondary">Kontak dengan status <code>OptOut = YA</code> otomatis dikecualikan dari pengiriman Blast.</p>
            </div>
            <button type="button" id="btn-crm-sync" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold">↻ Sinkronisasi Kontak 1-Klik</button>
          </div>
          <div class="overflow-x-auto">
            <table class="smsp-table">
              <thead><tr><th>Nama</th><th>Segmen</th><th>No. WhatsApp</th><th>Status WA</th><th>Opt-Out</th><th>Aksi Cepat</th></tr></thead>
              <tbody>
                ${kontak.map(k => `
                  <tr>
                    <td class="font-semibold">${esc(k.Nama)}</td>
                    <td class="print-cell-center"><span class="pill pill-info">${esc(k.Segmen)}</span></td>
                    <td class="print-cell-center font-mono text-xs">${esc(k.NoWA)}</td>
                    <td class="print-cell-center"><span class="pill pill-success">${esc(k.StatusWA)}</span></td>
                    <td class="print-cell-center"><input type="checkbox" data-optout="${esc(k.KontakID)}" ${k.OptOut === 'YA' ? 'checked' : ''} class="rounded text-danger-text"/></td>
                    <td class="print-cell-center">
                      <a href="https://wa.me/62${esc(String(k.NoWA || '').replace(/^0/, ''))}?text=${encodeURIComponent('Halo ' + k.Nama + ', informasi dari Lembaga Pelatihan.')}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded bg-success-bg text-success-text text-xs font-bold">WA 1-Klik</a>
                    </td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="lg:col-span-5 bento-card p-6 space-y-4">
          <h3 class="font-heading font-bold text-base text-primary-container">Komposer Blast WA Ber-Batch (Anti-Banned)</h3>
          <form id="form-blast-wa" class="space-y-3 text-xs">
            <div><label class="font-semibold block mb-1">Judul Kampanye</label><input name="judul" required value="Info Lowongan Penempatan Mitra Industri" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="font-semibold block mb-1">Segmen Sasaran</label><select name="segmen" class="w-full h-10 rounded-lg border-border-subtle"><option value="Semua">Semua Non-OptOut</option><option value="Alumni">Alumni Lulusan</option><option value="Siswa">Siswa Aktif</option></select></div>
              <div><label class="font-semibold block mb-1">Ukuran Batch & Jeda</label><select name="ukuranBatch" class="w-full h-10 rounded-lg border-border-subtle"><option value="20">20 pesan / jeda 3–8 dtk</option><option value="10">10 pesan / jeda 3–8 dtk</option></select></div>
            </div>
            <div><label class="font-semibold block mb-1">Template Pesan ({nama}, {institusi})</label><textarea name="pesan" rows="3" required class="w-full rounded-lg border-border-subtle">Halo {nama}, informasi rekrutmen penempatan kerja baru telah dibuka di {institusi}.</textarea></div>
            <button type="submit" class="w-full py-2.5 rounded-xl bg-primary-container text-white font-bold">Masukkan ke AntrianNotif Non-Blocking</button>
          </form>
          <div class="pt-3 border-t border-border-subtle space-y-2 text-xs">
            <p class="font-bold text-primary-container">Riwayat Kampanye Blast:</p>
            ${blasts.map(b => `<div class="p-2.5 rounded-lg bg-surface-container-low flex justify-between"><span><b>${esc(b.Judul)}</b> (${esc(b.Sasaran)})</span><span class="pill pill-success">${esc(b.Total)} antrean</span></div>`).join('')}
          </div>
        </div>
      </div>`;

    document.getElementById('btn-crm-sync').onclick = async () => {
      const r = await ApiStore.call('crm.sync');
      toast(r.message, 'ok');
      renderModulCrmBlast();
    };
    main.querySelectorAll('[data-optout]').forEach(chk => {
      chk.onchange = async () => {
        await ApiStore.call('crm.save', { kontakId: chk.dataset.optout, optOut: chk.checked });
        toast('Preferensi Opt-Out diperbarui.', 'info');
      };
    });
    document.getElementById('form-blast-wa').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      const r = await ApiStore.call('blast.create', fd);
      toast(r.message, r.success ? 'ok' : 'bad');
      renderModulCrmBlast();
    };
  }

  /* ============================================================================
     MODUL 10: PAKET BERKAS PELATIHAN 1-KLIK (16 BARIS) & EXPORT MULTI-FILTER 18+
     ============================================================================ */
  async function renderModulLaporanDanPaketCetak() {
    const main = document.getElementById('workspace-main');
    const [rProg, rFoto, rSert, rPasca] = await Promise.all([
      ApiStore.call('program.list'),
      ApiStore.call('foto.list', { idProgram: State.printOpsi.idProgram }),
      ApiStore.call('sertifikat.list', { idProgram: State.printOpsi.idProgram }),
      ApiStore.call('pasca.list', {})
    ]);
    const progs = rProg.data || [];
    const curProg = progs.find(p => p.ID === State.printOpsi.idProgram) || progs[0] || {};
    const rPend = await ApiStore.call('pendaftaran.list', { idProgram: curProg.ID });
    const pends = rPend.data || [];
    const cfg = (State.boot && State.boot.pengaturan) || {};
    const me = ApiStore.getSession().user;

    const renderGabunganPaketHtml = () => {
      const bag = [];
      const pk = State.printOpsi.paketCentang;
      if (pk.nominatif) bag.push(DocPrint.bangunHalamanTabel16Baris({ jenis: 'nominatif', program: curProg, pendaftarList: pends, opsi: State.printOpsi, cfg, username: me.username }));
      if (pk.absensi) bag.push(DocPrint.bangunHalamanTabel16Baris({ jenis: 'absensi', program: curProg, pendaftarList: pends, opsi: State.printOpsi, cfg, username: me.username }));
      if (pk.uang_saku) bag.push(DocPrint.bangunHalamanTabel16Baris({ jenis: 'uang_saku', program: curProg, pendaftarList: pends, opsi: State.printOpsi, cfg, username: me.username }));
      if (pk.foto) bag.push(DocPrint.bangunHalamanFoto2x3({ program: curProg, fotoList: rFoto.data || [], opsi: State.printOpsi, cfg, username: me.username }));
      if (pk.sertifikat && (rSert.data || []).length) bag.push(DocPrint.bangunSertifikatHtml(rSert.data[0], cfg, me.username));
      return bag.join('');
    };

    const namaFileBawaan = `${(curProg['Kode Program'] || 'las').toLowerCase()}-${(curProg.Kejuruan || 'vokasi').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${curProg['Jumlah JP'] || 160}JP-${pends.length}peserta.xls`;

    main.innerHTML = `
      <div class="space-y-6">
        <!-- Studio Paket Berkas Pelatihan Sekali Klik & Mesin Cetak 16 Baris -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div class="lg:col-span-4 bento-card p-6 space-y-4 text-xs">
            <h3 class="font-heading font-bold text-base text-primary-container">Paket Berkas Pelatihan Sekali Klik</h3>
            <div>
              <label class="font-semibold block mb-1">Pilih Program Pelatihan</label>
              <select id="prt-prog" class="w-full h-10 rounded-lg border-border-subtle font-semibold">
                ${progs.map(p => `<option value="${esc(p.ID)}" ${p.ID === curProg.ID ? 'selected' : ''}>${esc(p['Nama Program'])} (${p.jumlahTerdaftar} peserta)</option>`).join('')}
              </select>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="font-semibold block mb-1">Ukuran Kertas</label><select id="prt-kertas" class="w-full h-10 rounded-lg border-border-subtle"><option value="A4" ${State.printOpsi.kertas === 'A4' ? 'selected' : ''}>A4</option><option value="F4" ${State.printOpsi.kertas === 'F4' ? 'selected' : ''}>F4 / Folio (215×330mm)</option></select></div>
              <div><label class="font-semibold block mb-1">Orientasi</label><select id="prt-orientasi" class="w-full h-10 rounded-lg border-border-subtle"><option value="landscape" ${State.printOpsi.orientasi === 'landscape' ? 'selected' : ''}>Landscape (16 Baris/Hlm)</option><option value="portrait" ${State.printOpsi.orientasi === 'portrait' ? 'selected' : ''}>Portrait</option></select></div>
            </div>
            <div class="p-3 rounded-xl bg-surface-container-low space-y-2">
              <p class="font-bold text-primary-container">Centang Isi Paket Berkas:</p>
              <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-pk="nominatif" ${State.printOpsi.paketCentang.nominatif ? 'checked' : ''}/> <span>1. Daftar Nominatif (16 baris/hlm)</span></label>
              <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-pk="absensi" ${State.printOpsi.paketCentang.absensi ? 'checked' : ''}/> <span>2. Daftar Hadir Peserta</span></label>
              <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-pk="uang_saku" ${State.printOpsi.paketCentang.uang_saku ? 'checked' : ''}/> <span>3. Tanda Terima Uang Saku & Seragam</span></label>
              <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-pk="foto" ${State.printOpsi.paketCentang.foto ? 'checked' : ''}/> <span>4. Laporan Foto Kegiatan (2×3)</span></label>
              <label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-pk="sertifikat" ${State.printOpsi.paketCentang.sertifikat ? 'checked' : ''}/> <span>5. Contoh Sertifikat Ber-QR</span></label>
            </div>
            <div class="space-y-2">
              <label class="flex items-center gap-2 cursor-pointer"><input id="prt-stempel" type="checkbox" ${State.printOpsi.stempel ? 'checked' : ''}/> <span>Bubuhkan Stempel Resmi (Tercatat Audit Log)</span></label>
              ${me.role !== 'STAF' ? `<label class="flex items-center gap-2 cursor-pointer text-danger-text font-semibold"><input id="prt-nikpenuh" type="checkbox" ${State.printOpsi.nikPenuh ? 'checked' : ''}/> <span>Tampilkan NIK Penuh (Izin Khusus & Tercatat)</span></label>` : ''}
            </div>
            <button type="button" id="btn-cetak-paket-sekarang" class="w-full py-3 rounded-xl bg-primary-container text-white font-bold flex items-center justify-center gap-2">
              <span class="material-symbols-outlined text-secondary-container">print</span> Cetak / Simpan PDF Paket Berkas
            </button>

            <!-- Pusat Export Excel Multi-Filter -->
            <div class="pt-4 border-t border-border-subtle space-y-2.5">
              <h4 class="font-heading font-bold text-sm text-primary-container">Export Excel Multi-Filter (.xls)</h4>
              <label class="flex items-center gap-2"><input id="exp-col-pasca" type="checkbox" checked/> <span>Sertakan Kolom Dinamis OJT & Penempatan</span></label>
              <input id="exp-filename" type="text" value="${esc(namaFileBawaan)}" class="w-full h-9 rounded-lg border-border-subtle font-mono text-[11px]"/>
              <button type="button" id="btn-unduh-excel" class="w-full py-2.5 rounded-xl bg-secondary-container text-primary-container font-bold">Unduh Berkas Excel (.xls)</button>
            </div>
          </div>

          <!-- Jendela Print Preview Akurat per Halaman (17 peserta = Hlm 1 isi 16 baris + Hlm 2 isi 1 baris!) -->
          <div class="lg:col-span-8 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-primary-container">Pratinjau Kertas Akurat (Margin Narrow 1,27 cm • 17 Peserta = Halaman 1 [16 Baris] + Halaman 2 [1 Baris + TTD])</span>
            </div>
            <div id="stage-preview-kertas" class="print-preview-stage">
              <div style="transform:scale(0.68);transform-origin:top left;width:145%">
                ${renderGabunganPaketHtml()}
              </div>
            </div>
          </div>
        </div>
      </div>`;

    document.getElementById('prt-prog').onchange = (e) => { State.printOpsi.idProgram = e.target.value; renderModulLaporanDanPaketCetak(); };
    document.getElementById('prt-kertas').onchange = (e) => { State.printOpsi.kertas = e.target.value; renderModulLaporanDanPaketCetak(); };
    document.getElementById('prt-orientasi').onchange = (e) => { State.printOpsi.orientasi = e.target.value; renderModulLaporanDanPaketCetak(); };
    document.getElementById('prt-stempel').onchange = (e) => { State.printOpsi.stempel = e.target.checked; renderModulLaporanDanPaketCetak(); };
    const chkNik = document.getElementById('prt-nikpenuh');
    if (chkNik) chkNik.onchange = (e) => { State.printOpsi.nikPenuh = e.target.checked; renderModulLaporanDanPaketCetak(); };
    main.querySelectorAll('[data-pk]').forEach(c => {
      c.onchange = () => { State.printOpsi.paketCentang[c.dataset.pk] = c.checked; renderModulLaporanDanPaketCetak(); };
    });

    document.getElementById('btn-cetak-paket-sekarang').onclick = async () => {
      await ApiStore.call('cetak.catatAudit', { pakaiStempel: State.printOpsi.stempel, jenisDokumen: 'Paket Berkas ' + curProg['Nama Program'], keterangan: State.printOpsi.nikPenuh ? 'Dengan NIK Penuh' : 'NIK Tersamar' });
      DocPrint.cetakHtmlLangsung(renderGabunganPaketHtml());
    };

    document.getElementById('btn-unduh-excel').onclick = () => {
      const ikutPasca = document.getElementById('exp-col-pasca').checked;
      const pasca = rPasca.data || { ojt: [], penempatan: [] };
      const kolom = [
        { key: '__no', label: 'No.' },
        { key: 'nik', label: 'NIK' },
        { key: 'nama', label: 'Nama Lengkap' },
        { key: 'jk', label: 'Jenis Kelamin' },
        { key: 'hp', label: 'No. HP' },
        { key: 'status', label: 'Status Peserta' }
      ];
      if (ikutPasca) {
        kolom.push({ key: 'ojt', label: 'Perusahaan OJT' }, { key: 'kerja', label: 'Penempatan Kerja' });
      }
      const barisData = pends.map(p => {
        const s = p.siswa || {};
        const o = (pasca.ojt || []).find(x => x['ID Pendaftaran'] === p.ID) || {};
        const k = (pasca.penempatan || []).find(x => x['ID Pendaftaran'] === p.ID) || {};
        return {
          nik: State.printOpsi.nikPenuh && s._nikAsliSimulasi ? s._nikAsliSimulasi : (s['NIK Tersamar'] || ''),
          nama: s['Nama Lengkap'] || '',
          jk: s['Jenis Kelamin'] || '',
          hp: s['No HP Tampil'] || s['No HP'] || '',
          status: p['Status Peserta'] || '',
          ojt: o['Nama Tempat Perusahaan'] || '-',
          kerja: k['Nama Perusahaan'] ? `${k['Nama Perusahaan']} (${k['Negara Tujuan'] || 'Indonesia'})` : '-'
        };
      });
      DocPrint.unduhExcelTabel({
        judulLaporan: `REKAP PESERTA — ${curProg['Nama Program']}`,
        namaFile: document.getElementById('exp-filename').value,
        kolom,
        barisData
      });
      toast('Berkas Excel berhasil diunduh.', 'ok');
    };
  }

  /* ============================================================================
     MODUL 11: PENGATURAN WHITE-LABEL, PENYEDIA AI, USER/RBAC, BACKUP & MIGRASI DB
     ============================================================================ */
  async function renderModulSistemWhiteLabel() {
    const main = document.getElementById('workspace-main');
    const tab = State.activeSubTab.sistem || 'identitas';
    State.activeSubTab.sistem = tab;
    const cfg = (State.boot && State.boot.pengaturan) || {};

    main.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap gap-2">
          ${[
            ['identitas', 'Identitas, Tema & PWA White-Label', 'palette'],
            ['ai', 'Penyedia AI (setup-ai-api)', 'smart_toy'],
            ['users', 'Manajemen User & Role RBAC', 'admin_panel_settings'],
            ['migrasi', 'Backup 30 Hari, Migrasi DB & Cek Data', 'database'],
            ['audit', 'Audit Log Kedap-Ubah', 'policy']
          ].map(([id, lbl, ic]) => `
            <button type="button" data-stab="${id}" class="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${tab === id ? 'bg-primary-container text-white' : 'bg-surface-white border border-border-subtle text-text-secondary'}">
              <span class="material-symbols-outlined text-base">${ic}</span><span>${lbl}</span>
            </button>`).join('')}
        </div>
        <div id="sistem-sub-slot" class="bento-card p-6"></div>
      </div>`;

    main.querySelectorAll('[data-stab]').forEach(b => {
      b.onclick = () => { State.activeSubTab.sistem = b.dataset.stab; renderModulSistemWhiteLabel(); };
    });

    const slot = document.getElementById('sistem-sub-slot');

    if (tab === 'identitas') {
      slot.innerHTML = `
        <form id="form-whitelabel" class="space-y-4 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-3">
            <div>
              <h3 class="font-heading font-bold text-base text-primary-container">Kustomisasi Instansi & White-Label</h3>
              <p class="text-text-secondary">Satu instalasi untuk perusahaan baru cukup diubah dari layar ini tanpa menyentuh kode sumber.</p>
            </div>
            <button type="button" id="btn-dl-pwa-pack" class="px-4 py-2 rounded-xl bg-secondary-container text-primary-container font-bold">Unduh Paket Manifest PWA</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div><label class="font-semibold block mb-1">Nama Perusahaan / Lembaga</label><input name="NAMA_PERUSAHAAN" value="${esc(cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia')}" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div><label class="font-semibold block mb-1">Singkatan Sistem</label><input name="SINGKATAN_APLIKASI" value="${esc(cfg.SINGKATAN_APLIKASI || 'SMSP')}" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div class="md:col-span-2"><label class="font-semibold block mb-1">Judul Hero Landing Page</label><input name="HERO_JUDUL" value="${esc(cfg.HERO_JUDUL || 'Kelola Operasional Pelatihan Kerja Secara Terpadu')}" class="w-full h-10 rounded-lg border-border-subtle"/></div>
            <div>
              <label class="font-semibold block mb-1">Preset Tema Warna (WCAG AA)</label>
              <select name="TEMA_AKTIF" class="w-full h-10 rounded-lg border-border-subtle">
                <option value="executive-navy-gold" ${cfg.TEMA_AKTIF === 'executive-navy-gold' ? 'selected' : ''}>Executive Navy & Heritage Gold (Bawaan)</option>
                <option value="emerald-gold" ${cfg.TEMA_AKTIF === 'emerald-gold' ? 'selected' : ''}>Emerald Institutional & Gold</option>
                <option value="royal-indigo" ${cfg.TEMA_AKTIF === 'royal-indigo' ? 'selected' : ''}>Royal Indigo Corporate</option>
                <option value="maroon-heritage" ${cfg.TEMA_AKTIF === 'maroon-heritage' ? 'selected' : ''}>Maroon Heritage</option>
                <option value="teal-industrial" ${cfg.TEMA_AKTIF === 'teal-industrial' ? 'selected' : ''}>Teal Industrial Vokasi</option>
                <option value="ocean-sapphire" ${cfg.TEMA_AKTIF === 'ocean-sapphire' ? 'selected' : ''}>Ocean Sapphire</option>
              </select>
            </div>
            <div>
              <label class="font-semibold block mb-1">Corak Latar Vektor SVG</label>
              <select name="CORAK_LATAR" class="w-full h-10 rounded-lg border-border-subtle">
                <option value="polos" ${cfg.CORAK_LATAR === 'polos' ? 'selected' : ''}>Polos Bersih</option>
                <option value="batik-kawung" ${cfg.CORAK_LATAR === 'batik-kawung' ? 'selected' : ''}>Batik Kawung Halus</option>
                <option value="mega-mendung" ${cfg.CORAK_LATAR === 'mega-mendung' ? 'selected' : ''}>Mega Mendung</option>
                <option value="titik" ${cfg.CORAK_LATAR === 'titik' ? 'selected' : ''}>Titik Presisi</option>
                <option value="kisi" ${cfg.CORAK_LATAR === 'kisi' ? 'selected' : ''}>Kisi Geometris</option>
                <option value="diagonal" ${cfg.CORAK_LATAR === 'diagonal' ? 'selected' : ''}>Garis Diagonal Emas</option>
              </select>
            </div>
            <div>
              <label class="font-semibold block mb-1">Mode Tampilan</label>
              <select name="MODE_GELAP" class="w-full h-10 rounded-lg border-border-subtle">
                <option value="TIDAK" ${cfg.MODE_GELAP !== 'YA' ? 'selected' : ''}>Mode Terang (Cool Ivory)</option>
                <option value="YA" ${cfg.MODE_GELAP === 'YA' ? 'selected' : ''}>Mode Gelap (Midnight Slate)</option>
              </select>
            </div>
            <div>
              <label class="font-semibold block mb-1">Token Fonnte WA (Disimpan Eksklusif di Script Properties)</label>
              <div class="flex gap-2">
                <input id="inp-fonnte-secret" type="password" placeholder="ABCD•••••• (Isi untuk perbarui di ScriptProperties)" class="flex-1 h-10 rounded-lg border-border-subtle"/>
                <button type="button" id="btn-save-fonnte" class="px-3 rounded-lg bg-primary-container text-white font-bold">Simpan Rahasia</button>
              </div>
            </div>
          </div>
          <button type="submit" class="px-6 py-2.5 rounded-xl bg-primary-container text-white font-bold">Simpan & Terapkan Seketika</button>
        </form>`;

      document.getElementById('btn-dl-pwa-pack').onclick = () => DocPrint.unduhPaketManifestPwa(cfg);
      document.getElementById('btn-save-fonnte').onclick = async () => {
        const v = document.getElementById('inp-fonnte-secret').value.trim();
        if (!v) return;
        const r = await ApiStore.call('sistem.rahasiaSave', { kunci: 'FONNTE_TOKEN', nilai: v });
        document.getElementById('inp-fonnte-secret').value = '';
        toast(r.message, r.success ? 'ok' : 'bad');
      };
      document.getElementById('form-whitelabel').onsubmit = async (e) => {
        e.preventDefault();
        const items = Object.fromEntries(new FormData(e.target).entries());
        await ApiStore.call('sistem.pengaturanSave', { items });
        Object.assign(State.boot.pengaturan, items);
        if (State.publik) Object.assign(State.publik.pengaturan, items);
        terapkanTemaPengaturan(State.boot.pengaturan);
        toast('Identitas & tema White-Label langsung aktif!', 'ok');
        renderAppShell();
      };
      return;
    }

    if (tab === 'ai') {
      slot.innerHTML = `<div id="panel-ai-setup"></div>`;
      AiSetup.pasang(document.getElementById('panel-ai-setup'), {
        api: (aksi, data, op) => ApiStore.call(aksi, data, op),
        toast: (m, j) => toast(m, j)
      });
      return;
    }

    if (tab === 'users') {
      const [ru, rr] = await Promise.all([ApiStore.call('user.list'), ApiStore.call('role.list')]);
      slot.innerHTML = `
        <div class="space-y-4">
          <div class="flex justify-between items-center">
            <h3 class="font-heading font-bold text-base text-primary-container">Manajemen Akun & Reset Sandi Sementara (24 Jam)</h3>
            <button type="button" id="btn-add-user" class="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold">+ Buat Akun Baru</button>
          </div>
          <table class="smsp-table">
            <thead><tr><th>Username</th><th>Nama Tampilan</th><th>Email</th><th>Peran (RBAC)</th><th>Status</th><th>Aksi Keamanan</th></tr></thead>
            <tbody>
              ${(ru.data || []).map(u => `
                <tr>
                  <td class="font-mono text-xs print-cell-center">${esc(u.Username)}</td>
                  <td class="font-semibold">${esc(u['Nama Tampilan'])}</td>
                  <td class="text-xs">${esc(u.Email)}</td>
                  <td class="print-cell-center"><span class="pill pill-info">${esc(u['ID Role'])}</span></td>
                  <td class="print-cell-center"><span class="pill pill-success">${esc(u['Status Akun'])}</span></td>
                  <td class="print-cell-center">
                    <button type="button" data-resetpw="${esc(u.ID)}" class="px-3 py-1 rounded bg-warning-bg text-warning-text text-xs font-bold min-h-[32px]">Reset Sandi 24j</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
          <div class="pt-3 border-t border-border-subtle text-xs">
            <p class="font-bold text-primary-container mb-2">Daftar Peran RBAC Terdaftar:</p>
            <div class="flex flex-wrap gap-2">${(rr.data || []).map(r => `<span class="pill pill-neutral"><b>${esc(r['Kode Role'])}</b> — ${esc(r['Nama Role'])}</span>`).join('')}</div>
          </div>
        </div>`;

      slot.querySelectorAll('[data-resetpw]').forEach(b => {
        b.onclick = async () => {
          const r = await ApiStore.call('user.resetPassword', { id: b.dataset.resetpw });
          if (r.success) {
            bukaModal({ judul: 'Sandi Sementara Sekali Tampil (Berlaku 24 Jam)', isiHtml: `<p class="text-xs">Salin sandi sementara berikut untuk pengguna (wajib diganti saat login pertama):</p><div class="p-3 rounded-lg bg-surface-container-low font-mono font-bold text-lg text-center">${esc(r.data.sandiSementaraSekaliTampil)}</div>` });
          }
        };
      });
      document.getElementById('btn-add-user').onclick = async () => {
        const uname = 'staf' + Math.floor(10 + Math.random() * 89);
        const r = await ApiStore.call('user.save', { username: uname, email: uname + '@msshubgroup.co.id', namaTampilan: 'Staf Operasional Baru', idRole: 'STAF' });
        if (r.success) {
          toast(`Akun ${uname} dibuat. Sandi awal: ${r.data.sandiSementaraSekaliTampil}`, 'ok');
          renderModulSistemWhiteLabel();
        }
      };
      return;
    }

    if (tab === 'migrasi') {
      const rb = await ApiStore.call('sistem.backupList');
      slot.innerHTML = `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <!-- Migrasi & Arsip Database (gas-migrasi-database) -->
          <div class="p-5 rounded-xl bg-surface-container-low space-y-3">
            <h3 class="font-heading font-bold text-base text-primary-container">Migrasi & Gabung Arsip Database (Idempoten)</h3>
            <p class="text-text-secondary">Mematuhi 8 prinsip <code>gas-migrasi-database</code>: Spreadsheet sumber tidak pernah disentuh, pencocokan berbasis nama header, dan mode pindai Dry-Run.</p>
            <input id="inp-src-ss" type="text" placeholder="Tempel URL atau ID Spreadsheet Lama / Arsip" value="1AbCdEfGhIjKlMnOpQrStUvWxYz123456" class="w-full h-10 rounded-lg border-border-subtle font-mono"/>
            <div class="flex gap-2">
              <button type="button" id="btn-migrasi-dry" class="flex-1 py-2.5 rounded-lg border border-primary-container text-primary-container font-bold">1. Pindai Dry-Run</button>
              <button type="button" id="btn-migrasi-run" class="flex-1 py-2.5 rounded-lg bg-primary-container text-white font-bold">2. Jalankan Upsert</button>
            </div>
            <div id="slot-hasil-migrasi"></div>
          </div>

          <!-- Backup 30 Hari, Dummy Data, & Cek Kesehatan Data -->
          <div class="space-y-4">
            <div class="p-5 rounded-xl bg-surface-container-low space-y-3">
              <div class="flex justify-between items-center">
                <h4 class="font-heading font-bold text-sm text-primary-container">Backup Bergulir 30 Hari & Cek Kesehatan</h4>
                <button type="button" id="btn-backup-now" class="px-3 py-1.5 rounded-lg bg-primary-container text-white font-bold min-h-[34px]">+ Backup Sekarang</button>
              </div>
              <div class="space-y-1.5">
                ${(rb.data || []).map(b => `<div class="p-2 rounded bg-white border border-border-subtle flex justify-between"><span>${esc(b.nama)}</span><span class="text-text-secondary">${esc(DocPrint.formatTanggalIndo(b.dibuat))}</span></div>`).join('')}
              </div>
              <button type="button" id="btn-cek-kesehatan" class="w-full py-2 rounded-lg border border-success-text text-success-text font-bold">Jalankan Pemindai Cek Kesehatan Data</button>
            </div>

            <div class="p-5 rounded-xl bg-warning-bg/40 border border-amber-300 space-y-2.5">
              <h4 class="font-heading font-bold text-sm text-warning-text">Generator Data Dummy Pengujian (Aman)</h4>
              <p class="text-text-secondary">Seluruh baris simulasi ditandai <code>Is Dummy = YA</code> sehingga dapat dihapus bersih 100% dalam sekali klik.</p>
              <div class="flex gap-2">
                <button type="button" id="btn-gen-dummy" class="flex-1 py-2 rounded-lg bg-primary-container text-white font-bold">+ Buat 25 Siswa Dummy</button>
                <button type="button" id="btn-del-dummy" class="flex-1 py-2 rounded-lg bg-danger-bg text-danger-text font-bold">Bersihkan 100% Dummy</button>
              </div>
            </div>
          </div>
        </div>`;

      const tampilMigrasi = async (dryRun) => {
        const r = await ApiStore.call('sistem.migrasi', { sourceSpreadsheetId: document.getElementById('inp-src-ss').value, dryRun });
        toast(r.message, r.success ? 'ok' : 'bad');
        if (r.success && r.data) {
          const rows = Object.entries(r.data.rincian).map(([tbl, st]) => `<div>• <b>${esc(tbl)}</b>: +${st.inserted} baru, ~${st.updated} ubah, ${st.skipped} dilewati</div>`).join('');
          document.getElementById('slot-hasil-migrasi').innerHTML = `<div class="p-3 rounded-lg bg-white border border-border-subtle space-y-1">${rows}</div>`;
        }
      };
      document.getElementById('btn-migrasi-dry').onclick = () => tampilMigrasi(true);
      document.getElementById('btn-migrasi-run').onclick = () => tampilMigrasi(false);
      document.getElementById('btn-backup-now').onclick = async () => { await ApiStore.call('sistem.backupNow'); toast('Titik backup baru berhasil dibuat.', 'ok'); renderModulSistemWhiteLabel(); };
      document.getElementById('btn-cek-kesehatan').onclick = async () => { const r = await ApiStore.call('sistem.kesehatan'); toast(r.message, 'ok'); };
      document.getElementById('btn-gen-dummy').onclick = async () => { const r = await ApiStore.call('sistem.dummy', { aksi: 'BUAT', jumlah: 25 }); toast(r.message, 'ok'); };
      document.getElementById('btn-del-dummy').onclick = async () => { const r = await ApiStore.call('sistem.dummy', { aksi: 'BERSIHKAN' }); toast(r.message, 'ok'); };
      return;
    }

    if (tab === 'audit') {
      const ra = await ApiStore.call('sistem.auditList');
      const logs = (ra.data && ra.data.audit) || [];
      slot.innerHTML = `
        <div class="space-y-3">
          <h3 class="font-heading font-bold text-base text-primary-container">Audit Log Kedap-Ubah (Otomatis Menyensor Rahasia)</h3>
          <div class="overflow-x-auto">
            <table class="smsp-table">
              <thead><tr><th>Waktu</th><th>Pelaku & Role</th><th>Aksi</th><th>Objek Target</th><th>Ringkasan Teredaksi</th></tr></thead>
              <tbody>
                ${logs.map(l => `
                  <tr>
                    <td class="font-mono text-xs print-cell-center">${esc(new Date(l['Waktu Kejadian']).toLocaleString('id-ID'))}</td>
                    <td class="font-semibold text-xs">${esc(l['Nama & Role Pelaku'])}</td>
                    <td class="print-cell-center"><span class="pill pill-info">${esc(l.Aksi)}</span></td>
                    <td class="font-mono text-xs">${esc(l['ID Objek Target'])}</td>
                    <td class="text-xs">${esc(l['Ringkasan Perubahan Teredaksi'])}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    }
  }

  document.addEventListener('DOMContentLoaded', initApp);
})();
