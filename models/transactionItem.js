// Lampiran B.3 TransactionItem (menyimpan harga saat transaksi: REQ-INV-07)
module.exports = (sequelize, DataTypes) => {
  const TransactionItem = sequelize.define("TransactionItem", {
    transaction_id: { type: DataTypes.INTEGER, allowNull: false },
    rice_id: { type: DataTypes.INTEGER, allowNull: false },
    nama: { type: DataTypes.STRING(60), allowNull: false },
    harga_jual: { type: DataTypes.INTEGER, allowNull: false },
    harga_beli: { type: DataTypes.INTEGER },
    berat: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
    subtotal: { type: DataTypes.INTEGER, allowNull: false }
  }, { tableName: "transaction_items", underscored: true, timestamps: false });

  TransactionItem.associate = (db) => {
    TransactionItem.belongsTo(db.RiceItem, { foreignKey: "rice_id", as: "beras", onDelete: "RESTRICT" });
  };
  return TransactionItem;
};
