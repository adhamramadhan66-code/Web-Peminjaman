<?php
/**
 * Pengaturan server (database, akun admin pertama).
 *
 * Langkah di hosting:
 * 1. Salin berkas ini menjadi  api/config_db.php  (berkas itu tidak ikut ke GitHub).
 * 2. Isi dengan data database dari penyedia hosting (nama database, user, password).
 * 3. Isi ADMIN_AWAL_EMAIL dengan email kampus admin pertama: saat ia login dengan Google untuk pertama kali
 *    (dan belum ada admin lain), akunnya otomatis menjadi admin utama. Setelah itu admin lain bisa ditambah dari menu Kelola Akun.
 */
define('MYSQL_HOST', 'localhost');
define('MYSQL_PORT', 3306);
define('MYSQL_NAME', 'ISI-NAMA-DATABASE');
define('MYSQL_USER', 'ISI-USER-DATABASE');
define('MYSQL_PASS', 'ISI-PASSWORD-DATABASE');
define('ADMIN_AWAL_EMAIL', 'nim.nama@tsu.ac.id');
