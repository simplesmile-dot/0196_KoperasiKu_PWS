require('dotenv').config({ quiet: true });
const pg = require('pg');
const { Sequelize } = require('sequelize');
pg.types.setTypeParser(20, Number); // kolom BIGINT (rupiah) dibaca sebagai angka

module.exports = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres', dialectModule: pg, logging: false, timezone: '+07:00',
  dialectOptions: process.env.DB_SSL === 'true' ? { ssl: { require: true, rejectUnauthorized: false } } : {},
});
