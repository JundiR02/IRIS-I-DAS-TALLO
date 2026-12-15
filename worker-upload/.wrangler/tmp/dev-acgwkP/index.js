var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.ts
var ASAL_DIIZINKAN = [
  "https://iris-i-tallo.web.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173"
];
var MAKS_BYTE_FOTO = 8 * 1024 * 1024;
var UMUR_TOKEN_DETIK = 30 * 24 * 60 * 60;
var MAKS_PERCOBAAN_LOGIN = 5;
var JENDELA_PERCOBAAN_MENIT = 15;
function headerCors(origin) {
  const h = new Headers();
  h.set("Access-Control-Allow-Origin", origin && ASAL_DIIZINKAN.includes(origin) ? origin : ASAL_DIIZINKAN[0]);
  h.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
  h.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  h.set("Vary", "Origin");
  return h;
}
__name(headerCors, "headerCors");
function json(cors, status, data) {
  const h = new Headers(cors);
  h.set("Content-Type", "application/json");
  return new Response(JSON.stringify(data), { status, headers: h });
}
__name(json, "json");
function err(cors, status, pesan) {
  return json(cors, status, { error: pesan });
}
__name(err, "err");
function toB64Url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
__name(toB64Url, "toB64Url");
function fromB64Url(s) {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - s.length % 4);
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
__name(fromB64Url, "fromB64Url");
async function hmac(data, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return toB64Url(new Uint8Array(sig));
}
__name(hmac, "hmac");
async function sha256Hex(data) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(sha256Hex, "sha256Hex");
function samaPersis(a, b) {
  if (a.length !== b.length) return false;
  let beda = 0;
  for (let i = 0; i < a.length; i++) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return beda === 0;
}
__name(samaPersis, "samaPersis");
var ITERASI_PBKDF2 = 1e5;
async function pbkdf2(rahasia, salt, iterasi) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(rahasia), "PBKDF2", false, [
    "deriveBits"
  ]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iterasi }, key, 256);
  return toB64Url(new Uint8Array(bits));
}
__name(pbkdf2, "pbkdf2");
async function hashRahasia(rahasia) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${ITERASI_PBKDF2}$${toB64Url(salt)}$${await pbkdf2(rahasia, salt, ITERASI_PBKDF2)}`;
}
__name(hashRahasia, "hashRahasia");
async function cocokkanRahasia(id, rahasia, tersimpan) {
  if (tersimpan.startsWith("pbkdf2$")) {
    const [, iterasi, salt, hash] = tersimpan.split("$");
    return samaPersis(await pbkdf2(rahasia, fromB64Url(salt), Number(iterasi)), hash);
  }
  return samaPersis(await sha256Hex(`${id}:${rahasia}`), tersimpan);
}
__name(cocokkanRahasia, "cocokkanRahasia");
function acak(alfabet, panjang) {
  const bytes = crypto.getRandomValues(new Uint8Array(panjang));
  return Array.from(bytes, (b) => alfabet[b % alfabet.length]).join("");
}
__name(acak, "acak");
var buatPin = /* @__PURE__ */ __name(() => acak("0123456789", 6), "buatPin");
var buatKataSandi = /* @__PURE__ */ __name(() => acak("abcdefghjkmnpqrstuvwxyz23456789", 10), "buatKataSandi");
async function buatToken(payload, secret) {
  const payloadB64 = toB64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmac(payloadB64, secret);
  return `${payloadB64}.${sig}`;
}
__name(buatToken, "buatToken");
async function verifikasiToken(token, secret) {
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;
  const sigHarapan = await hmac(payloadB64, secret);
  if (sig !== sigHarapan) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64Url(payloadB64)));
    if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1e3) return null;
    return payload;
  } catch {
    return null;
  }
}
__name(verifikasiToken, "verifikasiToken");
async function wargaDariRequest(request, env) {
  const authHeader = request.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return null;
  const payload = await verifikasiToken(token, env.AUTH_TOKEN_SECRET);
  if (!payload) return null;
  const row = await env.DB.prepare("SELECT id, no_urut, peran, nama, aktif, token_versi FROM warga_auth WHERE id = ?").bind(payload.id).first();
  if (!row || !row.aktif || row.token_versi !== (payload.v ?? 0)) return null;
  return { id: row.id, noUrut: row.no_urut, peran: row.peran, nama: row.nama ?? row.id };
}
__name(wargaDariRequest, "wargaDariRequest");
var SESI_TIDAK_VALID = "Sesi login tidak valid atau sudah habis. Masuk ulang.";
function tolakKecuali(cors, akun, ...peran) {
  if (!akun) return err(cors, 401, SESI_TIDAK_VALID);
  if (!peran.includes(akun.peran)) return err(cors, 403, "Akun Anda tidak punya akses untuk tindakan ini.");
  return null;
}
__name(tolakKecuali, "tolakKecuali");
function laporanKeJson(r) {
  return {
    id: r.id,
    wargaId: r.warga_id,
    titikId: r.titik_id,
    noUrutHari: r.no_urut_hari,
    fotoUrl: r.foto_url,
    fotoAsliNama: r.foto_asli_nama,
    fotoDariRaw: !!r.foto_dari_raw,
    koordinat: { lat: r.lat, lng: r.lng },
    koordinatDariExif: !!r.koordinat_dari_exif,
    waktuUpload: r.waktu_upload,
    statusPelapor: r.status_pelapor,
    statusVerifikasi: r.status_verifikasi,
    statusTerverifikasi: r.status_terverifikasi ?? void 0,
    catatanSuaraDetik: r.catatan_suara_detik ?? void 0,
    rekomendasiTeks: r.rekomendasi_teks ?? void 0,
    reviewerNama: r.reviewer_nama ?? void 0,
    waktuReview: r.waktu_review ?? void 0,
    jumlahSuka: r.jumlah_suka,
    jumlahKomentar: r.jumlah_komentar,
    darurat: !!r.darurat
  };
}
__name(laporanKeJson, "laporanKeJson");
function komentarKeJson(r) {
  return {
    id: r.id,
    laporanId: r.laporan_id,
    wargaId: r.warga_id,
    teks: r.teks,
    waktu: r.waktu,
    suka: r.suka,
    disematkan: !!r.disematkan,
    mention: r.mention ?? void 0
  };
}
__name(komentarKeJson, "komentarKeJson");
function profilKeJson(r) {
  return {
    id: r.id,
    noUrut: r.no_urut,
    peran: r.peran,
    nama: r.nama ?? r.id,
    inisial: r.inisial ?? (r.nama ?? r.id).slice(0, 2).toUpperCase(),
    warna: r.warna ?? "#6B7770",
    kelurahan: r.kelurahan ?? "-",
    titikId: r.titik_id ?? void 0,
    fotoUrl: r.foto_url ?? void 0,
    aktif: !!r.aktif
  };
}
__name(profilKeJson, "profilKeJson");
function akunKeJson(r) {
  return {
    ...profilKeJson(r),
    username: r.username ?? void 0,
    dibuat: r.dibuat ?? void 0,
    loginTerakhir: r.login_terakhir ?? void 0,
    peranDiminta: r.peran_diminta ?? void 0
  };
}
__name(akunKeJson, "akunKeJson");
async function prosesLogin(env, cors, kunci, noUrutLog, row, rahasia, pesanSalah) {
  const batasWaktu = new Date(Date.now() - JENDELA_PERCOBAAN_MENIT * 6e4).toISOString();
  const percobaan = await env.DB.prepare("SELECT COUNT(*) as n FROM login_attempts WHERE kunci = ? AND waktu > ?").bind(kunci, batasWaktu).first();
  if ((percobaan?.n ?? 0) >= MAKS_PERCOBAAN_LOGIN) {
    return err(cors, 429, "Terlalu banyak percobaan gagal. Coba lagi dalam beberapa menit.");
  }
  const cocok = row ? await cocokkanRahasia(row.id, rahasia, row.pin_hash) : false;
  if (!row || !cocok) {
    await env.DB.prepare("INSERT INTO login_attempts (no_urut, kunci, waktu) VALUES (?, ?, ?)").bind(noUrutLog, kunci, (/* @__PURE__ */ new Date()).toISOString()).run();
    return err(cors, 401, pesanSalah);
  }
  if (!row.aktif) return err(cors, 403, "Akun ini sedang dinonaktifkan. Hubungi tim IRIS.");
  const sekarang = (/* @__PURE__ */ new Date()).toISOString();
  const upgrade = row.pin_hash.startsWith("pbkdf2$") ? null : await hashRahasia(rahasia);
  await env.DB.prepare("UPDATE warga_auth SET login_terakhir = ?, pin_hash = COALESCE(?, pin_hash) WHERE id = ?").bind(sekarang, upgrade, row.id).run();
  const payload = {
    id: row.id,
    noUrut: row.no_urut,
    peran: row.peran,
    v: row.token_versi,
    exp: Math.floor(Date.now() / 1e3) + UMUR_TOKEN_DETIK
  };
  const token = await buatToken(payload, env.AUTH_TOKEN_SECRET);
  return json(cors, 200, { token, warga: profilKeJson(row) });
}
__name(prosesLogin, "prosesLogin");
function namaSingkat(nama) {
  return nama.split(" \u2014 ")[0].trim();
}
__name(namaSingkat, "namaSingkat");
function inisialDari(nama) {
  const kata = nama.replace(/\(.*?\)/g, "").split(/[\s.]+/).filter((k) => /^[A-Za-z]/.test(k));
  return ((kata[0]?.[0] ?? "?") + (kata.length > 1 ? kata[kata.length - 1][0] : kata[0]?.[1] ?? "")).toUpperCase();
}
__name(inisialDari, "inisialDari");
function cekPinBaru(pin) {
  if (!/^\d{6,8}$/.test(pin)) return "PIN baru harus 6\u20138 angka.";
  const d = [...pin].map(Number);
  const langkah = d.slice(1).map((x, i) => x - d[i]);
  if (langkah.every((x) => x === 0) || langkah.every((x) => x === 1) || langkah.every((x) => x === -1)) {
    return "PIN terlalu mudah ditebak (angka kembar/berurutan). Pilih yang lain.";
  }
  return null;
}
__name(cekPinBaru, "cekPinBaru");
function cekKataSandiBaru(sandi, username) {
  if (sandi.length < 8) return "Kata sandi baru minimal 8 karakter.";
  if (sandi.length > 128) return "Kata sandi terlalu panjang (maks 128).";
  const nama = username?.split("@")[0] ?? "";
  if (nama.length >= 3 && sandi.toLowerCase().includes(nama)) return "Kata sandi jangan memuat username/email Anda.";
  return null;
}
__name(cekKataSandiBaru, "cekKataSandiBaru");
var USERNAME_VALID = /^[a-z0-9._+@-]{3,64}$/;
var PESAN_USERNAME = "Username/email 3\u201364 karakter: huruf kecil, angka, titik, strip, @.";
async function noUrutBerikutnya(env, peran) {
  const maks = await env.DB.prepare("SELECT MAX(no_urut) AS m FROM warga_auth WHERE peran = ?").bind(peran).first();
  const dasar = peran === "peneliti" ? 9e3 : peran === "pendaftar" ? 1e5 : 0;
  return Math.max(maks?.m ?? 0, dasar) + 1;
}
__name(noUrutBerikutnya, "noUrutBerikutnya");
var MAKS_DAFTAR_PER_JAM = 5;
var MENUNGGU_PERSETUJUAN = "Akun Anda masih menunggu persetujuan admin.";
function normalKontak(mentah) {
  const s = mentah.trim().toLowerCase();
  if (s.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && USERNAME_VALID.test(s) ? s : "";
  let hp = s.replace(/[\s().-]/g, "");
  if (hp.startsWith("+62")) hp = "0" + hp.slice(3);
  else if (hp.startsWith("62")) hp = "0" + hp.slice(2);
  return /^0\d{8,13}$/.test(hp) ? hp : "";
}
__name(normalKontak, "normalKontak");
var WARNA_AVATAR = ["#2F5D3A", "#B0623B", "#2C5F91", "#6C4A70", "#B98A2E", "#2E7D74", "#A8455B", "#4A5560"];
var STATUS_VALID = ["aman", "waspada", "bahaya"];
var src_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = headerCors(request.headers.get("Origin"));
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }
    if (request.method === "POST" && (url.pathname === "/auth/masyarakat" || url.pathname === "/auth/login")) {
      const body = await request.json().catch(() => null);
      if (typeof body?.username === "string" && body.username.trim()) {
        const username = body.username.trim().toLowerCase();
        const password = body.password ?? "";
        if (!password) return err(cors, 400, "Kata sandi wajib diisi.");
        const row2 = await env.DB.prepare("SELECT * FROM warga_auth WHERE username = ?").bind(username).first();
        if (row2 && (row2.peran === "peneliti" || row2.peran === "admin")) {
          const cocok = await cocokkanRahasia(row2.id, password, row2.pin_hash);
          if (cocok) {
            return err(cors, 403, row2.peran === "peneliti" ? 'Akun ini akun peneliti \u2014 pilih tab "Peneliti".' : "Akun admin masuk lewat Panel.");
          }
        }
        const boleh = row2 && (row2.peran === "warga" || row2.peran === "pendaftar") ? row2 : null;
        return prosesLogin(env, cors, `u:${username}`, -1, boleh, password, "Email/no. HP atau kata sandi salah.");
      }
      const noUrut = body?.noUrut;
      const pin = body?.pin;
      if (typeof noUrut !== "number" || typeof pin !== "string" || pin.length === 0) {
        return err(cors, 400, "Nomor urut dan PIN wajib diisi.");
      }
      const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE no_urut = ? AND peran = 'warga'").bind(noUrut).first();
      return prosesLogin(env, cors, `no:${noUrut}`, noUrut, row, pin, "Nomor urut atau PIN salah.");
    }
    if (request.method === "POST" && url.pathname === "/auth/daftar") {
      const ip = request.headers.get("CF-Connecting-IP") ?? "tanpa-ip";
      const kunci = `daftar:${ip}`;
      const sejamLalu = new Date(Date.now() - 36e5).toISOString();
      const jumlah = await env.DB.prepare("SELECT COUNT(*) as n FROM login_attempts WHERE kunci = ? AND waktu > ?").bind(kunci, sejamLalu).first();
      if ((jumlah?.n ?? 0) >= MAKS_DAFTAR_PER_JAM) return err(cors, 429, "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi nanti.");
      const b = await request.json().catch(() => null);
      const nama = typeof b?.nama === "string" ? b.nama.trim().replace(/\s+/g, " ") : "";
      const kontak = normalKontak(typeof b?.kontak === "string" ? b.kontak : "");
      const sandi = typeof b?.sandi === "string" ? b.sandi : "";
      const diminta = b?.peranDiminta === "peneliti" ? "peneliti" : "warga";
      if (nama.length < 2 || nama.length > 60) return err(cors, 400, "Nama 2\u201360 karakter.");
      if (!kontak) return err(cors, 400, "Isi email atau nomor HP yang valid.");
      const masalah = cekKataSandiBaru(sandi, kontak);
      if (masalah) return err(cors, 400, masalah);
      const id = `u-${crypto.randomUUID().slice(0, 8)}`;
      const sekarang = (/* @__PURE__ */ new Date()).toISOString();
      try {
        await env.DB.prepare(
          `INSERT INTO warga_auth (id, no_urut, peran, pin_hash, nama, username, inisial, warna, kelurahan, titik_id,
             aktif, token_versi, dibuat, peran_diminta)
           VALUES (?, ?, 'pendaftar', ?, ?, ?, ?, ?, ?, NULL, 1, 0, ?, ?)`
        ).bind(
          id,
          await noUrutBerikutnya(env, "pendaftar"),
          await hashRahasia(sandi),
          nama,
          kontak,
          inisialDari(nama),
          WARNA_AVATAR[Math.floor(Math.random() * WARNA_AVATAR.length)],
          typeof b?.kelurahan === "string" && b.kelurahan.trim() ? b.kelurahan.trim().slice(0, 60) : "-",
          sekarang,
          diminta
        ).run();
      } catch {
        return err(cors, 409, "Email/no. HP ini sudah terdaftar. Silakan masuk.");
      }
      await env.DB.prepare("INSERT INTO login_attempts (no_urut, kunci, waktu) VALUES (-1, ?, ?)").bind(kunci, sekarang).run();
      const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(id).first();
      return prosesLogin(env, cors, `u:${kontak}`, -1, row, sandi, "Gagal masuk setelah mendaftar.");
    }
    const loginUsername = url.pathname.match(/^\/auth\/(peneliti|admin)$/);
    if (request.method === "POST" && loginUsername) {
      const peran = loginUsername[1];
      const body = await request.json().catch(() => null);
      const username = body?.username?.trim().toLowerCase();
      const password = body?.password;
      if (!username || typeof password !== "string" || password.length === 0) {
        return err(cors, 400, "Username dan kata sandi wajib diisi.");
      }
      const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE username = ? AND peran = ?").bind(username, peran).first();
      return prosesLogin(env, cors, `u:${username}`, -1, row, password, "Username atau kata sandi salah.");
    }
    if (request.method === "GET" && url.pathname === "/auth/saya") {
      const akun = await wargaDariRequest(request, env);
      if (!akun) return err(cors, 401, SESI_TIDAK_VALID);
      const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(akun.id).first();
      return json(cors, 200, profilKeJson(row));
    }
    if (request.method === "POST" && url.pathname === "/auth/ganti-rahasia") {
      const akun = await wargaDariRequest(request, env);
      if (!akun) return err(cors, 401, SESI_TIDAK_VALID);
      const b = await request.json().catch(() => null);
      if (typeof b?.lama !== "string" || typeof b?.baru !== "string" || !b.lama || !b.baru) {
        return err(cors, 400, "Isi sandi lama dan sandi baru.");
      }
      const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(akun.id).first();
      if (!row) return err(cors, 401, SESI_TIDAK_VALID);
      const kunci = `ganti:${row.id}`;
      const batasWaktu = new Date(Date.now() - JENDELA_PERCOBAAN_MENIT * 6e4).toISOString();
      const percobaan = await env.DB.prepare("SELECT COUNT(*) as n FROM login_attempts WHERE kunci = ? AND waktu > ?").bind(kunci, batasWaktu).first();
      if ((percobaan?.n ?? 0) >= MAKS_PERCOBAAN_LOGIN) {
        return err(cors, 429, "Terlalu banyak percobaan gagal. Coba lagi dalam beberapa menit.");
      }
      if (!await cocokkanRahasia(row.id, b.lama, row.pin_hash)) {
        await env.DB.prepare("INSERT INTO login_attempts (no_urut, kunci, waktu) VALUES (?, ?, ?)").bind(-1, kunci, (/* @__PURE__ */ new Date()).toISOString()).run();
        return err(cors, 401, row.peran === "warga" ? "PIN lama salah." : "Kata sandi lama salah.");
      }
      const masalah = row.peran === "warga" ? cekPinBaru(b.baru) : cekKataSandiBaru(b.baru, row.username);
      if (masalah) return err(cors, 400, masalah);
      if (b.baru === b.lama) return err(cors, 400, "Sandi baru harus berbeda dari yang lama.");
      await env.DB.prepare("UPDATE warga_auth SET pin_hash = ?, token_versi = token_versi + 1 WHERE id = ?").bind(await hashRahasia(b.baru), row.id).run();
      const token = await buatToken(
        {
          id: row.id,
          noUrut: row.no_urut,
          peran: row.peran,
          v: row.token_versi + 1,
          exp: Math.floor(Date.now() / 1e3) + UMUR_TOKEN_DETIK
        },
        env.AUTH_TOKEN_SECRET
      );
      return json(cors, 200, { token, warga: profilKeJson(row) });
    }
    if (request.method === "POST" && url.pathname === "/auth/profil") {
      const akun = await wargaDariRequest(request, env);
      if (!akun) return err(cors, 401, SESI_TIDAK_VALID);
      const b = await request.json().catch(() => null);
      if (!b) return err(cors, 400, "Data tidak valid.");
      const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(akun.id).first();
      if (!row) return err(cors, 401, SESI_TIDAK_VALID);
      let nama = row.nama;
      if (b.nama !== void 0) {
        nama = typeof b.nama === "string" ? b.nama.trim().replace(/\s+/g, " ") : "";
        if (nama.length < 2 || nama.length > 60) return err(cors, 400, "Nama 2\u201360 karakter.");
      }
      let fotoUrl = row.foto_url;
      if (b.fotoUrl !== void 0) {
        if (b.fotoUrl !== null && (typeof b.fotoUrl !== "string" || !b.fotoUrl.startsWith(`${url.origin}/foto/profil/`))) {
          return err(cors, 400, "Foto profil tidak valid.");
        }
        fotoUrl = b.fotoUrl;
      }
      await env.DB.prepare("UPDATE warga_auth SET nama = ?, inisial = ?, foto_url = ? WHERE id = ?").bind(nama, nama !== row.nama ? inisialDari(nama ?? row.id) : row.inisial, fotoUrl, row.id).run();
      const kunciLama = row.foto_url && row.foto_url !== fotoUrl ? row.foto_url.split("/foto/")[1] : null;
      if (kunciLama) await env.FOTO_BUCKET.delete(decodeURIComponent(kunciLama));
      const baru = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(row.id).first();
      return json(cors, 200, profilKeJson(baru));
    }
    if (request.method === "GET" && url.pathname === "/warga") {
      const { results } = await env.DB.prepare(
        "SELECT * FROM warga_auth WHERE peran IN ('warga', 'peneliti') ORDER BY peran DESC, no_urut ASC"
      ).all();
      return json(cors, 200, (results ?? []).map(profilKeJson));
    }
    if (request.method === "POST" && url.pathname === "/upload") {
      const warga = await wargaDariRequest(request, env);
      if (!warga) return err(cors, 401, "Sesi login tidak valid atau sudah habis. Masuk ulang.");
      if (warga.peran === "pendaftar") return err(cors, 403, MENUNGGU_PERSETUJUAN);
      const contentType = request.headers.get("Content-Type") ?? "";
      if (!contentType.startsWith("image/")) {
        return err(cors, 400, "Tipe file harus gambar (image/jpeg atau image/png).");
      }
      const body = await request.arrayBuffer();
      if (body.byteLength === 0) return err(cors, 400, "File kosong.");
      if (body.byteLength > MAKS_BYTE_FOTO) return err(cors, 413, "File terlalu besar (maksimal 8MB).");
      const ekstensi = contentType === "image/png" ? "png" : "jpg";
      const folder = url.searchParams.get("jenis") === "profil" ? "profil" : "laporan";
      const kunci = `${folder}/${crypto.randomUUID()}.${ekstensi}`;
      await env.FOTO_BUCKET.put(kunci, body, { httpMetadata: { contentType } });
      return json(cors, 200, { key: kunci, url: `${url.origin}/foto/${kunci}` });
    }
    if (request.method === "GET" && url.pathname.startsWith("/foto/")) {
      const kunci = decodeURIComponent(url.pathname.slice("/foto/".length));
      const objek = await env.FOTO_BUCKET.get(kunci);
      if (!objek) return new Response("Foto tidak ditemukan.", { status: 404, headers: cors });
      const h = new Headers(cors);
      objek.writeHttpMetadata(h);
      h.set("etag", objek.httpEtag);
      h.set("Cache-Control", "public, max-age=31536000, immutable");
      return new Response(objek.body, { headers: h });
    }
    if (request.method === "GET" && url.pathname === "/laporan") {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit")) || 200, 1), 2e3);
      const { results } = await env.DB.prepare("SELECT * FROM laporan ORDER BY waktu_upload DESC LIMIT ?").bind(limit).all();
      return json(cors, 200, (results ?? []).map(laporanKeJson));
    }
    if (request.method === "POST" && url.pathname === "/laporan") {
      const warga = await wargaDariRequest(request, env);
      if (!warga) return err(cors, 401, "Sesi login tidak valid atau sudah habis. Masuk ulang.");
      if (warga.peran === "pendaftar") return err(cors, 403, MENUNGGU_PERSETUJUAN);
      const b = await request.json().catch(() => null);
      if (!b || typeof b.titikId !== "string" || typeof b.statusPelapor !== "string") {
        return err(cors, 400, "Data laporan tidak lengkap.");
      }
      const id = `lp-${crypto.randomUUID()}`;
      const waktuUpload = (/* @__PURE__ */ new Date()).toISOString();
      await env.DB.prepare(
        `INSERT INTO laporan
          (id, warga_id, titik_id, no_urut_hari, foto_url, foto_asli_nama, foto_dari_raw,
           lat, lng, koordinat_dari_exif, waktu_upload, status_pelapor, status_verifikasi, darurat)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'menunggu', ?)`
      ).bind(
        id,
        warga.id,
        b.titikId,
        Number(b.noUrutHari ?? 0),
        typeof b.fotoUrl === "string" ? b.fotoUrl : null,
        typeof b.fotoAsliNama === "string" ? b.fotoAsliNama : null,
        b.fotoDariRaw ? 1 : 0,
        Number(b.lat ?? 0),
        Number(b.lng ?? 0),
        b.koordinatDariExif ? 1 : 0,
        waktuUpload,
        b.statusPelapor,
        b.darurat ? 1 : 0
      ).run();
      const row = await env.DB.prepare("SELECT * FROM laporan WHERE id = ?").bind(id).first();
      return json(cors, 201, laporanKeJson(row));
    }
    const sukaMatch = url.pathname.match(/^\/laporan\/([^/]+)\/suka$/);
    if (request.method === "POST" && sukaMatch) {
      const warga = await wargaDariRequest(request, env);
      if (!warga) return err(cors, 401, "Sesi login tidak valid atau sudah habis. Masuk ulang.");
      if (warga.peran === "pendaftar") return err(cors, 403, MENUNGGU_PERSETUJUAN);
      const laporanId = sukaMatch[1];
      const sudah = await env.DB.prepare(
        "SELECT 1 FROM suka_laporan WHERE laporan_id = ? AND warga_id = ?"
      ).bind(laporanId, warga.id).first();
      if (sudah) {
        await env.DB.batch([
          env.DB.prepare("DELETE FROM suka_laporan WHERE laporan_id = ? AND warga_id = ?").bind(laporanId, warga.id),
          env.DB.prepare("UPDATE laporan SET jumlah_suka = MAX(0, jumlah_suka - 1) WHERE id = ?").bind(laporanId)
        ]);
      } else {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO suka_laporan (laporan_id, warga_id) VALUES (?, ?)").bind(laporanId, warga.id),
          env.DB.prepare("UPDATE laporan SET jumlah_suka = jumlah_suka + 1 WHERE id = ?").bind(laporanId)
        ]);
      }
      const row = await env.DB.prepare("SELECT jumlah_suka FROM laporan WHERE id = ?").bind(laporanId).first();
      return json(cors, 200, { sukaSaya: !sudah, jumlahSuka: row?.jumlah_suka ?? 0 });
    }
    if (request.method === "GET" && url.pathname === "/komentar") {
      const laporanId = url.searchParams.get("laporanId");
      const stmt = laporanId ? env.DB.prepare("SELECT * FROM komentar WHERE laporan_id = ? ORDER BY waktu ASC").bind(laporanId) : env.DB.prepare("SELECT * FROM komentar ORDER BY waktu ASC LIMIT 500");
      const { results } = await stmt.all();
      return json(cors, 200, (results ?? []).map(komentarKeJson));
    }
    if (request.method === "POST" && url.pathname === "/komentar") {
      const warga = await wargaDariRequest(request, env);
      if (!warga) return err(cors, 401, "Sesi login tidak valid atau sudah habis. Masuk ulang.");
      if (warga.peran === "pendaftar") return err(cors, 403, MENUNGGU_PERSETUJUAN);
      const b = await request.json().catch(() => null);
      if (!b || typeof b.laporanId !== "string" || typeof b.teks !== "string" || !b.teks.trim()) {
        return err(cors, 400, "Komentar tidak boleh kosong.");
      }
      const id = `km-${crypto.randomUUID()}`;
      const waktu = (/* @__PURE__ */ new Date()).toISOString();
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO komentar (id, laporan_id, warga_id, teks, waktu, mention) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(id, b.laporanId, warga.id, b.teks, waktu, typeof b.mention === "string" ? b.mention : null),
        env.DB.prepare("UPDATE laporan SET jumlah_komentar = jumlah_komentar + 1 WHERE id = ?").bind(b.laporanId)
      ]);
      const row = await env.DB.prepare("SELECT * FROM komentar WHERE id = ?").bind(id).first();
      return json(cors, 201, komentarKeJson(row));
    }
    if (request.method === "GET" && url.pathname === "/panel/ringkasan") {
      const tolak = tolakKecuali(cors, await wargaDariRequest(request, env), "peneliti", "admin");
      if (tolak) return tolak;
      const sehariLalu = new Date(Date.now() - 24 * 36e5).toISOString();
      const [lap, akun, kom] = await env.DB.batch([
        env.DB.prepare(
          `SELECT COUNT(*) AS total,
                  SUM(status_verifikasi = 'menunggu') AS menunggu,
                  SUM(waktu_upload > ?1) AS sehari,
                  SUM(waktu_upload > ?1 AND COALESCE(status_terverifikasi, status_pelapor) = 'bahaya') AS bahaya_sehari,
                  SUM(darurat = 1 AND status_verifikasi = 'menunggu') AS darurat_menunggu
           FROM laporan`
        ).bind(sehariLalu),
        env.DB.prepare(
          `SELECT SUM(peran = 'warga' AND aktif = 1) AS warga, SUM(peran = 'peneliti' AND aktif = 1) AS peneliti,
                  SUM(aktif = 0) AS nonaktif, SUM(peran = 'pendaftar' AND aktif = 1) AS pendaftar FROM warga_auth`
        ),
        env.DB.prepare("SELECT COUNT(*) AS total FROM komentar")
      ]);
      const l = lap.results?.[0] ?? {};
      const a = akun.results?.[0] ?? {};
      const k = kom.results?.[0] ?? {};
      return json(cors, 200, {
        pendaftarMenunggu: a.pendaftar ?? 0,
        laporanTotal: l.total ?? 0,
        laporanMenunggu: l.menunggu ?? 0,
        laporan24Jam: l.sehari ?? 0,
        bahaya24Jam: l.bahaya_sehari ?? 0,
        daruratMenunggu: l.darurat_menunggu ?? 0,
        wargaAktif: a.warga ?? 0,
        penelitiAktif: a.peneliti ?? 0,
        akunNonaktif: a.nonaktif ?? 0,
        komentarTotal: k.total ?? 0
      });
    }
    const verifMatch = url.pathname.match(/^\/laporan\/([^/]+)\/verifikasi$/);
    if (request.method === "POST" && verifMatch) {
      const akun = await wargaDariRequest(request, env);
      const tolak = tolakKecuali(cors, akun, "peneliti", "admin");
      if (tolak) return tolak;
      const laporanId = verifMatch[1];
      const b = await request.json().catch(() => null);
      if (!b || b.statusVerifikasi !== "sama" && b.statusVerifikasi !== "dikoreksi") {
        return err(cors, 400, "Pilih hasil verifikasi: sama atau dikoreksi.");
      }
      const lama = await env.DB.prepare("SELECT status_pelapor FROM laporan WHERE id = ?").bind(laporanId).first();
      if (!lama) return err(cors, 404, "Laporan tidak ditemukan.");
      const statusAkhir = b.statusVerifikasi === "sama" ? lama.status_pelapor : b.statusTerverifikasi;
      if (!statusAkhir || !STATUS_VALID.includes(statusAkhir)) {
        return err(cors, 400, "Status koreksi harus aman, waspada, atau bahaya.");
      }
      if (b.statusVerifikasi === "dikoreksi" && statusAkhir === lama.status_pelapor) {
        return err(cors, 400, 'Status koreksi sama dengan status pelapor \u2014 pilih "Sesuai" saja.');
      }
      const rekomendasi = b.rekomendasiTeks?.trim() || null;
      const sekarang = (/* @__PURE__ */ new Date()).toISOString();
      const langkah = [
        env.DB.prepare(
          `UPDATE laporan SET status_verifikasi = ?, status_terverifikasi = ?, rekomendasi_teks = ?,
             reviewer_nama = ?, waktu_review = ? WHERE id = ?`
        ).bind(b.statusVerifikasi, statusAkhir, rekomendasi, namaSingkat(akun.nama), sekarang, laporanId)
      ];
      if (b.sematkanKomentar && rekomendasi) {
        langkah.push(
          env.DB.prepare(
            "INSERT INTO komentar (id, laporan_id, warga_id, teks, waktu, disematkan) VALUES (?, ?, ?, ?, ?, 1)"
          ).bind(`km-${crypto.randomUUID()}`, laporanId, akun.id, `Rekomendasi Resmi: ${rekomendasi}`, sekarang),
          env.DB.prepare("UPDATE laporan SET jumlah_komentar = jumlah_komentar + 1 WHERE id = ?").bind(laporanId)
        );
      }
      await env.DB.batch(langkah);
      const row = await env.DB.prepare("SELECT * FROM laporan WHERE id = ?").bind(laporanId).first();
      return json(cors, 200, laporanKeJson(row));
    }
    const sematMatch = url.pathname.match(/^\/komentar\/([^/]+)\/sematkan$/);
    if (request.method === "POST" && sematMatch) {
      const tolak = tolakKecuali(cors, await wargaDariRequest(request, env), "peneliti", "admin");
      if (tolak) return tolak;
      await env.DB.prepare("UPDATE komentar SET disematkan = 1 - disematkan WHERE id = ?").bind(sematMatch[1]).run();
      const row = await env.DB.prepare("SELECT * FROM komentar WHERE id = ?").bind(sematMatch[1]).first();
      if (!row) return err(cors, 404, "Komentar tidak ditemukan.");
      return json(cors, 200, komentarKeJson(row));
    }
    if (url.pathname.startsWith("/admin/")) {
      const admin = await wargaDariRequest(request, env);
      const tolak = tolakKecuali(cors, admin, "admin");
      if (tolak) return tolak;
      if (request.method === "GET" && url.pathname === "/admin/akun") {
        const { results } = await env.DB.prepare("SELECT * FROM warga_auth ORDER BY peran ASC, no_urut ASC").all();
        return json(cors, 200, (results ?? []).map(akunKeJson));
      }
      if (request.method === "POST" && url.pathname === "/admin/akun") {
        const b = await request.json().catch(() => null);
        const peran = b?.peran;
        const nama = typeof b?.nama === "string" ? b.nama.trim() : "";
        if (!peran || !["warga", "peneliti", "admin"].includes(peran)) return err(cors, 400, "Peran tidak valid.");
        if (!nama) return err(cors, 400, "Nama wajib diisi.");
        let noUrut;
        let username = null;
        if (peran === "warga") {
          noUrut = Number(b?.noUrut);
          if (!Number.isInteger(noUrut) || noUrut < 1 || noUrut > 40) {
            return err(cors, 400, "Nomor urut responden harus 1\u201340 (rotasi 40 hari).");
          }
          if (typeof b?.titikId !== "string" || !b.titikId) return err(cors, 400, "Titik pantau wajib dipilih.");
        } else {
          username = typeof b?.username === "string" ? b.username.trim().toLowerCase() : "";
          if (!USERNAME_VALID.test(username)) return err(cors, 400, PESAN_USERNAME);
          noUrut = await noUrutBerikutnya(env, peran);
        }
        const id = `${peran === "warga" ? "w" : peran === "peneliti" ? "p" : "adm"}-${crypto.randomUUID().slice(0, 8)}`;
        const rahasia = peran === "warga" ? buatPin() : buatKataSandi();
        try {
          await env.DB.prepare(
            `INSERT INTO warga_auth (id, no_urut, peran, pin_hash, nama, username, inisial, warna, kelurahan, titik_id, aktif, token_versi, dibuat)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?)`
          ).bind(
            id,
            noUrut,
            peran,
            await hashRahasia(rahasia),
            nama,
            username,
            inisialDari(nama),
            WARNA_AVATAR[Math.floor(Math.random() * WARNA_AVATAR.length)],
            typeof b?.kelurahan === "string" && b.kelurahan.trim() ? b.kelurahan.trim() : peran === "warga" ? "-" : "Tim IRIS",
            typeof b?.titikId === "string" && b.titikId ? b.titikId : null,
            (/* @__PURE__ */ new Date()).toISOString()
          ).run();
        } catch {
          return err(cors, 409, peran === "warga" ? `Nomor urut ${noUrut} sudah dipakai warga lain.` : `Username "${username}" sudah dipakai.`);
        }
        const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(id).first();
        return json(cors, 201, { akun: akunKeJson(row), rahasia });
      }
      const akunMatch = url.pathname.match(/^\/admin\/akun\/([^/]+)(\/reset)?$/);
      if (akunMatch) {
        const id = akunMatch[1];
        const row = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(id).first();
        if (!row) return err(cors, 404, "Akun tidak ditemukan.");
        if (request.method === "POST" && akunMatch[2]) {
          const rahasia = row.peran === "warga" ? buatPin() : buatKataSandi();
          await env.DB.prepare("UPDATE warga_auth SET pin_hash = ?, token_versi = token_versi + ? WHERE id = ?").bind(await hashRahasia(rahasia), id === admin.id ? 0 : 1, id).run();
          return json(cors, 200, { rahasia });
        }
        if (request.method === "PATCH" && !akunMatch[2]) {
          const b = await request.json().catch(() => null);
          if (!b) return err(cors, 400, "Data tidak valid.");
          if (id === admin.id && b.aktif === false) return err(cors, 400, "Tidak bisa menonaktifkan akun Anda sendiri.");
          const peranBaru = b.peran ?? row.peran;
          if (!["warga", "peneliti", "admin"].includes(peranBaru) && peranBaru !== row.peran) {
            return err(cors, 400, "Peran tidak valid.");
          }
          const gantiPeran = peranBaru !== row.peran;
          const disetujui = gantiPeran && row.peran === "pendaftar";
          if (gantiPeran && id === admin.id) return err(cors, 400, "Tidak bisa mengubah peran akun Anda sendiri.");
          const nama = typeof b.nama === "string" && b.nama.trim() ? b.nama.trim() : row.nama;
          let noUrut = row.no_urut;
          let username = row.username;
          let titikId = typeof b.titikId === "string" ? b.titikId || null : row.titik_id;
          if (peranBaru === "warga") {
            if (b.noUrut !== void 0 || gantiPeran) {
              noUrut = Number(b.noUrut);
              if (!Number.isInteger(noUrut) || noUrut < 1 || noUrut > 40) return err(cors, 400, "Nomor urut harus 1\u201340.");
            }
            if (gantiPeran && !titikId) return err(cors, 400, "Titik pantau wajib dipilih untuk akun masyarakat.");
          } else if (peranBaru !== "pendaftar") {
            if (typeof b.username === "string" && b.username.trim()) username = b.username.trim().toLowerCase();
            if (!username || !USERNAME_VALID.test(username)) return err(cors, 400, PESAN_USERNAME);
            if (gantiPeran) noUrut = await noUrutBerikutnya(env, peranBaru);
          }
          const rahasia = gantiPeran && !row.username && peranBaru !== "warga" ? buatKataSandi() : null;
          const aktif = typeof b.aktif === "boolean" ? b.aktif ? 1 : 0 : row.aktif;
          try {
            await env.DB.prepare(
              `UPDATE warga_auth SET peran = ?, nama = ?, inisial = ?, no_urut = ?, username = ?, kelurahan = ?, titik_id = ?,
                 aktif = ?, pin_hash = COALESCE(?, pin_hash), token_versi = token_versi + ? WHERE id = ?`
            ).bind(
              peranBaru,
              nama,
              nama !== row.nama ? inisialDari(nama ?? id) : row.inisial,
              noUrut,
              username,
              typeof b.kelurahan === "string" ? b.kelurahan.trim() || "-" : row.kelurahan,
              titikId,
              aktif,
              rahasia ? await hashRahasia(rahasia) : null,
              // Menonaktifkan / ganti peran = cabut semua sesi yang sedang berjalan.
              // Pendaftar yang disetujui tidak dikeluarkan — aplikasinya langsung terbuka.
              row.aktif && !aktif || gantiPeran && !disetujui ? 1 : 0,
              id
            ).run();
          } catch {
            return err(
              cors,
              409,
              peranBaru === "warga" ? `Nomor urut ${noUrut} sudah dipakai warga lain.` : `Username "${username}" sudah dipakai.`
            );
          }
          const baru = await env.DB.prepare("SELECT * FROM warga_auth WHERE id = ?").bind(id).first();
          return json(cors, 200, { ...akunKeJson(baru), ...rahasia ? { rahasiaBaru: rahasia } : {} });
        }
        if (request.method === "DELETE" && !akunMatch[2]) {
          if (row.peran !== "pendaftar") return err(cors, 400, "Hanya pendaftar yang bisa dihapus. Akun lain: nonaktifkan.");
          await env.DB.prepare("DELETE FROM warga_auth WHERE id = ?").bind(id).run();
          return json(cors, 200, { ok: true });
        }
      }
      const hapusLapMatch = url.pathname.match(/^\/admin\/laporan\/([^/]+)$/);
      if (request.method === "DELETE" && hapusLapMatch) {
        const id = hapusLapMatch[1];
        const row = await env.DB.prepare("SELECT foto_url FROM laporan WHERE id = ?").bind(id).first();
        if (!row) return err(cors, 404, "Laporan tidak ditemukan.");
        await env.DB.batch([
          env.DB.prepare("DELETE FROM komentar WHERE laporan_id = ?").bind(id),
          env.DB.prepare("DELETE FROM suka_laporan WHERE laporan_id = ?").bind(id),
          env.DB.prepare("DELETE FROM laporan WHERE id = ?").bind(id)
        ]);
        const kunciFoto = row.foto_url?.split("/foto/")[1];
        if (kunciFoto) await env.FOTO_BUCKET.delete(decodeURIComponent(kunciFoto));
        return json(cors, 200, { ok: true });
      }
      const hapusKomMatch = url.pathname.match(/^\/admin\/komentar\/([^/]+)$/);
      if (request.method === "DELETE" && hapusKomMatch) {
        const id = hapusKomMatch[1];
        const row = await env.DB.prepare("SELECT laporan_id FROM komentar WHERE id = ?").bind(id).first();
        if (!row) return err(cors, 404, "Komentar tidak ditemukan.");
        await env.DB.batch([
          env.DB.prepare("DELETE FROM komentar WHERE id = ?").bind(id),
          env.DB.prepare("UPDATE laporan SET jumlah_komentar = MAX(0, jumlah_komentar - 1) WHERE id = ?").bind(row.laporan_id)
        ]);
        return json(cors, 200, { ok: true });
      }
      return err(cors, 404, "Endpoint admin tidak dikenal.");
    }
    return new Response("IRIS-I \u2014 Worker backend (R2 + D1).", { status: 200, headers: cors });
  }
};

// node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-AZxQV8/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-AZxQV8/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
