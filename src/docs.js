const list = require('./routes/list');
const type = (v) => ({ type: typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v === 'boolean' ? 'boolean' : 'string', example: v });
const response = { type: 'object', properties: { success: { type: 'boolean' }, message: { type: 'string' }, data: {} } };
const json = (schema) => ({ 'application/json': { schema } });

const paths = {};
for (const [method, path, access, handler, { body, file } = {}] of list) {
  const route = path.replace(':id', '{id}');
  const query = handler.endsWith('.list') ? ['search', 'status', 'page', 'limit', 'dari', 'sampai']
    : handler.startsWith('laporan.') && handler !== 'laporan.dashboard' ? ['dari', 'sampai', 'format']
      : handler === 'simpanan.saldo' ? ['userId'] : [];
  const parameters = [
    ...(route.includes('{id}') ? [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }] : []),
    ...query.map((name) => ({ name, in: 'query', schema: { type: 'string' } })),
  ];
  const schema = body && { type: 'object', properties: Object.fromEntries(Object.entries(body).map(([k, v]) => [k, type(v)])) };
  if (file) schema.properties.bukti = { type: 'string', format: 'binary' };
  const codes = [method === 'post' && !path.startsWith('/auth/l') ? 201 : 200, 400, 401, 403, 404, 409, 422];
  (paths[route] ||= {})[method] = {
    tags: [route.split('/')[1]], summary: `${handler} (${access})`, parameters,
    ...(body && { requestBody: { content: file ? { 'multipart/form-data': { schema } } : json(schema) } }),
    responses: Object.fromEntries(codes.map((c) => [c, { description: c < 300 ? 'Berhasil' : 'Gagal', content: json(response) }])),
    ...(access === 'publik' && { security: [] }),
  };
}

module.exports = {
  openapi: '3.0.3', info: { title: 'KoperasiKu API', version: '1.0.0' }, servers: [{ url: '/api' }],
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  security: [{ bearer: [] }], paths,
};
