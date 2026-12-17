const productsContainer = document.getElementById("products");
const searchInput = document.getElementById("search");
const categorySelect = document.getElementById("category");
const sortSelect = document.getElementById("sort");
const minPriceInput = document.getElementById("minPrice");
const maxPriceInput = document.getElementById("maxPrice");

const cartButton = document.getElementById("cartButton");
const cartDialog = document.getElementById("cartDialog");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartTotal = document.getElementById("cartTotal");

let products = [];

let cart = JSON.parse(
    localStorage.getItem("solevibe-cart") || "{}"
);

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Pretul efectiv (cu reducere, daca exista)
function unitPrice(product) {
    return Number(product.current_price ?? product.price);
}

// Stele pentru rating (media aprobata) + numarul de recenzii
function ratingHtml(product) {
    if (!product.review_count) {
        return "";
    }

    const rounded = Math.round(Number(product.rating_average));
    const stars = "★".repeat(rounded) + "☆".repeat(5 - rounded);

    return `
        <p class="rating-line" aria-label="Rating ${Number(product.rating_average)} din 5">
            <span class="stars">${stars}</span>
            <span class="rating-count">${Number(product.rating_average)} (${Number(product.review_count)})</span>
        </p>
    `;
}

// HTML pentru pret: pret nou, pret vechi taiat si procentul reducerii
function priceHtml(product) {
    if (!product.on_sale) {
        return `<span class="price-now">${formatPrice(product.price)}</span>`;
    }

    return `
        <span class="price-now sale">${formatPrice(product.current_price)}</span>
        <s class="price-old">${formatPrice(product.old_price)}</s>
        <span class="discount-badge">-${Number(product.discount_percent)}%</span>
    `;
}

function formatPrice(price) {
    return Number(price).toLocaleString("ro-RO", {
        style: "currency",
        currency: "RON"
    });
}

async function loadCategories() {
    try {
        const response = await fetch("/api/categories");
        if (!response.ok) return;

        const categories = await response.json();

        categorySelect.innerHTML = '<option value="">Toate categoriile</option>' +
            categories.map(name =>
                `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`
            ).join("");
    } catch (error) {
        // lista ramane cu optiunea implicita
    }
}

async function loadProducts() {
    productsContainer.innerHTML = "<p>Incarcare...</p>";

    try {
        const params = new URLSearchParams();

        if (searchInput.value.trim()) {
            params.set("q", searchInput.value.trim());
        }

        if (categorySelect.value) {
            params.set("category", categorySelect.value);
        }

        if (minPriceInput.value !== "") {
            params.set("minPrice", minPriceInput.value);
        }

        if (maxPriceInput.value !== "") {
            params.set("maxPrice", maxPriceInput.value);
        }

        params.set("sort", sortSelect.value);

        const response = await fetch(
            `/api/products?${params.toString()}`
        );

        if (!response.ok) {
            throw new Error("Eroare la incarcarea produsului.");
        }

        products = await response.json();
        renderProducts();
    } catch (error) {
        productsContainer.innerHTML =
            `<p>${escapeHtml(error.message)}</p>`;
    }
}

function renderProducts() {
    const visibleProducts = products;

    document.getElementById("resultCount").textContent =
        `Produse gasite: ${visibleProducts.length}`;

    if (visibleProducts.length === 0) {
        productsContainer.innerHTML =
            "<p>Nu exista produse pentru criteriile selectate.</p>";
        return;
    }

    productsContainer.innerHTML = visibleProducts.map(product => `
        <article class="product-card">
            <a class="product-image" href="/product.html?id=${product.id}"
               aria-label="Vezi detalii: ${escapeHtml(product.name)}">
                ${product.image
                    ? `<img src="${escapeHtml(product.image)}"
                            alt="${escapeHtml(product.name)}"
                            loading="lazy">`
                    : `<span class="product-placeholder">S/V</span>`}
            </a>

            <div class="product-info">
                <span class="product-category">
                    ${escapeHtml(product.category)}
                </span>

                <h3>
                    <a href="/product.html?id=${product.id}">${escapeHtml(product.name)}</a>
                </h3>

                ${ratingHtml(product)}

                <p class="product-description">
                    ${escapeHtml(product.description)}
                </p>

                <p class="product-price">
                    ${priceHtml(product)}
                </p>
                ${product.on_sale ? `<p class="sale-note">Pretul anterior: cel mai mic pret din ultimele 30 de zile.</p>` : ""}

                <p class="stock">
                    ${product.stock > 0
                        ? `In stoc: ${product.stock}`
                        : "Stoc epuizat"}
                </p>

                <button
                    class="add-button"
                    data-product-id="${product.id}"
                    ${product.stock < 1 ? "disabled" : ""}
                >
                    Adauga in cos +
                </button>
            </div>
        </article>
    `).join("");
}

function saveCart() {
    localStorage.setItem(
        "solevibe-cart",
        JSON.stringify(cart)
    );

    renderCart();
}

function renderCart() {
    let total = 0;
    let count = 0;

    const items = Object.entries(cart)
        .map(([id, quantity]) => {
            const product = products.find(
                item => item.id === Number(id)
            );

            if (!product) return null;

            return { product, quantity };
        })
        .filter(Boolean);

    cartItems.innerHTML = items.map(({ product, quantity }) => {
        total += unitPrice(product) * quantity;
        count += quantity;

        return `
            <div class="cart-row">
                <div>
                    <strong>${escapeHtml(product.name)}</strong>
                    <p>${priceHtml(product)}</p>
                </div>

                <input
                    type="number"
                    min="0"
                    max="${product.stock}"
                    value="${quantity}"
                    aria-label="Cantitatea pentru ${escapeHtml(product.name)}"
                    data-quantity-id="${product.id}"
                >

                <button
                    class="remove-button"
                    data-remove-id="${product.id}"
                >
                    Sterge
                </button>
            </div>
        `;
    }).join("");

    if (items.length === 0) {
        cartItems.innerHTML = "<p>Cosul este gol.</p>";
    }

    cartCount.textContent = count;
    cartTotal.textContent = formatPrice(total);
}

productsContainer.addEventListener("click", event => {
    const button = event.target.closest("[data-product-id]");

    if (!button) return;

    const id = Number(button.dataset.productId);
    const product = products.find(item => item.id === id);

    if (!product) return;

    const currentQuantity = Number(cart[id] || 0);

    if (currentQuantity + 1 > product.stock) {
        alert("Nu exista suficiente produse in stoc..");
        return;
    }

    cart[id] = currentQuantity + 1;
    saveCart();

    button.textContent = "Adaugat ✓";

    setTimeout(() => {
        button.textContent = "Adauga in cos +";
    }, 1000);
});

cartItems.addEventListener("change", event => {
    const input = event.target.closest("[data-quantity-id]");

    if (!input) return;

    const id = Number(input.dataset.quantityId);
    const product = products.find(item => item.id === id);
    const quantity = Number(input.value);

    if (
        !product ||
        !Number.isInteger(quantity) ||
        quantity < 0 ||
        quantity > product.stock
    ) {
        alert("Cantitatea introdusa nu este valida..");
        renderCart();
        return;
    }

    if (quantity === 0) {
        delete cart[id];
    } else {
        cart[id] = quantity;
    }

    saveCart();
});

cartItems.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-id]");

    if (!button) return;

    delete cart[button.dataset.removeId];
    saveCart();
});

cartButton.addEventListener("click", () => {
    renderCart();
    cartDialog.showModal();
});

document.getElementById("closeCart")
    .addEventListener("click", () => {
        cartDialog.close();
    });

searchInput.addEventListener("input", loadProducts);
categorySelect.addEventListener("change", loadProducts);
sortSelect.addEventListener("change", loadProducts);

// Filtrarea dupa intervalul de pret se face pe server (cu mica intarziere)
let priceTimer;

function onPriceInput() {
    clearTimeout(priceTimer);
    priceTimer = setTimeout(loadProducts, 350);
}

minPriceInput.addEventListener("input", onPriceInput);
maxPriceInput.addEventListener("input", onPriceInput);

// Imaginile care nu se incarca sunt inlocuite cu placeholder
productsContainer.addEventListener("error", event => {
    if (event.target.tagName !== "IMG") return;

    const placeholder = document.createElement("span");
    placeholder.className = "product-placeholder";
    placeholder.textContent = "S/V";
    event.target.replaceWith(placeholder);
}, true);

loadCategories()
    .then(loadProducts)
    .then(() => {
        renderCart();

        // Link de pe pagina produsului: /?cart=1 deschide cosul
        const query = new URLSearchParams(location.search);

        if (query.get("cart") === "1") {
            cartDialog.showModal();
        } else if (query.get("login") === "1" && typeof accountDialog !== "undefined") {
            accountDialog.showModal();
        }
    });


// Sistem de autentificare SoleVibe

const accountDialog = document.getElementById("accountDialog");
const accountButton = document.getElementById("accountButton");
const closeAccount = document.getElementById("closeAccount");
const logoutButton = document.getElementById("logoutButton");

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const showLogin = document.getElementById("showLogin");
const showRegister = document.getElementById("showRegister");

const accountStatus = document.getElementById("accountStatus");
const accountDetails = document.getElementById("accountDetails");
const accountForms = document.getElementById("accountForms");

let currentUser = null;

async function authRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "A apărut o eroare.");
    }

    return data;
}

function displayUser(user) {
    currentUser = user;

    accountButton.textContent = user
        ? `Salut, ${user.name}`
        : "Contul meu";

    logoutButton.hidden = !user;

    if (user) {
        accountForms.hidden = true;
        accountDetails.hidden = false;

        accountDetails.innerHTML = `
            <h3>Bine ai venit, ${escapeHtml(user.name)}!</h3>
            <p>E-mail: ${escapeHtml(user.email)}</p>
            <p>Tip cont: ${
                user.role === "admin"
                    ? "Administrator"
                    : "Client"
            }</p>
            ${
                user.role === "admin"
                    ? "<p>Cont de administrator confirmat.</p>"
                    : ""
            }
        `;
    } else {
        accountForms.hidden = false;
        accountDetails.hidden = true;
    }
}

function selectAuthForm(type) {
    const isLogin = type === "login";

    loginForm.hidden = !isLogin;
    registerForm.hidden = isLogin;

    showLogin.classList.toggle("active", isLogin);
    showRegister.classList.toggle("active", !isLogin);

    document.getElementById("accountTitle").textContent =
        isLogin ? "Autentificare" : "Creează un cont";

    accountStatus.textContent = "";
}

accountButton.addEventListener("click", async () => {
    accountStatus.textContent = "";

    try {
        const data = await authRequest("/api/auth/me");

        displayUser(data.user);

        if (!data.user) {
            selectAuthForm("login");
        }

        accountDialog.showModal();
    } catch (error) {
        accountStatus.textContent = error.message;
        accountDialog.showModal();
    }
});

closeAccount.addEventListener("click", () => {
    accountDialog.close();
});

showLogin.addEventListener("click", () => {
    selectAuthForm("login");
});

showRegister.addEventListener("click", () => {
    selectAuthForm("register");
});

loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    accountStatus.textContent = "Se verifică datele...";

    const formData = new FormData(loginForm);

    try {
        const data = await authRequest("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: formData.get("email"),
                password: formData.get("password")
            })
        });

        displayUser(data.user);
        accountStatus.textContent = "Autentificare reușită!";
        loginForm.reset();
    } catch (error) {
        accountStatus.textContent = error.message;
    }
});

registerForm.addEventListener("submit", async event => {
    event.preventDefault();
    accountStatus.textContent = "Se creează contul...";

    const formData = new FormData(registerForm);

    try {
        const data = await authRequest("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({
                name: formData.get("name"),
                email: formData.get("email"),
                password: formData.get("password")
            })
        });

        displayUser(data.user);
        accountStatus.textContent =
            "Contul a fost creat cu succes!";
        registerForm.reset();
    } catch (error) {
        accountStatus.textContent = error.message;
    }
});

logoutButton.addEventListener("click", async () => {
    try {
        await authRequest("/api/auth/logout", {
            method: "POST"
        });

        displayUser(null);
        accountStatus.textContent =
            "Te-ai deconectat cu succes.";

        if (!accountDialog.open) {
            accountDialog.showModal();
        }

        selectAuthForm("login");
    } catch (error) {
        accountStatus.textContent = error.message;

        if (!accountDialog.open) {
            accountDialog.showModal();
        }
    }
});

// Restaurarea stării de autentificare la reîncărcarea paginii
async function restoreSession() {
    try {
        const data = await authRequest("/api/auth/me");
        displayUser(data.user);
    } catch (error) {
        console.error("Nu s-a putut verifica sesiunea:", error.message);
    }
}

restoreSession();

// Finalizarea comenzilor SoleVibe

const checkoutDialog = document.getElementById("checkoutDialog");
const successDialog = document.getElementById("successDialog");

const checkoutButton = document.getElementById("checkoutButton");
const checkoutForm = document.getElementById("checkoutForm");
const checkoutStatus = document.getElementById("checkoutStatus");

const checkoutTotal = document.getElementById("checkoutTotal");

function calculateCheckoutTotal() {
    let subtotal = 0;

    Object.entries(cart).forEach(([id, quantity]) => {
        const product = products.find(
            item => item.id === Number(id)
        );

        if (product) {
            subtotal += unitPrice(product) * quantity;
        }
    });

    const shipping = 
        document.getElementById("shippingMethod").value === "curier"
            ? 15
            : 0;

    return subtotal + shipping;
}

function updateCheckoutTotal() {
    checkoutTotal.textContent =
        "Total: " + formatPrice(calculateCheckoutTotal());
}

checkoutButton.addEventListener("click", () => {
    if (Object.keys(cart).length === 0) {
        alert("Coșul de cumpărături este gol.");
        return;
    }

    cartDialog.close();
    updateCheckoutTotal();
    checkoutStatus.textContent = "";

    checkoutDialog.showModal();
});

document.getElementById("closeCheckout")
    .addEventListener("click", () => {
        checkoutDialog.close();
    });

document.getElementById("shippingMethod")
    .addEventListener("change", updateCheckoutTotal);

checkoutForm.addEventListener("submit", async event => {
    event.preventDefault();

    const submitButton = checkoutForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    checkoutStatus.textContent = "Se procesează comanda...";

    try {
        const formData = new FormData(checkoutForm);

        const items = Object.entries(cart).map(
            ([id, quantity]) => ({
                id: Number(id),
                quantity: Number(quantity)
            })
        );

        const result = await authRequest("/api/orders", {
            method: "POST",
            body: JSON.stringify({
                name: formData.get("name"),
                email: formData.get("email"),
                phone: formData.get("phone"),
                address: formData.get("address"),
                shippingMethod: formData.get("shippingMethod"),
                paymentMethod: formData.get("paymentMethod"),
                items
            })
        });

        checkoutDialog.close();

        cart = {};
        saveCart();

        checkoutForm.reset();

        document.getElementById("successOrderNumber")
            .textContent = result.orderNumber;

        document.getElementById("successOrderTotal")
            .textContent = "Total: " + formatPrice(result.total);

        successDialog.showModal();

        await loadProducts();

    } catch (error) {
        checkoutStatus.textContent = error.message;
    } finally {
        submitButton.disabled = false;
    }
});

document.getElementById("finishOrder")
    .addEventListener("click", () => {
        successDialog.close();
    });