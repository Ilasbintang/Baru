const bcrypt = require("bcrypt");
const { User, StoreProfile, RefreshToken } = require("../models");
const { ok, fail, handleError } = require("../utils/response");
const { PIN_RE } = require("../utils/validasi");

async function getStore(req, res) {
  try {
    return ok(res, await StoreProfile.findOne());
  } catch (err) {
    return handleError(res, err);
  }
}

async function updateStore(req, res) {                             // REQ-AUT-06
  try {
    const { nama_toko, alamat = null, telepon = null } = req.body;
    if (!nama_toko) return fail(res, 400, "Nama toko wajib diisi.");
    const toko = await StoreProfile.findOne();
    if (!toko) return fail(res, 404, "Toko belum disiapkan.");
    await toko.update({ nama_toko, alamat, telepon });
    return ok(res, null, "Profil toko diperbarui.");
  } catch (err) {
    return handleError(res, err);
  }
}

async function ubahPin(req, res) {                                 // REQ-AUT-06
  try {
    const { pin_lama, pin_baru } = req.body;
    if (!PIN_RE.test(pin_baru || "")) return fail(res, 400, "PIN baru harus 6 digit angka.");
    const user = await User.findByPk(req.user.id);
    if (!(await bcrypt.compare(String(pin_lama || ""), user.pin_hash))) {
      return fail(res, 400, "PIN lama salah.");
    }
    await user.update({ pin_hash: await bcrypt.hash(pin_baru, 10) });
    await RefreshToken.update({ revoked: true }, { where: { user_id: user.id } });
    return ok(res, null, "PIN diperbarui, silakan login ulang.");
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = { getStore, updateStore, ubahPin };
