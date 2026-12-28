// Lampiran B.3 StoreProfile (hanya 1 baris)
module.exports = (sequelize, DataTypes) =>
  sequelize.define("StoreProfile", {
    nama_toko: { type: DataTypes.STRING(100), allowNull: false },
    alamat: { type: DataTypes.STRING(255) },
    telepon: { type: DataTypes.STRING(20) }
  }, { tableName: "store_profile", underscored: true });
