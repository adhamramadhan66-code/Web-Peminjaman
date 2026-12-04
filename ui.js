/* ui.js - pelengkap lapisan tampilan (ui.css). Dimuat di semua halaman dalam; tidak mengubah data atau logika halaman.
   (bagian 5-6, 9: mode animasi, riak klik, geser menu di HP)
   1) Angka ringkasan (kartu KPI) menghitung naik dari 0 saat tampil dan saat nilainya berubah.
   2) Tabel diberi data-label per sel (dari judul kolom) supaya di HP tampil sebagai kartu (lihat ui.css bagian 3).
   3) Pergantian tema tampil dengan transisi warna yang halus.
   4) Di HP: geser dari tepi kiri membuka menu samping, geser ke kiri menutupnya. */
(function () {
    'use strict';
    const kurangiGerak = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const html = document.documentElement;

    // ---------- 1. angka naik ----------
    function animasi(el) {
        const teks = el.textContent.trim();
        if (!/^\d{1,7}$/.test(teks) || el._uiTampil === teks) return;
        const ke = parseInt(teks, 10), dari = el._uiNilai == null ? 0 : el._uiNilai;
        el._uiNilai = ke;
        if (kurangiGerak || dari === ke) { el._uiTampil = teks; return; }
        const mulai = performance.now(), lama = 750;
        if (el._uiRaf) cancelAnimationFrame(el._uiRaf);
        (function langkah(t) {
            const p = Math.max(0, Math.min(1, (t - mulai) / lama)), e = 1 - Math.pow(1 - p, 3);   // dijepit 0..1: stempel waktu frame bisa sedikit lebih awal dari 'mulai'
            const nilai = p >= 1 ? ke : Math.round(dari + (ke - dari) * e);
            el._uiTampil = String(nilai); el.textContent = el._uiTampil;
            if (p < 1) el._uiRaf = requestAnimationFrame(langkah);
        })(mulai);
    }
    function pindaiAngka() { document.querySelectorAll('.kpi-value').forEach(animasi); }

    // ---------- 2. label sel tabel ----------
    function labelTabel() {
        document.querySelectorAll('table.tbl, table.agenda').forEach((tb) => {
            tb.classList.add('ui-kartu');
            const judul = Array.from(tb.querySelectorAll('thead th')).map((th) => th.textContent.trim());
            if (!judul.length) return;
            tb.querySelectorAll('tbody tr').forEach((tr) => {
                if (tr.children.length === 1 && tr.children[0].colSpan > 1) { tr.classList.add('ui-kosong'); return; }   // baris pesan "kosong/memuat"
                if (tr.classList.contains('empty-row') || tr.classList.contains('grup-hari')) return;
                Array.from(tr.children).forEach((td, i) => {
                    if (td.dataset.label !== judul[i]) td.dataset.label = judul[i] || '';
                    const panjang = td.textContent.trim().length > 26 || td.querySelector('strong, .row-act');
                    td.classList.toggle('ui-penuh', !!panjang && i > 0);
                    td.classList.toggle('ui-aksi', !!td.querySelector('.row-act'));       // sel tombol aksi (ubah/hapus/setujui)
                });
            });
        });
    }

    // ---------- 2b. tinggi kartu slide ruang mengikuti slide aktif ----------
    function tinggiSlide() {
        const trek = document.querySelector('.room-track'); if (!trek) return;
        const slide = trek.querySelectorAll('.room-slide'); if (!slide.length) return;
        const i = Math.max(0, Math.min(slide.length - 1, Math.round(trek.scrollLeft / (trek.clientWidth || 1))));
        const h = slide[i].offsetHeight;
        if (h && trek.style.height !== h + 'px') trek.style.height = h + 'px';
    }
    const trek0 = document.querySelector('.room-track');
    if (trek0) {
        let rafTrek = 0;
        trek0.addEventListener('scroll', () => { if (rafTrek) return; rafTrek = requestAnimationFrame(() => { rafTrek = 0; tinggiSlide(); }); }, { passive: true });
        window.addEventListener('resize', tinggiSlide);
        if (window.ResizeObserver) { const ro = new ResizeObserver(tinggiSlide); const amati = () => trek0.querySelectorAll('.room-slide').forEach((s) => ro.observe(s)); amati(); new MutationObserver(amati).observe(trek0, { childList: true }); }
    }

    // Satu pengamat untuk seluruh area utama; pekerjaan digabung per frame agar ringan.
    let jadwalPindai = 0;
    function jadwalkan() {
        if (jadwalPindai) return;
        jadwalPindai = requestAnimationFrame(() => { jadwalPindai = 0; labelTabel(); pindaiAngka(); tinggiSlide(); });
    }
    const area = document.querySelector('.main-content') || document.body;
    new MutationObserver(jadwalkan).observe(area, { childList: true, subtree: true, characterData: true });
    jadwalkan();

    // ---------- 3. transisi tema ----------
    const tombolTema = document.getElementById('themeToggle');
    if (tombolTema) {
        tombolTema.addEventListener('click', () => {
            html.classList.add('ui-tema');
            clearTimeout(tombolTema._uiTmr);
            tombolTema._uiTmr = setTimeout(() => html.classList.remove('ui-tema'), 650);
        }, true);
    }

    // ---------- 5. mode animasi ----------
    // Mengikuti pengaturan perangkat ("kurangi gerakan"). Sakelar "Animasi" di menu foto profil sudah dihapus.
    const aktif = () => { const a = html.dataset.animasi; return a === 'penuh' || (a !== 'hemat' && !kurangiGerak); };

    // ---------- 6. riak saat diklik / disentuh ----------
    const TARGET_RIAK = '.btn, .btn-icon, .btn-round, .ic-btn, .seg button, .pf-item, .al-chip, .kontak, .pf-tbl, .al-tbl, .room-arrow';   // menu sidebar & tombol buka/tutup sengaja tanpa riak
    document.addEventListener('pointerdown', (e) => {
        if (!aktif() || e.button > 0) return;
        const t = e.target.closest && e.target.closest(TARGET_RIAK);
        if (!t || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
        const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.4;
        const wadah = document.createElement('ui-riak'), g = document.createElement('ui-g');
        g.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
        wadah.appendChild(g);
        if (getComputedStyle(t).position === 'static') t.style.position = 'relative';
        t.appendChild(wadah);
        g.addEventListener('animationend', () => wadah.remove());
        setTimeout(() => wadah.remove(), 1100);
    }, true);


    // ---------- 8. grup menu sidebar: klik untuk membuka/menutup submenu ----------
    document.querySelectorAll('.nav-group').forEach((g) => {
        const tombol = g.querySelector('.nav-induk'), kunci = 'nav-grup-' + g.dataset.grup;
        const punyaAktif = !!g.querySelector('.nav-sub.active');
        try {
            const v = sessionStorage.getItem(kunci);
            if (!punyaAktif && v === '1') g.classList.add('terbuka');
            // grup yang terbuka karena halaman aktif ikut diingat, supaya tetap terbuka saat pindah ke grup lain
            if (g.classList.contains('terbuka')) sessionStorage.setItem(kunci, '1');
        } catch (e) { /* abaikan */ }
        const sinkron = () => tombol.setAttribute('aria-expanded', g.classList.contains('terbuka') ? 'true' : 'false');
        sinkron();
        tombol.addEventListener('click', () => {
            g.classList.toggle('terbuka'); sinkron();
            try { sessionStorage.setItem(kunci, g.classList.contains('terbuka') ? '1' : '0'); } catch (e) { /* abaikan */ }
        });
    });

    // ---------- 9. geser untuk membuka / menutup menu (HP) ----------
    const tombolMenu = document.getElementById('sidebarToggle');
    const bar = document.getElementById('mainSidebar');
    if (tombolMenu && bar && 'ontouchstart' in window) {
        let awal = null;
        document.addEventListener('touchstart', (e) => {
            const t = e.touches[0]; if (!t || window.innerWidth > 768) { awal = null; return; }
            const terbuka = bar.classList.contains('expanded');
            awal = { x: t.clientX, y: t.clientY, terbuka, sah: terbuka || t.clientX < 22 };
        }, { passive: true });
        document.addEventListener('touchend', (e) => {
            if (!awal || !awal.sah) return;
            const t = e.changedTouches[0]; if (!t) return;
            const dx = t.clientX - awal.x, dy = Math.abs(t.clientY - awal.y);
            const terbukaSekarang = bar.classList.contains('expanded');
            if (dy < 60 && ((!terbukaSekarang && dx > 70) || (terbukaSekarang && dx < -70))) tombolMenu.click();
            awal = null;
        }, { passive: true });
    }
    // ---------- 10. sidebar tertutup: tooltip nama menu + submenu melayang ----------
    (function () {
        const sb = document.getElementById('mainSidebar');
        if (!sb) return;
        const html = document.documentElement;
        const ciut = () => window.innerWidth > 768 && !sb.classList.contains('expanded') && !html.classList.contains('sb-buka');
        const tip = document.createElement('div'); tip.className = 'nav-tip'; tip.hidden = true; document.body.appendChild(tip);
        const fly = document.createElement('div'); fly.className = 'nav-flyout'; fly.hidden = true; fly.setAttribute('role', 'menu'); document.body.appendChild(fly);
        let flyDari = null;

        const teks = (a) => {
            const t = a.getAttribute('data-label') || a.getAttribute('data-judul');
            if (t) return t;
            for (const s of a.querySelectorAll('span')) {
                if (s.classList.contains('nav-badge')) continue;
                if (getComputedStyle(s).display !== 'none' && s.textContent.trim()) return s.textContent.trim();
            }
            return '';
        };
        const tutupTip = () => { tip.hidden = true; };
        function tampilTip(a) {
            if (!ciut() || !fly.hidden) return;
            const t = teks(a); if (!t) return;
            tip.textContent = t; tip.hidden = false;
            const r = a.getBoundingClientRect();
            tip.style.left = (r.right + 12) + 'px';
            tip.style.top = (r.top + r.height / 2 - tip.offsetHeight / 2) + 'px';
        }
        function tutupFly() {
            fly.hidden = true; flyDari = null;
            sb.querySelectorAll('.nav-induk.fly-buka').forEach((b) => { b.classList.remove('fly-buka'); b.setAttribute('aria-expanded', 'false'); });
        }
        function bukaFly(tombol) {
            const g = tombol.closest('.nav-group'); if (!g) return;
            tutupTip(); fly.textContent = '';
            const h = document.createElement('div'); h.className = 'nav-fly-judul'; h.textContent = teks(tombol); fly.appendChild(h);
            g.querySelectorAll('.nav-sub').forEach((asli) => {
                if (getComputedStyle(asli).display === 'none') return;
                const a = document.createElement('a'); a.href = asli.getAttribute('href') || '#'; a.className = 'nav-fly-item' + (asli.classList.contains('active') ? ' active' : ''); a.setAttribute('role', 'menuitem');
                const ik = asli.querySelector('svg, i'); if (ik) a.appendChild(ik.cloneNode(true));
                const sp = document.createElement('span'); sp.textContent = teks(asli); a.appendChild(sp);
                a.addEventListener('click', (e) => { e.preventDefault(); tutupFly(); asli.click(); });   // memakai tautan asli agar perilaku tab tetap sama
                fly.appendChild(a);
            });
            if (window.lucide && lucide.createIcons) { try { lucide.createIcons(); } catch (x) {} }
            fly.hidden = false; flyDari = tombol; tombol.classList.add('fly-buka'); tombol.setAttribute('aria-expanded', 'true');
            const r = tombol.getBoundingClientRect();
            fly.style.left = (r.right + 12) + 'px';
            fly.style.top = Math.max(8, Math.min(r.top - 6, window.innerHeight - fly.offsetHeight - 8)) + 'px';
        }

        // klik induk grup saat sidebar tertutup -> submenu melayang (bukan buka-tutup di dalam sidebar)
        document.addEventListener('click', (e) => {
            const b = e.target.closest && e.target.closest('.sidebar .nav-induk');
            if (b && ciut()) { e.preventDefault(); e.stopPropagation(); if (flyDari === b) tutupFly(); else { tutupFly(); bukaFly(b); } return; }
            if (!fly.hidden && !(e.target.closest && e.target.closest('.nav-flyout'))) tutupFly();
        }, true);
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { tutupFly(); tutupTip(); } });
        window.addEventListener('resize', () => { tutupFly(); tutupTip(); });
        sb.addEventListener('transitionend', () => { if (!ciut()) { tutupFly(); tutupTip(); } });
        const toggle = document.getElementById('sidebarToggle'); if (toggle) toggle.addEventListener('click', () => { tutupFly(); tutupTip(); });

        sb.querySelectorAll('.nav-item, .nav-induk').forEach((a) => {
            a.addEventListener('mouseenter', () => tampilTip(a));
            a.addEventListener('focus', () => tampilTip(a));
            a.addEventListener('mouseleave', tutupTip);
            a.addEventListener('blur', tutupTip);
        });
        // tombol Settings / Log out di bawah juga mendapat nama
        sb.querySelectorAll('.sidebar-bottom a, .sidebar-bottom button').forEach((a) => {
            a.addEventListener('mouseenter', () => tampilTip(a)); a.addEventListener('mouseleave', tutupTip);
        });
    })();
})();
