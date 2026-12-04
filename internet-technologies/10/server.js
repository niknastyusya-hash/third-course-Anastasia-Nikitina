'use strict';

const { DatabaseSync } = require('node:sqlite');
const { createApp, createSchema, seedDemoData } = require('./app');

const db = new DatabaseSync('data.db');
db.exec('PRAGMA foreign_keys = ON');

createSchema(db);
seedDemoData(db);

const loansCount = db.prepare('SELECT COUNT(*) AS n FROM loans').get().n;
if (loansCount === 0) {
  db.prepare('UPDATE books SET available = 1 WHERE available = 0').run();
}

const PORT = process.env.PORT || 3000;
createApp(db).listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
