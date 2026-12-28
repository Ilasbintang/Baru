// Aturan angka yang dipakai bersama
const bulatPositif = (v) => Number.isInteger(v) && v > 0;            // Rupiah
const duaDesimal = (v) =>                                            // kilogram
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 99999999 &&
  Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
const PIN_RE = /^\d{6}$/;

// Hitung berat dalam satuan 0,01 kg agar bebas galat pecahan
const keSen = (kg) => Math.round(Number(kg) * 100);

// Rentang waktu satu hari menurut zona toko
const TZ = () => process.env.DB_TZ || "+07:00";
const hariIni = () => {
  const [j, m] = TZ().slice(1).split(":").map(Number);
  const geser = (TZ()[0] === "-" ? -1 : 1) * (j * 60 + m) * 60000;
  return new Date(Date.now() + geser).toISOString().slice(0, 10);
};
function rentang(dari, sampai) {
  dari = dari || hariIni();
  sampai = sampai || dari;
  const awal = new Date(`${dari}T00:00:00.000${TZ()}`);
  const akhir = new Date(`${sampai}T23:59:59.999${TZ()}`);
  if (Number.isNaN(awal.getTime()) || Number.isNaN(akhir.getTime()) || awal > akhir) {
    throw Object.assign(new Error("Tanggal tidak valid (format YYYY-MM-DD)."), { status: 400 });
  }
  return { dari, sampai, awal, akhir };
}

module.exports = { bulatPositif, duaDesimal, PIN_RE, keSen, hariIni, rentang };
