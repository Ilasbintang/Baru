const { Op } = require("sequelize");
const db = require("../models");
const { ok, fail, handleError } = require("../utils/response");
const { bulatPositif, duaDesimal, keSen, rentang } = require("../utils/validasi");
const { kunciBeras, mutasi, audit } = require("../utils/stok");

const ALASAN = ["rusak", "susut", "hilang", "koreksi"];

async function stokMasuk(req, res) {                               // REQ-STK-01, REQ-STK-02
  try {
    const { rice_id, jumlah, tanggal, harga_beli, pemasok, catatan } = req.body;
    if (!duaDesimal(jumlah) || jumlah <= 0) return fail(res, 400, "Jumlah harus lebih dari 0 kg.");
    if (harga_beli != null && !bulatPositif(harga_beli)) return fail(res, 400, "Harga beli tidak valid.");
    const tgl = rentang(tanggal).dari;
    await db.sequelize.transaction(async (t) => {
      const b = await kunciBeras(rice_id, t);
      await mutasi(b, "MASUK", jumlah, req.user.id, t,
        { tanggal: tgl, harga_beli, pemasok, alasan: catatan });
      if (harga_beli != null && harga_beli !== b.harga_beli) {
        await audit(req.user.id, `UBAH_HARGA_BELI #${b.id}`, b.harga_beli, harga_beli, t);
        await b.update({ harga_beli }, { transaction: t });
      }
    });
    return ok(res, null, "Stok masuk dicatat.", 201);
  } catch (err) {
    return handleError(res, err);
  }
}

async function penyesuaian(req, res) {                             // REQ-STK-03
  try {
    const { rice_id, stok_fisik, alasan } = req.body;
    if (!duaDesimal(stok_fisik)) return fail(res, 400, "Stok fisik tidak valid.");
    if (!ALASAN.includes(alasan)) return fail(res, 400, `Alasan wajib: ${ALASAN.join(", ")}.`);
    const selisih = await db.sequelize.transaction(async (t) => {
      const b = await kunciBeras(rice_id, t);
      const lama = b.stok;
      const s = (keSen(stok_fisik) - keSen(lama)) / 100;
      if (s !== 0) {
        await mutasi(b, "SESUAI", s, req.user.id, t, { alasan });
        await audit(req.user.id, `PENYESUAIAN_STOK #${b.id}`, lama, stok_fisik, t);
      }
      return s;
    });
    return ok(res, { selisih }, "Penyesuaian selesai.");
  } catch (err) {
    return handleError(res, err);
  }
}

async function riwayatMutasi(req, res) {                           // REQ-STK-06
  try {
    const { dari, sampai, rice_id, jenis } = req.query;
    const where = {};
    if (dari || sampai) {
      const r = rentang(dari || sampai, sampai);
      where.created_at = { [Op.between]: [r.awal, r.akhir] };
    }
    if (rice_id) where.rice_id = rice_id;
    if (jenis) where.jenis = jenis;
    const rows = await db.StockMovement.findAll({
      where,
      include: [
        { model: db.RiceItem, as: "beras", attributes: ["id", "nama"] },
        { model: db.User, as: "user", attributes: ["id", "nama"] }
      ],
      order: [["id", "DESC"]]
    });
    return ok(res, rows);
  } catch (err) {
    return handleError(res, err);
  }
}

async function stokMenipis(req, res) {                             // REQ-STK-07
  try {
    const rows = await db.RiceItem.findAll({
      where: { is_active: true, stok: { [Op.lte]: db.sequelize.col("stok_minimum") } },
      attributes: ["id", "nama", "stok", "stok_minimum"],
      order: [["stok", "ASC"]]
    });
    return ok(res, rows);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = { stokMasuk, penyesuaian, riwayatMutasi, stokMenipis };
