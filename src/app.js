require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));
app.get('/openapi.json', (req, res) => res.json(require('./docs')));
app.get('/api-docs', (req, res) => res.send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>KoperasiKu API Docs</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui.css">
<style>body{background:#f3ecfb;margin:0}@media(prefers-color-scheme:dark){body{background:#141218}#ui{filter:invert(.9) hue-rotate(180deg)}}</style></head><body><div id="ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#ui',persistAuthorization:true})</script></body></html>`));
app.use('/api', require('./routes'));
app.use((req, res) => res.status(404).json({ success: false, message: 'Endpoint tidak ditemukan' }));
app.use(require('./middleware/errorHandler'));
module.exports = app;
