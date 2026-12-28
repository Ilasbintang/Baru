// Lampiran B.3 StockMovement (tidak bisa diubah/dihapus: REQ-STK-04)
module.exports = (sequelize, DataTypes) => {
  const StockMovement = sequelize.define("StockMovement", {
    rice_id: { type: DataTypes.INTEGER, allowNull: false },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    jenis: { type: DataTypes.ENUM("MASUK", "JUAL", "BATAL", "SESUAI"), allowNull: false },
    jumlah: { type: DataTypes.DECIMAL(10, 2), allowNull: false },        // + tambah, - kurang
    stok_sebelum: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    stok_sesudah: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    tanggal: { type: DataTypes.DATEONLY },                               // tanggal nota stok masuk
    harga_beli: { type: DataTypes.INTEGER },
    pemasok: { type: DataTypes.STRING(100) },
    alasan: { type: DataTypes.STRING(255) }
  }, { tableName: "stock_movements", underscored: true, updatedAt: false });

  StockMovement.associate = (db) => {
    StockMovement.belongsTo(db.RiceItem, { foreignKey: "rice_id", as: "beras", onDelete: "RESTRICT" });
    StockMovement.belongsTo(db.User, { foreignKey: "user_id", as: "user", onDelete: "RESTRICT" });
  };
  return StockMovement;
};
