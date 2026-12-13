<?php
/**
 * Posisi mobil dinas untuk Beranda (baca saja, semua pengguna yang sudah masuk kecuali pemohon).
 *   GET api/armada_posisi.php[?tanggal=YYYY-MM-DD]
 * Hanya memuat data yang perlu untuk memantau: kode/nama armada, tujuan, posisi terakhir, waktu, jarak.
 * Identitas pemohon sengaja TIDAK dikirim (hanya admin yang melihatnya di halaman Mobil Dinas).
 */
require __DIR__ . '/db.php';
require __DIR__ . '/sesi.php';
require __DIR__ . '/armada_util.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

try {
    $p = butuh_login();
    if ($p['peran'] === 'pemohon') kirim_json(['error' => 'Tidak diizinkan.'], 403);
    $pdo = db();
    $kampus = ambil_kampus($pdo);
    $hariIni = date('Y-m-d');
    $tgl = $_GET['tanggal'] ?? $hariIni;
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tgl)) $tgl = $hariIni;

    $s = $pdo->query("SELECT p.*, a.kode AS armada_kode, a.nama AS armada_nama FROM pemakaian_armada p JOIN armada a ON a.id = p.armada_id
        WHERE p.status = 'disetujui' AND p.perjalanan = 'jalan' ORDER BY p.id");
    $jalan = [];
    foreach ($s->fetchAll() as $r) {
        $i = info_perjalanan($r, $kampus);
        $jalan[] = [
            'id' => (int) $r['id'], 'armada_kode' => $i['armada_kode'], 'armada_nama' => $i['armada_nama'],
            'tujuan' => $i['tujuan'], 'tujuan_lat' => $i['tujuan_lat'] ?? null, 'tujuan_lng' => $i['tujuan_lng'] ?? null,
            'pos_lat' => $i['pos_lat'] ?? null, 'pos_lng' => $i['pos_lng'] ?? null, 'pos_waktu' => $i['pos_waktu'] ?? '',
            'detik_lalu' => $i['detik_lalu'], 'gps_putus' => $i['gps_putus'],
            'jarak_tujuan' => $i['jarak_tujuan'], 'jarak_kampus' => $i['jarak_kampus'],
        ];
    }
    $q = $pdo->prepare("SELECT COUNT(*) FROM pemakaian_armada WHERE status = 'disetujui' AND tanggal <= ? AND tanggal_akhir >= ?");
    $q->execute([$tgl, $tgl]);
    $terjadwal = (int) $q->fetchColumn();
    $menunggu = (int) $pdo->query("SELECT COUNT(*) FROM pemakaian_armada WHERE status = 'menunggu'")->fetchColumn();
    $total = (int) $pdo->query('SELECT COUNT(*) FROM armada')->fetchColumn();

    kirim_json(['kampus' => $kampus, 'sekarang' => date('Y-m-d H:i:s'), 'tanggal' => $tgl, 'jalan' => $jalan,
        'terjadwal' => $terjadwal, 'menunggu' => $menunggu, 'total_armada' => $total]);
} catch (Throwable $e) {
    kirim_json(['error' => 'Data mobil dinas tidak dapat dimuat.'], 500);
}
