<?php
/**
 * API akun & sesi login.
 *   GET  api/auth.php                          -> { pengguna } akun yang sedang masuk (401 bila belum)
 *   POST api/auth.php {aksi: masuk,  email, sandi}
 *   POST api/auth.php {aksi: daftar, nama, email, sandi}   -> membuat akun "pengguna" lalu langsung masuk
 *   POST api/auth.php {aksi: google, credential}           -> masuk dengan akun Google kampus (@tsu.ac.id); akun baru = pemohon
 *   GET  api/auth.php?google=1                              -> {client_id, domain} (publik)
 *   POST api/auth.php {aksi: keluar}
 * Akun yang mendaftar sendiri berperan "pengguna" atau "pemohon" (pemohon mobil dinas, bila {peran: pemohon} dikirim). Peran "admin" hanya bisa diberikan
 * lewat database (kolom peran di tabel pengguna).
 */
require __DIR__ . '/sesi.php';
require __DIR__ . '/google_util.php';

const SANDI_MIN = 8;
const SANDI_MAKS = 72;     // batas aman bcrypt

function teks_rapi($v, int $maks): string
{
    return mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $v)), 0, $maks);
}

/** Menandai akun ini sebagai yang sedang masuk (sesi baru agar id sesi lama tidak bisa dipakai ulang). */
function mulai_sesi_akun(array $r): void
{
    sesi_buka(true);
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $r['id'];
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['google'])) {   // publik: dipakai halaman login untuk tombol Google
        $hasil = ['client_id' => google_client_id(db()), 'domain' => DOMAIN_KAMPUS];
        if (isset($_GET['cek']) && in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {   // diagnosis: hanya dari komputer ini
            $berkas = __DIR__ . DIRECTORY_SEPARATOR . 'config_google.php';
            $hasil['cek'] = ['mencari_berkas' => $berkas, 'berkas_ada' => is_file($berkas), 'isi_berkas_terbaca' => is_file($berkas) ? (defined('GOOGLE_CLIENT_ID') ? 'ya' : 'tidak (baris const GOOGLE_CLIENT_ID tidak ditemukan)') : '-',
                'berkas_mirip' => array_values(array_filter(scandir(__DIR__), fn($f) => stripos($f, 'google') !== false))];
        }
        kirim_json($hasil);
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $p = pengguna_sekarang();
        if (!$p) kirim_json(['error' => 'Belum masuk.', 'login' => true], 401);
        kirim_json(['pengguna' => $p]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') kirim_json(['error' => 'Metode tidak didukung.'], 405);

    $in = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($in)) kirim_json(['error' => 'Data JSON tidak valid.'], 400);
    $pdo = db();

    switch ($in['aksi'] ?? '') {
        case 'masuk':
            $email = mb_strtolower(trim((string) ($in['email'] ?? '')));
            $sandi = (string) ($in['sandi'] ?? '');
            if ($email === '' || $sandi === '') kirim_json(['error' => 'Masukkan alamat email dan kata sandi terlebih dahulu.'], 422);

            $s = $pdo->prepare('SELECT id, nama, email, sandi, peran FROM pengguna WHERE email = ?');
            $s->execute([$email]);
            $r = $s->fetch();
            if (!$r || !password_verify($sandi, $r['sandi'])) {
                usleep(400000);   // memperlambat tebak-tebakan kata sandi
                kirim_json(['error' => 'Email atau kata sandi salah.'], 401);
            }
            mulai_sesi_akun($r);
            kirim_json(['ok' => true, 'pengguna' => data_pengguna($r)]);

        case 'daftar':
            // Pendaftaran email+sandi tidak memverifikasi kepemilikan email, jadi dimatikan; akun baru lewat Google kampus.
            if (!(defined('IZINKAN_DAFTAR_SANDI') && IZINKAN_DAFTAR_SANDI)) kirim_json(['error' => 'Pendaftaran dengan kata sandi dinonaktifkan. Gunakan tombol Masuk dengan Google (akun kampus).'], 403);
            $nama = teks_rapi($in['nama'] ?? '', 80);
            $email = mb_strtolower(trim((string) ($in['email'] ?? '')));
            $sandi = (string) ($in['sandi'] ?? '');
            if (mb_strlen($nama) < 2) kirim_json(['error' => 'Nama lengkap minimal 2 karakter.'], 422);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 120) kirim_json(['error' => 'Alamat email tidak valid.'], 422);
            if (mb_strlen($sandi) < SANDI_MIN) kirim_json(['error' => 'Kata sandi minimal ' . SANDI_MIN . ' karakter.'], 422);
            if (strlen($sandi) > SANDI_MAKS) kirim_json(['error' => 'Kata sandi terlalu panjang (maksimal ' . SANDI_MAKS . ' karakter).'], 422);

            $s = $pdo->prepare('SELECT 1 FROM pengguna WHERE email = ?');
            $s->execute([$email]);
            if ($s->fetchColumn()) kirim_json(['error' => 'Email ini sudah terdaftar. Silakan masuk.'], 409);

            $peranBaru = ($in['peran'] ?? '') === 'pemohon' ? 'pemohon' : 'pengguna';   // "admin" tidak pernah bisa dipilih dari sini
            if ($peranBaru === 'pemohon' && !email_kampus($email)) kirim_json(['error' => 'Mobil dinas hanya untuk akun kampus (nim.nama@' . DOMAIN_KAMPUS . '). Gunakan email kampus atau tombol Google.'], 422);
            try {
                $pdo->prepare('INSERT INTO pengguna (nama, email, sandi, peran, dibuat) VALUES (?, ?, ?, ?, ?)')
                    ->execute([$nama, $email, password_hash($sandi, PASSWORD_DEFAULT), $peranBaru, date('Y-m-d H:i:s')]);
            } catch (PDOException $e) {
                // dua pendaftaran dengan email sama pada detik yang sama: indeks UNIQUE menolak yang kedua
                if ((string) $e->getCode() === '23000') kirim_json(['error' => 'Email ini sudah terdaftar. Silakan masuk.'], 409);
                throw $e;
            }
            $r = ['id' => (int) $pdo->lastInsertId(), 'nama' => $nama, 'email' => $email, 'peran' => $peranBaru];
            mulai_sesi_akun($r);
            kirim_json(['ok' => true, 'pengguna' => data_pengguna($r)]);

        case 'google':
            // 1) verifikasi token Google (access_token dari tombol buatan sendiri, atau credential dari tombol resmi)
            $cid = google_client_id($pdo);
            $hasil = isset($in['access_token']) ? google_verifikasi_akses((string) $in['access_token'], $cid) : google_verifikasi((string) ($in['credential'] ?? ''), $cid);
            if (is_string($hasil)) kirim_json(['error' => $hasil], 401);
            $s = $pdo->prepare('SELECT id, nama, email, peran FROM pengguna WHERE email = ?');
            $s->execute([$hasil['email']]);
            $r = $s->fetch();
            if (!$r) {
                // 2) akun baru: wajib registrasi (nama, nomor telepon, unit) sebelum dibuatkan akun
                $d = $in['daftar'] ?? null;
                if (!is_array($d)) kirim_json(['perlu_daftar' => true, 'email' => $hasil['email'], 'nama' => $hasil['nama']]);
                $nama = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) ($d['nama'] ?? ''))), 0, 80);
                $tel = preg_replace('/[\s\-]/', '', (string) ($d['telepon'] ?? ''));
                $unit = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) ($d['unit'] ?? ''))), 0, 100);
                if (mb_strlen($nama) < 2) kirim_json(['error' => 'Nama lengkap minimal 2 karakter.', 'perlu_daftar' => true], 422);
                if (!preg_match('/^(\+62|62|0)8[0-9]{7,12}$|^\+?[0-9]{9,15}$/', $tel)) kirim_json(['error' => 'Nomor telepon/WhatsApp tidak valid (contoh 081234567890).', 'perlu_daftar' => true], 422);
                if (mb_strlen($unit) < 2) kirim_json(['error' => 'Isi fakultas / program studi / unit kerja.', 'perlu_daftar' => true], 422);
                $peranBaru = ($d['mode'] ?? '') === 'ruang' ? 'pengguna' : 'pemohon';
                // admin pertama: email di ADMIN_AWAL_EMAIL (api/config_db.php) saat belum ada admin sama sekali
                if (ADMIN_AWAL_EMAIL !== '' && $hasil['email'] === mb_strtolower(ADMIN_AWAL_EMAIL) && (int) $pdo->query("SELECT COUNT(*) FROM pengguna WHERE peran = 'admin'")->fetchColumn() === 0) $peranBaru = 'admin';
                $pdo->prepare('INSERT INTO pengguna (nama, email, sandi, peran, google, telepon, unit, dibuat) VALUES (?, ?, ?, ?, 1, ?, ?, ?)')
                    ->execute([$nama, $hasil['email'], password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT), $peranBaru, $tel, $unit, date('Y-m-d H:i:s')]);
                $r = ['id' => (int) $pdo->lastInsertId(), 'nama' => $nama, 'email' => $hasil['email'], 'peran' => $peranBaru];
            }
            // 3) akun lama (bukan admin): peran mengikuti tab yang dipakai masuk, supaya tab Ruang -> pengguna & tab Mobil -> pemohon
            $mode = (string) ($in['mode'] ?? ($in['daftar']['mode'] ?? ''));
            if (in_array($mode, ['ruang', 'mobil'], true) && in_array($r['peran'], ['pengguna', 'pemohon'], true)) {
                $peranTab = $mode === 'ruang' ? 'pengguna' : 'pemohon';
                if ($r['peran'] !== $peranTab) { $pdo->prepare('UPDATE pengguna SET peran = ? WHERE id = ?')->execute([$peranTab, $r['id']]); $r['peran'] = $peranTab; }
            }
            mulai_sesi_akun($r);
            kirim_json(['ok' => true, 'pengguna' => data_pengguna($r)]);

        case 'keluar':
            sesi_buka(true);
            $_SESSION = [];
            if (ini_get('session.use_cookies')) {
                $c = session_get_cookie_params();
                setcookie(session_name(), '', time() - 42000, $c['path'], $c['domain'], $c['secure'], $c['httponly']);
            }
            session_destroy();
            kirim_json(['ok' => true]);

        default:
            kirim_json(['error' => 'Aksi tidak dikenal.'], 400);
    }
} catch (Throwable $e) {
    kirim_json(['error' => galat_aman($e)], 500);
}
