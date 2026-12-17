# SoleVibe – magazin online de pantofi sport

Proiect individual pentru disciplina **Comerț Electronic**. SoleVibe este un brand fictiv; datele firmei din paginile legale sunt fictive.

**Site publicat:** _adaugă aici linkul HTTPS după publicare_
**Cod sursă:** _adaugă aici linkul repository-ului GitHub_

## Tehnologii

- **Backend:** Node.js, Express 5
- **Bază de date:** SQLite (`better-sqlite3`), interogări parametrizate
- **Autentificare:** `express-session`, parole hash-uite cu `bcrypt`
- **Securitate:** `helmet` (CSP, HSTS etc.), cookie de sesiune `HttpOnly` + `Secure` în producție, validare pe server, escapare la afișare
- **Frontend:** HTML, CSS, JavaScript (fără framework), design responsive

## Funcționalități

### Nivel 1 – minim
- Pagina principală, catalog cu 15 produse în 3 categorii, pagină de produs
- Coș de cumpărături (păstrat la navigare), checkout cu validare, confirmarea comenzii
- Panou de administrare protejat: adăugare, editare, ștergere produse (imagine, preț, stoc), lista comenzilor
- Responsive, cod în Git

### Nivel 2 – intermediar
- Conturi de client (înregistrare, autentificare, deconectare), roluri client / administrator
- „Comenzile mele” și statusul comenzii (nouă, confirmată, expediată, livrată, anulată), modificat de administrator
- Stoc: scade la plasarea comenzii, produsele fără stoc nu pot fi comandate
- Căutare, filtrare (categorie, interval de preț) și sortare (preț, noutate)
- Reduceri afișate corect: preț nou, preț anterior tăiat și procent. Prețul anterior este cel mai mic preț din ultimele 30 de zile (regula europeană Omnibus), calculat de server din istoricul prețurilor
- Validare pe server, protecție SQL injection (interogări parametrizate) și XSS (escapare)
- Pagini legale (Termeni și condiții, Confidențialitate/GDPR, Cookies, Retur 14 zile, Contact), banner de cookies (Accept / Refuz), linkuri ANPC, SAL și SOL în subsol
- Site publicat online prin HTTPS

### Funcționalități avansate
1. **Recenzii și rating:** doar clienții care au primit produsul (comandă cu status „Livrată”) pot lăsa o recenzie de 1–5 stele și un comentariu; o singură recenzie per client și produs. Administratorul le moderează (aprobă / respinge / șterge) din `/moderation.html`. Pe site apar doar recenziile aprobate, cu media ratingului pe cardul produsului.
2. **Recomandări de produse:** pe pagina fiecărui produs se afișează „Clienții care au cumpărat acest produs au cumpărat și…” (produse din aceleași comenzi, fără cele anulate) și „Produse similare” (aceeași categorie, preț apropiat).

## Rulare locală

```bash
npm install
npm start
```

Site-ul rulează pe http://localhost:3000.

Creare cont de administrator local: înregistrează un cont pe site, apoi

```bash
node make-admin.js email@exemplu.ro
```

Date demonstrative (clienți, comenzi livrate, recenzii) pentru a vedea recenziile și recomandările:

```bash
npm run seed-demo
```

Clienții demo sunt `ana.demo@solevibe.example` etc., cu parola `demo12345`.

## Variabile de mediu (producție)

| Variabilă | Rol |
|---|---|
| `NODE_ENV=production` | activează cookie `Secure`, HSTS și `trust proxy` |
| `SESSION_SECRET` | secretul sesiunilor (obligatoriu în producție) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | creează contul de administrator la pornire (parolă de minimum 8 caractere) |
| `SEED_DEMO=true` | opțional: adaugă date demonstrative la pornire |
| `DB_PATH` | opțional: calea fișierului SQLite (implicit `solevibe.db`) |
| `PORT` | setat automat de platforma de hosting |

Pe hosting gratuit cu disc temporar, baza de date se recreează la fiecare repornire: catalogul se importă automat din `data/products.json`. Pentru a actualiza acest fișier după modificarea produselor: `npm run export-products`.

## Structura proiectului

```
index.js            server Express, API, baza de date
seed-demo.js        date demonstrative
export-products.js  export catalog în data/products.json
make-admin.js       promovare utilizator la administrator
data/products.json  catalogul inițial
public/             pagini HTML, CSS, JS
```
