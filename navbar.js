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
    const singkat = (t) => t.replace(/^Pinjam\s+/i, '').replace(/\s*Peminjaman$/i, '').replace(/^Pesan$/, 'Pesan').trim() || t;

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
        if (b.jenis === 'link') { utama.appendChild(linkAtas(b.src)); return; }
        const g = el('div', kelas(b.src, 'tn-grup'));
        const btn = el('button', 'tn-link tn-induk'); btn.type = 'button'; btn.setAttribute('aria-haspopup', 'true');
        btn.appendChild(ikon(b.induk)); btn.appendChild(label(b.induk, 'tn-label')); btn.appendChild(ikonCaret());
        const m = el('div', 'tn-menu'), isi = el('div', 'tn-menu-isi');
        b.subs.forEach((s) => isi.appendChild(linkAtas(s))); m.appendChild(isi); g.appendChild(btn); g.appendChild(m);
        btn.addEventListener('click', (e) => { e.stopPropagation(); const buka = !g.classList.contains('buka'); document.querySelectorAll('.tn-grup.buka').forEach((x) => x.classList.remove('buka')); g.classList.toggle('buka', buka); });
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
    document.addEventListener('click', () => document.querySelectorAll('.tn-grup.buka').forEach((x) => x.classList.remove('buka')));

    // ---------- bilah bawah ----------
    const bawah = el('nav', 'botnav'); bawah.setAttribute('aria-label', 'Navigasi utama');
    const bd = el('div', 'bn-backdrop'), sheet = el('div', 'bn-sheet');
    let terbuka = null;
    const tutupSheet = () => { sheet.classList.remove('show'); bd.classList.remove('show'); terbuka = null; };
    bd.addEventListener('click', tutupSheet);
    function bukaSheet(kunci, judul, isiFn) {
        if (terbuka === kunci) { tutupSheet(); return; }
        sheet.textContent = ''; if (judul) sheet.appendChild(el('h4')).textContent = judul;
        isiFn(sheet); terbuka = kunci; sheet.classList.add('show'); bd.classList.add('show');
        if (window.lucide) lucide.createIcons();
    }
    function itemSheet(src) {
        const a = el('a', kelas(src, 'bn-item')); a.href = src.getAttribute('href'); a.appendChild(ikon(src)); a.appendChild(label(src, 'bn-teks'));
        a.addEventListener('click', tutupSheet); return pasang(src, a, 'aktif');
    }
    const lainnya = [];
    butir.forEach((b) => {
        if (b.jenis === 'link' && /(^|\/)akun\.html/.test(b.src.getAttribute('href'))) { lainnya.push(b); return; }   // jarang dipakai -> "Lainnya"
        let t;
        if (b.jenis === 'link') {
            t = el('a', kelas(b.src, 'bn-tab')); t.href = b.src.getAttribute('href'); t.appendChild(ikon(b.src));
            const l = el('span', 'bn-label'); l.textContent = singkat(teks(b.src)); t.appendChild(l);
            const bg = lencana(b.src, 'bn-badge'); if (bg) t.appendChild(bg);
            pasang(b.src, t, 'aktif');
        } else {
            t = el('button', kelas(b.src, 'bn-tab')); t.type = 'button'; t.appendChild(ikon(b.induk));
            const l = el('span', 'bn-label'); l.textContent = singkat(teks(b.induk)); t.appendChild(l);
            t.addEventListener('click', () => bukaSheet(b.src.dataset.grup, teks(b.induk), (s) => b.subs.forEach((x) => s.appendChild(itemSheet(x)))));
            pasang(b.src, t, 'grup');
        }
        bawah.appendChild(t);
    });
    // "Lainnya": kelola akun (bila ada), ganti tema, keluar
    const tl = el('button', 'bn-tab'); tl.type = 'button';
    tl.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg><span class="bn-label">Lainnya</span>';
    tl.addEventListener('click', () => bukaSheet('lainnya', 'Lainnya', (s) => {
        lainnya.forEach((b) => s.appendChild(itemSheet(b.src)));
        const tema = document.getElementById('themeToggle');
        if (tema) { const x = el('button', 'bn-item'); x.type = 'button'; x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><span>Ganti tema gelap/terang</span>'; x.addEventListener('click', () => { tutupSheet(); tema.click(); }); s.appendChild(x); }
        if (keluar) { const x = el('button', 'bn-item'); x.type = 'button'; x.appendChild(ikon(keluar)); x.appendChild(label(keluar, 'bn-teks')); x.addEventListener('click', () => { tutupSheet(); keluar.click(); }); s.appendChild(x); }
    }));
    bawah.appendChild(tl);
    pasang(lainnya.length ? lainnya[0].src : null, tl, 'aktif');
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
    sinkron();
    if (window.lucide) lucide.createIcons();
    window.addEventListener('load', () => { if (window.lucide) lucide.createIcons(); sinkron(); });
})();
