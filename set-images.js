// Povezuje imaginile din public/images cu produsele din baza de date.
// Fisierul trebuie sa se numeasca ca produsul, cu litere mici si cratime:
//   "Street Runner"  ->  public/images/street-runner.jpg  (sau .jpeg/.png/.webp/.avif/.svg)
// Rulare: node set-images.js
// Dupa aceea ruleaza: npm run export-products

const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const db = new Database(process.env.DB_PATH || "solevibe.db");
const imagesDir = path.join(__dirname, "public", "images");
const extensions = ["jpg", "jpeg", "png", "webp", "avif", "svg"];

if (!fs.existsSync(imagesDir)) {
    console.log("Folderul public/images nu exista. Creeaza-l si pune imaginile in el.");
    process.exit(1);
}

const files = new Set(fs.readdirSync(imagesDir).map(name => name.toLowerCase()));

function slugify(text) {
    return text
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

const products = db.prepare("SELECT id, name FROM products ORDER BY id").all();
const update = db.prepare("UPDATE products SET image = ? WHERE id = ?");

let linked = 0;
const missing = [];

db.transaction(() => {
    for (const product of products) {
        const slug = slugify(product.name);
        const ext = extensions.find(e => files.has(`${slug}.${e}`));

        if (ext) {
            update.run(`/images/${slug}.${ext}`, product.id);
            linked++;
        } else {
            missing.push(`${product.name}  ->  ${slug}.jpg`);
        }
    }
})();

console.log(`Imagini asociate: ${linked} din ${products.length}.`);

if (missing.length) {
    console.log("\nLipsesc fisierele pentru:");
    missing.forEach(line => console.log("  " + line));
}
