# SoleVibe – Magazin Online de Încălțăminte Sport

**SoleVibe** este o platformă de comerț electronic dedicată comercializării încălțămintei sport. Proiectul oferă o experiență completă de cumpărături online, cu un catalog de produse, conturi de utilizatori, gestionarea comenzilor și un sistem de administrare.

Platforma este concepută pentru a oferi o experiență simplă, intuitivă și sigură atât pentru clienți, cât și pentru administratori.

## Despre proiect

SoleVibe este un magazin online care permite utilizatorilor să exploreze colecții de încălțăminte sport, să descopere produse, să compare prețuri și să plaseze comenzi direct de pe site.

Platforma include funcționalități specifice unui magazin online modern, de la gestionarea conturilor și a coșului de cumpărături până la administrarea produselor și monitorizarea comenzilor.

## Funcționalitățile platformei

### Catalog de produse și navigare

- Pagină principală cu prezentarea magazinului și a produselor.
- Catalog cu 15 produse organizate în 3 categorii.
- Pagini individuale pentru fiecare produs.
- Afișarea imaginilor, prețurilor și disponibilității produselor.
- Căutarea produselor după denumire.
- Filtrarea produselor după categorie și interval de preț.
- Sortarea produselor după preț și noutate.
- Afișarea reducerilor și a prețurilor anterioare.

### Conturi și autentificare

- Înregistrarea conturilor de utilizator.
- Autentificarea și deconectarea utilizatorilor.
- Gestionarea sesiunilor utilizatorilor.
- Sistem de roluri pentru clienți și administratori.
- Acces la istoricul comenzilor personale.
- Vizualizarea statusului comenzilor plasate.

### Coș de cumpărături și comenzi

- Adăugarea produselor în coșul de cumpărături.
- Păstrarea produselor în coș în timpul navigării.
- Verificarea disponibilității produselor.
- Actualizarea automată a stocului după plasarea unei comenzi.
- Proces de finalizare a comenzii cu validarea datelor.
- Confirmarea plasării comenzilor.
- Gestionarea comenzilor prin statusuri: nouă, confirmată, expediată, livrată sau anulată.

### Sistem de recenzii și evaluări

- Posibilitatea clienților de a evalua produsele de la 1 la 5 stele.
- Adăugarea comentariilor pentru produsele achiziționate.
- Recenziile pot fi publicate doar de clienții care au primit produsele.
- Limitarea la o singură recenzie pentru fiecare client și produs.
- Sistem de moderare a recenziilor prin intermediul administratorului.
- Afișarea recenziilor aprobate și a ratingului mediu al produselor.

### Recomandări de produse

- Recomandări bazate pe produsele cumpărate împreună de alți clienți.
- Secțiunea „Clienții care au cumpărat acest produs au cumpărat și...”.
- Afișarea produselor similare din aceeași categorie.
- Recomandări bazate pe apropierea prețurilor.

### Panou de administrare

- Acces securizat pentru administratori.
- Adăugarea de produse noi în catalog.
- Editarea informațiilor despre produse.
- Ștergerea produselor.
- Gestionarea imaginilor, prețurilor și stocurilor.
- Vizualizarea și administrarea comenzilor.
- Actualizarea statusului comenzilor.
- Moderarea recenziilor: aprobare, respingere și ștergere.

### Securitate și protecția datelor

- Parole stocate în format hash folosind bcrypt.
- Autentificare bazată pe sesiuni.
- Protecție împotriva atacurilor SQL Injection prin interogări parametrizate.
- Protecție împotriva atacurilor XSS prin validarea și escaparea datelor.
- Configurarea headerelor de securitate prin Helmet.
- Protecția cookie-urilor de sesiune prin HttpOnly și Secure în producție.
- Politică de securitate Content Security Policy.
- Configurarea HSTS pentru conexiunile HTTPS.

### Pagini informative și aspecte juridice

- Termeni și condiții.
- Politica de confidențialitate și protecția datelor (GDPR).
- Politica privind cookie-urile.
- Informații despre dreptul de retur în 14 zile.
- Pagina de contact.
- Banner pentru gestionarea cookie-urilor, cu opțiunile Accept și Refuz.
- Linkuri către instituțiile ANPC, SAL și SOL.

## Tehnologii utilizate

**Frontend**
- HTML5
- CSS3
- JavaScript
- Design responsive pentru diferite dimensiuni de ecran.

**Backend**
- Node.js
- Express 5

**Bază de date**
- SQLite
- better-sqlite3

**Autentificare și securitate**
- express-session
- bcrypt
- Helmet

## Instalare și pornire

Pentru a rula proiectul local, urmează acești pași:

1. Clonează repository-ul:

```bash
git clone https://github.com/AndelovicAndrej/solevibe.git
```

2. Intră în directorul proiectului:

```bash
cd solevibe
```

3. Instalează dependențele:

```bash
npm install
```

4. Pornește aplicația:

```bash
npm start
```

5. Deschide aplicația în browser:

```text
http://localhost:3000
```

## Configurarea administratorului

Pentru a transforma un cont existent într-un cont de administrator, utilizează:

```bash
node make-admin.js email@exemplu.ro
```

## Date demonstrative

Proiectul permite generarea unor date demonstrative pentru testarea funcționalităților magazinului, inclusiv clienți, comenzi livrate, recenzii și recomandări de produse.

Pentru generarea acestora:

```bash
npm run seed-demo
```

## Structura proiectului

- `index.js` – serverul Express, API-ul și gestionarea bazei de date.
- `public/` – fișierele frontend: HTML, CSS și JavaScript.
- `data/` – datele inițiale ale produselor.
- `seed-demo.js` – generarea datelor demonstrative.
- `make-admin.js` – gestionarea rolului de administrator.
- `export-products.js` – exportarea catalogului de produse.

## Informații suplimentare

SoleVibe este un proiect individual realizat în cadrul disciplinei Comerț Electronic. Brandul și datele companiei prezentate în paginile juridice sunt fictive, fiind utilizate exclusiv în scop educațional.

**Repository GitHub:** https://github.com/AndelovicAndrej/solevibe
