<?php
/**
 * Kelola akun - khusus admin.
 *   GET  api/akun.php                                        -> { akun: [...], google: {client_id, domain} }
 *   POST api/akun.php {aksi: tambah, nama, email, peran: admin|pengguna|pemohon, sandi}      (akun dengan kata sandi)
 *   POST api/akun.php {aksi: tambah_google, email, nama?, peran?}                            (akun kampus yang masuk lewat Google; email @tsu.ac.id)
 *   POST api/akun.php {aksi: ubah, id, nama?, peran?, sandi?}
 *   POST api/akun.php {aksi: hapus, id}
 *   POST api/akun.php {aksi: client_id, client_id}           -> simpan Google Client ID
 */
require __DIR__ . '/sesi.php';
require __DIR__ . '/google_util.php';

const PERAN_AKUN = ['admin', 'pengguna', 'pemohon'];

/** "user" (pilihan di layar) -> pemohon bila email kampus (boleh mobil dinas), selain itu pengguna ruang. */
function peran_dari_pilihan(string $pilih, string $email): string
{
    if ($pilih === 'user') return email_kampus($email) ? 'pemohon' : 'pengguna';
    return $pilih;
}

function rapi(string $v, int $maks): string { return mb_substr(trim(preg_replace('/\s+/u', ' ', $v)), 0, $maks); }

try {
    $pdo = db();
    $admin = butuh_admin();
    // admin utama = yang ditetapkan di pengaturan (admin_utama_id) bila masih admin; kalau belum ada, admin pertama
    $utamaId = (int) $pdo->query("SELECT MIN(id) FROM pengguna WHERE peran = 'admin'")->fetchColumn();
    $tetap = (int) $pdo->query("SELECT nilai FROM pengaturan WHERE kunci = 'admin_utama_id'")->fetchColumn();
    if ($tetap > 0) { $c = $pdo->prepare("SELECT COUNT(*) FROM pengguna WHERE id = ? AND peran = 'admin'"); $c->execute([$tetap]); if ((int) $c->fetchColumn() === 1) $utamaId = $tetap; }
    $saya_utama = $admin['id'] === $utamaId;

    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $akun = $pdo->query('SELECT id, nama, email, peran, google, telepon, unit, dibuat FROM pengguna ORDER BY CASE peran WHEN \'admin\' THEN 0 WHEN \'pemohon\' THEN 1 ELSE 2 END, nama')->fetchAll();
        foreach ($akun as &$a) { $a['id'] = (int) $a['id']; $a['google'] = (int) $a['google'] === 1; $a['utama'] = $a['id'] === $utamaId; }
        unset($a);
        kirim_json(['akun' => $akun, 'google' => ['client_id' => google_client_id($pdo), 'domain' => DOMAIN_KAMPUS], 'saya' => $admin['id'], 'saya_utama' => $saya_utama]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') kirim_json(['error' => 'Metode tidak didukung.'], 405);
    $in = json_decode(file_get_contents('php://input') ?: '', true);
    if (!is_array($in)) kirim_json(['error' => 'Data JSON tidak valid.'], 400);

    $ada = function (string $email) use ($pdo): bool { $s = $pdo->prepare('SELECT 1 FROM pengguna WHERE email = ?'); $s->execute([$email]); return (bool) $s->fetchColumn(); };
    $tambah = function (string $nama, string $email, string $peran, string $sandi, int $google) use ($pdo): int {
        try {
            $pdo->prepare('INSERT INTO pengguna (nama, email, sandi, peran, google, dibuat) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$nama, $email, password_hash($sandi, PASSWORD_DEFAULT), $peran, $google, date('Y-m-d H:i:s')]);
        } catch (PDOException $e) {
            if ((string) $e->getCode() === '23000') kirim_json(['error' => 'Email ini sudah terdaftar.'], 409);
            throw $e;
        }
        return (int) $pdo->lastInsertId();
    };

    switch ($in['aksi'] ?? '') {
        case 'tambah':
            $nama = rapi((string) ($in['nama'] ?? ''), 80);
            $email = mb_strtolower(trim((string) ($in['email'] ?? '')));
            $peran = (string) ($in['peran'] ?? 'user');
            $sandi = (string) ($in['sandi'] ?? '');
            if (mb_strlen($nama) < 2) kirim_json(['error' => 'Nama lengkap minimal 2 karakter.'], 422);
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 120) kirim_json(['error' => 'Alamat email tidak valid.'], 422);
            $peran = peran_dari_pilihan($peran, $email);
            if (!in_array($peran, PERAN_AKUN, true)) kirim_json(['error' => 'Peran tidak dikenal.'], 422);
            if ($peran === 'admin' && !$saya_utama) kirim_json(['error' => 'Hanya admin utama yang dapat menambah admin.'], 403);
            if (mb_strlen($sandi) < 8 || strlen($sandi) > 72) kirim_json(['error' => 'Kata sandi 8 sampai 72 karakter.'], 422);
            if ($ada($email)) kirim_json(['error' => 'Email ini sudah terdaftar.'], 409);
            kirim_json(['ok' => true, 'id' => $tambah($nama, $email, $peran, $sandi, 0)]);

        case 'tambah_google':
            $email = mb_strtolower(trim((string) ($in['email'] ?? '')));
            $peran = peran_dari_pilihan((string) ($in['peran'] ?? 'user'), $email);
            if ($peran === 'admin' && !$saya_utama) kirim_json(['error' => 'Hanya admin utama yang dapat menambah admin.'], 403);
            if (!email_kampus($email)) kirim_json(['error' => 'Email harus berakhiran @' . DOMAIN_KAMPUS . ' (contoh 24100001.adham@' . DOMAIN_KAMPUS . ').'], 422);
            if (!in_array($peran, PERAN_AKUN, true)) kirim_json(['error' => 'Peran tidak dikenal.'], 422);
            $nama = rapi((string) ($in['nama'] ?? ''), 80);
            if (mb_strlen($nama) < 2) $nama = mb_substr(explode('@', $email)[0], 0, 80);
            if ($ada($email)) kirim_json(['error' => 'Email ini sudah terdaftar.'], 409);
            kirim_json(['ok' => true, 'id' => $tambah($nama, $email, $peran, bin2hex(random_bytes(16)), 1)]);

        case 'tambah_google_token':   // admin memilih akun lewat jendela "Pilih akun" Google; email & nama diambil dari token yang terverifikasi
            $h = google_verifikasi((string) ($in['credential'] ?? ''), google_client_id($pdo));
            if (is_string($h)) kirim_json(['error' => $h], 422);
            $peran = peran_dari_pilihan((string) ($in['peran'] ?? 'user'), $h['email']);
            if ($peran === 'admin' && !$saya_utama) kirim_json(['error' => 'Hanya admin utama yang dapat menambah admin.'], 403);
            if ($ada($h['email'])) kirim_json(['error' => $h['email'] . ' sudah terdaftar.'], 409);
            kirim_json(['ok' => true, 'id' => $tambah($h['nama'], $h['email'], $peran, bin2hex(random_bytes(16)), 1), 'email' => $h['email']]);

        case 'ubah':
            $id = (int) ($in['id'] ?? 0);
            $s = $pdo->prepare('SELECT id, nama, email, peran FROM pengguna WHERE id = ?'); $s->execute([$id]);
            $r = $s->fetch();
            if (!$r) kirim_json(['error' => 'Akun tidak ditemukan.'], 404);
            $nama = array_key_exists('nama', $in) ? rapi((string) $in['nama'], 80) : $r['nama'];
            $peran = array_key_exists('peran', $in) ? peran_dari_pilihan((string) $in['peran'], $r['email']) : $r['peran'];
            if (mb_strlen($nama) < 2) kirim_json(['error' => 'Nama lengkap minimal 2 karakter.'], 422);
            if (!in_array($peran, PERAN_AKUN, true)) kirim_json(['error' => 'Peran tidak dikenal.'], 422);
            if (($r['peran'] === 'admin' || $peran === 'admin') && !$saya_utama && $id !== $admin['id']) kirim_json(['error' => 'Hanya admin utama yang dapat mengubah admin.'], 403);
            if ($peran === 'admin' && $r['peran'] !== 'admin' && !$saya_utama) kirim_json(['error' => 'Hanya admin utama yang dapat menambah admin.'], 403);
            if ($r['peran'] === 'admin' && $peran !== 'admin') {
                if ($id === $utamaId) kirim_json(['error' => 'Admin utama tidak dapat diturunkan perannya.'], 422);
                if ($id === $admin['id']) kirim_json(['error' => 'Anda tidak dapat menurunkan peran akun Anda sendiri.'], 422);
            }
            $pdo->prepare('UPDATE pengguna SET nama = ?, peran = ? WHERE id = ?')->execute([$nama, $peran, $id]);
            if (!empty($in['sandi'])) {
                $sandi = (string) $in['sandi'];
                if (mb_strlen($sandi) < 8 || strlen($sandi) > 72) kirim_json(['error' => 'Kata sandi 8 sampai 72 karakter.'], 422);
                $pdo->prepare('UPDATE pengguna SET sandi = ? WHERE id = ?')->execute([password_hash($sandi, PASSWORD_DEFAULT), $id]);
            }
            kirim_json(['ok' => true]);

        case 'hapus':
            $id = (int) ($in['id'] ?? 0);
            if ($id === $admin['id']) kirim_json(['error' => 'Anda tidak dapat menghapus akun yang sedang dipakai.'], 422);
            if ($id === $utamaId) kirim_json(['error' => 'Admin utama tidak dapat dihapus.'], 422);
            $s = $pdo->prepare('SELECT peran FROM pengguna WHERE id = ?'); $s->execute([$id]);
            $peran = $s->fetchColumn();
            if ($peran === false) kirim_json(['error' => 'Akun tidak ditemukan.'], 404);
            if ($peran === 'admin' && !$saya_utama) kirim_json(['error' => 'Hanya admin utama yang dapat menghapus admin.'], 403);
            $pdo->prepare('DELETE FROM pengguna WHERE id = ?')->execute([$id]);
            kirim_json(['ok' => true]);

        case 'jadikan_utama':
            if (!$saya_utama) kirim_json(['error' => 'Hanya admin utama yang dapat menyerahkan peran admin utama.'], 403);
            $id = (int) ($in['id'] ?? 0);
            $c = $pdo->prepare('SELECT COUNT(*) FROM pengguna WHERE id = ?'); $c->execute([$id]);
            if ((int) $c->fetchColumn() !== 1) kirim_json(['error' => 'Akun tidak ditemukan.'], 404);
            $pdo->prepare("UPDATE pengguna SET peran = 'admin' WHERE id = ?")->execute([$id]);
            $pdo->prepare("DELETE FROM pengaturan WHERE kunci = 'admin_utama_id'")->execute();
            $pdo->prepare("INSERT INTO pengaturan (kunci, nilai) VALUES ('admin_utama_id', ?)")->execute([(string) $id]);
            kirim_json(['ok' => true]);

        case 'client_id':
            if (!$saya_utama) kirim_json(['error' => 'Hanya admin utama.'], 403);
            $cid = trim((string) ($in['client_id'] ?? ''));
            if ($cid !== '' && !preg_match('/^[A-Za-z0-9._-]{10,200}$/', $cid)) kirim_json(['error' => 'Client ID tidak valid (contoh: 1234-abc.apps.googleusercontent.com).'], 422);
            google_simpan_client_id($pdo, $cid);
            kirim_json(['ok' => true]);

        default:
            kirim_json(['error' => 'Aksi tidak dikenal.'], 400);
    }
} catch (Throwable $e) {
    kirim_json(['error' => $e->getMessage()], 500);
}
