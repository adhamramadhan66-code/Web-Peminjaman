/* Navigasi baru. Dibangun dari menu sidebar yang sudah ada di tiap halaman (jadi menu hanya dikelola di satu tempat):
   - layar lebar: bilah atas dengan menu tarik-turun (seperti jdih.uns.ac.id)
   - HP: bilah bawah berisi tab (seperti Shopee/Tokopedia); tab berkelompok membuka lembar pilihan, "Lainnya" berisi akun, tema, keluar. */
(function () {
    'use strict';
    const sb = document.getElementById('mainSidebar');
    const menu = sb && sb.querySelector('.nav-menu');
    if (!menu) return;
    const el = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    const SALIN = ['khusus-admin', 'khusus-pengguna', 'nav-ruang', 'nav-pm'];       // kelas penyembunyi menu per peran, ikut disalin
    const kelas = (src, dasar) => [dasar].concat(SALIN.filter((c) => src.classList.contains(c))).join(' ');
    const sinkronan = [];                                                             // pasangan [asli, salinan] untuk status aktif & lencana
    const pasang = (o, c, jenis) => { sinkronan.push({ o, c, jenis }); return c; };

    const ikon = (src) => { const i = src.querySelector('svg, i[data-lucide]'); return i ? i.cloneNode(true) : el('span'); };
    const ikonCaret = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2.5'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('class', 'caret'); s.innerHTML = '<polyline points="6 9 12 15 18 9"></polyline>'; return s; };
    const label = (src, kls) => { const w = el('span', kls); src.querySelectorAll(':scope > span').forEach((s) => w.appendChild(s.cloneNode(true))); return w; };
    const teks = (src) => Array.from(src.querySelectorAll(':scope > span')).filter((s) => s.offsetParent !== null || !SALIN.some((c) => s.classList.contains(c))).map((s) => s.textContent.trim()).join(' ').trim() || src.textContent.trim();
    const lencana = (src, kls) => { const b = src.querySelector('.nav-badge'); if (!b) return null; const c = el('em', kls); c.textContent = b.textContent; c.hidden = b.hidden; pasang(b, c, 'badge'); return c; };
    const singkat = (t) => t.replace(/^Kelola\s+/i, '').replace(/^Pinjam\s+/i, '').replace(/\s*Peminjaman$/i, '').replace(/^Pesan$/, 'Pesan').trim() || t;

    // Lencana pengajuan yang menunggu (admin): kunci 'ruang' atau 'mobil'; nilainya dikirim pesan-notif.js lewat peristiwa kp-notif.
    const lencanaNotif = [];
    const buatNotif = (kunci, kls) => { const e = el('em', kls + ' notif-' + kunci); e.hidden = true; lencanaNotif.push({ kunci, e }); return e; };
    const kunciSub = (href) => /^peminjaman\.html/.test(href) ? 'ruang' : /^armada\.html#data/.test(href) ? 'mobil' : '';
    function segarNotif(n) {
        lencanaNotif.forEach((x) => { const v = (n && n[x.kunci]) || 0; x.e.textContent = v > 99 ? '99+' : String(v); x.e.hidden = !(v > 0); x.e.title = v + ' pengajuan menunggu'; });
    }
    document.addEventListener('kp-notif', (ev) => segarNotif(ev.detail));

    // ---------- model menu ----------
    const butir = [];
    Array.from(menu.children).forEach((n) => {
        if (n.matches('a.nav-item[href]')) butir.push({ jenis: 'link', src: n });
        else if (n.classList.contains('nav-group')) butir.push({ jenis: 'grup', src: n, induk: n.querySelector('.nav-induk'), subs: Array.from(n.querySelectorAll('a.nav-sub[href]')) });
    });
    if (!butir.length) return;
    const sbBawah = sb.querySelector('.sidebar-bottom');
    const keluar = document.getElementById('logoutBtn');
    const logoSrc = (sb.querySelector('.logo-img') || {}).src || 'logo-tsu.png';
    const beranda = (butir.find((b) => b.jenis === 'link') || {}).src;

    // ---------- bilah atas ----------
    const DESK = [['ajukan.html', 'Ajukan peminjaman ruang'], ['peminjaman.html', 'Pengajuan dan statusnya'], ['denah.html', 'Atur ruang dan denah'], ['jadwal.html', 'Jadwal kuliah dan kegiatan'],
        ['armada.html#ringkasan', 'Pantau perjalanan dan armada'], ['armada.html#lokasi', 'Titik kampus dan tujuan'], ['armada.html#data', 'Rekap dan ekspor Excel']];
    const deskripsi = (href) => { const d = DESK.find((x) => href.indexOf(x[0]) === 0 || href === x[0]); return d ? d[1] : ''; };
    function linkSub(src) {
        const a = el('a', kelas(src, 'tn-sub')); a.href = src.getAttribute('href');
        const ik = el('span', 'tn-ikon'); ik.appendChild(ikon(src)); a.appendChild(ik);
        const t = el('span', 'tn-teks'); t.appendChild(label(src, 'tn-label'));
        const d = deskripsi(a.getAttribute('href')); if (d) t.appendChild(el('span', 'tn-desk')).textContent = d;
        a.appendChild(t);
        const kn = kunciSub(a.getAttribute('href')); if (kn) a.appendChild(buatNotif(kn, 'tn-badge tn-badge-sub'));
        return pasang(src, a, 'aktif');
    }
    const semuaGrup = [];
    const tutupSemua = (kecuali) => semuaGrup.forEach((x) => { if (x !== kecuali) { x.classList.remove('buka'); x.dataset.pin = ''; } });
    function linkAtas(src, kls) {
        const a = el('a', kelas(src, 'tn-link' + (kls ? ' ' + kls : ''))); a.href = src.getAttribute('href');
        a.appendChild(ikon(src)); a.appendChild(label(src, 'tn-label'));
        const b = lencana(src, 'tn-badge'); if (b) a.appendChild(b);
        return pasang(src, a, 'aktif');
    }
    const atas = el('header', 'topnav'); atas.setAttribute('aria-label', 'Navigasi utama');
    const lg = el('a', 'tn-logo'); lg.href = beranda ? beranda.getAttribute('href') : '#'; const li = el('img'); li.src = logoSrc; li.alt = 'TSU'; lg.appendChild(li); atas.appendChild(lg);
    const utama = el('nav', 'tn-menu-utama');
    butir.forEach((b) => {
        if (b.jenis === 'link') { const l = linkAtas(b.src); l.addEventListener('mouseenter', () => tutupSemua()); utama.appendChild(l); return; }
        const g = el('div', kelas(b.src, 'tn-grup'));
        const btn = el('button', 'tn-link tn-induk'); btn.type = 'button'; btn.setAttribute('aria-haspopup', 'true');
        btn.appendChild(ikon(b.induk)); btn.appendChild(label(b.induk, 'tn-label')); if (b.src.dataset.grup === 'ruang' || b.src.dataset.grup === 'mobil') btn.appendChild(buatNotif(b.src.dataset.grup, 'tn-badge')); btn.appendChild(ikonCaret());
        const m = el('div', 'tn-menu'), isi = el('div', 'tn-menu-isi');
        b.subs.forEach((x) => isi.appendChild(linkSub(x))); m.appendChild(isi); g.appendChild(btn); g.appendChild(m);
        semuaGrup.push(g);
        // satu menu terbuka pada satu waktu: sorot (hover) membuka & menutup yang lain; klik mengunci terbuka; klik lagi menutup
        g.addEventListener('mouseenter', () => { clearTimeout(g._t); tutupSemua(g); g.classList.add('buka'); });
        g.addEventListener('mouseleave', () => { if (g.dataset.pin === '1') return; g._t = setTimeout(() => g.classList.remove('buka'), 170); });
        btn.addEventListener('click', (e) => { e.stopPropagation(); if (g.dataset.pin === '1') { g.dataset.pin = ''; g.classList.remove('buka'); } else { tutupSemua(g); g.dataset.pin = '1'; g.classList.add('buka'); } });
        b.sinkronGrup = { induk: btn, subs: b.subs };
        pasang(b.src, btn, 'grup'); b.btn = btn;
        utama.appendChild(g);
    });
    atas.appendChild(utama);
    // Kanan: tema, nama & foto profil (menu profil berisi Keluar) dipindah dari header halaman ke bilah atas saat layar lebar.
    const kanan = el('div', 'tn-kanan');
    const hr = document.querySelector('.main-content .header-right');
    const hrInduk = hr && hr.parentNode, hrSetelah = hr && hr.nextSibling;
    const adaMenuProfil = !!(hr && hr.querySelector('.pf-menu'));
    if (keluar && !adaMenuProfil) {       // halaman tanpa menu profil: tetap sediakan tombol keluar
        const k = el('button', 'tn-link tn-keluar'); k.type = 'button'; k.title = 'Keluar dari akun'; k.appendChild(ikon(keluar)); k.appendChild(label(keluar, 'tn-label'));
        k.addEventListener('click', () => keluar.click()); kanan.appendChild(k);
    }
    atas.appendChild(kanan);
    const lebar = window.matchMedia('(min-width: 769px)');
    function letakkanKanan() {
        if (!hr) return;
        if (lebar.matches) kanan.insertBefore(hr, kanan.firstChild);
        else if (hrInduk) hrInduk.insertBefore(hr, hrSetelah && hrSetelah.parentNode === hrInduk ? hrSetelah : null);
    }
    if (lebar.addEventListener) lebar.addEventListener('change', letakkanKanan); else lebar.addListener(letakkanKanan);
    document.addEventListener('click', () => tutupSemua());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupSemua(); });

    // ---------- bilah bawah ----------
    const bawah = el('nav', 'botnav'); bawah.setAttribute('aria-label', 'Navigasi utama');
    const bd = el('div', 'bn-backdrop'), sheet = el('div', 'bn-sheet');
    let terbuka = null;
    const tutupSheet = () => { sheet.classList.remove('show'); bd.classList.remove('show'); terbuka = null; };
    bd.addEventListener('click', tutupSheet);
    function bukaSheet(kunci, judul, isiFn) {
        if (terbuka === kunci) { tutupSheet(); return; }
        sheet.textContent = ''; if (judul) sheet.appendChild(el('h4')).textContent = judul;
        isiFn(sheet); segarNotif(window.kampuslyNotif); terbuka = kunci; sheet.classList.add('show'); bd.classList.add('show');
        if (window.lucide) lucide.createIcons();
    }
    function itemSheet(src) {
        const a = el('a', kelas(src, 'bn-item')); a.href = src.getAttribute('href'); a.appendChild(ikon(src)); a.appendChild(label(src, 'bn-teks'));
        const kn = kunciSub(a.getAttribute('href')); if (kn) a.appendChild(buatNotif(kn, 'bn-badge bn-badge-sub'));
        a.addEventListener('click', tutupSheet); return pasang(src, a, 'aktif');
    }
    const lainnya = [];
    butir.forEach((b) => {
        let t;
        if (b.jenis === 'link') {
            t = el('a', kelas(b.src, 'bn-tab')); t.href = b.src.getAttribute('href'); t.appendChild(ikon(b.src));
            const l = el('span', 'bn-label'); l.textContent = singkat(teks(b.src)); t.appendChild(l);
            const bg = lencana(b.src, 'bn-badge'); if (bg) t.appendChild(bg);
            pasang(b.src, t, 'aktif');
        } else {
            t = el('button', kelas(b.src, 'bn-tab')); t.type = 'button'; t.appendChild(ikon(b.induk));
            const l = el('span', 'bn-label'); l.textContent = singkat(teks(b.induk)); t.appendChild(l);
            if (b.src.dataset.grup === 'ruang' || b.src.dataset.grup === 'mobil') t.appendChild(buatNotif(b.src.dataset.grup, 'bn-badge'));
            t.addEventListener('click', () => bukaSheet(b.src.dataset.grup, teks(b.induk), (s) => b.subs.forEach((x) => s.appendChild(itemSheet(x)))));
            pasang(b.src, t, 'grup');
        }
        bawah.appendChild(t);
    });
    // Tab "Profil": foto + nama; membuka lembar berisi menu profil (ubah foto, tema gelap/terang, keluar) dan Kelola Akun bila admin
    const ddProfil = document.querySelector('.pf-dropdown'), fotoAsli = document.querySelector('.profile-img');
    const tp = el('button', 'bn-tab'); tp.type = 'button';
    const av = el('img', 'bn-avatar'); av.alt = ''; av.src = fotoAsli ? fotoAsli.src : 'foto-kosong.jpg'; tp.appendChild(av);
    tp.appendChild(el('span', 'bn-label')).textContent = 'Profil';
    if (fotoAsli) new MutationObserver(() => { av.src = fotoAsli.src; }).observe(fotoAsli, { attributes: true, attributeFilter: ['src'] });
    const namaPengguna = () => { const l = document.getElementById('currentUserLabel'); return (l && l.textContent.trim()) || 'Pengguna'; };
    tp.addEventListener('click', () => bukaSheet('profil', null, (s) => {
        const h = el('div', 'bn-head'); const hi = el('img'); hi.alt = ''; hi.src = fotoAsli ? fotoAsli.src : 'foto-kosong.jpg'; h.appendChild(hi);
        const ht = el('div'); ht.appendChild(el('b')).textContent = namaPengguna(); ht.appendChild(el('span')).textContent = 'Profil saya'; h.appendChild(ht); s.appendChild(h);
        s.appendChild(el('div', 'bn-sep'));
        lainnya.forEach((b) => s.appendChild(itemSheet(b.src)));
        if (window.KPProfil) KPProfil.segarTema();
        if (ddProfil) ddProfil.querySelectorAll('button[data-a]').forEach((b) => {
            if (b.hidden) return;
            if (b.dataset.a === 'logout') s.appendChild(el('div', 'bn-sep'));
            const x = el('button', 'bn-item' + (b.classList.contains('danger') && b.dataset.a === 'logout' ? ' bahaya' : '')); x.type = 'button';
            const sv = b.querySelector('svg'); if (sv) x.appendChild(sv.cloneNode(true));
            x.appendChild(el('span')).textContent = b.textContent.trim();
            x.addEventListener('click', () => { tutupSheet(); b.click(); }); s.appendChild(x);
        });
    }));
    bawah.appendChild(tp);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupSheet(); });

    // ---------- status aktif & lencana ikut menu asli ----------
    let jadwal = 0;
    function sinkron() {
        jadwal = 0;
        sinkronan.forEach((p) => {
            if (!p.o) return;
            if (p.jenis === 'aktif') p.c.classList.toggle('active', p.o.classList.contains('active'));
            else if (p.jenis === 'grup') p.c.classList.toggle('active', !!p.o.querySelector('.nav-sub.active') || p.o.classList.contains('active'));
            else if (p.jenis === 'badge') { p.c.textContent = p.o.textContent; p.c.hidden = p.o.hidden; }
        });
    }
    new MutationObserver(() => { if (!jadwal) jadwal = requestAnimationFrame(sinkron); }).observe(sb, { subtree: true, attributes: true, childList: true, characterData: true });
    window.addEventListener('hashchange', () => setTimeout(sinkron, 0));

    document.body.appendChild(atas); letakkanKanan(); document.body.appendChild(bd); document.body.appendChild(sheet); document.body.appendChild(bawah);
    sinkron(); segarNotif(window.kampuslyNotif);
    if (window.lucide) lucide.createIcons();
    window.addEventListener('load', () => { if (window.lucide) lucide.createIcons(); sinkron(); });
})();
