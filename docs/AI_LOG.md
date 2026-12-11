# AI log

Za svaki veći dio: šta smo pitali AI, šta smo prihvatili, a šta promijenili i zašto.

| Datum | Ko | Dio | Šta je AI predložio | Šta smo prihvatili / promijenili |
| 2.12. | Lejla | Backend: baza i rute (reports, meta, support, petitions) | SQL upite, validaciju sa Zod šemama, transakciju pri upisu prijave, unique ograničenja za potpise| Prihvaćeno. Običan SQL preko pool-a radi brzine prototipa. Javni GET peticije vraća samo broj potpisa zbog privatnosti. |
| 3.12. | Naida | Monorepo kostur, upload slika, CI | Strukturu workspacea, Zod šeme, obradu slike (exifr + sharp), testove | Prihvaćeno. TypeScript 6 umjesto 7 jer ESLint (typescript-eslint) još ne podržava 7. Test za brisanje EXIF-a provjeren tako da je obrada namjerno pokvarena, pa je test pao. |
