# Scripts

## sync-bungie.mjs

Copies selected definitions from Bungie's manifest (destinations, places,
activities, classes, damage types, races, factions, vendors, weapons and
armour, lore) into the `destinycorridors_manifest` table, then links your
curated info base rows to them by exact name. It needs Node 20 or newer and
no packages.

### 1. Get a Bungie API key

1. Go to https://www.bungie.net/en/Application and sign in.
2. Choose **Create New App**.
3. Give it a name, for example "Destiny Corridors Trivia".
4. Website: `https://corridors.uwuapps.org`
5. OAuth Client Type: **Not Applicable**. Leave **Redirect URL** empty and
   every **Scope** box unticked: the sync only reads Bungie's public manifest
   with the API key, and never signs anybody in.
6. Origin Header: `https://corridors.uwuapps.org`
7. Agree to the terms and create the app.
8. Copy the **API Key** from the app's page. Keep it private: do not paste it
   into a file in this repository.

### 2. Run it on Windows (PowerShell)

Set the three values for this window only, from the repository root:

```powershell
$env:BUNGIE_API_KEY = "paste your Bungie API key"
$env:SUPABASE_URL = "https://your-project.supabase.co"
$env:SUPABASE_SERVICE_KEY = "paste your Supabase service role key"
```

Try a dry run first. It downloads and counts everything but writes nothing:

```powershell
node scripts/sync-bungie.mjs --dry-run
```

Then the real run:

```powershell
node scripts/sync-bungie.mjs
```

Options:

- `--game d2` (the default), `--game d1`, or `--game both`.
- `--dry-run` writes nothing.

The Supabase values are in your project under Project Settings, API. The
service role key can read and write everything, so only ever put it in your
own terminal. Closing the window forgets all three values.

The run prints how many rows each definition gave, how many curated rows were
linked, and how many were skipped because a name matched more than one
definition or none. Destiny 1 is tried but Bungie only publishes its manifest
as a SQLite file, so the script reports that D1 is unavailable and carries on.
Running it again is safe: rows are updated in place.

### 3. How often

Run it after each new Destiny release or season, once the new content is live,
so new places, activities and gear appear. Curated rows you add by hand pick
up their Bungie links on the next run if the names match exactly.
