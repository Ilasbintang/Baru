// Dokumentasi OpenAPI. Tampilan Swagger UI dimuat dari CDN agar jalan di Vercel
const paths = {};
const CONTOH_BERAS = {
  nama: "Ramos Cianjur", type_id: 1, quality_id: 1, harga_jual: 14000,
  harga_beli: 12000, stok_awal: 50, stok_minimum: 5
};

// tambah(metode, path, grup, ringkasan, { body, query, publik, foto })
function tambah(metode, path, tag, summary, o = {}) {
  const parameters = [
    ...[...path.matchAll(/{(\w+)}/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: { type: "integer" } })),
    ...(o.query || []).map((name) => ({ name, in: "query", schema: { type: "string" } }))
  ];
  const op = { tags: [tag], summary, parameters, responses: { 200: { description: "Lihat field success, message, data" } } };
  if (o.publik) op.security = [];
  if (o.body) {
    op.requestBody = { content: { "application/json": { schema: { type: "object" }, example: o.body } } };
  }
  if (o.foto) {
    op.requestBody = { content: { "multipart/form-data": { schema: {
      type: "object", properties: { foto: { type: "string", format: "binary" } } } } } };
  }
  (paths[path] ||= {})[metode] = op;
}

const login = { nama: "Pemilik", pin: "123456" };
const token = { refreshToken: "tempel_refresh_token" };

tambah("post", "/auth/setup", "Auth", "Setup toko pertama kali", { publik: true, body: { nama_toko: "Toko Beras Mitra", ...login } });
tambah("post", "/auth/login", "Auth", "Login", { publik: true, body: login });
tambah("post", "/auth/refresh", "Auth", "Perbarui access token", { publik: true, body: token });
tambah("post", "/auth/logout", "Auth", "Logout", { publik: true, body: token });

tambah("get", "/store", "Toko", "Lihat profil toko");
tambah("put", "/store", "Toko", "Ubah profil toko", { body: { nama_toko: "Toko Beras Mitra", alamat: "Jl. Mawar 1", telepon: "08123456789" } });
tambah("put", "/profile/pin", "Toko", "Ubah PIN sendiri", { body: { pin_lama: "123456", pin_baru: "654321" } });
tambah("get", "/users", "Pengguna", "Daftar pengguna");
tambah("post", "/users", "Pengguna", "Tambah kasir", { body: { nama: "Budi", pin: "111111" } });
tambah("put", "/users/{id}", "Pengguna", "Aktif/nonaktif atau reset PIN kasir", { body: { is_active: false } });

tambah("get", "/rice-types", "Master", "Daftar jenis beras");
tambah("post", "/rice-types", "Master", "Tambah jenis", { body: { nama: "Setra Ramos" } });
tambah("get", "/rice-qualities", "Master", "Daftar kualitas");
tambah("post", "/rice-qualities", "Master", "Tambah kualitas", { body: { nama: "Super" } });

tambah("get", "/rice", "Beras", "Daftar dan cari beras", { query: ["q", "type_id", "quality_id", "sort", "arsip"] });
tambah("post", "/rice", "Beras", "Tambah beras", { body: CONTOH_BERAS });
tambah("get", "/rice/{id}", "Beras", "Detail beras");
tambah("put", "/rice/{id}", "Beras", "Ubah beras", { body: { ...CONTOH_BERAS, stok_awal: undefined, harga_jual: 14500 } });
tambah("delete", "/rice/{id}", "Beras", "Hapus atau arsipkan");
tambah("get", "/rice/{id}/photo", "Beras", "Lihat foto");
tambah("post", "/rice/{id}/photo", "Beras", "Unggah foto JPG/PNG maks 2 MB", { foto: true });

tambah("post", "/stock/in", "Stok", "Stok masuk", { body: { rice_id: 1, jumlah: 25, harga_beli: 12000, pemasok: "UD Tani" } });
tambah("post", "/stock/adjustment", "Stok", "Penyesuaian stok", { body: { rice_id: 1, stok_fisik: 70, alasan: "susut" } });
tambah("get", "/stock/movements", "Stok", "Riwayat mutasi", { query: ["dari", "sampai", "rice_id", "jenis"] });
tambah("get", "/stock/low", "Stok", "Stok menipis");

tambah("post", "/transactions", "Transaksi", "Simpan penjualan", { body: { items: [{ rice_id: 1, berat: 2.5 }], metode: "TUNAI", uang_diterima: 50000 } });
tambah("get", "/transactions", "Transaksi", "Riwayat (default hari ini)", { query: ["dari", "sampai", "q"] });
tambah("get", "/transactions/{id}", "Transaksi", "Detail transaksi");
tambah("patch", "/transactions/{id}/cancel", "Transaksi", "Batalkan transaksi", { body: { alasan: "Salah input" } });

tambah("get", "/reports/transactions", "Laporan", "Laporan penjualan", { query: ["dari", "sampai", "format"] });
tambah("get", "/reports/stock", "Laporan", "Laporan stok", { query: ["tanggal", "format"] });

const spec = {
  openapi: "3.0.3",
  info: { title: "Toko Beras API", version: "1.0.0" },
  servers: [{ url: "/api" }],
  components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } },
  security: [{ bearerAuth: [] }],
  paths
};

const CDN = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14";
const halaman = `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><title>Toko Beras API</title>
<link rel="stylesheet" href="${CDN}/swagger-ui.css"></head>
<body><div id="swagger"></div>
<script src="${CDN}/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({ url: "/api-docs.json", dom_id: "#swagger", persistAuthorization: true });</script>
</body></html>`;

module.exports = { spec, halaman };
