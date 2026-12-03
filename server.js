const express = require('express');
const path = require('node:path');

const app = express();
const publicDirectory = path.join(__dirname, 'public');

app.disable('x-powered-by');
app.get('/', (_request, response) => {
  response.sendFile(path.join(publicDirectory, 'index.html'));
});
app.use(express.static(publicDirectory));

if (require.main === module && !process.env.VERCEL) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Pass the Aux is running at http://localhost:${port}`));
}

module.exports = app;
