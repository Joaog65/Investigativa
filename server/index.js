import { initializeDatabase } from './db.js';
import { createApp } from './app.js';

await initializeDatabase();

const app = createApp();
const port = process.env.PORT || 3001;

app.listen(port, () => {
  console.log(`Servidor Investigativa ouvindo na porta ${port}`);
});
