// Jalankan sekali: npm run seed
require("dotenv").config();
const bcrypt = require("bcrypt");
const db = require("./models");

(async () => {
  try {
    await db.siapkan();
    for (const nama of ["Ramos", "Mentik", "Pandan Wangi", "Rojolele", "IR64"]) {
      await db.RiceType.findOrCreate({ where: { nama } });
    }
    for (const nama of ["Premium", "Medium", "Standar"]) {
      await db.RiceQuality.findOrCreate({ where: { nama } });
    }
    if ((await db.User.count()) === 0) {
      await db.StoreProfile.create({ nama_toko: "Toko Beras Mitra" });
      await db.User.create({ nama: "Pemilik", pin_hash: await bcrypt.hash("123456", 10), role: "PEMILIK" });
      console.log("Akun dibuat: Pemilik / PIN 123456 (segera ganti)");
    }
    console.log("Seeding selesai");
    process.exit(0);
  } catch (err) {
    console.error("Seeding gagal:", err.message);
    process.exit(1);
  }
})();
