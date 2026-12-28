// Satu-satunya pintu perubahan stok: stok + mutasi selalu tersimpan bersama
const db = require("../models");
const { galat } = require("./response");
const { keSen } = require("./validasi");

// Ambil baris beras dan kunci sampai transaksi database selesai
async function kunciBeras(id, t) {
  const beras = await db.RiceItem.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
  if (!beras) throw galat(404, "Beras tidak ditemukan.");
  return beras;
}

async function mutasi(beras, jenis, jumlah, userId, t, extra = {}) {
  const sebelum = Number(beras.stok);
  const sesudah = (keSen(sebelum) + keSen(jumlah)) / 100;
  if (sesudah < 0) throw galat(400, `Stok tidak cukup (tersedia ${sebelum} kg)`);   // REQ-STK-05
  await beras.update({ stok: sesudah }, { transaction: t });
  await db.StockMovement.create({
    ...extra, rice_id: beras.id, user_id: userId, jenis, jumlah,
    stok_sebelum: sebelum, stok_sesudah: sesudah
  }, { transaction: t });
}

const audit = (userId, aksi, sebelum, sesudah, t) =>
  db.AuditLog.create(
    { user_id: userId, aksi, nilai_sebelum: String(sebelum), nilai_sesudah: String(sesudah) },
    { transaction: t }
  );

module.exports = { kunciBeras, mutasi, audit };
