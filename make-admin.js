const Database = require("better-sqlite3");

const db = new Database("solevibe.db");

const email = (process.argv[2] || "").trim().toLowerCase();

if (!email) {
    console.log("Utilizare: node make-admin.js email@example.com");
    db.close();
    process.exit(1);
}

const result = db.prepare(`
    UPDATE users
    SET role = 'admin'
    WHERE LOWER(email) = ?
`).run(email);

if (result.changes === 0) {
    console.log("Utilizatorul nu a fost găsit.");
} else {
    console.log("Rolul de administrator a fost atribuit cu succes!");
}

db.close();