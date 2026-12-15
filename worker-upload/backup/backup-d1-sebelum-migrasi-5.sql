PRAGMA defer_foreign_keys=TRUE;
CREATE TABLE warga_auth (
  id TEXT PRIMARY KEY,
  no_urut INTEGER NOT NULL,
  peran TEXT NOT NULL DEFAULT 'warga',
  pin_hash TEXT NOT NULL
, nama TEXT, username TEXT, inisial TEXT, warna TEXT, kelurahan TEXT, titik_id TEXT, aktif INTEGER NOT NULL DEFAULT 1, token_versi INTEGER NOT NULL DEFAULT 0, dibuat TEXT, login_terakhir TEXT, foto_url TEXT);
INSERT INTO "warga_auth" ("id","no_urut","peran","pin_hash","nama","username","inisial","warna","kelurahan","titik_id","aktif","token_versi","dibuat","login_terakhir","foto_url") VALUES('adm-01',1,'admin','pbkdf2$100000$FzQs3Mdu4JY0p6mjNX95mg$Y1lXEtou0jl_qWHH0lvZFagjjM1STWNRGdG7_j5JO5U','Admin IRIS','jundirobbani3@gmail.com','AI','#1F4A3D','Tim IRIS',NULL,1,2,'2026-10-07T00:00:00.000Z','2026-10-08T07:42:07.604Z','https://iris-i-tallo-upload.mrv-nexus.workers.dev/foto/profil/792226e1-7f42-46d0-8423-75d7d6b57cc2.jpg');
CREATE TABLE laporan (
  id TEXT PRIMARY KEY,
  warga_id TEXT NOT NULL,
  titik_id TEXT NOT NULL,
  no_urut_hari INTEGER NOT NULL,
  foto_url TEXT,
  foto_asli_nama TEXT,
  foto_dari_raw INTEGER NOT NULL DEFAULT 0,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  koordinat_dari_exif INTEGER NOT NULL DEFAULT 0,
  waktu_upload TEXT NOT NULL,
  status_pelapor TEXT NOT NULL,
  status_verifikasi TEXT NOT NULL DEFAULT 'menunggu',
  status_terverifikasi TEXT,
  catatan_suara_detik INTEGER,
  rekomendasi_teks TEXT,
  reviewer_nama TEXT,
  waktu_review TEXT,
  jumlah_suka INTEGER NOT NULL DEFAULT 0,
  jumlah_komentar INTEGER NOT NULL DEFAULT 0,
  darurat INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE komentar (
  id TEXT PRIMARY KEY,
  laporan_id TEXT NOT NULL,
  warga_id TEXT NOT NULL,
  teks TEXT NOT NULL,
  waktu TEXT NOT NULL,
  suka INTEGER NOT NULL DEFAULT 0,
  disematkan INTEGER NOT NULL DEFAULT 0,
  mention TEXT
);
CREATE TABLE suka_laporan (
  laporan_id TEXT NOT NULL,
  warga_id TEXT NOT NULL,
  PRIMARY KEY (laporan_id, warga_id)
);
CREATE TABLE login_attempts (
  no_urut INTEGER NOT NULL,
  waktu TEXT NOT NULL
, kunci TEXT);
CREATE UNIQUE INDEX idx_warga_auth_no_urut_peran ON warga_auth (no_urut, peran);
CREATE INDEX idx_laporan_waktu ON laporan (waktu_upload DESC);
CREATE INDEX idx_laporan_titik ON laporan (titik_id);
CREATE INDEX idx_komentar_laporan ON komentar (laporan_id);
CREATE INDEX idx_login_attempts ON login_attempts (no_urut, waktu);
CREATE UNIQUE INDEX idx_warga_auth_username ON warga_auth (username);
CREATE INDEX idx_login_attempts_kunci ON login_attempts (kunci, waktu);
