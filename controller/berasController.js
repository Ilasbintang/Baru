const { Op } = require("sequelize");
const db = require("../models");
const { ok, fail, galat, handleError } = require("../utils/response");
const { bulatPositif, duaDesimal } = require("../utils/validasi");
const { kunciBeras, mutasi, audit } = require("../utils/stok");
const { RiceItem, RiceType, RiceQuality, TransactionItem, StockMovement } = db;

const include = [{ model: RiceType, as: "jenis" }, { model: RiceQuality, as: "kualitas" }];

function format(b, role) {
  const j = b.toJSON();
  j.status_stok = j.stok === 0 ? "Habis" : j.stok <= j.stok_minimum ? "Stok Menipis" : "Aman";  // REQ-INV-06
  if (role !== "PEMILIK") delete j.harga_beli;
  return j;
}

// REQ-INV-01 dan REQ-INV-04
function validasi(b) {
  const nama = String(b.nama || "").trim();
  if (!nama || nama.length > 60) throw galat(400, "Nama wajib diisi, maksimal 60 karakter.");
  if (!b.type_id || !b.quality_id) throw galat(400, "Jenis dan kualitas wajib dipilih.");
  if (!bulatPositif(b.harga_jual)) throw galat(400, "Harga jual harus bilangan bulat lebih dari 0.");
  if (b.harga_beli != null && !bulatPositif(b.harga_beli)) throw galat(400, "Harga beli tidak valid.");
  if (!duaDesimal(b.stok_minimum ?? 0)) throw galat(400, "Stok minimum tidak valid.");
  return {
    nama, type_id: b.type_id, quality_id: b.quality_id, harga_jual: b.harga_jual,
    harga_beli: b.harga_beli ?? null, stok_minimum: b.stok_minimum ?? 0, catatan: b.catatan ?? null
  };
}

async function getAllBeras(req, res) {                             // REQ-INV-05, REQ-POS-01
  try {
    const { q, type_id, quality_id, sort, arsip } = req.query;
    const where = { is_active: !(arsip === "1" && req.user.role === "PEMILIK") };
    if (q) where.nama = { [Op.like]: `%${q}%` };
    if (type_id) where.type_id = type_id;
    if (quality_id) where.quality_id = quality_id;
    const kolom = { nama: "nama", harga: "harga_jual", stok: "stok" }[sort] || "nama";
    const rows = await RiceItem.findAll({ where, include, order: [[kolom, "ASC"]] });
    return ok(res, rows.map((b) => format(b, req.user.role)));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getBerasById(req, res) {
  try {
    const b = await RiceItem.findByPk(req.params.id, { include });
    if (!b || (!b.is_active && req.user.role !== "PEMILIK")) return fail(res, 404, "Beras tidak ditemukan.");
    return ok(res, format(b, req.user.role));
  } catch (err) {
    return handleError(res, err);
  }
}

async function createBeras(req, res) {
  try {
    const data = validasi(req.body);
    const stokAwal = req.body.stok_awal ?? 0;
    if (!duaDesimal(stokAwal)) return fail(res, 400, "Stok awal tidak valid.");
    const kode = String(req.body.kode || `BRS-${Date.now()}`).trim();
    const beras = await db.sequelize.transaction(async (t) => {
      const b = await RiceItem.create({ ...data, kode, stok: 0 }, { transaction: t });
      if (stokAwal > 0) await mutasi(b, "MASUK", stokAwal, req.user.id, t, { alasan: "Stok awal" });
      return b;
    });
    return ok(res, { id: beras.id, kode }, "Beras ditambahkan.", 201);
  } catch (err) {
    return handleError(res, err);
  }
}

// Stok TIDAK diubah di sini, hanya lewat /stock
async function updateBeras(req, res) {
  try {
    const data = validasi(req.body);
    await db.sequelize.transaction(async (t) => {
      const b = await kunciBeras(req.params.id, t);
      const lama = b.harga_jual;
      if (data.harga_jual !== lama) {
        if (Math.abs(data.harga_jual - lama) > lama / 2 && req.body.konfirmasi_harga !== true) {
          throw galat(409, "Harga berubah lebih dari 50%. Kirim konfirmasi_harga: true.");   // SAF-04
        }
        await audit(req.user.id, `UBAH_HARGA_JUAL #${b.id}`, lama, data.harga_jual, t);      // SEC-04
      }
      if (data.harga_beli !== b.harga_beli) {
        await audit(req.user.id, `UBAH_HARGA_BELI #${b.id}`, b.harga_beli, data.harga_beli, t);
      }
      await b.update(data, { transaction: t });
    });
    return ok(res, null, "Beras diperbarui.");
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteBeras(req, res) {                             // REQ-INV-08
  try {
    const b = await RiceItem.findByPk(req.params.id);
    if (!b) return fail(res, 404, "Beras tidak ditemukan.");
    const riwayat = (await TransactionItem.count({ where: { rice_id: b.id } })) +
      (await StockMovement.count({ where: { rice_id: b.id } }));
    if (riwayat > 0) {
      await b.update({ is_active: false });
      return ok(res, null, "Beras diarsipkan karena sudah punya riwayat.");
    }
    await b.destroy();
    return ok(res, null, "Beras dihapus.");
  } catch (err) {
    return handleError(res, err);
  }
}

async function uploadFoto(req, res) {                              // REQ-INV-10
  try {
    if (!req.file) return fail(res, 400, "File foto wajib diunggah.");
    const b = await RiceItem.findByPk(req.params.id);
    if (!b) return fail(res, 404, "Beras tidak ditemukan.");
    await b.update({
      foto: req.file.buffer, foto_tipe: req.file.mimetype, foto_path: `/api/rice/${b.id}/photo`
    });
    return ok(res, { foto_path: b.foto_path }, "Foto disimpan.");
  } catch (err) {
    return handleError(res, err);
  }
}

async function getFoto(req, res) {
  try {
    const b = await RiceItem.unscoped().findByPk(req.params.id);
    if (!b || !b.foto) return fail(res, 404, "Foto tidak ditemukan.");
    return res.type(b.foto_tipe).send(b.foto);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = { getAllBeras, getBerasById, createBeras, updateBeras, deleteBeras, uploadFoto, getFoto };
