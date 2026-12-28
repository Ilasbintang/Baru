const express = require("express");
const router = express.Router();
const { RiceType, RiceQuality } = require("../models");

const auth = require("../controller/authController");
const profile = require("../controller/profileController");
const user = require("../controller/userController");
const master = require("../controller/masterController");
const beras = require("../controller/berasController");
const stok = require("../controller/stokController");
const transaksi = require("../controller/transaksiController");
const laporan = require("../controller/laporanController");

const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const upload = require("../middleware/uploadMiddleware");

const pemilik = [authMiddleware, roleMiddleware("PEMILIK")];
const semua = [authMiddleware, roleMiddleware("PEMILIK", "KASIR")];

// Auth
router.post("/auth/setup", auth.setup);
router.post("/auth/login", auth.login);
router.post("/auth/refresh", auth.refresh);
router.post("/auth/logout", auth.logout);

// Profil toko, PIN, akun kasir
router.get("/store", semua, profile.getStore);
router.put("/store", pemilik, profile.updateStore);
router.put("/profile/pin", semua, profile.ubahPin);
router.get("/users", pemilik, user.getAllKasir);
router.post("/users", pemilik, user.createKasir);
router.put("/users/:id", pemilik, user.updateKasir);

// Master jenis dan kualitas
router.get("/rice-types", semua, master.list(RiceType));
router.post("/rice-types", pemilik, master.tambah(RiceType));
router.get("/rice-qualities", semua, master.list(RiceQuality));
router.post("/rice-qualities", pemilik, master.tambah(RiceQuality));

// Inventaris beras
router.get("/rice", semua, beras.getAllBeras);
router.get("/rice/:id", semua, beras.getBerasById);
router.post("/rice", pemilik, beras.createBeras);
router.put("/rice/:id", pemilik, beras.updateBeras);
router.delete("/rice/:id", pemilik, beras.deleteBeras);
router.get("/rice/:id/photo", semua, beras.getFoto);
router.post("/rice/:id/photo", pemilik, upload.single("foto"), beras.uploadFoto);

// Stok
router.post("/stock/in", pemilik, stok.stokMasuk);
router.post("/stock/adjustment", pemilik, stok.penyesuaian);
router.get("/stock/movements", pemilik, stok.riwayatMutasi);
router.get("/stock/low", semua, stok.stokMenipis);

// Transaksi (POS)
router.post("/transactions", semua, transaksi.createTransaksi);
router.get("/transactions", semua, transaksi.getAllTransaksi);
router.get("/transactions/:id", semua, transaksi.getTransaksiById);
router.patch("/transactions/:id/cancel", pemilik, transaksi.batalkanTransaksi);

// Laporan
router.get("/reports/transactions", pemilik, laporan.laporanTransaksi);
router.get("/reports/stock", pemilik, laporan.laporanStok);

module.exports = router;
