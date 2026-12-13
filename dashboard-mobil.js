/* Beranda: peta posisi mobil dinas (realtime ringan, polling), kartu Mobil Dinas, dan kalender dropdown. */
(function () {
    'use strict';
    const $ = (id) => document.getElementById(id);
    const el = (tag, t, cls) => { const e = document.createElement(tag); if (t != null) e.textContent = t; if (cls) e.className = cls; return e; };
    const pad = (n) => String(n).padStart(2, '0');
    const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const ikon = () => { if (window.lucide) lucide.createIcons(); };

    // ---------- Kalender dropdown ----------
    const pop = $('calPop');
    let pemicu = null;
    function tutup() { if (!pop || pop.hidden) return; pop.hidden = true; if (pemicu) pemicu.setAttribute('aria-expanded', 'false'); pemicu = null; }
    function buka(btn) {
        pemicu = btn; pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
        const r = btn.getBoundingClientRect(), w = pop.offsetWidth;
        pop.style.left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)) + 'px';
        pop.style.top = (r.bottom + 6) + 'px';
    }
    function labelTanggal(d) {
        const hariIni = iso(d) === iso(new Date());
        return hariIni ? 'Hari ini' : d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear();
    }
    if (pop) {
        document.querySelectorAll('[data-kal]').forEach((b) => b.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!pop.hidden && pemicu === b) tutup(); else { tutup(); buka(b); }
        }));
        document.addEventListener('click', (e) => { if (!pop.hidden && !pop.contains(e.target)) tutup(); });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutup(); });
        window.addEventListener('resize', tutup);
        $('miniDates').addEventListener('click', (e) => { if (e.target.closest('button')) setTimeout(tutup, 0); });
        $('calHariIni').addEventListener('click', () => { if (window.kampuslyPilihTanggal) window.kampuslyPilihTanggal(new Date()); tutup(); });
    }

    // ---------- Data mobil dinas ----------
    let tgl = iso(new Date()), req = 0, d = null;
    const mp = { peta: null, gagal: false, kampus: null, marker: {}, pin: {}, kunci: '' };

    function umur(s) { return s == null ? '' : s < 60 ? s + ' dtk lalu' : Math.round(s / 60) + ' mnt lalu'; }

    function isiKartu() {
        const hariIni = tgl === iso(new Date());
        $('kpiMobilJadwalLabel').textContent = hariIni ? 'Terjadwal Hari Ini' : 'Terjadwal Tanggal Terpilih';
        $('kpiMobilJadwal').textContent = d ? d.terjadwal : '-';
        $('kpiMobilJadwalSub').textContent = d ? 'dari ' + d.total_armada + ' armada' : 'tidak dapat dimuat';
        $('kpiMobilJalan').textContent = d ? d.jalan.length : '-';
        const putus = d ? d.jalan.filter((r) => r.gps_putus).length : 0;
        $('kpiMobilJalanSub').textContent = !d ? 'tidak dapat dimuat' : !d.jalan.length ? 'tidak ada perjalanan' : (d.jalan.length - putus) + ' GPS aktif' + (putus ? ' · ' + putus + ' terputus' : '');
    }

    function jarakTeks(r) {
        if (r.pos_lat == null) return 'menunggu GPS';
        if (r.jarak_tujuan != null) return KPPeta.jarak(r.jarak_tujuan) + ' ke tujuan';
        if (r.jarak_kampus != null) return KPPeta.jarak(r.jarak_kampus) + ' dari kampus';
        return '';
    }

    async function pastikanPeta() {
        if (mp.peta || mp.gagal) return mp.peta;
        try {
            const c = d && d.kampus ? { lat: d.kampus.lat, lng: d.kampus.lng } : undefined;
            mp.peta = await KPPeta.buat($('mpPeta'), { center: c, zoom: 14 });
        } catch (e) { mp.gagal = true; $('mpPeta').textContent = ''; $('mpPeta').appendChild(el('p', e.message || 'Peta tidak dapat dimuat.', 'mp-kosong')); }
        return mp.peta;
    }

    async function gambar() {
        const box = $('mpDaftar'); box.textContent = '';
        if (!d) { $('mpInfo').textContent = 'Posisi mobil belum dapat dimuat.'; $('mpDot').classList.add('putus'); return; }
        const aktif = d.jalan.filter((r) => r.gps_putus === false).length;
        $('mpDot').classList.toggle('putus', !d.jalan.length);
        $('mpInfo').textContent = d.jalan.length
            ? d.jalan.length + ' mobil sedang jalan · diperbarui ' + d.sekarang.slice(11, 19)
            : 'Tidak ada mobil yang sedang jalan' + (d.kampus ? '' : ' · titik kampus belum diatur');
        if (!d.jalan.length) box.appendChild(el('p', 'Saat ada mobil dinas berangkat, posisinya tampil di peta ini dan diperbarui otomatis.', 'mp-kosong'));
        const pt = await pastikanPeta();
        d.jalan.forEach((r) => {
            const b = el('button', null, 'mp-item' + (r.gps_putus ? ' putus' : '')); b.type = 'button';
            b.appendChild(el('b', r.armada_kode));
            b.appendChild(el('span', r.tujuan || r.armada_nama));
            b.appendChild(el('small', r.gps_putus ? 'GPS terputus' : jarakTeks(r) + ' · ' + umur(r.detik_lalu)));
            if (pt) b.addEventListener('click', () => { if (r.pos_lat != null) { pt.panTo({ lat: r.pos_lat, lng: r.pos_lng }); pt.setZoom(16); } });
            box.appendChild(b);
        });
        if (!pt) return;
        if (d.kampus) {
            const p = { lat: d.kampus.lat, lng: d.kampus.lng };
            if (mp.kampus) { mp.kampus.m.setPosition(p); mp.kampus.c.set(p, d.kampus.radius); }
            else mp.kampus = { m: KPPeta.tanda(pt, p, { nama: d.kampus.nama || 'Kampus TSU', warna: '#059669', z: 4 }), c: KPPeta.lingkaran(pt, p, d.kampus.radius) };
        }
        const ada = new Set(d.jalan.map((r) => r.id));
        [mp.marker, mp.pin].forEach((h) => Object.keys(h).forEach((id) => { if (!ada.has(Number(id))) { h[id].remove(); delete h[id]; } }));
        const b = KPPeta.batas();
        if (d.kampus) b.extend({ lat: d.kampus.lat, lng: d.kampus.lng });
        d.jalan.forEach((r) => {
            if (r.tujuan_lat && !mp.pin[r.id]) mp.pin[r.id] = KPPeta.pin(pt, { lat: r.tujuan_lat, lng: r.tujuan_lng }, { judul: 'Tujuan ' + r.armada_kode + ': ' + r.tujuan });
            if (r.tujuan_lat) b.extend({ lat: r.tujuan_lat, lng: r.tujuan_lng });
            if (r.pos_lat != null) {
                const p = { lat: r.pos_lat, lng: r.pos_lng }, warna = r.gps_putus ? '#dc2626' : '#2563eb';
                if (!mp.marker[r.id]) mp.marker[r.id] = KPPeta.titik(pt, p, { warna, label: r.armada_kode.slice(0, 3), judul: r.armada_nama, skala: 17, z: 5 });
                else { mp.marker[r.id].setPosition(p); mp.marker[r.id].setWarna(warna); }
                b.extend(p);
            }
        });
        // Sesuaikan tampilan hanya saat susunan mobil berubah, agar tidak mengganggu saat peta digeser pengguna.
        const kunci = d.jalan.map((r) => r.id).join(',');
        if (kunci !== mp.kunci) { mp.kunci = kunci; if (!b.isEmpty()) pt.fit(b, 50); }
        pt.ukuran();
    }

    async function muat() {
        const my = ++req;
        try {
            const r = await fetch('api/armada_posisi.php?tanggal=' + tgl, { cache: 'no-store' });
            const j = await r.json();
            if (my !== req) return;
            d = r.ok && j.jalan ? j : null;
        } catch (e) { if (my !== req) return; d = null; }
        isiKartu(); await gambar(); ikon();
    }

    window.addEventListener('kampusly:tanggal', (e) => {
        document.querySelectorAll('.kpi-tgl-teks').forEach((s) => { s.textContent = labelTanggal(e.detail.date); });
        const baru = iso(e.detail.date); if (baru !== tgl) { tgl = baru; muat(); }
    });
    if (window.kampuslyTanggal) { tgl = iso(window.kampuslyTanggal); document.querySelectorAll('.kpi-tgl-teks').forEach((s) => { s.textContent = labelTanggal(window.kampuslyTanggal); }); }
    muat();
    setInterval(() => { if (!document.hidden) muat(); }, 10000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) muat(); });
})();
