# Énektár – telepítési útmutató

Ez az útmutató lépésről lépésre végigvezet azon, hogyan teheted fel az Énektárt az internetre, ingyen. Programozói tudás nem kell, csak egy kis türelem (kb. 30–45 perc). A GitHub és a Supabase felülete angol nyelvű, ezért a menüpontokat angolul, **félkövérrel** írjuk.

Két ingyenes szolgáltatást használunk:
- **Supabase** – itt tárolódnak az énekek, a próbalisták és a PDF-ek.
- **GitHub** – itt van a program kódja, és ez szolgálja ki a weboldalt (GitHub Pages).

> Tipp: nyiss egy jegyzetet, és ahogy haladsz, mentsd bele a kapott adatokat (jelszavak, URL, kulcs). Később kelleni fognak.

---

## Kipróbálás fiók nélkül

Ha csak meg akarod nézni, hogyan működik: a program Supabase beállítások nélkül **demó módban** fut. Ilyenkor minden adat csak abban a böngészőben marad meg, ahol felvitted (más eszközön nem látszik). A demó szerkesztési jelszó: `demo`.

---

## A. Supabase fiók és projekt

1. Nyisd meg a https://supabase.com oldalt, és kattints a **Start your project** (vagy **Sign up**) gombra. Regisztrálhatsz e-maillel vagy a GitHub fiókoddal.
2. Belépés után kattints a **New project** gombra (ha kéri, előbb hozz létre egy szervezetet: **New organization**, a csomag legyen **Free**).
3. Töltsd ki:
   - **Project name**: pl. `enektar`
   - **Database Password**: kattints a **Generate a password** gombra, majd **mentsd el** a jelszót a jegyzetedbe. (A napi használathoz nem kell, de jó, ha megvan.)
   - **Region**: **Central EU (Frankfurt)**
   - A csomag (**Plan**) legyen **Free**.
4. Kattints a **Create new project** gombra, és várj 1–2 percet, amíg elkészül.

## B. Adatbázis létrehozása

1. A projektben a bal oldali menüben kattints az **SQL Editor** menüre.
2. Kattints a **New query** gombra (vagy a **+** jelre).
3. Nyisd meg a kódban a `supabase/migrations/001_init.sql` fájlt (GitHubon a fájlra kattintva, majd a **Raw** vagy a másolás ikonnal), másold ki a **teljes** tartalmát, és illeszd be a szerkesztőbe.
4. Kattints a **Run** gombra (jobb alul). Ha a végén **Success. No rows returned** jelenik meg, minden rendben.

Ez létrehozza az énekek, címkék, próbalisták tábláit és a PDF-ek tárolóját (`pdfs`). Elég egyszer lefuttatni.

## C. Szerkesztő felhasználó (a közös csapatjelszó)

Az alkalmazásban mindenki szabadon böngészhet, de szerkeszteni csak a közös jelszóval lehet. Ehhez egyetlen felhasználót hozunk létre.

1. A bal oldali menüben kattints az **Authentication → Users** menüre.
2. Kattints az **Add user → Create new user** lehetőségre.
3. Töltsd ki:
   - **Email**: `csapat@enektar.app` (lehet más is, de akkor az F. lépésben a `VITE_EDITOR_EMAIL` változóba is pontosan ezt kell írni).
   - **Password**: a közös csapatjelszó. **Ezt a jelszót írja be a csapat a „Szerkesztés” gomb megnyomása után.**
   - Az **Auto Confirm User** kapcsoló legyen **bekapcsolva**.
4. Kattints a **Create user** gombra.

Most tiltsuk le, hogy más is regisztrálhasson:

5. Kattints az **Authentication → Sign In / Providers** menüre.
6. Kapcsold **ki** az **Allow new users to sign up** beállítást, majd kattints a **Save changes** gombra.

> Jelszócsere később: **Authentication → Users**, a felhasználó sorában a **⋯** menü → jelszó módosítása (vagy töröld és hozd létre újra ugyanezzel az e-maillel).

## D. Kulcsok kimásolása

1. Kattints a bal alsó **Project Settings** (fogaskerék) menüre.
2. A **Data API** oldalon (régebben **API**) másold ki a **Project URL**-t (pl. `https://abcdefgh.supabase.co`) a jegyzetedbe.
3. Az **API Keys** oldalon másold ki a **publishable** kulcsot (régebbi projekteknél ennek a neve **anon public**; a **Legacy API Keys** fülön találod).

> Ez a kulcs **nyugodtan lehet nyilvános** – a weboldalba be is kerül; az adatokat az adatbázis szabályai védik.
> **Soha ne használd** a **secret** (régebben **service_role**) kulcsot! Azzal bárki mindent törölhetne.

## E. GitHub fiók és a kód feltöltése

1. Regisztrálj a https://github.com oldalon (**Sign up**), ha még nincs fiókod.
2. Jobb felül kattints a **+** jelre → **New repository**.
3. **Repository name**: pl. `enektar`. Válaszd a **Public** lehetőséget (az ingyenes GitHub Pageshez ez kell). Semmi mást ne pipálj be (README, .gitignore ne legyen). Kattints a **Create repository** gombra.
4. Töltsd fel a kódot. Parancssorból (a projekt mappájában), a `FELHASZNALONEV` helyére a GitHub-neved kerüljön:

   ```
   git init
   git add .
   git commit -m "Első verzió"
   git remote add origin https://github.com/FELHASZNALONEV/enektar.git
   git branch -M main
   git push -u origin main
   ```

   (Ha a mappa már git tároló, az első három sor helyett elég a `git add .` és `git commit -m "..."`.)

   **Alternatíva parancssor nélkül:** telepítsd a **GitHub Desktop** programot (https://desktop.github.com), jelentkezz be, **File → Add local repository** → válaszd ki a mappát, majd **Publish repository** (a **Keep this code private** pipát vedd ki).

## F. Változók beállítása

1. A GitHubon a repository oldalán kattints a **Settings → Secrets and variables → Actions** menüre.
2. Válts a **Variables** fülre (nem a Secrets!), és a **New repository variable** gombbal vedd fel egyenként:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | a Project URL (D. lépés) |
   | `VITE_SUPABASE_ANON_KEY` | a publishable / anon public kulcs (D. lépés) |
   | `VITE_EDITOR_EMAIL` | a szerkesztő e-mail címe (C. lépés), pl. `csapat@enektar.app` |

   Figyelj, hogy ne maradjon szóköz az értékek elején/végén.

## G. A weboldal bekapcsolása (GitHub Pages)

1. Kattints a **Settings → Pages** menüre.
2. A **Build and deployment** résznél a **Source** legyen **GitHub Actions**.
3. Kattints az **Actions** fülre. Válaszd a **Deploy to GitHub Pages** folyamatot, majd a legutóbbi futásnál **Re-run jobs → Re-run all jobs** (vagy **Run workflow** gomb → **Run workflow**). Erre azért van szükség, mert az első futás még a változók nélkül történt.
4. Pár perc múlva zöld pipa jelenik meg. Az oldal címe:

   `https://<felhasználónév>.github.io/<repo>/` – például `https://kovacspeter.github.io/enektar/`

   Ezt a linket küldd el a csapatnak; telefonon a böngésző menüjében **Hozzáadás a kezdőképernyőhöz** is lehet.

Ezután minden kódváltozás feltöltésekor (push) az oldal magától frissül.

## H. Ébren tartás

Az ingyenes Supabase projekt kb. **1 hét tétlenség után szünetel** (paused), ilyenkor az oldal nem tölti be az énekeket. Ezt a `keepalive` nevű automatikus folyamat előzi meg: 3 naponta lekérdez egy éneket, így a projekt „aktív” marad. Havonta egyszer egy apró dátumfájlt (`.github/keepalive-stamp`) is feltölt, mert a GitHub 60 nap tétlenség után kikapcsolja az időzített folyamatokat.

- Ha a lekérdezés hibát ad, a GitHub e-mailt küld neked – ilyenkor nézz rá a Supabase-re.
- Ha mégis szünetel a projekt: lépj be a https://supabase.com/dashboard oldalra, nyisd meg a projektet, és kattints a **Restore project** (vagy **Resume project**) gombra. Pár perc múlva minden adat újra elérhető.
- Kézi futtatás: **Actions** fül → **Keep Supabase awake** → **Run workflow**.

## I. Korlátok (ingyenes csomag)

- **Fájltárhely (PDF-ek): 1 GB**
- **Adatbázis: 500 MB** (szövegekre ez bőven elég)
- Ajánlott PDF-méret: **legfeljebb kb. 10 MB** énekenként. A szkennelt, nagy felbontású PDF-eket érdemes tömöríteni (pl. ilovepdf.com → Compress PDF).
- Használat ellenőrzése: Supabase-ben a projekt **Home** oldalán, vagy a szervezetnél **Organization settings → Usage** menüben.

## J. Hibaelhárítás

- **Üres oldal vagy nem jelennek meg az énekek:** ellenőrizd az F. lépés változóit (pontos nevek, nincs szóköz), majd futtasd újra a Deploy folyamatot (G.3). Nézd meg azt is, nem szünetel-e a Supabase projekt (H.).
- **„Hibás jelszó” szerkesztéskor:** a `VITE_EDITOR_EMAIL` pontosan egyezzen a C. lépésben megadott e-maillel; a felhasználónál legyen bekapcsolva az **Auto Confirm User** (a **Users** listában a sorban látszik, hogy megerősített-e). Szükség esetén állíts be új jelszót.
- **Mentés vagy PDF-feltöltés hibát ad:** valószínűleg nem futott le a B. lépés SQL-je. Nézd meg a **Table Editor** menüben, hogy megvannak-e a táblák (`songs`, `tags`, …), és a **Storage** menüben a `pdfs` tároló. Ha nincsenek, futtasd le újra a B. lépést.
- **Az Actions futás piros:** kattints rá, és nézd meg, melyik lépés hibás; ha nem egyértelmű, küldd el a hibaüzenetet annak, aki segít.
