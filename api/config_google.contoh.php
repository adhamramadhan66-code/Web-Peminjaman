<?php
/**
 * Mengaktifkan "Masuk dengan Google" (jendela "Pilih akun" Google).
 *
 * Langkah:
 * 1. Salin berkas ini menjadi  api/config_google.php  (berkas itu tidak ikut ke GitHub).
 * 2. Ganti nilai di bawah dengan OAuth Client ID Anda (Google Cloud Console > APIs & Services > Credentials
 *    > Create credentials > OAuth client ID > Web application).
 * 3. Authorized JavaScript origins diisi alamat web ini, mis. http://localhost  (tanpa folder di belakangnya).
 *    Catatan: Google tidak menerima alamat http berakhiran .test (mis. http://web-peminjaman.test);
 *    buka web lewat http://localhost/... atau pakai https.
 */
const GOOGLE_CLIENT_ID = 'ISI-CLIENT-ID-ANDA.apps.googleusercontent.com';
