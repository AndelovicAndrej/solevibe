# SoleVibe -- Magazin Online de Încălțăminte Sport

**Student:** Andrej Popović\
**Tema proiectului:** Magazin online de încălțăminte sport

SoleVibe este o platformă de comerț electronic dedicată comercializării
încălțămintei sport. Aplicația permite explorarea catalogului, căutarea
și filtrarea produselor, crearea unui cont, utilizarea coșului de
cumpărături și plasarea comenzilor. Include, de asemenea,
funcționalități de administrare, recenzii și recomandări de produse.

## Prezentarea magazinului

SoleVibe urmărește să ofere o experiență de cumpărături online simplă și
intuitivă. Produsele sunt prezentate într-un catalog organizat pe
categorii, cu informații precum denumirea, imaginile, prețul și
disponibilitatea.

## Funcționalitățile aplicației

### Catalog de produse și navigare

-   Pagină principală cu prezentarea magazinului și a produselor.
-   Catalog de produse organizat pe categorii.
-   Pagini individuale pentru produse.
-   Afișarea imaginilor, prețurilor și disponibilității.
-   Căutarea produselor după denumire.
-   Filtrarea după categorie și interval de preț.
-   Sortarea după preț și noutate.
-   Afișarea reducerilor și a prețurilor anterioare.

### Conturi și autentificare

-   Înregistrarea conturilor de utilizator.
-   Autentificarea și deconectarea utilizatorilor.
-   Gestionarea sesiunilor.
-   Roluri distincte pentru clienți și administratori.
-   Acces la istoricul comenzilor și la statusul acestora.

### Coș de cumpărături și comenzi

-   Adăugarea produselor în coș.
-   Păstrarea produselor în coș în timpul navigării.
-   Verificarea disponibilității produselor.
-   Actualizarea stocului după plasarea unei comenzi.
-   Finalizarea comenzilor și validarea datelor introduse.
-   Confirmarea comenzilor.
-   Gestionarea comenzilor prin statusuri precum nouă, confirmată,
    expediată, livrată sau anulată.

### A4 -- Recenzii și rating

-   Doar clienții care au cumpărat și au primit produsul pot lăsa o
    recenzie.
-   Recenziile includ un rating între 1 și 5 stele și un comentariu
    opțional.
-   Administratorul moderează recenziile, aprobându-le sau
    respingându-le.
-   Un utilizator poate lăsa o singură recenzie pentru fiecare produs.
-   Sunt afișate recenziile aprobate și ratingul produselor.

Exemplu de structură a bazei de date pentru recenzii:

``` sql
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
```

### A6 -- Recomandări de produse

-   Recomandări de tipul „Clienții care au cumpărat produsul X au mai
    cumpărat...".
-   Afișarea produselor similare sau relevante pentru produsul
    vizualizat.
-   Verificarea istoricului comenzilor pentru identificarea produselor
    cumpărate.
-   Luarea în considerare a comenzilor livrate pentru verificarea
    achizițiilor.

Exemplu de funcție utilizată pentru verificarea achiziției unui produs:

``` javascript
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
```

### Panou de administrare

-   Acces pentru administratori.
-   Adăugarea, editarea și ștergerea produselor.
-   Gestionarea imaginilor, prețurilor și stocurilor.
-   Vizualizarea și administrarea comenzilor.
-   Actualizarea statusului comenzilor.
-   Moderarea recenziilor: aprobare și respingere.

### Securitate și protecția datelor

-   Stocarea parolelor folosind bcrypt.
-   Autentificare bazată pe sesiuni.
-   Protecție împotriva SQL Injection prin interogări parametrizate.
-   Protecție împotriva XSS prin validarea și escaparea datelor.
-   Configurarea headerelor de securitate prin Helmet.
-   Protecția cookie-urilor de sesiune prin HttpOnly și Secure în
    producție.
-   Content Security Policy și HSTS, conform configurării aplicației.

### Pagini informative

-   Termeni și condiții.
-   Politica de confidențialitate și protecția datelor (GDPR).
-   Politica privind cookie-urile.
-   Informații despre dreptul de retur.
-   Pagina de contact.
-   Banner pentru gestionarea cookie-urilor.
-   Linkuri către instituțiile ANPC, SAL și SOL.

## Tehnologii utilizate

**Frontend:** HTML5, CSS3, JavaScript\
**Backend:** Node.js, Express 5\
**Bază de date:** SQLite, better-sqlite3\
**Autentificare și securitate:** express-session, bcrypt, Helmet\
**Hosting:** Render -- adresa publică va fi completată după finalizarea
deployment-ului.

## Instalare și rulare locală

1.  Clonează repository-ul:

``` bash
git clone https://github.com/AndelovicAndrej/solevibe.git
```

2.  Intră în directorul proiectului:

``` bash
cd solevibe
```

3.  Instalează dependențele:

``` bash
npm install
```

4.  Configurează variabilele de mediu necesare aplicației, conform
    configurării proiectului.

5.  Pornește aplicația:

``` bash
npm start
```

6.  Deschide aplicația în browser:

``` text
http://localhost:3000
```

## Conturi demonstrative pentru testare

Următoarele conturi sunt prezentate ca date demonstrative pentru
testarea aplicației. Adresele de e-mail nu sunt furnizate ca adrese de
contact.

**Administrator** - Email: `andrejpopovic@gmail.com` - Parolă:
`andrejpopovic`

**Client** - Email: `ana.demo@solevibe.example` - Parolă: `demo12345`

Aceste date sunt destinate exclusiv testării proiectului. Înainte de
publicarea repository-ului, verifică dacă aceste parole sunt unice și nu
sunt utilizate pentru alte conturi sau servicii.

## Plăți online

Plata online cu cardul bancar nu este implementată în versiunea actuală
a aplicației. Prin urmare, nu există date de card pentru testare.

## Scripturi suplimentare

Dacă scripturile corespunzătoare sunt prezente în repository, acestea
pot fi utilizate astfel:

``` bash
node make-admin.js email@exemplu.ro
npm run seed-demo
```

## Structura proiectului

-   `index.js` -- serverul Express, API-ul și gestionarea bazei de date.
-   `public/` -- fișierele frontend: HTML, CSS și JavaScript.
-   `data/` -- datele inițiale ale produselor.
-   `seed-demo.js` -- generarea datelor demonstrative.
-   `make-admin.js` -- gestionarea rolului de administrator.
-   `export-products.js` -- exportarea catalogului de produse.

## Declarație privind utilizarea instrumentelor de inteligență artificială

În realizarea proiectului SoleVibe au fost utilizate instrumente de
inteligență artificială ca suport pentru dezvoltare:

-   **Claude AI** -- utilizat pentru generarea și asistarea la
    implementarea anumitor fragmente de cod, precum și pentru sprijin în
    proiectarea interfeței grafice și a aspectului vizual al site-ului.
-   **Google Gemini** -- utilizat pentru generarea imaginilor produselor
    prezentate în magazin.

Instrumentele AI au fost utilizate ca suport în procesul de dezvoltare.
Codul și elementele generate au fost selectate, adaptate și integrate în
proiect în funcție de cerințele aplicației.

## Informații suplimentare

SoleVibe este un proiect individual realizat în cadrul disciplinei
Comerț Electronic. Brandul și datele companiei prezentate în paginile
juridice sunt fictive și sunt utilizate în scop educațional.

**Repository GitHub:** https://github.com/AndelovicAndrej/solevibe

**Website publicat:** Adresa publică va fi adăugată după finalizarea
publicării aplicației.
