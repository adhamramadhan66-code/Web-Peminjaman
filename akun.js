/* Kelola akun (admin): daftar, tambah, ubah, hapus, tambah akun Google, dan pengaturan Google Client ID. */
(function () {
    'use strict';
    const { el, api, toast } = window.KP;
    const $ = (id) => document.getElementById(id);
    const API = 'api/akun.php';
    const label = (a) => a.peran === 'admin' ? (a.utama ? 'Admin utama' : 'Admin') : a.peran === 'pemohon' ? 'Mobil Dinas' : 'Peminjam Ruang';
    const state = { gid: '', gsiMuat: false, akun: [], saya: 0, sayaUtama: false, filter: 'semua', cari: '', mode: 'tambah', google: false, edit: null };

    function render() {
        const q = state.cari.trim().toLowerCase();
        const rows = state.akun.filter((a) => (state.filter === 'semua' || a.peran === state.filter) && (!q || (a.nama + ' ' + a.email).toLowerCase().includes(q)));
        const body = $('akunBody'); body.textContent = '';
        if (!rows.length) { const tr = el('tr', 'empty-row'), td = el('td', null, 'Tidak ada akun.'); td.colSpan = 5; tr.appendChild(td); body.appendChild(tr); }
        rows.forEach((a) => {
            const tr = el('tr');
            const n = el('td'); n.appendChild(el('strong', null, a.nama)); if (a.id === state.saya) n.appendChild(el('span', 'akun-ket', ' (Anda)')); tr.appendChild(n);
            tr.appendChild(el('td', null, a.email));
            const p = el('td'); p.appendChild(el('span', 'chip-peran ' + a.peran, label(a))); tr.appendChild(p);
            tr.appendChild(el('td', null, a.google ? 'Google kampus' : 'Kata sandi'));
            const ak = el('td', 'aksi');
            const bisaUbah = a.peran !== 'admin' || state.sayaUtama || a.id === state.saya;
            if (state.sayaUtama && !a.utama) { const ut = el('button', 'btn', 'Jadikan admin utama'); ut.type = 'button'; ut.addEventListener('click', () => jadikanUtama(a)); ak.appendChild(ut); ak.appendChild(document.createTextNode(' ')); }
            if (bisaUbah) { const ub = el('button', 'btn', 'Ubah'); ub.type = 'button'; ub.addEventListener('click', () => buka('ubah', a)); ak.appendChild(ub); }
            if (a.id !== state.saya && !a.utama && (a.peran !== 'admin' || state.sayaUtama)) { ak.appendChild(document.createTextNode(' ')); const hp = el('button', 'btn danger', 'Hapus'); hp.type = 'button'; hp.addEventListener('click', () => hapus(a)); ak.appendChild(hp); }
            tr.appendChild(ak); body.appendChild(tr);
        });
        const n = (r) => state.akun.filter((a) => a.peran === r).length;
        $('akunInfo').textContent = state.akun.length + ' akun · ' + n('admin') + ' admin · ' + n('pengguna') + ' peminjam ruang · ' + n('pemohon') + ' mobil dinas';
    }

    function tabs() {
        const box = $('peranTabs'); box.textContent = '';
        [['semua', 'Semua'], ['admin', 'Admin'], ['pengguna', 'Peminjam Ruang'], ['pemohon', 'Mobil Dinas']].forEach(([k, t]) => {
            const c = k === 'semua' ? state.akun.length : state.akun.filter((a) => a.peran === k).length;
            const b = el('button', state.filter === k ? 'active' : '', t + ' (' + c + ')'); b.type = 'button';
            b.addEventListener('click', () => { state.filter = k; tabs(); render(); }); box.appendChild(b);
        });
    }

    async function muat() {
        try {
            const d = await api(API);
            state.akun = d.akun; state.saya = d.saya; state.sayaUtama = d.saya_utama; state.gid = d.google.client_id || '';
            render();
        } catch (err) { toast(err.message, true); }
    }

    function buka(mode, a) {
        state.mode = mode; state.edit = a || null;
        const ubah = mode === 'ubah';
        $('aNama').value = a ? a.nama : ''; $('aEmail').value = a ? a.email : ''; $('aEmail').disabled = ubah;
        $('aPeran').value = a ? a.peran : 'pengguna';
        $('aPeran').querySelector('option[value="admin"]').hidden = !state.sayaUtama; $('aPeran').disabled = !!(a && a.utama); $('aSandi').value = '';
        $('aSandiLabel').textContent = ubah ? 'Kata sandi baru (kosongkan bila tidak diganti)' : 'Kata sandi';
        aturMode();
        $('aGalat').textContent = ''; $('akunModal').hidden = false; setTimeout(() => $('aNama').focus(), 30);
    }
    // Tombol Google resmi: membuka jendela "Pilih akun" Google; akun @tsu.ac.id yang dipilih langsung ditambahkan.
    function pasangGoogleResmi() {
        const kotak = $('aGoogleResmi');
        if (!state.gid || state.mode === 'ubah') { kotak.hidden = true; return; }
        const siap = () => {
            if (!window.google || !google.accounts) return;
            google.accounts.id.initialize({ client_id: state.gid, hd: 'tsu.ac.id', ux_mode: 'popup', callback: async (resp) => {
                $('aGalat').textContent = '';
                try { const r = await api(API, { aksi: 'tambah_google_token', credential: resp.credential, peran: $('aPeran').value }); tutup(); toast('Akun ' + r.email + ' ditambahkan.'); await muat(); }
                catch (err) { $('aGalat').textContent = err.message; }
            } });
            kotak.textContent = '';
            google.accounts.id.renderButton(kotak, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 360, locale: 'id' });
            kotak.hidden = false; $('aGoogle').hidden = true;
        };
        if (window.google && window.google.accounts) return siap();
        if (state.gsiMuat) return;
        state.gsiMuat = true;
        const sk = document.createElement('script'); sk.src = 'https://accounts.google.com/gsi/client'; sk.async = true; sk.onload = siap; document.head.appendChild(sk);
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
        $('aGoogleResmi').hidden = true; if (state.gid && !ubah) pasangGoogleResmi();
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

    // Dialog konfirmasi di dalam halaman (menggantikan confirm() bawaan peramban yang mudah terblokir/terlewat)
    function tanya({ judul, nama, email, poin, ya, bahaya }) {
        return new Promise((selesai) => {
            const m = el('div', 'modal-akun konfirm'); m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true');
            const isi = el('div', 'modal-akun-isi');
            isi.appendChild(el('h3', null, judul));
            const orang = el('div', 'konfirm-orang'); orang.appendChild(el('strong', null, nama)); orang.appendChild(el('span', null, email)); isi.appendChild(orang);
            const ul = el('ul', 'konfirm-poin'); poin.forEach((t) => ul.appendChild(el('li', null, t))); isi.appendChild(ul);
            const aksi = el('div', 'akun-aksi');
            const bt = el('button', 'btn', 'Batal'); bt.type = 'button';
            const by = el('button', 'btn ' + (bahaya ? 'danger' : 'primary'), ya); by.type = 'button';
            aksi.appendChild(bt); aksi.appendChild(by); isi.appendChild(aksi); m.appendChild(isi); document.body.appendChild(m);
            const tutupIni = (hasil) => { document.removeEventListener('keydown', tombol); m.remove(); selesai(hasil); };
            const tombol = (e) => { if (e.key === 'Escape') tutupIni(false); };
            document.addEventListener('keydown', tombol);
            m.addEventListener('mousedown', (e) => { if (e.target === m) tutupIni(false); });
            bt.addEventListener('click', () => tutupIni(false));
            by.addEventListener('click', () => tutupIni(true));
            setTimeout(() => bt.focus(), 30);
        });
    }
    async function jadikanUtama(a) {
        const ok = await tanya({
            judul: 'Jadikan admin utama?', nama: a.nama, email: a.email, ya: 'Ya, jadikan admin utama',
            poin: [
                'Akun ini otomatis menjadi admin dan satu-satunya admin utama.',
                'Anda tetap admin, tetapi tidak lagi bisa menambah, mengubah, atau menghapus admin lain.',
                'Hanya admin utama baru yang bisa menyerahkan peran ini kembali. Pastikan akun ini bisa dipakai masuk.'
            ]
        });
        if (!ok) return;
        try { await api(API, { aksi: 'jadikan_utama', id: a.id }); toast(a.nama + ' sekarang admin utama.'); await muat(); } catch (err) { toast(err.message, true); }
    }
    async function hapus(a) {
        const ok = await tanya({
            judul: 'Hapus akun?', nama: a.nama, email: a.email, ya: 'Ya, hapus', bahaya: true,
            poin: ['Akun tidak bisa dipakai masuk lagi.', 'Data peminjaman milik akun ini tetap tersimpan.']
        });
        if (!ok) return;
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
