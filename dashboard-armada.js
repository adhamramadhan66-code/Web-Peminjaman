/* Dashboard admin: grafik ringkas Mobil Dinas (CSS murni, tanpa library). */
(function () {
    'use strict';
    const sec = document.getElementById('armadaDash');
    if (!sec) return;
    const $ = (id) => document.getElementById(id);
    let peran = '';
    try { peran = (JSON.parse(sessionStorage.getItem('kampuslyCurrentUser') || '{}') || {}).peran || ''; } catch (e) {}
    if (peran !== 'admin') { sec.hidden = true; return; }
    const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const el = (tag, t, cls) => { const e = document.createElement(tag); if (t != null) e.textContent = t; if (cls) e.className = cls; return e; };

    function batang(box, data, label, tampil) {
        box.textContent = '';
        const maks = Math.max(1, ...data.map((d) => d.n));
        data.forEach((d, i) => {
            const c = el('div', null, 'ad-col');
            c.title = d.tip;
            c.appendChild(el('small', d.n > 0 ? d.n : ''));
            const b = el('i'); b.style.height = Math.max(3, Math.round(d.n / maks * 80)) + '%';
            if (!d.n) b.className = 'nol';
            c.appendChild(b);
            c.appendChild(el('em', tampil(i) ? label(d) : ' '));
            box.appendChild(c);
        });
    }

    function isi(d) {
        $('adJalan').textContent = d.jalan;
        $('adMenunggu').textContent = d.status.menunggu;
        $('adSetuju').textContent = d.status.disetujui;
        $('adTolak').textContent = d.status.ditolak;

        const hari = Object.entries(d.hari).map(([k, n]) => { const t = new Date(k + 'T00:00:00'); return { n, tgl: t.getDate(), tip: t.getDate() + ' ' + BLN[t.getMonth()] + ': ' + n + ' perjalanan' }; });
        batang($('adHari'), hari, (x) => x.tgl, (i) => i % 2 === 0);
        const bulan = Object.entries(d.bulan).map(([k, n]) => ({ n, nama: BLN[Number(k.slice(5)) - 1], tip: BLN[Number(k.slice(5)) - 1] + ' ' + k.slice(0, 4) + ': ' + n + ' perjalanan' }));
        batang($('adBulan'), bulan, (x) => x.nama, () => true);

        const maks = Math.max(1, ...d.armada.map((a) => a.bulan_ini));
        const ha = $('adArmada'); ha.textContent = '';
        d.armada.forEach((a) => {
            const r = el('div', null, 'ad-row'); r.title = a.nama;
            r.appendChild(el('span', a.kode));
            const tr = el('div', null, 'tr'), i = el('i'); i.style.width = Math.round(a.bulan_ini / maks * 100) + '%'; tr.appendChild(i); r.appendChild(tr);
            r.appendChild(el('b', a.bulan_ini));
            ha.appendChild(r);
        });

        const ul = $('adTerbaru'); ul.textContent = '';
        if (!d.terbaru.length) ul.appendChild(el('li', 'Belum ada pengajuan.'));
        d.terbaru.forEach((r) => {
            const li = el('li'), dv = el('div');
            dv.appendChild(el('strong', r.tujuan || '-'));
            dv.appendChild(el('small', (r.kode || '') + ' · ' + r.tanggal + ' ' + r.mulai + (r.pemohon ? ' · ' + r.pemohon : '')));
            li.appendChild(dv);
            li.appendChild(el('span', r.status, 'ad-st ' + r.status));
            ul.appendChild(li);
        });
    }

    fetch('api/armada.php?statistik=1', { credentials: 'same-origin', cache: 'no-store' })
        .then((r) => r.ok ? r.json() : Promise.reject())
        .then(isi)
        .catch(() => { sec.hidden = true; });
})();
