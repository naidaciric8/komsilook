# ADR-004: Monorepo i zajedničke Zod šeme

**Status:** prihvaćeno, 3.12.2026. **Autor:** Naida

## Problem

Frontend i backend moraju se slagati oko oblika podataka (šta je ispravna prijava, kako izgleda greška).
Ako svako napiše svoja pravila, ona se brzo raziđu: forma pusti nešto što server odbije, ili obrnuto.

## Odluka

Jedan repozitorij s tri npm workspacea: `apps/web`, `apps/api` i `packages/shared`.
U `packages/shared` su Zod šeme (`NovaPrijavaSema`, `PotpisSema`, `LokacijaSema`) i tipovi odgovora.
Forma ih koristi preko `zodResolver`, a server preko `Sema.parse(req.body)`.

## Alternative

- **Dva odvojena repozitorija:** svaka promjena šeme traži dva PR-a i objavu paketa. Previše za 3 osobe i 4 sedmice.
- **Pravila samo na serveru:** korisnik grešku vidi tek poslije slanja, pa je forma sporija i lošija.
- **Turborepo / Nx:** korisni na velikim projektima, ovdje su dodatna stvar koju bismo morali objašnjavati.

## Posljedice

- Jedna promjena (npr. naslov najmanje 5 znakova) vrijedi odmah i u formi i na serveru.
- `shared` se ne builda: i Vite i tsx čitaju TypeScript direktno iz `src/index.ts`.
- Server **uvijek** ponovo provjerava podatke, jer se zahtjev može poslati i mimo forme (Postman, konzola).
