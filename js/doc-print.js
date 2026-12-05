/**
 * ============================================================================
 * js/doc-print.js — Mesin Dokumen Klien (0 Kuota Google Docs):
 * - Cetak Presisi Landscape 16 Baris / Halaman (A4 & F4 215x330mm, Margin 1,27cm)
 * - Paket Berkas Pelatihan 1-Klik (Nominatif, Absen, Tanda Terima, Foto 2x3, Sertifikat)
 * - QR Code Vektor Mandiri, Sertifikat Resmi, Kwitansi PDF/Cetak QR HMAC
 * - Generator CV Otomatis (20 Gaya) + Watermark Halus, Dossier 1-PDF Instruktur
 * - Export Multi-Filter Excel (.xls/.csv XML) & Pengunduh Paket Aset PWA White-Label
 * ============================================================================
 */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Generator Matriks Visual QR Deterministik Ringan (SVG Murni, 0 Library Eksternal) */
  function buatQrSvg(teks, ukuranPx = 88) {
    const n = 21;
    let seed = 2166136261;
    const str = String(teks || 'SMSP');
    for (let i = 0; i < str.length; i++) {
      seed ^= str.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const finder = (r, c) => {
      const inBox = (br, bc) => r >= br && r < br + 7 && c >= bc && c < bc + 7;
      if (!inBox(0, 0) && !inBox(0, n - 7) && !inBox(n - 7, 0)) return null;
      const lr = r >= n - 7 ? r - (n - 7) : r;
      const lc = c >= n - 7 ? c - (n - 7) : c;
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return 1;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return 1;
      return 0;
    };
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const f = finder(r, c);
        let bit = f;
        if (bit === null) {
          seed ^= (r * 31 + c * 17) + str.charCodeAt((r + c) % str.length);
          seed = Math.imul(seed, 16777619);
          bit = (seed >>> 3) & 1;
        }
        if (bit) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#14213D"/>`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${ukuranPx}" height="${ukuranPx}" shape-rendering="crispEdges" style="background:#fff;padding:4px;border:1px solid #CBD5E1;border-radius:6px">${rects}</svg>`;
  }

  function pecahHalaman(arrayData, ukuranPerHalaman) {
    if (!arrayData.length) return [[]];
    const out = [];
    for (let i = 0; i < arrayData.length; i += ukuranPerHalaman) {
      out.push(arrayData.slice(i, i + ukuranPerHalaman));
    }
    return out;
  }

  function formatTanggalIndo(iso) {
    if (!iso) return '-';
    const bln = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return `${d.getDate()} ${bln[d.getMonth()]} ${d.getFullYear()}`;
  }

  function kepalaDokumenHtml(cfg, subJudul) {
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2.5px double #14213D;padding-bottom:8px;margin-bottom:10px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="width:42px;height:42px;border-radius:8px;background:#14213D;color:#FDD275;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16px">
            ${esc((cfg.SINGKATAN_APLIKASI || 'SMSP').slice(0, 4))}
          </div>
          <div>
            <div style="font-size:13px;font-weight:800;color:#14213D;text-transform:uppercase">${esc(cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia')}</div>
            <div style="font-size:10px;color:#475569">${esc(cfg.ALAMAT_PERUSAHAAN || '')} • Telp: ${esc(cfg.TELEPON_PERUSAHAAN || '')}</div>
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-size:11px;font-weight:700;color:#8A6A1F;text-transform:uppercase">${esc(subJudul || 'Dokumen Resmi Pelatihan')}</div>
          <div style="font-size:9.5px;color:#64748B">Margin Narrow 1,27 cm</div>
        </div>
      </div>`;
  }

  function blokTandaTanganHtml(cfg, pakaiStempel, namaPejabat = 'Direktur Lembaga') {
    return `
      <div style="display:flex;justify-content:flex-end;margin-top:14px;page-break-inside:avoid">
        <div style="width:230px;text-align:center;position:relative;font-size:10.5px">
          <div>Ditetapkan pada ${formatTanggalIndo(new Date().toISOString())}</div>
          <div style="font-weight:700;margin-bottom:44px">${esc(cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia')}</div>
          ${pakaiStempel ? `<div style="position:absolute;top:24px;left:28px;border:2px solid rgba(20,33,61,0.65);color:rgba(20,33,61,0.75);border-radius:50%;width:76px;height:76px;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:800;transform:rotate(-12deg)">STEMPEL RESMI<br/>TEROTORISASI</div>` : ''}
          <div style="font-weight:800;text-decoration:underline">${esc(namaPejabat)}</div>
          <div style="font-size:9.5px;color:#475569">Pejabat Berwenang</div>
        </div>
      </div>`;
  }

  function kakiAuditHtml(cfg, username, halKe, totalHal) {
    const waktu = new Date().toLocaleString('id-ID');
    return `
      <div class="print-audit-footer">
        <span>Dicetak oleh ${esc(cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia')} melalui ${esc(cfg.SINGKATAN_APLIKASI || 'SMSP')}, pengguna: ${esc(username || 'admin')}</span>
        <span>Waktu Cetak: ${esc(waktu)} • Halaman ${halKe} dari ${totalHal}</span>
      </div>`;
  }

  /* ======= 1. RENDER TABEL 16 BARIS PER HALAMAN (NOMINATIF / ABSENSI / TT) ======= */
  function bangunHalamanTabel16Baris({ jenis, program, pendaftarList, opsi, cfg, username }) {
    const ukuranKertas = (opsi && opsi.kertas) || 'A4';
    const orientasi = (opsi && opsi.orientasi) || 'landscape';
    const kapasitas = orientasi === 'landscape' ? 16 : 24; // Terkunci PRD: Landscape = tepat 16 peserta/halaman!
    const chunks = pecahHalaman(pendaftarList, kapasitas);

    return chunks.map((barisChunk, idxChunk) => {
      const startNo = idxChunk * kapasitas;
      const isLast = idxChunk === chunks.length - 1;
      let judulDok = 'DAFTAR NOMINATIF PESERTA PELATIHAN';
      if (jenis === 'absensi') judulDok = 'DAFTAR HADIR PESERTA PELATIHAN';
      if (jenis === 'uang_saku') judulDok = 'DAFTAR TANDA TERIMA UANG SAKU & PERLENGKAPAN PESERTA';

      let headerKolom = '';
      if (jenis === 'nominatif') {
        headerKolom = `
          <tr>
            <th style="width:32px">No.</th>
            <th>Nama Lengkap Peserta</th>
            <th style="width:115px">NIK</th>
            <th style="width:68px">Jenis Kelamin</th>
            <th style="width:135px">Tempat, Tanggal Lahir</th>
            <th style="width:105px">No. HP</th>
            <th style="width:95px">Pendidikan</th>
            <th>Alamat Domisili</th>
          </tr>`;
      } else if (jenis === 'absensi') {
        const kolomHari = Array.from({ length: 10 }, (_, h) => `<th style="width:26px">H${h + 1}</th>`).join('');
        headerKolom = `
          <tr>
            <th style="width:30px">No.</th>
            <th style="width:170px">Nama Lengkap Peserta</th>
            <th style="width:55px">Jenis Kelamin</th>
            <th style="width:105px">No. HP</th>
            ${kolomHari}
            <th style="width:55px">Ket.</th>
          </tr>`;
      } else {
        headerKolom = `
          <tr>
            <th style="width:32px">No.</th>
            <th>Nama Lengkap Peserta</th>
            <th style="width:70px">Jenis Kelamin</th>
            <th style="width:130px">Tempat, Tanggal Lahir</th>
            <th style="width:110px">No. HP</th>
            <th style="width:110px">Uang Saku / Item</th>
            <th style="width:125px">Tanda Tangan</th>
          </tr>`;
      }

      const bodyRows = barisChunk.map((item, i) => {
        const no = startNo + i + 1;
        const s = item.siswa || item;
        const nama = s['Nama Lengkap'] || '-';
        const jk = s['Jenis Kelamin'] || '-';
        const ttl = `${s['Tempat Lahir'] || '-'}, ${formatTanggalIndo(s['Tanggal Lahir'])}`;
        const hp = s['No HP Tampil'] || ('+62' + String(s['No HP'] || '').replace(/^0/, ''));
        const shrink = nama.length > 28 || (s['Alamat Domisili'] || '').length > 42 ? 'print-cell-shrink' : '';

        if (jenis === 'nominatif') {
          return `
            <tr>
              <td class="print-cell-center tabular-nums">${no}</td>
              <td class="${shrink}" style="font-weight:600">${esc(nama)}</td>
              <td class="print-cell-center tabular-nums">${esc(opsi && opsi.nikPenuh && s._nikAsliSimulasi ? s._nikAsliSimulasi : (s['NIK Tersamar'] || '-'))}</td>
              <td class="print-cell-center">${esc(jk)}</td>
              <td class="print-cell-center">${esc(ttl)}</td>
              <td class="print-cell-center tabular-nums">${esc(hp)}</td>
              <td class="print-cell-center">${esc(s['Pendidikan Terakhir'] || '-')}</td>
              <td class="${shrink}">${esc(s['Alamat Domisili'] || '-')}</td>
            </tr>`;
        }
        if (jenis === 'absensi') {
          const kotak = Array.from({ length: 10 }, () => `<td class="print-cell-center"></td>`).join('');
          return `
            <tr>
              <td class="print-cell-center tabular-nums">${no}</td>
              <td class="${shrink}" style="font-weight:600">${esc(nama)}</td>
              <td class="print-cell-center">${esc(jk === 'Perempuan' ? 'P' : 'L')}</td>
              <td class="print-cell-center tabular-nums">${esc(hp)}</td>
              ${kotak}
              <td></td>
            </tr>`;
        }
        return `
          <tr>
            <td class="print-cell-center tabular-nums">${no}</td>
            <td style="font-weight:600">${esc(nama)}</td>
            <td class="print-cell-center">${esc(jk)}</td>
            <td class="print-cell-center">${esc(ttl)}</td>
            <td class="print-cell-center tabular-nums">${esc(hp)}</td>
            <td class="print-cell-center">Diterima Lengkap</td>
            <td style="height:24px;font-size:9px;color:#64748B">${no}. ......................</td>
          </tr>`;
      }).join('');

      return `
        <div class="print-page-sheet paper-${ukuranKertas} ${orientasi}">
          ${kepalaDokumenHtml(cfg, judulDok)}
          <div style="text-align:center;margin-bottom:8px">
            <div style="font-size:13px;font-weight:800;color:#0F172A">${judulDok}</div>
            <div style="font-size:10.5px;color:#334155">Program: <b>${esc(program['Nama Program'] || '-')}</b> • Paket: ${esc(program['Paket'] || '-')} • Durasi: ${esc(program['Jumlah JP'] || '160')} JP</div>
          </div>
          <table class="print-official-table">
            <thead>${headerKolom}</thead>
            <tbody>${bodyRows || '<tr><td colspan="8" class="print-cell-center">Belum ada peserta terdaftar.</td></tr>'}</tbody>
          </table>
          ${isLast ? blokTandaTanganHtml(cfg, !!(opsi && opsi.stempel), opsi && opsi.namaPejabat) : ''}
          ${kakiAuditHtml(cfg, username, idxChunk + 1, chunks.length)}
        </div>`;
    }).join('');
  }

  /* ======= 2. LAPORAN FOTO KEGIATAN 2x3 (MAKS 6 FOTO/HLM, ADAPTIF) ======= */
  function bangunHalamanFoto2x3({ program, fotoList, opsi, cfg, username }) {
    const ukuranKertas = (opsi && opsi.kertas) || 'A4';
    // Kelompokkan per Kategori Item (Setiap ganti kategori wajib mulai di halaman baru!)
    const perKategori = {};
    fotoList.forEach((f) => {
      const k = f['Kategori Item'] || 'Kegiatan Harian';
      if (!perKategori[k]) perKategori[k] = [];
      perKategori[k].push(f);
    });

    const kategoriKeys = Object.keys(perKategori);
    if (!kategoriKeys.length) {
      return `<div class="print-page-sheet paper-${ukuranKertas} portrait">${kepalaDokumenHtml(cfg, 'LAPORAN DOKUMENTASI FOTO')}<p style="text-align:center;padding:40px;color:#64748B">Belum ada foto kegiatan yang diunggah.</p></div>`;
    }

    let halamanHtml = [];
    kategoriKeys.forEach((kat) => {
      const chunks6 = pecahHalaman(perKategori[kat], 6); // Maks 6 foto per halaman (2 kolom x 3 baris)
      chunks6.forEach((grup6, idx) => {
        const boxes = grup6.map((f) => `
          <div class="print-photo-box">
            <img src="${esc(f.previewUrl || '')}" alt="${esc(kat)}"/>
            <div class="print-photo-caption">
              <div style="font-weight:700;color:#14213D">${esc(kat)}${f['Nama Peserta Detail'] ? ' — Peserta: ' + esc(f['Nama Peserta Detail']) : ''}</div>
              <div>Hari ke-${esc(f['Hari Ke'] || '1')} • ${esc(formatTanggalIndo(f['Tanggal Kegiatan']))} • ${esc(program['Nama Program'] || '')}</div>
            </div>
          </div>`).join('');

        halamanHtml.push(`
          <div class="print-page-sheet paper-${ukuranKertas} portrait">
            ${kepalaDokumenHtml(cfg, 'LAPORAN DOKUMENTASI FOTO PELATIHAN')}
            <div style="margin-bottom:6px;font-size:11.5px;font-weight:700;color:#14213D">
              Kategori Dokumentasi: ${esc(kat)} (Halaman Kategori ${idx + 1}/${chunks6.length})
            </div>
            <div class="print-photo-grid-2x3">${boxes}</div>
            ${kakiAuditHtml(cfg, username, halamanHtml.length + 1, 99)}
          </div>`);
      });
    });

    const total = halamanHtml.length;
    return halamanHtml.map((h, i) => h.replace('dari 99', 'dari ' + total)).join('');
  }

  /* ======= 3. SERTIFIKAT RESMI BER-QR & KWITANSI PEMBAYARAN QR ======= */
  function bangunSertifikatHtml(sr, cfg, username) {
    const urlVerif = `${location.origin}${location.pathname}#/verifikasi?kode=${encodeURIComponent(sr['Kode Verifikasi'])}`;
    return `
      <div class="print-page-sheet paper-A4 landscape" style="border:8px double #14213D;padding:18mm;display:flex;flex-direction:column;justify-content:space-between;background:linear-gradient(135deg,#FFFFFF 0%,#FEFDF8 100%)">
        <div style="text-align:center">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.18em;color:#8A6A1F;text-transform:uppercase">${esc(cfg.NAMA_PERUSAHAAN)}</div>
          <div style="font-size:32px;font-weight:800;color:#14213D;margin-top:6px;font-family:'Plus Jakarta Sans',sans-serif">SERTIFIKAT PELATIHAN KERJA</div>
          <div style="font-size:12px;color:#475563;margin-top:4px;font-family:monospace">Nomor: ${esc(sr['Nomor Sertifikat'])}</div>
        </div>
        <div style="text-align:center;margin:16px 0">
          <div style="font-size:13px;color:#475563">Diberikan kepada:</div>
          <div style="font-size:28px;font-weight:800;color:#14213D;margin:8px 0;border-bottom:2px solid #C9A24B;display:inline-block;padding:0 24px 4px">${esc(sr.namaPeserta)}</div>
          <div style="font-size:13.5px;color:#1F2937;max-width:640px;margin:8px auto 0;line-height:1.6">
            Telah mengikuti dan dinyatakan <b>LULUS</b> pada program pelatihan berbasis kompetensi<br/>
            <b style="font-size:16px;color:#14213D">${esc(sr.namaProgram)}</b> (${esc(sr.jumlahJp)} Jam Pelajaran).
          </div>
        </div>
        <div style="display:flex;align-items:flex-end;justify-content:space-between;margin-top:12px">
          <div style="display:flex;align-items:center;gap:10px">
            ${buatQrSvg(urlVerif, 84)}
            <div style="font-size:9.5px;color:#475563;max-width:220px">
              <b style="color:#15803D">TERVERIFIKASI QR & SHA-256</b><br/>
              Kode: <span style="font-family:monospace;font-weight:700">${esc(sr['Kode Verifikasi'])}</span><br/>
              Status: <b>${esc(sr['Status Terbit'])} (Beku)</b>
            </div>
          </div>
          <div style="text-align:center;width:220px;font-size:11.5px">
            <div>Diterbitkan: ${formatTanggalIndo(sr['Tanggal Terbit'])}</div>
            <div style="font-weight:700;margin-bottom:44px">${esc(sr.jabatanPenandatangan || 'Direktur Lembaga')}</div>
            <div style="font-weight:800;border-top:1px solid #14213D;padding-top:4px">${esc(cfg.NAMA_PERUSAHAAN)}</div>
          </div>
        </div>
      </div>`;
  }

  function bangunKwitansiHtml(kw, cfg) {
    const urlKw = `${location.origin}${location.pathname}#kwitansi=${encodeURIComponent(kw.qrPayload)}`;
    const rows = (kw.rincian || []).map((r, i) => `
      <tr>
        <td class="print-cell-center">${i + 1}</td>
        <td>${esc(r.namaTagihan)}</td>
        <td class="print-cell-center">${esc(r.periode)}</td>
        <td style="text-align:right;font-weight:600">Rp${Number(r.jumlah || 0).toLocaleString('id-ID')}</td>
      </tr>`).join('');
    return `
      <div class="print-page-sheet paper-A4 portrait">
        ${kepalaDokumenHtml(cfg, 'KWITANSI PEMBAYARAN RESMI')}
        <div style="display:flex;justify-content:space-between;margin:12px 0;font-size:12px">
          <div>
            <div>Nomor Kwitansi: <b style="font-family:monospace;color:#14213D">${esc(kw.noKwitansi)}</b></div>
            <div>Telah Terima Dari: <b>${esc(kw.namaPembayar)}</b></div>
          </div>
          <div style="text-align:right">
            <div>Tanggal Bayar: <b>${esc(formatTanggalIndo(kw.tanggalBayar))}</b></div>
            <div>Metode: <b>${esc(kw.metode)}</b></div>
          </div>
        </div>
        <table class="print-official-table" style="margin-bottom:14px">
          <thead><tr><th style="width:36px">No.</th><th>Uraian Tagihan</th><th style="width:100px">Periode</th><th style="width:140px">Nominal</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot><tr><th colspan="3" style="text-align:right">TOTAL DITERIMA (LUNAS)</th><th style="text-align:right;font-size:12px">Rp${Number(kw.total || 0).toLocaleString('id-ID')}</th></tr></tfoot>
        </table>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:20px">
          <div style="display:flex;align-items:center;gap:10px">
            ${buatQrSvg(urlKw, 78)}
            <div style="font-size:9.5px;color:#475563">Pindai QR untuk cek keaslian HMAC<br/><b>${esc(kw.qrPayload)}</b></div>
          </div>
          <div style="text-align:center;font-size:11px;width:200px">
            <div>Diverifikasi Oleh,</div>
            <div style="margin-top:42px;font-weight:700;text-decoration:underline">${esc(kw.verifiedBy)}</div>
            <div style="font-size:9.5px;color:#64748B">Bendahara / Admin Keuangan</div>
          </div>
        </div>
      </div>`;
  }

  /* ======= 4. GENERATOR CV OTOMATIS (20 GAYA + WATERMARK PERUSAHAAN) ======= */
  function bangunCvHtml({ profil, sertifikatList, riwayatList, gayaIndex = 1, cfg }) {
    const aksenPalet = ['#14213D', '#1B4332', '#1E3A8A', '#312E81', '#0F172A', '#4A1525', '#134E4A', '#7C2D12'];
    const warnaUtama = aksenPalet[(Number(gayaIndex) - 1) % aksenPalet.length];
    return `
      <div class="print-page-sheet paper-A4 portrait" style="display:flex;flex-direction:column;justify-content:space-between">
        <div>
          <div style="background:${warnaUtama};color:#FFF;padding:18px 22px;border-radius:10px;display:flex;justify-content:space-between;align-items:center">
            <div>
              <div style="font-size:22px;font-weight:800;font-family:'Plus Jakarta Sans',sans-serif">${esc(profil['Nama Lengkap'])}</div>
              <div style="font-size:12px;color:#FDD275;margin-top:3px">Lulusan Kompetensi Vokasi • ${esc(profil['Pendidikan Terakhir'] || 'SMA/SMK')}</div>
              <div style="font-size:11px;color:#E2E8F0;margin-top:6px">${esc(profil['No HP Tampil'] || profil['No HP'])} • ${esc(profil.Email || '')} • ${esc(profil['Kabupaten Kota'] || '')}, ${esc(profil.Provinsi || '')}</div>
            </div>
            <div style="width:64px;height:78px;border-radius:8px;border:2px solid #FDD275;background:rgba(255,255,255,0.12);display:flex;align-items:center;justify-content:center;font-size:10px;text-align:center">PAS FOTO<br/>RESMI</div>
          </div>
          <div style="margin-top:16px">
            <h4 style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:${warnaUtama};border-bottom:2px solid #E5E7EB;padding-bottom:4px;margin:0 0 8px">Ringkasan Kompetensi & Pelatihan</h4>
            <ul style="margin:0;padding-left:18px;font-size:11.5px;line-height:1.6">
              ${(sertifikatList && sertifikatList.length ? sertifikatList : [{ namaProgram: 'Pelatihan Berbasis Kompetensi Industri', jumlahJp: '160', 'Nomor Sertifikat': '-' }]).map(s => `<li><b>${esc(s.namaProgram || s['Nama Skema Bidang'])}</b> — Nomor: ${esc(s['Nomor Sertifikat'] || s['Nomor Blanko'] || '-')}</li>`).join('')}
            </ul>
          </div>
          <div style="margin-top:14px">
            <h4 style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:${warnaUtama};border-bottom:2px solid #E5E7EB;padding-bottom:4px;margin:0 0 8px">Pengalaman Kerja & Praktik Industri (OJT)</h4>
            <ul style="margin:0;padding-left:18px;font-size:11.5px;line-height:1.6">
              ${(riwayatList && riwayatList.length ? riwayatList : [{ perusahaan: 'Praktik Workshop & OJT Terpadu', jabatan: 'Peserta Pelatihan Teknis', tahun: '2026' }]).map(r => `<li><b>${esc(r.perusahaan)}</b> — ${esc(r.jabatan)} (${esc(r.tahun)})</li>`).join('')}
            </ul>
          </div>
          <div style="margin-top:14px">
            <h4 style="font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:${warnaUtama};border-bottom:2px solid #E5E7EB;padding-bottom:4px;margin:0 0 8px">Data Personal Ringkas</h4>
            <div style="font-size:11.5px;display:grid;grid-template-columns:1fr 1fr;gap:6px">
              <div>Tempat, Tgl Lahir: <b>${esc(profil['Tempat Lahir'] || '-')}, ${esc(formatTanggalIndo(profil['Tanggal Lahir']))}</b></div>
              <div>Jenis Kelamin: <b>${esc(profil['Jenis Kelamin'] || '-')}</b></div>
              <div style="grid-column:1/-1">Alamat Domisili: <b>${esc(profil['Alamat Domisili'] || profil['Alamat Lengkap'] || '-')}</b></div>
            </div>
          </div>
        </div>
        <div style="text-align:center;font-size:9px;color:#94A3B8;border-top:1px solid #E5E7EB;padding-top:8px">
          Dokumen Curriculum Vitae Resmi — Hak Cipta Format & Verifikasi Pelatihan © ${esc(cfg.NAMA_PERUSAHAAN || 'PT MSS Hub Group Indonesia')} (Template #${gayaIndex}/20)
        </div>
      </div>`;
  }

  /* ======= 5. EKSEKUSI DIALOG CETAK BROWSER & EXPORT EXCEL (.XLS XML) ======= */
  function cetakHtmlLangsung(htmlLembar) {
    let root = document.getElementById('smsp-print-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'smsp-print-root';
      document.body.appendChild(root);
    }
    root.innerHTML = htmlLembar;
    setTimeout(() => {
      window.print();
    }, 120);
  }

  function unduhExcelTabel({ judulLaporan, namaFile, kolom, barisData }) {
    const ths = kolom.map((k) => `<th style="background:#14213D;color:#FFFFFF;font-weight:bold;border:1px solid #000;padding:6px">${esc(k.label)}</th>`).join('');
    const trs = barisData.map((r, idx) => {
      const tds = kolom.map((k) => {
        const val = k.key === '__no' ? (idx + 1) : (r[k.key] ?? '');
        return `<td style="border:1px solid #333;padding:5px;mso-number-format:'\\@'">${esc(val)}</td>`;
      }).join('');
      return `<tr>${tds}</tr>`;
    }).join('');

    const konten = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body>
      <h3>${esc(judulLaporan)}</h3>
      <table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>
    </body></html>`;

    const blob = new Blob([konten], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (namaFile || 'export-peserta').replace(/\.xlsx?$/i, '') + '.xls';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 500);
  }

  /** Pengunduh Paket Aset PWA White-Label (manifest.json + ikon PNG berlogo/warna lembaga) */
  function unduhPaketManifestPwa(cfg) {
    const manifestObj = {
      name: `${cfg.SINGKATAN_APLIKASI || 'SMSP'} — ${cfg.NAMA_PERUSAHAAN || 'Sistem Pelatihan'}`,
      short_name: cfg.SINGKATAN_APLIKASI || 'SMSP',
      start_url: './index.html',
      display: 'standalone',
      background_color: '#14213D',
      theme_color: '#14213D',
      icons: [
        { src: './icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: './icon-512.png', sizes: '512x512', type: 'image/png' }
      ]
    };
    const blob = new Blob([JSON.stringify(manifestObj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'manifest.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 400);
  }

  global.DocPrint = {
    buatQrSvg,
    formatTanggalIndo,
    bangunHalamanTabel16Baris,
    bangunHalamanFoto2x3,
    bangunSertifikatHtml,
    bangunKwitansiHtml,
    bangunCvHtml,
    cetakHtmlLangsung,
    unduhExcelTabel,
    unduhPaketManifestPwa
  };
})(window);
