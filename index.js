const express = require("express");
const Database = require("better-sqlite3");
const bcrypt = require("bcrypt");
const session = require("express-session");
const helmet = require("helmet");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const isProduction = process.env.NODE_ENV === "production";

// In productie, secretul sesiunii este obligatoriu
if (isProduction && !process.env.SESSION_SECRET) {
    console.error("Eroare: variabila SESSION_SECRET nu este setata.");
    process.exit(1);
}

// Platformele de hosting (Render etc.) ruleaza in spatele unui proxy HTTPS
if (isProduction) {
    app.set("trust proxy", 1);
}

// Antete de securitate (CSP, HSTS, X-Content-Type-Options etc.)
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'", "data:"],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
            frameAncestors: ["'self'"],
            // pe localhost (HTTP) redirectarea la HTTPS ar bloca site-ul
            upgradeInsecureRequests: isProduction ? [] : null
        }
    }
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(express.static("public"));

app.use(session({
    name: "solevibe.sid",
    secret: process.env.SESSION_SECRET || "dev-only-change-this-secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: isProduction,
        sameSite: "lax",
        maxAge: 1000 * 60 * 60 * 2
    }
}));

// Conectare la baza de date
const db = new Database(process.env.DB_PATH || "solevibe.db");

// Creare tabele
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'client'
            CHECK(role IN ('client', 'admin'))
    );

    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT,
        image TEXT,
        price REAL NOT NULL CHECK(price >= 0),
        old_price REAL,
        stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS price_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id),
        price REAL NOT NULL,
        recorded_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
`);

// Adaugarea coloanelor pentru sistemul de reduceri
const productColumns = db.prepare(
    "PRAGMA table_info(products)"
).all();

if (!productColumns.some(column => column.name === "sale_price")) {
    db.exec("ALTER TABLE products ADD COLUMN sale_price REAL");
}

if (!productColumns.some(column => column.name === "sale_start")) {
    db.exec("ALTER TABLE products ADD COLUMN sale_start TEXT");
}

if (!productColumns.some(column => column.name === "sale_end")) {
    db.exec("ALTER TABLE products ADD COLUMN sale_end TEXT");
}

// Pretul de referinta (cel mai mic din ultimele 30 de zile), fixat la crearea reducerii
if (!productColumns.some(column => column.name === "sale_old_price")) {
    db.exec("ALTER TABLE products ADD COLUMN sale_old_price REAL");
}

console.log("Coloanele pentru reduceri au fost pregatite.");

// Tabelul comenzilor
db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT UNIQUE,
        user_id INTEGER,
        customer_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        shipping_method TEXT NOT NULL,
        payment_method TEXT NOT NULL,
        subtotal REAL NOT NULL,
        shipping_cost REAL NOT NULL,
        total REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'Nouă',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        product_name TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id)
    );
`);

// Recenzii si rating-uri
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

const orderColumns = {
    order_number: "TEXT",
    user_id: "INTEGER",
    customer_name: "TEXT NOT NULL DEFAULT ''",
    email: "TEXT NOT NULL DEFAULT ''",
    phone: "TEXT NOT NULL DEFAULT ''",
    address: "TEXT NOT NULL DEFAULT ''",
    shipping_method: "TEXT NOT NULL DEFAULT 'curier'",
    payment_method: "TEXT NOT NULL DEFAULT 'ramburs'",
    subtotal: "REAL NOT NULL DEFAULT 0",
    shipping_cost: "REAL NOT NULL DEFAULT 0",
    total: "REAL NOT NULL DEFAULT 0",
    status: "TEXT NOT NULL DEFAULT 'Nouă'",
    created_at: "TEXT"
};

const existingOrderColumns = db
    .prepare("PRAGMA table_info(orders)")
    .all()
    .map(column => column.name);

for (const [column, definition] of Object.entries(orderColumns)) {
    if (!existingOrderColumns.includes(column)) {
        db.exec(`ALTER TABLE orders ADD COLUMN ${column} ${definition}`);
        console.log(`Coloana ${column} a fost adaugata in orders.`);
    }
}

// Adaugare produse demonstrative, doar daca baza este goala
const productCount = db
    .prepare("SELECT COUNT(*) AS total FROM products")
    .get().total;

// Daca exista data/products.json, catalogul se importa de acolo (vezi mai jos)
const hasExportedCatalog = fs.existsSync(
    path.join(__dirname, "data", "products.json")
);

if (productCount === 0 && !hasExportedCatalog) {
    const products = [
        ["Street Runner", "Stil de viață", "Adidași potriviți pentru fiecare zi.", 399.99, 12],
        ["Urban Classic", "Stil de viață", "Stil urban clasic, ușor de asortat.", 329.99, 8],
        ["Cloud Walk", "Stil de viață", "Adidași ușori și foarte confortabili.", 459.99, 7],
        ["Retro Court", "Stil de viață", "Design retro cu aer de teren de baschet.", 379.99, 10],
        ["Daily Flex", "Stil de viață", "Confort pentru purtare zilnică.", 349.99, 9],

        ["Sprint Pro", "Alergare", "Pantofi de alergare pentru viteză.", 599.99, 6],
        ["Road Pace", "Alergare", "Confort pe distanțe lungi.", 549.99, 5],
        ["Air Motion", "Alergare", "Pantofi ușori pentru antrenament.", 629.99, 4],
        ["Trail Grip", "Alergare", "Aderență bună pe teren accidentat.", 679.99, 3],
        ["Run Start", "Alergare", "Modelul ideal pentru începători.", 429.99, 11],

        ["Court Master", "Baschet", "Încălțăminte de baschet pentru control pe teren.", 749.99, 5],
        ["Hoop Rise", "Baschet", "Stabilitate sigură pe teren.", 699.99, 4],
        ["Fast Break", "Baschet", "Confort și stabilitate în joc.", 719.99, 6],
        ["Jump Force", "Baschet", "Amortizare pentru sărituri și antrenament.", 789.99, 2],
        ["Next Level", "Baschet", "Design sportiv modern.", 829.99, 3]
    ];

    const insertProduct = db.prepare(`
        INSERT INTO products
            (name, category, description, price, stock)
        VALUES (?, ?, ?, ?, ?)
    `);

    const insertMany = db.transaction((items) => {
        for (const item of items) {
            insertProduct.run(...item);
        }
    });

    insertMany(products);
    console.log("In baza de date au fost adaugate in total 15 produse.");
}

// Inregistrarea preturilor initiale in istoricul preturilor
const productsWithoutHistory = db.prepare(`
    SELECT p.id, p.price
    FROM products p
    WHERE NOT EXISTS (
        SELECT 1
        FROM price_history ph
        WHERE ph.product_id = p.id
    )
`).all();

const insertInitialPrices = db.prepare(`
    INSERT INTO price_history (product_id, price)
    VALUES (?, ?)
`);

const saveInitialPrices = db.transaction(() => {
    for (const product of productsWithoutHistory) {
        insertInitialPrices.run(product.id, product.price);
    }
});

saveInitialPrices();

console.log("Istoricul initial al preturilor a fost salvat.");

// Format compatibil cu CURRENT_TIMESTAMP din SQLite (UTC)
function toSqliteTime(date) {
    return date.toISOString().slice(0, 19).replace("T", " ");
}

// Cel mai mic pret din cele 30 de zile dinaintea inceperii reducerii
// (regula UE / Omnibus). Include pretul care era valabil la inceputul
// ferestrei si toate modificarile de pret din interiorul ei.
function getLowestPriceLast30Days(productId, saleStart) {
    const rows = db.prepare(`
        SELECT MIN(price) AS lowest
        FROM (
            SELECT price
            FROM price_history
            WHERE product_id = ?
              AND recorded_at > datetime(?, '-30 days')
              AND recorded_at < datetime(?)
            UNION ALL
            SELECT price FROM (
                SELECT price
                FROM price_history
                WHERE product_id = ?
                  AND recorded_at <= datetime(?, '-30 days')
                ORDER BY recorded_at DESC, id DESC
                LIMIT 1
            )
        )
    `).get(productId, saleStart, saleStart, productId, saleStart);

    if (rows.lowest !== null) {
        return rows.lowest;
    }

    // Produs nou, fara istoric inaintea reducerii: pretul curent este referinta
    const current = db.prepare(
        "SELECT price FROM products WHERE id = ?"
    ).get(productId);

    return current ? current.price : null;
}

// Verifica daca reducerea unui produs este activa acum
function isSaleActive(product, now = new Date()) {
    if (product.sale_price === null || product.sale_price === undefined) {
        return false;
    }

    const nowStr = toSqliteTime(now);

    if (product.sale_start && nowStr < product.sale_start) return false;
    if (product.sale_end && nowStr > product.sale_end) return false;

    // Reducerea trebuie sa fie reala
    const reference = product.sale_old_price ?? product.price;
    return product.sale_price < reference;
}

// Pretul efectiv + datele de afisare (pret nou, pret vechi taiat, procent)
function getPricing(product, now = new Date()) {
    if (!isSaleActive(product, now)) {
        return {
            current_price: product.price,
            old_price: null,
            discount_percent: null,
            on_sale: false
        };
    }

    const reference = product.sale_old_price ?? product.price;
    const percent = Math.round(
        (1 - product.sale_price / reference) * 100
    );

    return {
        current_price: product.sale_price,
        old_price: reference,
        discount_percent: percent,
        on_sale: true
    };
}

function withPricing(product) {
    return { ...product, ...getPricing(product) };
}

// Adauga media rating-urilor aprobate si numarul de recenzii
function attachRatings(list) {
    if (list.length === 0) return list;

    const rows = db.prepare(`
        SELECT product_id,
               ROUND(AVG(rating), 1) AS average,
               COUNT(*) AS total
        FROM reviews
        WHERE status = 'approved'
        GROUP BY product_id
    `).all();

    const byProduct = new Map(rows.map(r => [r.product_id, r]));

    return list.map(product => {
        const stats = byProduct.get(product.id);

        return {
            ...product,
            rating_average: stats ? stats.average : null,
            review_count: stats ? stats.total : 0
        };
    });
}

// Clientul a primit (status Livrata) produsul intr-o comanda proprie?
function hasPurchased(userId, productId) {
    return Boolean(db.prepare(`
        SELECT 1
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        WHERE o.user_id = ?
          AND oi.product_id = ?
          AND o.status = 'Livrată'
        LIMIT 1
    `).get(userId, productId));
}

// Nume afisat public: prenume + initiala (ex. "Marko M.")
function publicName(fullName) {
    const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) return "Client";
    if (parts.length === 1) return parts[0];

    return parts[0] + " " + parts[parts.length - 1][0].toUpperCase() + ".";
}

// Verifică dacă utilizatorul este autentificat
function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            error: "Trebuie să te autentifici."
        });
    }

    next();
}

// Verifică dacă utilizatorul este administrator
function requireAdmin(req, res, next) {
    if (!req.session.user || req.session.user.role !== "admin") {
        return res.status(403).json({
            error: "Nu ai permisiunea de a accesa această pagină."
        });
    }

    next();
}

// Înregistrare
app.post("/api/auth/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                error: "Completează toate câmpurile."
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length < 2 || cleanName.length > 80) {
            return res.status(400).json({
                error: "Numele trebuie să aibă între 2 și 80 de caractere."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                error: "Adresa de e-mail nu este validă."
            });
        }

        if (password.length < 8 || password.length > 72) {
            return res.status(400).json({
                error: "Parola trebuie să aibă între 8 și 72 de caractere."
            });
        }

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                error: "Există deja un cont cu această adresă de e-mail."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = db.prepare(`
            INSERT INTO users (name, email, password_hash, role)
            VALUES (?, ?, ?, 'client')
        `).run(cleanName, cleanEmail, passwordHash);

        req.session.regenerate((err) => {
            if (err) {
                return res.status(500).json({
                    error: "Nu s-a putut crea sesiunea."
                });
            }

            req.session.user = {
                id: Number(result.lastInsertRowid),
                name: cleanName,
                email: cleanEmail,
                role: "client"
            };

            req.session.save((saveError) => {
                if (saveError) {
                    return res.status(500).json({
                        error: "Nu s-a putut salva sesiunea."
                    });
                }

                res.status(201).json({
                    message: "Contul a fost creat cu succes.",
                    user: req.session.user
                });
            });
        });
    } catch (error) {
        console.error("Registration error:", error);

        res.status(500).json({
            error: "A apărut o eroare. Încearcă din nou."
        });
    }
});

// Autentificare
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                error: "Introdu adresa de e-mail și parola."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const user = db.prepare(`
            SELECT id, name, email, password_hash, role
            FROM users
            WHERE email = ?
        `).get(cleanEmail);

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({
                error: "Adresa de e-mail sau parola este incorectă."
            });
        }

        req.session.regenerate((err) => {
            if (err) {
                return res.status(500).json({
                    error: "Autentificarea nu a putut fi finalizată."
                });
            }

            req.session.user = {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            };

            req.session.save((saveError) => {
                if (saveError) {
                    return res.status(500).json({
                        error: "Nu s-a putut salva sesiunea."
                    });
                }

                res.json({
                    message: "Autentificare reușită.",
                    user: req.session.user
                });
            });
        });
    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            error: "A apărut o eroare. Încearcă din nou."
        });
    }
});

// Utilizatorul conectat
app.get("/api/auth/me", (req, res) => {
    res.json({
        user: req.session.user || null
    });
});

// Deconectare
app.post("/api/auth/logout", requireAuth, (req, res, next) => {
    req.session.destroy((err) => {
        if (err) {
            return next(err);
        }

        res.clearCookie("solevibe.sid", {
            httpOnly: true,
            sameSite: "lax",
            secure: false
        });

        res.json({
            message: "Te-ai deconectat cu succes."
        });
    });
});

// Exemplu de rută protejată pentru administrator
app.get("/api/admin/check", requireAdmin, (req, res) => {
    res.json({
        message: "Acces permis.",
        user: req.session.user
    });
});


// Dohvatanje proizvoda, pretraga i filtriranje
app.get("/api/products", (req, res) => {
    const { q = "", category = "", sort = "newest" } = req.query;

    const minPrice = req.query.minPrice === undefined || req.query.minPrice === ""
        ? null : Number(req.query.minPrice);
    const maxPrice = req.query.maxPrice === undefined || req.query.maxPrice === ""
        ? null : Number(req.query.maxPrice);

    if (
        (minPrice !== null && !Number.isFinite(minPrice)) ||
        (maxPrice !== null && !Number.isFinite(maxPrice))
    ) {
        return res.status(400).json({
            error: "Intervalul de preț nu este valid."
        });
    }

    let sql = "SELECT * FROM products WHERE 1 = 1";
    const params = [];

    if (q) {
        sql += " AND name LIKE ?";
        params.push(`%${String(q).slice(0, 80)}%`);
    }

    if (category) {
        sql += " AND category = ?";
        params.push(String(category));
    }

    sql += " ORDER BY id DESC";

    let products = db.prepare(sql).all(...params).map(withPricing);

    // Filtrarea dupa pretul efectiv (cu reducere inclusa)
    if (minPrice !== null) {
        products = products.filter(p => p.current_price >= minPrice);
    }

    if (maxPrice !== null) {
        products = products.filter(p => p.current_price <= maxPrice);
    }

    // Sortarea dupa pretul efectiv (cu reducere inclusa)
    if (sort === "price_asc") {
        products.sort((a, b) => a.current_price - b.current_price);
    } else if (sort === "price_desc") {
        products.sort((a, b) => b.current_price - a.current_price);
    }

    res.json(attachRatings(products));
});

// Lista categoriilor existente (pentru filtru)
app.get("/api/categories", (req, res) => {
    const rows = db.prepare(`
        SELECT DISTINCT category
        FROM products
        ORDER BY category
    `).all();

    res.json(rows.map(row => row.category));
});

// Dohvatanje jednog proizvoda
app.get("/api/products/:id", (req, res) => {
    const product = db.prepare(
        "SELECT * FROM products WHERE id = ?"
    ).get(Number(req.params.id));

    if (!product) {
        return res.status(404).json({
            error: "Produsul nu a fost găsit."
        });
    }

    res.json(attachRatings([withPricing(product)])[0]);
});

// Crearea unei comenzi
app.post("/api/orders", (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            address,
            shippingMethod,
            paymentMethod,
            items
        } = req.body;

        // Validarea datelor
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof phone !== "string" ||
            typeof address !== "string" ||
            !Array.isArray(items)
        ) {
            return res.status(400).json({
                error: "Datele introduse nu sunt valide."
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanPhone = phone.trim();
        const cleanAddress = address.trim();

        if (cleanName.length < 2 || cleanName.length > 80) {
            return res.status(400).json({
                error: "Introdu un nume valid."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                error: "Adresa de e-mail nu este validă."
            });
        }

        if (!/^[+0-9 ()-]{7,20}$/.test(cleanPhone)) {
            return res.status(400).json({
                error: "Numărul de telefon nu este valid."
            });
        }

        if (cleanAddress.length < 5 || cleanAddress.length > 250) {
            return res.status(400).json({
                error: "Introdu o adresă de livrare validă."
            });
        }

        if (!["curier", "ridicare"].includes(shippingMethod)) {
            return res.status(400).json({
                error: "Metoda de livrare nu este validă."
            });
        }

        if (paymentMethod !== "ramburs") {
            return res.status(400).json({
                error: "Metoda de plată nu este disponibilă."
            });
        }

        if (items.length === 0 || items.length > 50) {
            return res.status(400).json({
                error: "Coșul de cumpărături este gol sau invalid."
            });
        }

        // Verificarea produselor și a stocului în baza de date
        const createOrder = db.transaction(() => {
            let subtotal = 0;
            const validatedItems = [];

            const getProduct = db.prepare(`
                SELECT id, name, price, stock,
                       sale_price, sale_start, sale_end, sale_old_price
                FROM products
                WHERE id = ?
            `);

            for (const item of items) {
                const id = Number(item.id);
                const quantity = Number(item.quantity);

                if (
                    !Number.isSafeInteger(id) ||
                    !Number.isSafeInteger(quantity) ||
                    id <= 0 ||
                    quantity <= 0 ||
                    quantity > 100
                ) {
                    throw new Error("INVALID_ITEM");
                }

                const product = getProduct.get(id);

                if (!product) {
                    throw new Error("PRODUCT_NOT_FOUND");
                }

                if (product.stock < quantity) {
                    throw new Error("INSUFFICIENT_STOCK");
                }

                const unitPrice = getPricing(product).current_price;

                subtotal += unitPrice * quantity;

                validatedItems.push({
                    ...product,
                    price: unitPrice,
                    quantity
                });
            }

            const shippingCost =
                shippingMethod === "curier" ? 15 : 0;

            const total = subtotal + shippingCost;

            const result = db.prepare(`
                INSERT INTO orders (
                    user_id,
                    customer_name,
                    email,
                    phone,
                    address,
                    shipping_method,
                    payment_method,
                    subtotal,
                    shipping_cost,
                    total
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `).run(
                req.session.user?.id || null,
                cleanName,
                cleanEmail,
                cleanPhone,
                cleanAddress,
                shippingMethod,
                paymentMethod,
                subtotal,
                shippingCost,
                total
            );

            const orderId = Number(result.lastInsertRowid);

            const orderNumber =
                "SV-" + new Date().getFullYear() + "-" +
                String(orderId).padStart(5, "0");

            db.prepare(`
                UPDATE orders
                SET order_number = ?
                WHERE id = ?
            `).run(orderNumber, orderId);

            const insertItem = db.prepare(`
                INSERT INTO order_items (
                    order_id,
                    product_id,
                    product_name,
                    quantity,
                    unit_price
                )
                VALUES (?, ?, ?, ?, ?)
            `);

            const updateStock = db.prepare(`
                UPDATE products
                SET stock = stock - ?
                WHERE id = ? AND stock >= ?
            `);

            for (const item of validatedItems) {
                insertItem.run(
                    orderId,
                    item.id,
                    item.name,
                    item.quantity,
                    item.price
                );

                const update = updateStock.run(
                    item.quantity,
                    item.id,
                    item.quantity
                );

                if (update.changes !== 1) {
                    throw new Error("INSUFFICIENT_STOCK");
                }
            }

            return {
                orderId,
                orderNumber,
                subtotal,
                shippingCost,
                total
            };
        });

        const order = createOrder();

        res.status(201).json({
            message: "Comanda a fost plasată cu succes!",
            ...order
        });

    } catch (error) {
        console.error("Order error:", error);

        const messages = {
            INVALID_ITEM: "Produsele din coș nu sunt valide.",
            PRODUCT_NOT_FOUND: "Un produs nu mai este disponibil.",
            INSUFFICIENT_STOCK: "Stoc insuficient pentru unul dintre produse."
        };

        if (messages[error.message]) {
            return res.status(400).json({
                error: messages[error.message]
            });
        }

        res.status(500).json({
            error: "Comanda nu a putut fi finalizată."
        });
    }
});

// Istoricul comenzilor pentru utilizatorul conectat
app.get("/api/orders/my", requireAuth, (req, res) => {
    try {
        const orders = db.prepare(`
            SELECT *
            FROM orders
            WHERE user_id = ?
            ORDER BY created_at DESC, id DESC
        `).all(req.session.user.id);

        const getItems = db.prepare(`
            SELECT product_name, quantity, unit_price
            FROM order_items
            WHERE order_id = ?
        `);

        const result = orders.map(order => ({
            ...order,
            items: getItems.all(order.id)
        }));

        res.json(result);
    } catch (error) {
        console.error("My orders error:", error);
        res.status(500).json({
            error: "Nu s-au putut încărca comenzile."
        });
    }
});


// Toate comenzile pentru administrator
app.get("/api/admin/orders", requireAdmin, (req, res) => {
    try {
        const orders = db.prepare(`
            SELECT *
            FROM orders
            ORDER BY created_at DESC, id DESC
        `).all();

        const getItems = db.prepare(`
            SELECT product_name, quantity, unit_price
            FROM order_items
            WHERE order_id = ?
        `);

        const result = orders.map(order => ({
            ...order,
            items: getItems.all(order.id)
        }));

        res.json(result);
    } catch (error) {
        console.error("Admin orders error:", error);
        res.status(500).json({
            error: "Nu s-au putut încărca comenzile."
        });
    }
});

// ADMIN: Lista tuturor produselor
app.get("/api/admin/products", requireAdmin, (req, res) => {
    try {
        const products = db.prepare(`
            SELECT * FROM products
            ORDER BY id DESC
        `).all().map(withPricing);

        res.json(products);
    } catch (error) {
        console.error("Admin products error:", error);
        res.status(500).json({
            error: "Produsele nu au putut fi încărcate."
        });
    }
});


// ADMIN: Adaugarea unui produs
app.post("/api/admin/products", requireAdmin, (req, res) => {
    try {
        const {
            name,
            category,
            description,
            image,
            price,
            stock
        } = req.body;

        const cleanName = typeof name === "string" ? name.trim() : "";
        const cleanCategory = typeof category === "string"
            ? category.trim()
            : "";
        const cleanDescription = typeof description === "string"
            ? description.trim()
            : "";
        const cleanImage = typeof image === "string" ? image.trim() : "";

        const numericPrice = Number(price);
        const numericStock = Number(stock);

        if (
            cleanName.length < 2 ||
            cleanName.length > 100 ||
            cleanCategory.length < 2 ||
            cleanCategory.length > 50
        ) {
            return res.status(400).json({
                error: "Numele sau categoria nu sunt valide."
            });
        }

        if (
            !Number.isFinite(numericPrice) ||
            numericPrice < 0 ||
            numericPrice > 1000000 ||
            !Number.isSafeInteger(numericStock) ||
            numericStock < 0 ||
            numericStock > 100000
        ) {
            return res.status(400).json({
                error: "Prețul sau stocul nu sunt valide."
            });
        }

        if (cleanDescription.length > 2000) {
            return res.status(400).json({
                error: "Descrierea este prea lungă."
            });
        }

        if (
            cleanImage &&
            !(cleanImage.startsWith("/") && !cleanImage.startsWith("//")) &&
            !/^https:\/\//i.test(cleanImage)
        ) {
            return res.status(400).json({
                error: "Imaginea trebuie să folosească HTTPS sau o cale locală."
            });
        }

        const result = db.transaction(() => {
            const product = db.prepare(`
                INSERT INTO products (
                    name, category, description, image, price, stock
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                cleanName,
                cleanCategory,
                cleanDescription,
                cleanImage,
                numericPrice,
                numericStock
            );

            const productId = Number(product.lastInsertRowid);

            db.prepare(`
                INSERT INTO price_history (product_id, price)
                VALUES (?, ?)
            `).run(productId, numericPrice);

            return productId;
        })();

        const newProduct = db.prepare(`
            SELECT * FROM products WHERE id = ?
        `).get(result);

        res.status(201).json({
            message: "Produsul a fost adăugat cu succes.",
            product: newProduct
        });

    } catch (error) {
        console.error("Add product error:", error);
        res.status(500).json({
            error: "Produsul nu a putut fi adăugat."
        });
    }
});


// ADMIN: Modificarea unui produs
app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
    try {
        const productId = Number(req.params.id);

        if (!Number.isSafeInteger(productId) || productId <= 0) {
            return res.status(400).json({
                error: "ID-ul produsului nu este valid."
            });
        }

        const existing = db.prepare(`
            SELECT * FROM products WHERE id = ?
        `).get(productId);

        if (!existing) {
            return res.status(404).json({
                error: "Produsul nu a fost găsit."
            });
        }

        const {
            name,
            category,
            description,
            image,
            price,
            stock
        } = req.body;

        const cleanName = typeof name === "string" ? name.trim() : "";
        const cleanCategory = typeof category === "string"
            ? category.trim()
            : "";
        const cleanDescription = typeof description === "string"
            ? description.trim()
            : "";
        const cleanImage = typeof image === "string" ? image.trim() : "";

        const numericPrice = Number(price);
        const numericStock = Number(stock);

        if (
            cleanName.length < 2 ||
            cleanName.length > 100 ||
            cleanCategory.length < 2 ||
            cleanCategory.length > 50
        ) {
            return res.status(400).json({
                error: "Numele sau categoria nu sunt valide."
            });
        }

        if (
            !Number.isFinite(numericPrice) ||
            numericPrice < 0 ||
            numericPrice > 1000000 ||
            !Number.isSafeInteger(numericStock) ||
            numericStock < 0 ||
            numericStock > 100000
        ) {
            return res.status(400).json({
                error: "Prețul sau stocul nu sunt valide."
            });
        }

        if (cleanDescription.length > 2000) {
            return res.status(400).json({
                error: "Descrierea este prea lungă."
            });
        }

        if (
            cleanImage &&
            !(cleanImage.startsWith("/") && !cleanImage.startsWith("//")) &&
            !/^https:\/\//i.test(cleanImage)
        ) {
            return res.status(400).json({
                error: "Imaginea trebuie să folosească HTTPS sau o cale locală."
            });
        }

        db.transaction(() => {
            db.prepare(`
                UPDATE products
                SET name = ?,
                    category = ?,
                    description = ?,
                    image = ?,
                    price = ?,
                    stock = ?
                WHERE id = ?
            `).run(
                cleanName,
                cleanCategory,
                cleanDescription,
                cleanImage,
                numericPrice,
                numericStock,
                productId
            );

            if (Number(existing.price) !== numericPrice) {
                db.prepare(`
                    INSERT INTO price_history (product_id, price)
                    VALUES (?, ?)
                `).run(productId, numericPrice);
            }
        })();

        const updatedProduct = db.prepare(`
            SELECT * FROM products WHERE id = ?
        `).get(productId);

        res.json({
            message: "Produsul a fost modificat cu succes.",
            product: updatedProduct
        });

    } catch (error) {
        console.error("Update product error:", error);
        res.status(500).json({
            error: "Produsul nu a putut fi modificat."
        });
    }
});


// ADMIN: Stergerea unui produs
app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
    try {
        const productId = Number(req.params.id);

        if (!Number.isSafeInteger(productId) || productId <= 0) {
            return res.status(400).json({
                error: "ID-ul produsului nu este valid."
            });
        }

        const product = db.prepare(`
            SELECT id FROM products WHERE id = ?
        `).get(productId);

        if (!product) {
            return res.status(404).json({
                error: "Produsul nu a fost găsit."
            });
        }

        const usedInOrders = db.prepare(`
            SELECT COUNT(*) AS total
            FROM order_items
            WHERE product_id = ?
        `).get(productId).total;

        if (usedInOrders > 0) {
            return res.status(409).json({
                error: "Produsul apare în comenzi existente și nu poate fi șters."
            });
        }

        db.transaction(() => {
            db.prepare(`
                DELETE FROM reviews WHERE product_id = ?
            `).run(productId);

            db.prepare(`
                DELETE FROM price_history WHERE product_id = ?
            `).run(productId);

            db.prepare(`
                DELETE FROM products WHERE id = ?
            `).run(productId);
        })();

        res.json({
            message: "Produsul a fost șters cu succes."
        });

    } catch (error) {
        console.error("Delete product error:", error);
        res.status(500).json({
            error: "Produsul nu a putut fi șters."
        });
    }
});

// ADMIN: Setarea unei reduceri
app.put("/api/admin/products/:id/sale", requireAdmin, (req, res) => {
    try {
        const productId = Number(req.params.id);
        const salePrice = Number(req.body.salePrice);
        const { saleEnd } = req.body;

        if (!Number.isSafeInteger(productId) || productId <= 0) {
            return res.status(400).json({ error: "ID-ul produsului nu este valid." });
        }

        const product = db.prepare(
            "SELECT * FROM products WHERE id = ?"
        ).get(productId);

        if (!product) {
            return res.status(404).json({ error: "Produsul nu a fost găsit." });
        }

        if (!Number.isFinite(salePrice) || salePrice <= 0) {
            return res.status(400).json({ error: "Prețul redus nu este valid." });
        }

        let endStr = null;

        if (saleEnd) {
            const endDate = new Date(saleEnd);

            if (Number.isNaN(endDate.getTime())) {
                return res.status(400).json({ error: "Data de final nu este validă." });
            }

            endStr = toSqliteTime(endDate);
        }

        const startStr = toSqliteTime(new Date());

        if (endStr && endStr <= startStr) {
            return res.status(400).json({ error: "Data de final trebuie să fie în viitor." });
        }

        // Pretul anterior = cel mai mic pret din ultimele 30 de zile
        const reference = getLowestPriceLast30Days(productId, startStr);

        if (reference === null || salePrice >= reference) {
            return res.status(400).json({
                error: "Prețul redus trebuie să fie mai mic decât prețul anterior ("
                    + reference + " RON)."
            });
        }

        db.transaction(() => {
            db.prepare(`
                UPDATE products
                SET sale_price = ?, sale_start = ?, sale_end = ?, sale_old_price = ?
                WHERE id = ?
            `).run(salePrice, startStr, endStr, reference, productId);

            // Pretul redus intra in istoric (conteaza pentru reduceri viitoare)
            db.prepare(`
                INSERT INTO price_history (product_id, price, recorded_at)
                VALUES (?, ?, ?)
            `).run(productId, salePrice, startStr);
        })();

        const updated = db.prepare(
            "SELECT * FROM products WHERE id = ?"
        ).get(productId);

        res.json({
            message: "Reducerea a fost activată.",
            product: withPricing(updated)
        });
    } catch (error) {
        console.error("Set sale error:", error);
        res.status(500).json({ error: "Reducerea nu a putut fi setată." });
    }
});

// ADMIN: Anularea unei reduceri
app.delete("/api/admin/products/:id/sale", requireAdmin, (req, res) => {
    const productId = Number(req.params.id);

    if (!Number.isSafeInteger(productId) || productId <= 0) {
        return res.status(400).json({ error: "ID-ul produsului nu este valid." });
    }

    const result = db.transaction(() => {
        const r = db.prepare(`
            UPDATE products
            SET sale_price = NULL, sale_start = NULL,
                sale_end = NULL, sale_old_price = NULL
            WHERE id = ?
        `).run(productId);

        if (r.changes === 1) {
            // Pretul normal revine in istoric
            db.prepare(`
                INSERT INTO price_history (product_id, price)
                SELECT id, price FROM products WHERE id = ?
            `).run(productId);
        }

        return r;
    })();

    if (result.changes === 0) {
        return res.status(404).json({ error: "Produsul nu a fost găsit." });
    }

    res.json({ message: "Reducerea a fost anulată." });
});

// Schimbarea statusului unei comenzi de catre administrator
app.patch("/api/admin/orders/:id/status", requireAdmin, (req, res) => {
    try {
        const orderId = Number(req.params.id);
        const { status } = req.body;

        // Verificam ID-ul comenzii
        if (!Number.isSafeInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                error: "ID-ul comenzii nu este valid."
            });
        }

        // Statusurile permise
        const allowedStatuses = [
            "Nouă",
            "Confirmată",
            "Expediată",
            "Livrată",
            "Anulată"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                error: "Statusul introdus nu este valid."
            });
        }

        // Verificam daca exista comanda
        const order = db.prepare(
            "SELECT id FROM orders WHERE id = ?"
        ).get(orderId);

        if (!order) {
            return res.status(404).json({
                error: "Comanda nu a fost găsită."
            });
        }

        // Actualizam statusul
        db.prepare(`
            UPDATE orders
            SET status = ?
            WHERE id = ?
        `).run(status, orderId);

        res.json({
            message: "Statusul comenzii a fost actualizat.",
            orderId,
            status
        });

    } catch (error) {
        console.error("Update order status error:", error);

        res.status(500).json({
            error: "Statusul nu a putut fi actualizat."
        });
    }
});

// ---------------------------------------------------------------
// RECENZII SI RATING
// ---------------------------------------------------------------

function parseId(value) {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Recenziile aprobate ale unui produs
app.get("/api/products/:id/reviews", (req, res) => {
    const productId = parseId(req.params.id);

    if (!productId) {
        return res.status(400).json({ error: "ID-ul produsului nu este valid." });
    }

    const rows = db.prepare(`
        SELECT r.id, r.rating, r.comment, r.created_at, u.name AS author
        FROM reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.product_id = ? AND r.status = 'approved'
        ORDER BY r.id DESC
    `).all(productId);

    const total = rows.length;
    const average = total
        ? Math.round(rows.reduce((sum, r) => sum + r.rating, 0) / total * 10) / 10
        : null;

    res.json({
        average,
        total,
        reviews: rows.map(r => ({
            id: r.id,
            rating: r.rating,
            comment: r.comment,
            created_at: r.created_at,
            author: publicName(r.author)
        }))
    });
});

// Poate utilizatorul curent sa lase o recenzie?
app.get("/api/products/:id/review-status", (req, res) => {
    const productId = parseId(req.params.id);

    if (!productId) {
        return res.status(400).json({ error: "ID-ul produsului nu este valid." });
    }

    const user = req.session.user;

    if (!user) {
        return res.json({ canReview: false, reason: "login" });
    }

    const existing = db.prepare(`
        SELECT status FROM reviews WHERE product_id = ? AND user_id = ?
    `).get(productId, user.id);

    if (existing) {
        return res.json({
            canReview: false,
            reason: "already",
            reviewStatus: existing.status
        });
    }

    if (!hasPurchased(user.id, productId)) {
        return res.json({ canReview: false, reason: "not_purchased" });
    }

    res.json({ canReview: true });
});

// Trimiterea unei recenzii (doar clienti care au primit produsul)
app.post("/api/products/:id/reviews", requireAuth, (req, res) => {
    try {
        const productId = parseId(req.params.id);
        const rating = Number(req.body.rating);
        const comment = String(req.body.comment ?? "").trim();

        if (!productId) {
            return res.status(400).json({ error: "ID-ul produsului nu este valid." });
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ error: "Rating-ul trebuie să fie între 1 și 5." });
        }

        if (comment.length > 1000) {
            return res.status(400).json({ error: "Comentariul poate avea maximum 1000 de caractere." });
        }

        const product = db.prepare(
            "SELECT id FROM products WHERE id = ?"
        ).get(productId);

        if (!product) {
            return res.status(404).json({ error: "Produsul nu a fost găsit." });
        }

        const userId = req.session.user.id;

        if (!hasPurchased(userId, productId)) {
            return res.status(403).json({
                error: "Poți lasa o recenzie doar pentru produsele primite de tine."
            });
        }

        const existing = db.prepare(
            "SELECT id FROM reviews WHERE product_id = ? AND user_id = ?"
        ).get(productId, userId);

        if (existing) {
            return res.status(409).json({
                error: "Ai trimis deja o recenzie pentru acest produs."
            });
        }

        db.prepare(`
            INSERT INTO reviews (product_id, user_id, rating, comment)
            VALUES (?, ?, ?, ?)
        `).run(productId, userId, rating, comment || null);

        res.status(201).json({
            message: "Mulțumim! Recenzia va apărea dupa aprobarea de către administrator."
        });
    } catch (error) {
        console.error("Create review error:", error);
        res.status(500).json({ error: "Recenzia nu a putut fi trimisă." });
    }
});

// ADMIN: lista recenziilor (filtrabila dupa status)
app.get("/api/admin/reviews", requireAdmin, (req, res) => {
    const status = String(req.query.status || "");
    const allowed = ["pending", "approved", "rejected"];

    let sql = `
        SELECT r.id, r.product_id, r.rating, r.comment, r.status, r.created_at,
               p.name AS product_name, u.name AS author, u.email AS author_email
        FROM reviews r
        JOIN products p ON p.id = r.product_id
        JOIN users u ON u.id = r.user_id
    `;
    const params = [];

    if (allowed.includes(status)) {
        sql += " WHERE r.status = ?";
        params.push(status);
    }

    sql += " ORDER BY r.id DESC";

    res.json(db.prepare(sql).all(...params));
});

// ADMIN: aprobare / respingere
app.put("/api/admin/reviews/:id", requireAdmin, (req, res) => {
    const reviewId = parseId(req.params.id);
    const { status } = req.body;

    if (!reviewId) {
        return res.status(400).json({ error: "ID-ul recenziei nu este valid." });
    }

    if (!["approved", "rejected", "pending"].includes(status)) {
        return res.status(400).json({ error: "Statusul nu este valid." });
    }

    const result = db.prepare(
        "UPDATE reviews SET status = ? WHERE id = ?"
    ).run(status, reviewId);

    if (result.changes === 0) {
        return res.status(404).json({ error: "Recenzia nu a fost găsită." });
    }

    res.json({ message: "Statusul recenziei a fost actualizat." });
});

// ADMIN: stergere
app.delete("/api/admin/reviews/:id", requireAdmin, (req, res) => {
    const reviewId = parseId(req.params.id);

    if (!reviewId) {
        return res.status(400).json({ error: "ID-ul recenziei nu este valid." });
    }

    const result = db.prepare(
        "DELETE FROM reviews WHERE id = ?"
    ).run(reviewId);

    if (result.changes === 0) {
        return res.status(404).json({ error: "Recenzia nu a fost găsită." });
    }

    res.json({ message: "Recenzia a fost ștearsă." });
});

// ---------------------------------------------------------------
// RECOMANDARI
// ---------------------------------------------------------------

// "Clientii care au cumparat X au cumparat si..." + produse similare
app.get("/api/products/:id/recommendations", (req, res) => {
    const productId = parseId(req.params.id);

    if (!productId) {
        return res.status(400).json({ error: "ID-ul produsului nu este valid." });
    }

    const product = db.prepare(
        "SELECT * FROM products WHERE id = ?"
    ).get(productId);

    if (!product) {
        return res.status(404).json({ error: "Produsul nu a fost găsit." });
    }

    // Produse comandate in aceleasi comenzi (fara comenzile anulate)
    const alsoBought = db.prepare(`
        SELECT p.*, COUNT(DISTINCT o.id) AS bought_together
        FROM order_items a
        JOIN order_items b
          ON b.order_id = a.order_id AND b.product_id <> a.product_id
        JOIN orders o ON o.id = a.order_id
        JOIN products p ON p.id = b.product_id
        WHERE a.product_id = ?
          AND o.status <> 'Anulată'
          AND p.stock > 0
        GROUP BY p.id
        ORDER BY bought_together DESC, p.id DESC
        LIMIT 4
    `).all(productId);

    const excludedIds = [productId, ...alsoBought.map(p => p.id)];
    const placeholders = excludedIds.map(() => "?").join(",");

    // Produse similare: aceeasi categorie, cel mai apropiat pret
    const similar = db.prepare(`
        SELECT *
        FROM products
        WHERE category = ?
          AND stock > 0
          AND id NOT IN (${placeholders})
        ORDER BY ABS(price - ?) ASC, id DESC
        LIMIT 4
    `).all(product.category, ...excludedIds, product.price);

    res.json({
        alsoBought: attachRatings(alsoBought.map(withPricing)),
        similar: attachRatings(similar.map(withPricing))
    });
});

// ---------------------------------------------------------------
// INITIALIZARE LA PORNIRE (utila pe hosting cu disc temporar)
// ---------------------------------------------------------------

// 1. Daca nu exista produse, se importa catalogul din data/products.json
function seedProductsIfEmpty() {
    const count = db.prepare("SELECT COUNT(*) AS n FROM products").get().n;
    const file = path.join(__dirname, "data", "products.json");

    if (count > 0 || !fs.existsSync(file)) return;

    const items = JSON.parse(fs.readFileSync(file, "utf-8"));

    const insert = db.prepare(`
        INSERT INTO products (name, category, description, image, price, stock)
        VALUES (?, ?, ?, ?, ?, ?)
    `);
    const history = db.prepare(
        "INSERT INTO price_history (product_id, price) VALUES (?, ?)"
    );

    db.transaction(() => {
        for (const item of items) {
            const id = Number(
                insert.run(
                    item.name,
                    item.category,
                    item.description || "",
                    item.image || null,
                    item.price,
                    item.stock
                ).lastInsertRowid
            );

            history.run(id, item.price);
        }
    })();

    console.log(`Catalog initial importat: ${items.length} produse.`);
}

// 2. Contul de administrator din variabilele ADMIN_EMAIL / ADMIN_PASSWORD
function ensureAdminFromEnv() {
    const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const password = String(process.env.ADMIN_PASSWORD || "");

    if (!email || !password) return;

    if (password.length < 8) {
        console.error("ADMIN_PASSWORD trebuie sa aiba cel putin 8 caractere.");
        return;
    }

    const existing = db.prepare(
        "SELECT id FROM users WHERE LOWER(email) = ?"
    ).get(email);

    if (existing) {
        db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(existing.id);
        return;
    }

    db.prepare(`
        INSERT INTO users (name, email, password_hash, role)
        VALUES ('Administrator', ?, ?, 'admin')
    `).run(email, bcrypt.hashSync(password, 10));

    console.log("Cont de administrator creat: " + email);
}

seedProductsIfEmpty();
ensureAdminFromEnv();

// 3. Date demonstrative (recenzii, comenzi) doar daca SEED_DEMO=true
if (process.env.SEED_DEMO === "true") {
    require("./seed-demo.js").seedDemo(db);
}

// Pokretanje servera
app.listen(PORT, () => {
    console.log(
        `SoleVibe serverul ruleaza pe http://localhost:${PORT}`
    );
});