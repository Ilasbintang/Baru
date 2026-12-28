// REQ-INV-02 data master
module.exports = (sequelize, DataTypes) =>
  sequelize.define("RiceQuality", {
    nama: { type: DataTypes.CITEXT, validate: { len: [1, 50] }, allowNull: false, unique: true }
  }, { tableName: "rice_qualities", underscored: true });
