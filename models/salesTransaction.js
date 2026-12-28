// Lampiran B.3 SalesTransaction
module.exports = (sequelize, DataTypes) => {
  const SalesTransaction = sequelize.define("SalesTransaction", {
    nomor: { type: DataTypes.STRING(20), allowNull: false, unique: true }, // REQ-POS-10
    kasir_id: { type: DataTypes.INTEGER, allowNull: false },
    diskon: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    total: { type: DataTypes.INTEGER, allowNull: false },
    metode: { type: DataTypes.ENUM("TUNAI", "TRANSFER", "QRIS"), allowNull: false },
    uang_diterima: { type: DataTypes.INTEGER, allowNull: false },
    kembalian: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM("SELESAI", "DIBATALKAN"), allowNull: false, defaultValue: "SELESAI" },
    alasan_batal: { type: DataTypes.STRING(255) }
  }, { tableName: "sales_transactions", underscored: true });

  SalesTransaction.associate = (db) => {
    SalesTransaction.belongsTo(db.User, { foreignKey: "kasir_id", as: "kasir", onDelete: "RESTRICT" });
    SalesTransaction.hasMany(db.TransactionItem, { foreignKey: "transaction_id", as: "items" });
  };
  return SalesTransaction;
};
