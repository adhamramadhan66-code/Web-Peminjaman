/* Kelola akun (admin): daftar, tambah, ubah, hapus, tambah akun Google, dan pengaturan Google Client ID. */
(function () {
    'use strict';
    const { el, api, toast } = window.KP;
    const $ = (id) => document.getElementById(id);
    const API = 'api/akun.php';
    const label = (a) => a.peran === 'admin' ? (a.utama ? 'Admin utama' : 'Admin') : 'User';
    const state = { akun: [], saya: 0, sayaUtama: false, filter: 'semua', cari: '', mode: 'tambah', google: false, edit: null };

    function render() {
        const q = state.cari.trim().toLowerCase();
        const rows = state.akun.filter((a) => (state.filter === 'semua' || (state.filter === 'admin') === (a.peran === 'admin')) && (!q || (a.nama + ' ' + a.email).toLowerCase().includes(q)));
        const body = $('akunBody'); body.textContent = '';
        if (!rows.length) { const tr = el('tr', 'empty-row'), td = el('td', null, 'Tidak ada akun.'); td.colSpan = 5; tr.appendChild(td); body.appendChild(tr); }
        rows.forEach((a) => {
            const tr = el('tr');
            const n = el('td'); n.appendChild(el('strong', null, a.nama)); if (a.id === state.saya) n.appendChild(el('span', 'akun-ket', ' (Anda)')); tr.appendChild(n);
            tr.appendChild(el('td', null, a.email));
            const p = el('td'); p.appendChild(el('span', 'chip-peran ' + (a.peran === 'admin' ? 'admin' : 'pemohon'), label(a))); tr.appendChild(p);
            tr.appendChild(el('td', null, a.google ? 'Google kampus' : 'Kata sandi'));
            const ak = el('td', 'aksi');
            const bisaUbah = a.peran !== 'admin' || state.sayaUtama || a.id === state.saya;
            if (bisaUbah) { const ub = el('button', 'btn', 'Ubah'); ub.type = 'button'; ub.addEventListener('click', () => buka('ubah', a)); ak.appendChild(ub); }
            if (a.id !== state.saya && !a.utama && (a.peran !== 'admin' || state.sayaUtama)) { ak.appendChild(document.createTextNode(' ')); const hp = el('button', 'btn danger', 'Hapus'); hp.type = 'button'; hp.addEventListener('click', () => hapus(a)); ak.appendChild(hp); }
            tr.appendChild(ak); body.appendChild(tr);
        });
        $('akunInfo').textContent = state.akun.length + ' akun · ' + state.akun.filter((a) => a.peran === 'admin').length + ' admin · ' + state.akun.filter((a) => a.peran !== 'admin').length + ' user';
    }

    function tabs() {
        const box = $('peranTabs'); box.textContent = '';
        [['semua', 'Semua'], ['admin', 'Admin'], ['user', 'User']].forEach(([k, t]) => {
            const b = el('button', state.filter === k ? 'active' : '', t); b.type = 'button';
            b.addEventListener('click', () => { state.filter = k; tabs(); render(); }); box.appendChild(b);
        });
    }

    async function muat() {
        try {
            const d = await api(API);
            state.akun = d.akun; state.saya = d.saya; state.sayaUtama = d.saya_utama;
            render();
        } catch (err) { toast(err.message, true); }
    }

    function buka(mode, a) {
        state.mode = mode; state.edit = a || null;
        const ubah = mode === 'ubah';
        $('aNama').value = a ? a.nama : ''; $('aEmail').value = a ? a.email : ''; $('aEmail').disabled = ubah;
        $('aPeran').value = a && a.peran === 'admin' ? 'admin' : 'user';
        $('aPeran').querySelector('option[value="admin"]').hidden = !state.sayaUtama; $('aPeran').disabled = !!(a && a.utama); $('aSandi').value = '';
        $('aSandiLabel').textContent = ubah ? 'Kata sandi baru (kosongkan bila tidak diganti)' : 'Kata sandi';
        aturMode();
        $('aGalat').textContent = ''; $('akunModal').hidden = false; setTimeout(() => $('aNama').focus(), 30);
    }
    function aturMode() {
        const g = state.mode === 'google', ubah = state.mode === 'ubah';
        $('akunModalJudul').textContent = ubah ? 'Ubah akun' : g ? 'Tambah akun Google' : 'Tambah akun';
        $('aSandiWrap').hidden = g || (ubah && state.edit && state.edit.google);
        $('aCatatan').textContent = g ? 'Masukkan email kampus (nim.nama@tsu.ac.id). Orang ini masuk dengan tombol Google di halaman login, tanpa kata sandi.' : '';
        $('aEmail').placeholder = ubah ? '' : '24100001.nama@tsu.ac.id';
        $('aGoogleBlok').hidden = $('aGoogle').hidden = ubah;
        $('aGoogleTeks').textContent = g ? 'Pakai kata sandi biasa' : 'Lanjutkan dengan Google';
        $('aGoogle').querySelector('.g-logo').style.display = g ? 'none' : '';
    }
    const tutup = () => { $('akunModal').hidden = true; };

    async function simpan(e) {
        e.preventDefault();
        const btn = $('aSimpan'); btn.disabled = true; $('aGalat').textContent = '';
        const nama = $('aNama').value.trim(), email = $('aEmail').value.trim(), peran = $('aPeran').value, sandi = $('aSandi').value;
        try {
            if (state.mode === 'ubah') await api(API, { aksi: 'ubah', id: state.edit.id, nama, peran, sandi });
            else if (state.mode === 'google') await api(API, { aksi: 'tambah_google', email, nama, peran });
            else await api(API, { aksi: 'tambah', nama, email, peran, sandi });
            tutup(); toast('Akun disimpan.'); await muat();
        } catch (err) { $('aGalat').textContent = err.message; }
        finally { btn.disabled = false; }
    }

    async function hapus(a) {
        if (!confirm('Hapus akun ' + a.nama + ' (' + a.email + ')? Data peminjaman miliknya tetap tersimpan.')) return;
        try { await api(API, { aksi: 'hapus', id: a.id }); toast('Akun dihapus.'); await muat(); } catch (err) { toast(err.message, true); }
    }

    $('btnTambah').addEventListener('click', () => buka('tambah'));
    // Tombol Google ada di bagian bawah form: beralih antara "kata sandi" dan "akun Google" (tanpa kata sandi).
    $('aGoogle').addEventListener('click', () => {
        const g = state.mode !== 'google';
        state.mode = g ? 'google' : 'tambah'; aturMode();
    });
    $('aBatal').addEventListener('click', tutup);
    $('akunForm').addEventListener('submit', simpan);
    $('akunModal').addEventListener('mousedown', (e) => { if (e.target === $('akunModal')) tutup(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('akunModal').hidden) tutup(); });
    $('fCari').addEventListener('input', (e) => { state.cari = e.target.value; render(); });
    tabs(); muat();
})();
