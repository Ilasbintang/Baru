require("dotenv").config();
const express = require("express");
const swagger = require("./config/swagger");
const connectDatabase = require("./config/db");

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => { req.body ||= {}; next(); });   // Express 5: body bisa undefined
app.get("/", (req, res) => res.redirect("/api-docs"));
app.get("/api-docs", (req, res) => res.send(swagger.halaman));
app.get("/api-docs.json", (req, res) => res.json(swagger.spec));
// Di Vercel file ini hanya di-import (app.listen tidak jalan), jadi tabel
// disiapkan saat permintaan pertama ke /api.
let siap;
app.use("/api", async (req, res, next) => {
  try {
    siap ||= require("./models").siapkan();
    await siap;
    next();
  } catch (err) {
    siap = undefined;                       // coba lagi pada permintaan berikutnya
    console.error("Gagal menyiapkan database:", err);
    res.status(500).json({ success: false, message: "Database belum bisa diakses, cek log server" });
  }
});
app.use("/api", require("./routes/api"));

// Penanganan galat (termasuk galat unggah file)
app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ success: false, message: "Ukuran file maksimal 2 MB" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Format JSON tidak valid" });
  }
  console.error(err);
  return res.status(err.status || 500).json({ success: false, message: err.message || "Terjadi kesalahan server" });
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  connectDatabase().then(() => {
    app.listen(PORT, "0.0.0.0", () => console.log(`Toko Beras API jalan di port ${PORT}`));
  });
}

module.exports = app;
