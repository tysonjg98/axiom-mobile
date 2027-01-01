# Axiom Mobile – Account & Cloud-Sync (Supabase Setup)

Axiom Mobile bleibt **Offline-First** und funktioniert vollständig **ohne Account und ohne Internet**. Cloud-Synchronisierung ist eine rein optionale Erweiterung für Nutzer, die ihren Spielstand (importierte Lernpakete, `reviews`, Hero, XP, Münzen/Gold, Inventar (Shop-Käufe, Tränke, Ausrüstung), Story-Fortschritt und laufende Sessions) zwischen iPhone, iPad und PC abgleichen möchten.

---

## 1. Architektur-, Sicherheits- & Kostenprüfung

### Warum Supabase für eine reine Static-PWA (GitHub Pages)?

| Kriterium | Bewertung |
| --- | --- |
| **Kein eigenes Backend nötig** | Axiom nutzt die offizielle Supabase Auth REST API (`/auth/v1/*`) und PostgREST API (`/rest/v1/*`) direkt über native `fetch()`-Aufrufe in `game/cloud-sync.js`. Es werden **keine externen JS-Bibliotheken** und kein Build-Schritt benötigt. |
| **Free-Tier-Grenzen** | Im kostenlosen Supabase Free Plan stehen u. a. **500 MB** Postgres-Speicher, **50.000 monatlich aktive Nutzer (Auth)** und **5 GB Bandbreite/Monat** zur Verfügung. Ein kompletter Axiom-Spielstand (`axiom-backup-v1`) ist typischerweise 50 KB – 2 MB groß. Hinweis: Unbenutzte Free-Projekte werden von Supabase nach 7 Tagen Inaktivität pausiert und lassen sich im Dashboard per Klick wieder aufwecken. |
| **Datenschutz & Region** | Beim Anlegen des eigenen Projekts kann eine EU-Region (z. B. **Frankfurt / `eu-central-1`**) gewählt werden. Ohne eingerichteten Account werden keinerlei Anfragen an externe Server gesendet. |
| **Sicherheit (RLS & Keys)** | Die Datenbanktabelle `public.axiom_saves` erzwingt **Row Level Security (RLS)** mit `auth.uid() = user_id` für `SELECT`, `INSERT`, `UPDATE` und `DELETE`. Jeder Nutzer sieht und schreibt ausschließlich seine eigene Zeile. Im Browser werden **niemals** geheime `service_role`- oder `sb_secret_`-Keys gespeichert; `AxiomCloudSync.validateConfig()` lehnt solche Keys aktiv ab. |
| **Vorkonfigurierte Standardverbindung (`DEFAULT_CONFIG`)** | Seit v2.16.0 enthält `game/cloud-sync.js` eine eingebaute `DEFAULT_CONFIG` mit Projekt-URL und einem **öffentlichen `sb_publishable_`-Key** (kein `service_role`-/`sb_secret_`-Key). Dieser Key ist bewusst öffentlich und steht im öffentlichen Repository; die Sicherheit beruht allein auf aktivierter RLS. Betreiber des Standardprojekts sollten RLS-Policies und Auth-Einstellungen regelmäßig prüfen (z. B. Supabase Security Advisor). Wer ein eigenes Projekt nutzt, überschreibt die Standardwerte in der App. |
| **Trennung von Repository & Backups** | Eigene Zugangsdaten, Projekt-URL, öffentlicher `anon`-Key und Session-Tokens liegen ausschließlich lokal im Browser unter `localStorage["axiom-cloud-sync-v1"]`. Sie werden weder ins Git-Repository noch in exportierte `axiom-backup-v1`-Dateien geschrieben. |

---

## 2. Einrichtung in Supabase (ca. 5 Minuten)

### Schritt 1: Supabase-Projekt anlegen

1. Ein kostenloses Projekt unter [supabase.com](https://supabase.com) anlegen (empfohlene Region: **Central EU – Frankfurt**).
2. Unter **Project Settings → API** notieren:
   - **Project URL** (z. B. `https://abcdefghijkl.supabase.co`)
   - **Public `anon` / `publishable` Key** (niemals den `service_role`- oder `sb_secret_`-Key verwenden!)

### Schritt 2: Tabelle & Row Level Security (SQL Editor)

Im Supabase-Dashboard unter **SQL Editor → New query** das folgende SQL-Skript einmalig ausführen:

```sql
-- Tabelle für den vollständigen Axiom-Spielstand (1 Zeile pro Nutzer)
create table if not exists public.axiom_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  format text not null default 'axiom-backup-v1',
  revision bigint not null default 1 check (revision >= 1),
  device_id text not null default '',
  app_version text not null default '',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Row Level Security aktivieren (zwingend!)
alter table public.axiom_saves enable row level security;

-- Jeder angemeldete Nutzer darf ausschließlich seinen eigenen Spielstand lesen & schreiben
drop policy if exists "axiom_saves_select_own" on public.axiom_saves;
create policy "axiom_saves_select_own"
  on public.axiom_saves
  for select
  using (auth.uid() = user_id);

drop policy if exists "axiom_saves_insert_own" on public.axiom_saves;
create policy "axiom_saves_insert_own"
  on public.axiom_saves
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "axiom_saves_update_own" on public.axiom_saves;
create policy "axiom_saves_update_own"
  on public.axiom_saves
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "axiom_saves_delete_own" on public.axiom_saves;
create policy "axiom_saves_delete_own"
  on public.axiom_saves
  for delete
  using (auth.uid() = user_id);
```

### Schritt 3: Auth & Redirect-URLs (für Magic-Links)

1. Unter **Authentication → Providers → Email** sicherstellen, dass **Email** aktiviert ist.
2. Unter **Authentication → URL Configuration**:
   - **Site URL** auf deine GitHub-Pages-URL setzen (z. B. `https://<dein-name>.github.io/axiom-mobile/`).
   - Unter **Redirect URLs** dieselbe URL (und bei Bedarf `http://127.0.0.1:8766/index.html` für lokale Tests) ergänzen.

### Schritt 4: In Axiom Mobile verbinden

1. In Axiom in der unteren Navigation den Tab **Einstellungen** öffnen und **Datenverwaltung** wählen.
2. Die Unteransicht **Account & Cloud-Sync** öffnen. Die Standardverbindung (`DEFAULT_CONFIG`) ist bereits vorausgefüllt.
3. Optional für ein eigenes Projekt: **Projekt-URL** und **öffentlichen `anon`/publishable-Key** eintragen und **Verbindung speichern** wählen. Niemals geheime Keys eintragen.
4. Mit E-Mail + Passwort registrieren/anmelden oder einen **Magic-Link per E-Mail** anfordern.

---

## 3. Offline-Verhalten & Konfliktregeln

- **Automatischer Abgleich (seit v2.35.1):** Angemeldete Geräte synchronisieren beim App-Start, bei Rückkehr in den Vordergrund (`visibilitychange`/`focus`/`pageshow`), nach Wiederherstellung der Verbindung (`online`), alle 60 s im aktiven Tab, beim Wechsel in den Hintergrund sowie 1,5 s nach lokalen Änderungen. Konflikte werden weiterhin nie stillschweigend überschrieben; die App zeigt dann einen Hinweisbanner.
- **Offline-First:** Jede Änderung wird zuerst lokal in `localStorage["axiom-mobile-v1"]` gespeichert und in einer lokalen Sync-Warteschlange vorgemerkt. Ohne Netz zeigt die App `Offline · vorgemerkt`; sobald wieder Internet besteht, synchronisiert sie automatisch im Hintergrund.
- **Erster Login auf einem Gerät mit vorhandenem Spielstand:**
  - Ist die Cloud noch leer, wird dein lokaler Stand direkt hochgeladen.
  - Ist das Gerät noch im unveränderten Startzustand – seit v2.15.3 startet Axiom **leer** ohne automatisch importiertes Startpaket; als „leer“ gilt auch ein Stand nur mit dem Startpaket, ohne Reviews, XP, Namen, Gold, Inventar, Stories oder laufende Sitzungen –, wird dein Cloud-Stand direkt heruntergeladen.
  - Liegen auf dem Gerät **und** in der Cloud bereits eigenständige Stände vor, überschreibt Axiom **niemals** stillschweigend, sondern bietet 3 Optionen mit Vorschau:
    1. **Zusammenführen (Empfohlen):** Vereinigt alle Pakete (höhere SemVer-Version gewinnt pro Paket), erhält pro Frage den höheren Lernstand (`tries` → `correct` → `due` → `streak`), übernimmt den Maximalwert von XP, Skills, Gold und Inventar und führt Story-Fortschritte verlustfrei zusammen.
    2. **Lokal behalten & hochladen:** Behält den Stand dieses Geräts als maßgeblich.
    3. **Cloud-Stand übernehmen:** Übernimmt den gespeicherten Cloud-Stand auf dieses Gerät.
- **Abmelden:** Beim Abmelden werden ausschließlich die Auth-Tokens entfernt – dein lokaler Spielstand auf dem Gerät bleibt vollständig erhalten.
