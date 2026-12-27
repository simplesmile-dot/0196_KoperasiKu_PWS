const { Jenis } = require('../models');
const { ok, pick, find, list } = require('../services/util');
const FIELDS = ['kode', 'nama', 'nominalBawaan', 'dapatDitarik', 'status', 'keterangan'];

exports.list = (req, res) => list(req, res, Jenis, { search: ['kode', 'nama'], filters: ['status'] });
exports.get = async (req, res) => ok(res, await find(Jenis, req.params.id));
exports.create = async (req, res) => ok(res, await Jenis.create(pick(req.body, FIELDS)), 201);
exports.update = async (req, res) => ok(res, await (await find(Jenis, req.params.id)).update(pick(req.body, FIELDS)));
exports.remove = async (req, res) => { await (await find(Jenis, req.params.id)).destroy(); ok(res, null); };
