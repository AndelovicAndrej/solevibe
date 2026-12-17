// Exporta catalogul curent din baza de date in data/products.json.
// Rulare: node export-products.js
// Fisierul este importat automat la pornire, cand baza de date este goala
// (necesar pe hosting cu disc temporar, unde solevibe.db se pierde la restart).

const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const db = new Database(process.env.DB_PATH || "solevibe.db", { readonly: true });

const products = db.prepare(`
    SELECT name, category, description, image, price, stock
    FROM products
    ORDER BY id
`).all();

fs.mkdirSync(path.join(__dirname, "data"), { recursive: true });
fs.writeFileSync(
    path.join(__dirname, "data", "products.json"),
    JSON.stringify(products, null, 2) + "\n"
);

console.log(`Exportate ${products.length} produse in data/products.json`);
