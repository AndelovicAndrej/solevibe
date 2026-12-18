# SoleVibe – magazin online de pantofi sport

Proiect individual pentru disciplina **Comerț Electronic**. SoleVibe este un brand fictiv; datele firmei din paginile legale sunt fictive.

- **Site publicat (HTTPS):** https://NUME-SITE.onrender.com
- **Cod sursă:** https://github.com/AndelovicAndrej/solevibe

> Site-ul rulează pe planul gratuit Render: după o perioadă de inactivitate prima încărcare poate dura aproximativ un minut.

## Tehnologii

- **Backend:** Node.js, Express 5
- **Bază de date:** SQLite (`better-sqlite3`), interogări parametrizate
- **Autentificare:** `express-session`, parole hash-uite cu `bcrypt`
- **Securitate:** `helmet`, cookie de sesiune `HttpOnly` + `Secure`, validare pe server, escapare la afișare
- **Frontend:** HTML, CSS, JavaScript, design responsive
- **Hosting:** Render (HTTPS)

## Funcționalități

### Nivel 1
- Pagina principală, catalog de 15 produse în 3 categorii, pagină de produs
- Coș de cumpărături, checkout cu validare, confirmarea comenzii
- Panou de administrare protejat: adăugare, editare, ștergere produse (imagine, preț, stoc), lista comenzilor
- Bază de date, design responsive, cod în Git

### Nivel 2
- Conturi de client (înregistrare, autentificare, deconectare), roluri client / administrator
- „Comenzile mele” și statusul comenzii (nouă, confirmată, expediată, livrată, anulată)
- Gestionarea stocului la plasarea comenzii
- Căutare, filtrare (categorie, interval de preț) și sortare (preț, noutate)
- Reduceri: preț nou, preț anterior tăiat și procent; prețul anterior este cel mai mic preț din ultimele 30 de zile (regula europeană), calculat pe server
- Validare pe server, protecție SQL injection și XSS
- Pagini legale (Termeni și condiții, Confidențialitate/GDPR, Cookies, Retur 14 zile, Contact), banner de cookies (Accept / Refuz), linkuri ANPC, SAL și SOL
- Site publicat online prin HTTPS

### Nivel 3

Toate cerințele din Nivelurile 1 și 2, plus **2 funcționalități avansate**:

1. **Recenzii și rating-uri**
   - Doar clienții autentificați care au primit produsul (comandă cu status „Livrată”) pot lăsa o recenzie, verificat pe server; o singură recenzie per client și produs.
   - Recenzia are rating de 1–5 stele și un comentariu opțional (maximum 1000 de caractere).
   - Administratorul moderează recenziile (aprobă / respinge / șterge) din `/moderation.html`.
   - Pe site apar doar recenziile aprobate, iar media ratingului și numărul de recenzii se văd pe cardul produsului și pe pagina lui.

2. **Recomandări de produse**
   - Produse din aceleași comenzi (fără comenzile anulate și fără produsele epuizate), ordonate după frecvență.
   - „Produse similare”: aceeași categorie, cu prețul cel mai apropiat.
   - Ambele secțiuni apar pe pagina fiecărui produs.

## Conturi pentru testare

- **Clienți demo:** `ana.demo@solevibe.example`, (parola: `demo12345`)
- **Administrator:** contul se creează la pornire din variabilele de mediu `ADMIN_EMAIL` și `ADMIN_PASSWORD` (credențialele se comunică separat)

## Rulare locală

```bash
npm install
npm start
```

Site-ul rulează pe http://localhost:3000. Cont de administrator local: înregistrează un cont, apoi `node make-admin.js email@exemplu.ro`. Date demonstrative: `npm run seed-demo`.

## Variabile de mediu (producție)

| Variabilă | Rol |
|---|---|
| `NODE_ENV=production` | activează cookie `Secure`, HSTS și `trust proxy` |
| `SESSION_SECRET` | secretul sesiunilor (obligatoriu) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | creează contul de administrator la pornire |
| `SEED_DEMO=true` | opțional: date demonstrative la pornire |
| `DB_PATH` | opțional: calea fișierului SQLite |

Pe hosting gratuit cu disc temporar, baza de date se recreează la repornire, iar catalogul se importă din `data/products.json`.

## Structura proiectului

```
index.js            server Express, API, baza de date
seed-demo.js        date demonstrative
export-products.js  export catalog în data/products.json
set-images.js       asociere imagini cu produsele
make-admin.js       promovare utilizator la administrator
data/products.json  catalogul inițial
public/             pagini HTML, CSS, JS, imagini
```
