// Lampiran B.3 RiceItem
module.exports = (sequelize, DataTypes) => {
  const RiceItem = sequelize.define("RiceItem", {
    kode: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    nama: { type: DataTypes.CITEXT, validate: { len: [1, 60] }, allowNull: false },
    type_id: { type: DataTypes.INTEGER, allowNull: false },
    quality_id: { type: DataTypes.INTEGER, allowNull: false },
    harga_jual: { type: DataTypes.INTEGER, allowNull: false },
    harga_beli: { type: DataTypes.INTEGER },
    stok: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    stok_minimum: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    catatan: { type: DataTypes.STRING(255) },
    foto_path: { type: DataTypes.STRING(255) },
    foto: { type: DataTypes.BLOB },
    foto_tipe: { type: DataTypes.STRING(20) },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
  }, {
    tableName: "rice_items",
    underscored: true,
    defaultScope: { attributes: { exclude: ["foto", "foto_tipe"] } },
    indexes: [{ unique: true, fields: ["nama", "type_id", "quality_id"] }]   // REQ-INV-03
  });

  RiceItem.associate = (db) => {
    RiceItem.belongsTo(db.RiceType, { foreignKey: "type_id", as: "jenis", onDelete: "RESTRICT" });
    RiceItem.belongsTo(db.RiceQuality, { foreignKey: "quality_id", as: "kualitas", onDelete: "RESTRICT" });
  };
  return RiceItem;
};
