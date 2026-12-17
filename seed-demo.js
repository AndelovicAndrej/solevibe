// Date demonstrative pentru prezentare: clienti, comenzi livrate si recenzii.
// Rulare manuala: node seed-demo.js   (se poate rula de mai multe ori)
// Sau automat la pornire, cu variabila SEED_DEMO=true
// Toti clientii demo au parola: demo12345

const Database = require("better-sqlite3");
const bcrypt = require("bcrypt");

function seedDemo(db) {


    // Tabela de recenzii (identica cu cea din index.js)
    db.exec(`
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL REFERENCES products(id),
            user_id INTEGER NOT NULL REFERENCES users(id),
            rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
            comment TEXT,
            status TEXT NOT NULL DEFAULT 'pending'
                CHECK(status IN ('pending', 'approved', 'rejected')),
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(product_id, user_id)
        );
    `);

    const customers = [
        { name: "Ana Popescu", email: "ana.demo@solevibe.example" },
        { name: "Mihai Ionescu", email: "mihai.demo@solevibe.example" },
        { name: "Elena Radu", email: "elena.demo@solevibe.example" },
        { name: "Andrei Stan", email: "andrei.demo@solevibe.example" }
    ];

    const products = db.prepare("SELECT id, name, price FROM products ORDER BY id").all();

    if (products.length < 6) {
        console.log("Sunt necesare cel putin 6 produse in baza de date.");
        return;
    }

    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(customers[0].email)) {
        console.log("Datele demo exista deja.");
        return;
    }

    const passwordHash = bcrypt.hashSync("demo12345", 10);

    const insertUser = db.prepare(
        "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'client')"
    );
    const findUser = db.prepare("SELECT id FROM users WHERE email = ?");

    const insertOrder = db.prepare(`
        INSERT INTO orders (
            user_id, customer_name, email, phone, address,
            shipping_method, payment_method,
            subtotal, shipping_cost, total, status
        )
        VALUES (?, ?, ?, '0700000000', 'Str. Demo 1, Bucuresti',
                'curier', 'ramburs', ?, 15, ?, 'Livrată')
    `);
    const setNumber = db.prepare("UPDATE orders SET order_number = ? WHERE id = ?");
    const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price)
        VALUES (?, ?, ?, 1, ?)
    `);
    const insertReview = db.prepare(`
        INSERT OR IGNORE INTO reviews (product_id, user_id, rating, comment, status)
        VALUES (?, ?, ?, ?, ?)
    `);

    // Ce a cumparat fiecare client (pozitii in lista de produse)
    const baskets = [
        [0, 1, 5],
        [0, 1, 2],
        [0, 3],
        [1, 4, 5],
        [2, 3]
    ];

    const comments = [
        ["Foarte confortabile, mărimea corespunde.", 5],
        ["Calitate bună pentru preț. Recomand!", 4],
        ["Arată excelent, dar sunt puțin strâmte la început.", 4],
        ["Livrare rapidă și produs conform descrierii.", 5],
        ["Mă așteptam la mai mult.", 3]
    ];

    db.transaction(() => {
        const userIds = customers.map(c => {
            const existing = findUser.get(c.email);
            if (existing) return existing.id;
            return Number(insertUser.run(c.name, c.email, passwordHash).lastInsertRowid);
        });

        baskets.forEach((basket, index) => {
            const userId = userIds[index % userIds.length];
            const customer = customers[index % customers.length];
            const items = basket.map(i => products[i % products.length]);
            const subtotal = items.reduce((sum, p) => sum + p.price, 0);

            const orderId = Number(
                insertOrder.run(userId, customer.name, customer.email, subtotal, subtotal + 15)
                    .lastInsertRowid
            );

            setNumber.run("SV-DEMO-" + String(orderId).padStart(5, "0"), orderId);
            items.forEach(p => insertItem.run(orderId, p.id, p.name, p.price));

            // Recenzie pentru primul produs din comanda
            const [text, rating] = comments[index % comments.length];
            const status = index === baskets.length - 1 ? "pending" : "approved";
            insertReview.run(items[0].id, userId, rating, text, status);
        });
    })();

    console.log("Date demo adaugate. Clienti demo: *.demo@solevibe.example, parola demo12345");

}

module.exports = { seedDemo };

if (require.main === module) {
    const db = new Database(process.env.DB_PATH || "solevibe.db");
    seedDemo(db);
}
