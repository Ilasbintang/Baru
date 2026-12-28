const { Op, Transaction } = require("sequelize");
const db = require("../models");
const { ok, fail, galat, handleError } = require("../utils/response");
const { duaDesimal, keSen, hariIni, rentang } = require("../utils/validasi");
const { kunciBeras, mutasi, audit } = require("../utils/stok");
const { SalesTransaction, TransactionItem, User, StoreProfile } = db;

const METODE = ["TUNAI", "TRANSFER", "QRIS"];
const include = [
  { model: User, as: "kasir", attributes: ["id", "nama"] },
  { model: TransactionItem, as: "items" }
];
const opsi = { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED };

// harga_beli hanya untuk Pemilik (REQ-LTR-05)
function format(trx, role) {
  const j = trx.toJSON();
  if (role !== "PEMILIK") j.items?.forEach((i) => delete i.harga_beli);
  return j;
}

// Gabungkan beras yang sama (REQ-POS-04), berat min 0,05 kg (REQ-POS-02)
function gabung(items) {
  if (!Array.isArray(items) || items.length === 0) throw galat(400, "Keranjang kosong.");
  const peta = new Map();
  for (const i of items) {
    const id = Number(i?.rice_id);
    if (!Number.isInteger(id) || !duaDesimal(i.berat) || i.berat < 0.05) {
      throw galat(400, "Item tidak valid (berat minimal 0,05 kg).");
    }
    peta.set(id, (peta.get(id) || 0) + keSen(i.berat));
  }
  return [...peta].sort((a, b) => a[0] - b[0]);
}

async function createTransaksi(req, res) {                         // REQ-POS-05 s.d. 10, SAF-01
  try {
    const { items, diskon = 0, metode, uang_diterima } = req.body;
    const keranjang = gabung(items);
    if (!METODE.includes(metode)) return fail(res, 400, "Metode harus TUNAI, TRANSFER, atau QRIS.");
    if (!Number.isInteger(diskon) || diskon < 0) return fail(res, 400, "Diskon tidak valid.");
    if (diskon > 0 && req.user.role !== "PEMILIK") return fail(res, 403, "Kasir tidak bisa memberi diskon.");

    const id = await db.sequelize.transaction(opsi, async (t) => {
      // Kunci profil toko: nomor transaksi harian dibuat satu per satu
      const toko = await StoreProfile.findOne({ transaction: t, lock: t.LOCK.UPDATE });
      if (!toko) throw galat(400, "Toko belum disiapkan.");

      const baris = [];
      for (const [riceId, sen] of keranjang) {
        const b = await kunciBeras(riceId, t);
        if (!b.is_active) throw galat(400, `${b.nama} sudah diarsipkan.`);
        if (sen > keSen(b.stok)) throw galat(400, `Stok ${b.nama} tidak cukup (tersedia ${b.stok} kg)`);
        baris.push({ b, berat: sen / 100, subtotal: Math.round((b.harga_jual * sen) / 100) });
      }
      const jumlah = baris.reduce((s, x) => s + x.subtotal, 0);
      if (diskon > jumlah) throw galat(400, "Diskon melebihi total belanja.");
      const total = jumlah - diskon;
      const bayar = metode === "TUNAI" ? uang_diterima : total;
      if (!Number.isInteger(bayar) || bayar < total) throw galat(400, "Uang diterima kurang dari total.");

      const prefix = `TRX-${hariIni().replaceAll("-", "")}-`;
      const akhir = await SalesTransaction.findOne({
        where: { nomor: { [Op.like]: `${prefix}%` } }, order: [["id", "DESC"]], transaction: t
      });
      const urut = akhir ? Number(akhir.nomor.slice(prefix.length)) + 1 : 1;

      const trx = await SalesTransaction.create({
        nomor: prefix + String(urut).padStart(4, "0"), kasir_id: req.user.id,
        diskon, total, metode, uang_diterima: bayar, kembalian: bayar - total
      }, { transaction: t });

      for (const { b, berat, subtotal } of baris) {
        await TransactionItem.create({
          transaction_id: trx.id, rice_id: b.id, nama: b.nama,
          harga_jual: b.harga_jual, harga_beli: b.harga_beli, berat, subtotal
        }, { transaction: t });
        await mutasi(b, "JUAL", -berat, req.user.id, t, { alasan: trx.nomor });
      }
      return trx.id;
    });

    const trx = await SalesTransaction.findByPk(id, { include });
    return ok(res, format(trx, req.user.role), "Transaksi tersimpan.", 201);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getAllTransaksi(req, res) {                         // REQ-TRX-01
  try {
    const { dari, sampai, q } = req.query;
    const where = {};
    if (q) where.nomor = { [Op.iLike]: `%${q}%` };
    if (dari || sampai || !q) {                                    // default hari ini
      const r = rentang(dari || sampai, sampai);
      where.created_at = { [Op.between]: [r.awal, r.akhir] };
    }
    const rows = await SalesTransaction.findAll({ where, order: [["id", "DESC"]] });
    return ok(res, rows);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getTransaksiById(req, res) {                        // REQ-TRX-02, REQ-TRX-03
  try {
    const trx = await SalesTransaction.findByPk(req.params.id, { include });
    if (!trx) return fail(res, 404, "Transaksi tidak ditemukan.");
    const toko = await StoreProfile.findOne();                     // kop struk
    return ok(res, { ...format(trx, req.user.role), toko });
  } catch (err) {
    return handleError(res, err);
  }
}

async function batalkanTransaksi(req, res) {                       // REQ-TRX-06
  try {
    const alasan = String(req.body.alasan || "").trim();
    if (!alasan) return fail(res, 400, "Alasan pembatalan wajib diisi.");
    await db.sequelize.transaction(opsi, async (t) => {
      const trx = await SalesTransaction.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE });
      if (!trx) throw galat(404, "Transaksi tidak ditemukan.");
      if (trx.status === "DIBATALKAN") throw galat(400, "Transaksi sudah dibatalkan.");
      const items = await TransactionItem.findAll({
        where: { transaction_id: trx.id }, order: [["rice_id", "ASC"]], transaction: t
      });
      for (const i of items) {
        const b = await kunciBeras(i.rice_id, t);
        await mutasi(b, "BATAL", i.berat, req.user.id, t, { alasan: trx.nomor });
      }
      await trx.update({ status: "DIBATALKAN", alasan_batal: alasan }, { transaction: t });
      await audit(req.user.id, `BATAL ${trx.nomor}`, "SELESAI", "DIBATALKAN", t);
    });
    return ok(res, null, "Transaksi dibatalkan, stok dikembalikan.");
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = { createTransaksi, getAllTransaksi, getTransaksiById, batalkanTransaksi };
