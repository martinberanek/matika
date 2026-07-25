# Matika

Webová aplikace na procvičování matematiky pro děti na prvním stupni. Česky mluví k dítěti, anglicky je psaný kód. Běží čistě v prohlížeči (žádný backend), postup se ukládá do `localStorage`. Nasazeno na GitHub Pages.

## Stack

- **Vite** — dev server a build (výstup jde do `dist/`, který se nasazuje).
- **TypeScript** — `strict` mód, vanilla DOM (žádný UI framework).
- **Tailwind CSS** přes `@tailwindcss/vite` plugin.
- **Vitest** (jsdom-like `happy-dom`) — unit a komponentové testy čisté logiky.
- **Playwright** — E2E testy proti buildu (`vite preview`).

## Vývoj

```
npm install
npm run dev            # dev server s hot reloadem
npm run typecheck      # tsc --noEmit
npm run test:unit       # Vitest
npm run test:unit:watch
npm run build           # -> dist/
npm run preview         # servíruje dist/
npm run test:e2e        # Playwright proti dist/ (spusť npm run build předtím)
```

Playwright browsery je potřeba jednou nainstalovat: `npx playwright install --with-deps chromium` (na Linuxu bez roota nepůjde nainstalovat systémové závislosti pro Chromium — v takovém případě E2E testy poběží jen v CI, kde workflow běží jako root).

## Struktura a konvence

Každá "stránka" (domovská nebo modul) má tenký HTML shell, který jen importuje odpovídající `main.ts` ze `src/`. Veškerá logika a testy žijí ve `src/`.

```
index.html                                   # HTML shell domovské stránky
modules/<module-id>/index.html               # HTML shell stránky modulu
src/main.ts                                  # logika domovské stránky
src/shared/                                  # kód sdílený napříč moduly
src/modules/<module-id>/                     # logika + testy jednoho modulu
e2e/                                          # Playwright specs
```

### Jak přidat nový modul

1. Vytvoř `modules/<module-id>/index.html` (tenký shell, viz `modules/addition-subtraction-20/index.html`).
2. Vytvoř `src/modules/<module-id>/{main,problems}.ts` (+ `hint.ts` pokud modul potřebuje nápovědu) a jejich `*.test.ts`.
3. Přidej jeden záznam do `src/shared/registry.ts` (`MODULES` pole).
4. **Přidej jeden vstup do `vite.config.ts`** (`build.rollupOptions.input`) — bez tohoto kroku Vite build potichu vynechá HTML stránku modulu z `dist/` a modul bude po nasazení nedostupný (404).
5. Přidej `e2e/<module-id>.spec.ts`.

### Sdílené kontrakty (`src/shared/`)

- **`registry.ts`** — `MODULES: ModuleMeta[]` zobrazované na domovské stránce.
- **`keypad.ts`** — nízkoúrovňová dotyková číselná klávesnice (`mountKeypad`). Interní primitivum, moduly ho typicky nepoužívají přímo.
- **`equation.ts`** — hlavní kontrakt pro moduly: `mountEquation(container, tokens, {onComplete})` vykreslí rovnici s jedním nebo víc prázdnými poli a řídí jednu sdílenou klávesnici napříč nimi (aktivní pole → potvrzení → další pole → `onComplete`).
- **`progress.ts`** — `localStorage` API (`matika:progress:<moduleId>`). Protože aplikace nikdy sama neprozradí odpověď (viz níže), sleduje se *kolikátý pokus byl úspěšný* a *jestli bylo potřeba nápovědy*, ne jen binární správně/špatně — viz `FactStat`/`RoundSummary`/`Progress` v `progress.ts`.
- **`header.ts`**, **`feedback.ts`**, **`random.ts`** — drobné UI/utility pomocníky.

### Pravidlo: aplikace nikdy sama neukáže výsledek

Dítě se k výsledku musí vždy dostat vlastními opakovanými pokusy — klidně neomezeně dlouho na jeden příklad. Nápověda smí příklad zjednodušit/přeformulovat (např. rozklad přes desítku v modulu `addition-subtraction-20`), ale nikdy neprozradit číslici odpovědi. Toto je záměrné pedagogické rozhodnutí, ne opomenutí — při návrhu nového modulu ho dodržet.

## Poznámky k prostředí

- `type="module"` skripty nefungují přes `file://` v Chrome/Edge (CORS) — pro cokoliv mimo `npm run dev`/`npm run preview` je potřeba lokální server.
- Vite/esbuild při buildu typy jen odstraní, nekontroluje je — proto samostatný `npm run typecheck`, spouštěný i v CI.
- Po prvním pushi na `main` je potřeba jednorázově v GitHubu nastavit **Settings → Pages → Source: GitHub Actions**.
