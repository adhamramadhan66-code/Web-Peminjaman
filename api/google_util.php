<?php
/**
 * Bantuan "Masuk dengan Google" (Google Identity Services).
 * Client ID disimpan di tabel pengaturan (kunci google_client_id) dan diisi admin lewat halaman Kelola Akun.
 * Token (ID token) dari browser diperiksa ke Google: oauth2.googleapis.com/tokeninfo.
 */
const DOMAIN_KAMPUS = 'tsu.ac.id';

function email_kampus(string $email): bool
{
    return (bool) preg_match('/^[a-z0-9._-]+@' . preg_quote(DOMAIN_KAMPUS, '/') . '$/i', $email);
}

function google_client_id(PDO $pdo): string
{
    // Cara utama: berkas api/config_google.php berisi  <?php const GOOGLE_CLIENT_ID = '...';  (diisi sekali oleh pengelola web)
    if (is_file(__DIR__ . '/config_google.php')) { require_once __DIR__ . '/config_google.php'; if (defined('GOOGLE_CLIENT_ID') && trim((string) GOOGLE_CLIENT_ID) !== '') return trim((string) GOOGLE_CLIENT_ID); }
    $s = $pdo->prepare("SELECT nilai FROM pengaturan WHERE kunci = 'google_client_id'");
    $s->execute();
    return trim((string) $s->fetchColumn());
}

function google_simpan_client_id(PDO $pdo, string $id): void
{
    $pdo->prepare("DELETE FROM pengaturan WHERE kunci = 'google_client_id'")->execute();
    if ($id !== '') $pdo->prepare("INSERT INTO pengaturan (kunci, nilai) VALUES ('google_client_id', ?)")->execute([$id]);
}

/** Mengambil isi URL (curl, atau file_get_contents bila curl tidak ada). Mengembalikan [status, isi]. */
function http_ambil(string $url, array $header = []): array
{
    if (function_exists('curl_init')) {
        $c = curl_init($url);
        curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_CONNECTTIMEOUT => 6, CURLOPT_HTTPHEADER => $header]);
        $isi = curl_exec($c);
        $kode = (int) curl_getinfo($c, CURLINFO_HTTP_CODE);
        $err = curl_error($c);
        curl_close($c);
        if ($isi === false) return [0, $err];
        return [$kode, (string) $isi];
    }
    $ctx = stream_context_create(['http' => ['timeout' => 10, 'ignore_errors' => true, 'header' => implode("\r\n", $header)]]);
    $isi = @file_get_contents($url, false, $ctx);
    $kode = 0;
    foreach ($http_response_header ?? [] as $h) if (preg_match('#^HTTP/\S+\s+(\d{3})#', $h, $m)) $kode = (int) $m[1];
    return [$kode, $isi === false ? 'tidak dapat terhubung' : (string) $isi];
}

/** Memeriksa ID token Google. Mengembalikan ['email','nama'] atau string pesan galat. */
function google_verifikasi(string $token, string $clientId)
{
    if ($clientId === '') return 'Masuk dengan Google belum diatur oleh admin.';
    if ($token === '' || strlen($token) > 4096) return 'Token Google tidak valid.';
    [$kode, $isi] = http_ambil('https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($token));
    if ($kode === 0) return 'Server tidak dapat menghubungi Google (' . $isi . '). Periksa koneksi internet atau pengaturan sertifikat SSL PHP.';
    $d = json_decode($isi, true);
    if ($kode !== 200 || !is_array($d)) return 'Token Google ditolak. Coba masuk lagi.';
    if (($d['aud'] ?? '') !== $clientId) return 'Token Google bukan untuk aplikasi ini (Client ID tidak cocok).';
    if (!in_array($d['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) return 'Penerbit token Google tidak valid.';
    if ((int) ($d['exp'] ?? 0) < time()) return 'Token Google sudah kedaluwarsa. Coba masuk lagi.';
    if (!in_array((string) ($d['email_verified'] ?? ''), ['true', '1'], true)) return 'Email Google belum terverifikasi.';
    $email = mb_strtolower(trim((string) ($d['email'] ?? '')));
    if (!email_kampus($email)) return 'Gunakan akun Google kampus (@' . DOMAIN_KAMPUS . ').';
    $nama = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) ($d['name'] ?? ''))), 0, 80);
    if (mb_strlen($nama) < 2) $nama = mb_substr(explode('@', $email)[0], 0, 80);
    return ['email' => $email, 'nama' => $nama];
}

/** Memeriksa access token Google (tombol Google buatan sendiri). Mengembalikan ['email','nama'] atau string pesan galat. */
function google_verifikasi_akses(string $token, string $clientId)
{
    if ($clientId === '') return 'Masuk dengan Google belum diatur oleh admin.';
    if ($token === '' || strlen($token) > 4096) return 'Token Google tidak valid.';
    [$kode, $isi] = http_ambil('https://oauth2.googleapis.com/tokeninfo?access_token=' . rawurlencode($token));
    if ($kode === 0) return 'Server tidak dapat menghubungi Google (' . $isi . ').';
    $d = json_decode($isi, true);
    if ($kode !== 200 || !is_array($d)) return 'Token Google ditolak. Coba masuk lagi.';
    if (($d['aud'] ?? ($d['azp'] ?? '')) !== $clientId) return 'Token Google bukan untuk aplikasi ini (Client ID tidak cocok).';
    if ((int) ($d['expires_in'] ?? 0) <= 0) return 'Token Google sudah kedaluwarsa. Coba masuk lagi.';
    if (!in_array((string) ($d['email_verified'] ?? ''), ['true', '1'], true)) return 'Email Google belum terverifikasi.';
    $email = mb_strtolower(trim((string) ($d['email'] ?? '')));
    if (!email_kampus($email)) return 'Gunakan akun Google kampus (@' . DOMAIN_KAMPUS . ').';
    $nama = '';
    [$k2, $i2] = http_ambil('https://www.googleapis.com/oauth2/v3/userinfo', ['Authorization: Bearer ' . $token]);
    if ($k2 === 200 && is_array($u = json_decode($i2, true))) $nama = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) ($u['name'] ?? ''))), 0, 80);
    if (mb_strlen($nama) < 2) $nama = mb_substr(explode('@', $email)[0], 0, 80);
    return ['email' => $email, 'nama' => $nama];
}
