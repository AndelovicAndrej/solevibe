// Traduce in romana categoriile si descrierile produselor din baza de date
// locala, folosind textele din data/products.json (potrivire dupa numele produsului).
// Rulare, o singura data: node ro-catalog.js
// Preturile, stocurile si imaginile NU sunt modificate.

const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const db = new Database(process.env.DB_PATH || "solevibe.db");

const items = JSON.parse(
    fs.readFileSync(path.join(__dirname, "data", "products.json"), "utf-8")
);

const update = db.prepare(`
    UPDATE products
    SET category = ?, description = ?
    WHERE name = ?
`);

let changed = 0;

db.transaction(() => {
    for (const item of items) {
        changed += update.run(item.category, item.description, item.name).changes;
    }
})();

console.log(`Au fost actualizate ${changed} produse.`);
