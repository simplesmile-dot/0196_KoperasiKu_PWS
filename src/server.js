const app = require('./app');
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Aplikasi uji: http://localhost:${port}\nSwagger:      http://localhost:${port}/api-docs`));
