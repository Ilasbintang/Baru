const { Op } = require("sequelize");
const db = require("../models");
const { ok, fail, handleError } = require("../utils/response");
const { keSen, hariIni, rentang } = require("../utils/validasi");

// CSV UTF-8 (REQ-LTR-07, REQ-LST-07). Awalan ' mencegah rumus di spreadsheet
function kirimCsv(res, nama, rows) {
  const sel = (v) => {
    let s = String(v ?? "");
    if (typeof v === "string" && /^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replaceAll('"', '""')}"`;
  };
  const kolom = Object.keys(rows[0] || {});
  const isi = [kolom, ...rows.map((r) => kolom.map((k) => r[k]))]
    .map((r) => r.map(sel).join(",")).join("\r\n");
  res.attachment(`${nama}.csv`).type("text/csv; charset=utf-8");
  return res.send("\uFEFF" + isi);
}

async function laporanTransaksi(req, res) {                        // REQ-LTR-01 s.d. 06
  try {
    const r = rentang(req.query.dari, req.query.sampai);
    if (r.akhir - r.awal > 366 * 86400000) return fail(res, 400, "Rentang maksimal 366 hari.");
    const semua = await db.SalesTransaction.findAll({
      where: { created_at: { [Op.between]: [r.awal, r.akhir] } },
      include: [{ model: db.TransactionItem, as: "items", include: [{
        model: db.RiceItem, as: "beras",
        include: [{ model: db.RiceType, as: "jenis" }, { model: db.RiceQuality, as: "kualitas" }]
      }] }]
    });
    const sah = semua.filter((x) => x.status === "SELESAI");
    const perBeras = new Map();
    const perMetode = {};
    let penjualan = 0, sen = 0, laba = 0, tanpaHargaBeli = 0;
    for (const trx of sah) {
      penjualan += trx.total;
      perMetode[trx.metode] = (perMetode[trx.metode] || 0) + trx.total;
      for (const i of trx.items) {
        const s = keSen(i.berat);
        sen += s;
        if (i.harga_beli == null) tanpaHargaBeli++;
        else laba += Math.round(((i.harga_jual - i.harga_beli) * s) / 100);
        const x = perBeras.get(i.rice_id) || {
          nama: i.beras.nama, jenis: i.beras.jenis.nama, kualitas: i.beras.kualitas.nama, sen: 0, nilai: 0
        };
        x.sen += s;
        x.nilai += i.subtotal;
        perBeras.set(i.rice_id, x);
      }
    }
    const rincian = [...perBeras.values()].map(({ sen: s, ...x }) => ({ ...x, berat_kg: s / 100 }));
    if (req.query.format === "csv") return kirimCsv(res, `transaksi_${r.dari}_${r.sampai}`, rincian);
    return ok(res, {
      periode: { dari: r.dari, sampai: r.sampai },
      jumlah_transaksi: sah.length,
      jumlah_dibatalkan: semua.length - sah.length,
      total_penjualan: penjualan,                                  // sudah dipotong diskon
      total_berat_kg: sen / 100,
      rata_rata_transaksi: sah.length ? Math.round(penjualan / sah.length) : 0,
      per_beras: rincian,                                          // nilai sebelum diskon
      per_metode: perMetode,
      estimasi_laba_kotor: laba,
      item_tanpa_harga_beli: tanpaHargaBeli
    }, sah.length ? "OK" : "Belum ada transaksi pada periode ini");
  } catch (err) {
    return handleError(res, err);
  }
}

async function laporanStok(req, res) {                             // REQ-LST-01 s.d. 06
  try {
    const r = rentang(req.query.tanggal);
    if (r.dari > hariIni()) return fail(res, 400, "Tanggal tidak boleh melebihi hari ini.");
    const items = await db.RiceItem.findAll({
      where: { created_at: { [Op.lte]: r.akhir } },
      include: [{ model: db.RiceType, as: "jenis" }],
      order: [["nama", "ASC"]]
    });
    const rows = [];
    for (const b of items) {
      const lalu = await db.StockMovement.findOne({
        where: { rice_id: b.id, created_at: { [Op.lt]: r.awal } }, order: [["id", "DESC"]]
      });
      const gerak = await db.StockMovement.findAll({
        where: { rice_id: b.id, created_at: { [Op.between]: [r.awal, r.akhir] } }
      });
      const jml = (...jenis) =>
        gerak.filter((g) => jenis.includes(g.jenis)).reduce((s, g) => s + keSen(g.jumlah), 0);
      const awal = lalu ? keSen(lalu.stok_sesudah) : 0;
      const masuk = jml("MASUK"), terjual = -jml("JUAL"), sesuai = jml("SESUAI", "BATAL");
      const akhir = awal + masuk - terjual + sesuai;
      rows.push({
        nama: b.nama, jenis: b.jenis.nama,
        stok_awal: awal / 100, masuk: masuk / 100, terjual: terjual / 100,
        penyesuaian: sesuai / 100, stok_akhir: akhir / 100,
        menipis: akhir <= keSen(b.stok_minimum),
        nilai_persediaan: b.harga_beli == null ? null : Math.round((akhir * b.harga_beli) / 100)
      });
    }
    rows.sort((a, b) => Number(b.menipis) - Number(a.menipis));
    if (req.query.format === "csv") return kirimCsv(res, `stok_${r.dari}`, rows);
    const perJenis = {};
    for (const x of rows) perJenis[x.jenis] = (perJenis[x.jenis] || 0) + keSen(x.stok_akhir);
    for (const k in perJenis) perJenis[k] /= 100;
    return ok(res, {
      tanggal: r.dari,
      total_stok_kg: rows.reduce((s, x) => s + keSen(x.stok_akhir), 0) / 100,
      total_per_jenis: perJenis,
      nilai_persediaan: rows.reduce((s, x) => s + (x.nilai_persediaan || 0), 0),  // memakai harga beli terakhir
      beras: rows
    });
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = { laporanTransaksi, laporanStok };
