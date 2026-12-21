-- Destiny Corridors Trivia: more fixes and additions to info base rows for
-- Destinillion, found after 008 and 009 were run. (009 holds only the Valus
-- Ta'aurc fix; 007, 008 and 009 are applied and are never edited again.)
--
-- Run after 008 and 009, in the Supabase SQL editor. Safe to run again: fixes are
-- plain updates by slug and new rows are upserts on slug, so a second run
-- writes the same values. Every statement that points at another row (an
-- activity, a release, a character) only runs when that row exists, so on a
-- database without 008 the rows 008 adds are simply left alone.
--
-- What it fixes, and how each fact was checked (each row's source_urls says
-- the same):
--
--   - Saint-14 first appeared in Curse of Osiris (Destinypedia's List of
--     appearances: mentioned in Destiny, first appearance Curse of Osiris).
--   - Sloane is the Vanguard's Deputy Commander (Destinypedia infobox:
--     affiliation Vanguard, rank Deputy Commander); her row said "Titan".
--   - Asher Mir works with the Vanguard (Destinypedia infobox: Gensym
--     Scribes, Vanguard); his row gave the place "Io" as his affiliation.
--   - Hawthorne has no Light (Destinypedia calls her Lightless; Zavala
--     only "officially" named her a Guardian, out of gratitude): she lived
--     with the survivors at the Farm in the Red War and is now the Clan
--     Steward in the Tower (Bungie's vendor "Suraya Hawthorne", subtitle
--     "Clan Steward": "a liaison between humanity and the Guardians";
--     Destinypedia infobox affiliation Vanguard, The Last City, EDZ
--     Survivors, and "took up residence in the Tower"). Her row said she was
--     a Hunter.
--   - Xûr sells in the Tower: in Destiny 1 at one of six spots in the Tower
--     (or the Vestian Outpost), and since The Final Shape from his own shop
--     in the Tower Bazaar (Destinypedia; Bungie's Destiny 2 vendor "Xûr" has
--     the identifier TOWER_NINE). Hawthorne sells in the Tower Bazaar too.
--     Each gets a vendors row in the Tower; their older rows (Xûr's moving
--     shop, Hawthorne at the Farm) stay, because both are true.
--   - Calus is the last boss of the Lightfall campaign (its final mission,
--     Desperate Measures). A boss row has one activity and his raid row
--     points at the Leviathan, so he gets a second row for the campaign,
--     with the same name so that both count as one answer. The same goes
--     for the Witness, the last boss of The Final Shape campaign (its final
--     mission, Excision, in the Pale Heart; Destinypedia), whose row points
--     at the Salvation's Edge raid.
--   - The New Pacific Arcology is Destiny 2's Titan destination (Bungie's
--     destination "New Pacific Arcology": "Saturn's largest moon"), from
--     Destiny 2's launch (Destinypedia: first appearance Destiny 2), and it
--     went into the content vault with Titan in Beyond Light (Bungie's
--     article 49189). Its row put it on Earth and dated it Season of the
--     Deep, when the season's missions went back there.
--   - The Reef was in Destiny 1 from the start (Destinypedia: first
--     appearance Destiny; Bungie's Destiny 1 destination "The Reef,
--     Asteroid Belt": "Dare to strike a bargain with the ruthless Queen"),
--     and the Vestian Outpost, its social space, opened in House of Wolves
--     (Destinypedia). The two rows had their releases swapped, and the
--     Outpost's summary called it a hub of the Tower's factions. The Reef
--     itself is a debris field in the Asteroid Belt (Destinypedia), not a
--     social space, so its kind becomes "other", like the Last City's.
--   - Felwinter Peak is the mountain whose summit holds the Iron Temple,
--     Rise of Iron's social space (Destinypedia; Bungie's Destiny 1
--     activity "Iron Temple", type Social). The social space already has
--     its own row ("The Iron Temple"), so Felwinter Peak becomes "other",
--     like the Last City, not a second social space; the game counts
--     "Felwinter Peak" as another name for the Iron Temple (SAME_AS in
--     main-site/js/games/destinillion-names.js), because players and the
--     2016 press (GameSpot, Game Informer) called the social space that.
--     Its row said "patrol zone", which it never was. The Eliksni Quarter
--     is a social space of the Last City (Bungie's Destiny 2 activity "Last
--     City: Eliksni Quarter", type Social; Destinypedia); its row said
--     "patrol zone" too. Destinypedia does not say the Eliksni Quarter was
--     vaulted, so that claim goes.
--   - The Lighthouse, the Cult of Osiris's social space on Mercury that a
--     Flawless Trials of Osiris card opened, is added (Destinypedia: a
--     social space, first appearance House of Wolves; Bungie's Destiny 1
--     activity "The Lighthouse", type Social).
--   - Xol and Nokris are the last two bosses of the Warmind campaign (its
--     missions Strange Terrain and Will of the Thousands, Destinypedia's
--     Warmind (expansion) page), and Valus Thuun and Dendron, Root Mind are
--     the bosses of Curse of Osiris's fifth and seventh story missions, Tree
--     of Probabilities and A Garden World (Destinypedia). Those missions
--     were reused as strikes, and each boss row points at the strike, so
--     each gets a second row for its campaign, under the same name, as
--     Calus and the Witness do.
--   - Eris Morn sold in the Tower in Destiny 1: from The Dark Below she
--     stood in the Tower selling Crota's Bane gear (Bungie's Destiny 1
--     vendor "Eris Morn"; gosunoob's "Eris Morn location and items": "You
--     can find her in the Tower"). Her vendors row on the Moon stays, for
--     Destiny 2.
--   - Eris Morn, Ana Bray and Osiris work with the Vanguard (Destinypedia
--     infoboxes: Eris "Vanguard, The Hidden, The Reef, First Crota
--     Fireteam", "serves the Vanguard as an expert on Hive lore"; Ana
--     "Vanguard, House Bray, Clovis Bray, Rasputin, ..."; Osiris
--     "Felwinter (formerly), Nirwen (formerly), Vanguard", "continued his
--     work with the Vanguard"), the same test as Sloane, Asher Mir and
--     Hawthorne above. Their rows gave "Guardians", "Rasputin" and "Order
--     of Osiris".
--   - Amanda Holliday was the Tower's shipwright from Destiny 1's launch
--     (Destinypedia's List of appearances: Destiny (first appearance), The
--     Taken King, Rise of Iron; Bungie's Destiny 1 vendor "Shipwright",
--     "The shipwrights of the Tower repair and recommission the ships of
--     the City's Guardians"). Her row and her vendors row said Destiny 2
--     only, first appearing in Destiny 2.
--   - Two factions are added: the House of Judgment, Variks's Eliksni house
--     that kept the Prison of Elders for the Queen (Bungie's Destiny 1
--     faction "House of Judgment"; Destinypedia lists it in Destiny 2's
--     Forsaken, Beyond Light and Episode: Revenant, allied with the House of
--     Light; Variks the Loyal, its scribe, was the Prison's warden), and the
--     Shadow Legion, the Cabal legion Calus led for the Witness, first met
--     besieging Neomuna in Lightfall (Destinypedia).
--   - Three source links pointed at the wrong Destinypedia page: The
--     Plaguelands' at the story mission (the place is "Plaguelands"),
--     Titan's at the Guardian class (the moon is "Titan (moon)"), and
--     Pantheon had none for the boss rush ("Pantheon (activity)"; plain
--     "Pantheon" is a Crucible map). scripts/sync-fame.mjs follows these.
--
-- No schema change: only existing columns are written.

begin;

-- ---------------------------------------------------------------------------
-- Bosses
-- ---------------------------------------------------------------------------

-- Calus as the Lightfall campaign's last boss (his row "calus" stays the
-- Leviathan raid boss).
insert into destinycorridors_bosses (slug, name, games, summary, details, source_urls, sort_order, species_slug, activity_slug)
select
  'calus-lightfall',
  'Emperor Calus',
  array['d2']::text[],
  'The former Cabal Emperor, now a Disciple of the Witness, fought as the last boss of the Lightfall campaign in its final mission, Desperate Measures.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Calus',
    'https://www.destinypedia.com/Desperate_Measures',
    'https://www.gamesradar.com/destiny-2-lightfall-desperate-measures-calus-boss-fight'
  ]::text[],
  109,
  'cabal',
  'campaign-lightfall'
where exists (select 1 from destinycorridors_activities where slug = 'campaign-lightfall')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  sort_order = excluded.sort_order,
  species_slug = excluded.species_slug,
  activity_slug = excluded.activity_slug,
  updated_at = now();

-- The Witness as The Final Shape campaign's last boss (its row
-- "the-witness" stays the Salvation's Edge raid boss).
insert into destinycorridors_bosses (slug, name, games, summary, details, source_urls, sort_order, species_slug, activity_slug)
select
  'witness-final-shape',
  'The Witness',
  array['d2']::text[],
  'The Witness, fought as the last boss of The Final Shape campaign in its final mission, Excision, in the Pale Heart of the Traveler.',
  '{}'::jsonb,
  array['https://www.destinypedia.com/Excision']::text[],
  110,
  null,
  'campaign-the-final-shape'
where exists (select 1 from destinycorridors_activities where slug = 'campaign-the-final-shape')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  sort_order = excluded.sort_order,
  species_slug = excluded.species_slug,
  activity_slug = excluded.activity_slug,
  updated_at = now();

-- Xol and Nokris as the Warmind campaign's bosses, and Valus Thuun and
-- Dendron as Curse of Osiris campaign bosses (their rows "xol", "nokris",
-- "valus-thuun" and "dendron" stay the strike bosses of the same missions).
insert into destinycorridors_bosses (slug, name, games, summary, details, source_urls, sort_order, species_slug, activity_slug)
select
  'xol-warmind',
  'Xol, Will of the Thousands',
  array['d2']::text[],
  'The Worm God Xol, fought as the last boss of the Warmind campaign in its final mission, Will of the Thousands.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Xol,_Will_of_the_Thousands',
    'https://www.destinypedia.com/Warmind_(expansion)'
  ]::text[],
  111,
  null,
  'campaign-warmind'
where exists (select 1 from destinycorridors_activities where slug = 'campaign-warmind')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  sort_order = excluded.sort_order,
  species_slug = excluded.species_slug,
  activity_slug = excluded.activity_slug,
  updated_at = now();

insert into destinycorridors_bosses (slug, name, games, summary, details, source_urls, sort_order, species_slug, activity_slug)
select
  'nokris-warmind',
  'Nokris, Herald of Xol',
  array['d2']::text[],
  'Nokris, the banished son of Oryx, fought in the Warmind campaign''s fourth story mission, Strange Terrain.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Nokris,_Herald_of_Xol',
    'https://www.destinypedia.com/Strange_Terrain'
  ]::text[],
  112,
  'hive',
  'campaign-warmind'
where exists (select 1 from destinycorridors_activities where slug = 'campaign-warmind')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  sort_order = excluded.sort_order,
  species_slug = excluded.species_slug,
  activity_slug = excluded.activity_slug,
  updated_at = now();

insert into destinycorridors_bosses (slug, name, games, summary, details, source_urls, sort_order, species_slug, activity_slug)
select
  'valus-thuun-curse-of-osiris',
  'Valus Thuun',
  array['d2']::text[],
  'A Red Legion Centurion, fought in the Curse of Osiris campaign''s fifth story mission, Tree of Probabilities.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Valus_Thuun',
    'https://www.destinypedia.com/Tree_of_Probabilities'
  ]::text[],
  113,
  'cabal',
  'campaign-curse-of-osiris'
where exists (select 1 from destinycorridors_activities where slug = 'campaign-curse-of-osiris')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  sort_order = excluded.sort_order,
  species_slug = excluded.species_slug,
  activity_slug = excluded.activity_slug,
  updated_at = now();

insert into destinycorridors_bosses (slug, name, games, summary, details, source_urls, sort_order, species_slug, activity_slug)
select
  'dendron-curse-of-osiris',
  'Dendron, Root Mind',
  array['d2']::text[],
  'A huge Vex Cyclops, fought in Mercury''s simulated past in the Curse of Osiris campaign''s seventh story mission, A Garden World.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Dendron,_Root_Mind',
    'https://www.destinypedia.com/A_Garden_World'
  ]::text[],
  114,
  'vex',
  'campaign-curse-of-osiris'
where exists (select 1 from destinycorridors_activities where slug = 'campaign-curse-of-osiris')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  sort_order = excluded.sort_order,
  species_slug = excluded.species_slug,
  activity_slug = excluded.activity_slug,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- Characters
-- ---------------------------------------------------------------------------

update destinycorridors_characters
set
  first_appearance = 'curse-of-osiris',
  updated_at = now()
where slug = 'saint-14'
  and exists (select 1 from destinycorridors_releases where slug = 'curse-of-osiris');

update destinycorridors_characters
set
  affiliation = 'vanguard',
  summary = 'The Vanguard''s Deputy Commander under Zavala. In the Red War she held Titan as a Vanguard outpost.',
  source_urls = array['https://www.destinypedia.com/Sloane']::text[],
  updated_at = now()
where slug = 'sloane';

update destinycorridors_characters
set
  affiliation = 'vanguard',
  updated_at = now()
where slug = 'asher-mir';

update destinycorridors_characters
set
  affiliation = 'vanguard',
  role = 'Clan Steward',
  summary = 'Suraya Hawthorne, a survivor without the Light. She lived at the Farm with the survivors of the Red War and now works in the Tower as the Clan Steward, a liaison between humanity and the Guardians.',
  source_urls = array['https://www.destinypedia.com/Hawthorne']::text[],
  updated_at = now()
where slug = 'hawthorne';

update destinycorridors_characters
set
  affiliation = 'vanguard',
  updated_at = now()
where slug in ('eris-morn', 'ana-bray', 'osiris');

update destinycorridors_characters
set
  games = array['d1', 'd2']::text[],
  first_appearance = 'destiny',
  updated_at = now()
where slug = 'amanda-holliday'
  and exists (select 1 from destinycorridors_releases where slug = 'destiny');

-- ---------------------------------------------------------------------------
-- Vendors
-- ---------------------------------------------------------------------------

insert into destinycorridors_vendors (slug, name, games, summary, details, source_urls, bungie, sort_order, location, character_slug)
select
  'xur-tower-vendor',
  'Xûr (Tower Bazaar)',
  array['d1', 'd2']::text[],
  'Xûr sold at one of six spots in the Tower in Destiny 1, and since The Final Shape he keeps a shop in the Tower Bazaar.',
  '{}'::jsonb,
  array['https://www.destinypedia.com/X%C3%BBr']::text[],
  '{"d2": {"def": "DestinyVendorDefinition", "hash": 2190858386}}'::jsonb,
  460,
  'the-tower',
  'xur'
where exists (select 1 from destinycorridors_characters where slug = 'xur')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  bungie = excluded.bungie,
  sort_order = excluded.sort_order,
  location = excluded.location,
  character_slug = excluded.character_slug,
  updated_at = now();

insert into destinycorridors_vendors (slug, name, games, summary, details, source_urls, bungie, sort_order, location, character_slug)
select
  'hawthorne-tower-vendor',
  'Hawthorne (Clan Steward)',
  array['d2']::text[],
  'Suraya Hawthorne, the Clan Steward, in the Tower Bazaar.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Hawthorne',
    'https://progameguides.com/destiny/where-is-hawthorne-in-destiny-2/'
  ]::text[],
  '{"d2": {"def": "DestinyVendorDefinition", "hash": 3347378076}}'::jsonb,
  470,
  'the-tower',
  'hawthorne'
where exists (select 1 from destinycorridors_characters where slug = 'hawthorne')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  bungie = excluded.bungie,
  sort_order = excluded.sort_order,
  location = excluded.location,
  character_slug = excluded.character_slug,
  updated_at = now();

insert into destinycorridors_vendors (slug, name, games, summary, details, source_urls, bungie, sort_order, location, character_slug)
select
  'eris-morn-tower-vendor',
  'Eris Morn (Tower)',
  array['d1']::text[],
  'Eris Morn sold in the Tower in Destiny 1 from The Dark Below, for Crota''s Bane reputation.',
  '{}'::jsonb,
  array[
    'https://www.destinypedia.com/Eris_Morn',
    'https://www.gosunoob.com/destiny/eris-morn-location-and-items/'
  ]::text[],
  '{"d1": {"def": "DestinyVendorDefinition", "hash": 174528503}}'::jsonb,
  480,
  'the-tower',
  'eris-morn'
where exists (select 1 from destinycorridors_characters where slug = 'eris-morn')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  bungie = excluded.bungie,
  sort_order = excluded.sort_order,
  location = excluded.location,
  character_slug = excluded.character_slug,
  updated_at = now();

-- Amanda Holliday's shop in the Tower hangar was in Destiny 1 too (Bungie's
-- Destiny 1 vendor "Shipwright").
update destinycorridors_vendors
set
  games = array['d1', 'd2']::text[],
  bungie = coalesce(bungie, '{}'::jsonb) || '{"d1": {"def": "DestinyVendorDefinition", "hash": 459708109}}'::jsonb,
  updated_at = now()
where slug = 'amanda-holliday-vendor';

-- ---------------------------------------------------------------------------
-- Destinations
-- ---------------------------------------------------------------------------

update destinycorridors_destinations
set
  body = 'Saturn',
  introduced_in = 'destiny-2',
  vaulted_in = 'beyond-light',
  summary = 'The drowned Golden Age city on Titan, Saturn''s largest moon: Destiny 2''s Titan destination from launch. It went into the content vault with Titan in Beyond Light; Season of the Deep''s missions went back there.',
  details = '{}'::jsonb,
  source_urls = array[
    'https://www.destinypedia.com/New_Pacific_Arcology',
    'https://www.bungie.net/7/en/News/article/49189'
  ]::text[],
  bungie = '{"d2": {"def": "DestinyDestinationDefinition", "hash": 2388758973}}'::jsonb,
  updated_at = now()
where slug = 'new-pacific-arcology'
  and exists (select 1 from destinycorridors_releases where slug = 'destiny-2')
  and exists (select 1 from destinycorridors_releases where slug = 'beyond-light');

update destinycorridors_destinations
set
  introduced_in = 'destiny',
  kind = 'other',
  summary = 'The Awoken home in the Asteroid Belt, ruled by Queen Mara Sov, in Destiny from the start. Its social space, the Vestian Outpost, opened in House of Wolves with the Prison of Elders.',
  updated_at = now()
where slug = 'the-reef'
  and exists (select 1 from destinycorridors_releases where slug = 'destiny');

update destinycorridors_destinations
set
  introduced_in = 'house-of-wolves',
  summary = 'The Reef''s social space, opened in House of Wolves, where Petra Venj, Variks, Master Ives and Brother Vance met Guardians.',
  updated_at = now()
where slug = 'vestian-outpost'
  and exists (select 1 from destinycorridors_releases where slug = 'house-of-wolves');

update destinycorridors_destinations
set
  kind = 'other',
  summary = 'A mountain above the Plaguelands whose summit holds the Iron Temple, Rise of Iron''s social space, and the Vostok Observatory. Destinypedia lists Warmind as its Destiny 2 first appearance.',
  source_urls = array[
    'https://www.destinypedia.com/Felwinter_Peak',
    'https://www.gamespot.com/articles/destiny-rise-of-irons-new-social-space-weapons-and/1100-6442303/'
  ]::text[],
  updated_at = now()
where slug = 'felwinter-peak';

update destinycorridors_destinations
set
  kind = 'social space',
  summary = 'The shelter in the Last City where Mithrax''s House of Light settled, a social space first visited in Season of the Splicer.',
  details = '{}'::jsonb,
  updated_at = now()
where slug = 'the-eliksni-quarter';

insert into destinycorridors_destinations (slug, name, games, summary, details, source_urls, bungie, sort_order, body, kind, introduced_in, vaulted_in)
select
  'the-lighthouse',
  'The Lighthouse',
  array['d1']::text[],
  'The Cult of Osiris''s social space on Mercury, opened in House of Wolves: a Flawless Trials of Osiris card took a fireteam there.',
  '{}'::jsonb,
  array['https://www.destinypedia.com/Lighthouse']::text[],
  '{"d1": {"def": "DestinyActivityDefinition", "hash": 2316484115}}'::jsonb,
  370,
  'Mercury',
  'social space',
  'house-of-wolves',
  null
where exists (select 1 from destinycorridors_releases where slug = 'house-of-wolves')
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  bungie = excluded.bungie,
  sort_order = excluded.sort_order,
  body = excluded.body,
  kind = excluded.kind,
  introduced_in = excluded.introduced_in,
  vaulted_in = excluded.vaulted_in,
  updated_at = now();

-- ---------------------------------------------------------------------------
-- Factions
-- ---------------------------------------------------------------------------

insert into destinycorridors_factions (slug, name, games, summary, details, source_urls, bungie, sort_order, kind, species_slug)
values (
  'house-of-judgment',
  'House of Judgment',
  array['d1', 'd2']::text[],
  'One of the oldest Eliksni houses, which swore fealty to the Queen of the Reef. Its scribe, Variks the Loyal, kept the Prison of Elders in Destiny 1, and Guardians earned the house''s reputation by fighting there.',
  '{}'::jsonb,
  array['https://www.destinypedia.com/House_of_Judgment']::text[],
  '{"d1": {"def": "DestinyFactionDefinition", "hash": 3641985238}}'::jsonb,
  280,
  'ally house',
  'eliksni'
)
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  bungie = excluded.bungie,
  sort_order = excluded.sort_order,
  kind = excluded.kind,
  species_slug = excluded.species_slug,
  updated_at = now();

insert into destinycorridors_factions (slug, name, games, summary, details, source_urls, bungie, sort_order, kind, species_slug)
values (
  'shadow-legion',
  'Shadow Legion',
  array['d2']::text[],
  'The Cabal legion Calus led as the Witness''s Disciple, first met besieging Neomuna in Lightfall.',
  '{}'::jsonb,
  array['https://www.destinypedia.com/Shadow_Legion']::text[],
  '{}'::jsonb,
  290,
  'enemy legion',
  'cabal'
)
on conflict (slug) do update set
  name = excluded.name,
  games = excluded.games,
  summary = excluded.summary,
  details = excluded.details,
  source_urls = excluded.source_urls,
  bungie = excluded.bungie,
  sort_order = excluded.sort_order,
  kind = excluded.kind,
  species_slug = excluded.species_slug,
  updated_at = now();

-- Source links that led to the wrong wiki page (scripts/sync-fame.mjs
-- follows a Destinypedia link in source_urls when it is the answer's own):
--   The Plaguelands: Destinypedia's "The_Plaguelands" is the Rise of Iron
--     story mission; the destination is "Plaguelands".
--   Titan (the moon): Destinypedia's "Titan" leads to the Guardian class;
--     the moon is "Titan_(moon)".
--   Pantheon (the Destiny 2 boss rush): Destinypedia's "Pantheon" is the
--     Crucible map; the activity is "Pantheon_(activity)".
-- Each update runs only while the old link is there (or the new one is not),
-- so running this again changes nothing.
update destinycorridors_destinations
set source_urls = array_replace(source_urls, 'https://www.destinypedia.com/The_Plaguelands', 'https://www.destinypedia.com/Plaguelands'),
  updated_at = now()
where slug = 'the-plaguelands'
  and 'https://www.destinypedia.com/The_Plaguelands' = any(source_urls);

update destinycorridors_destinations
set source_urls = array_replace(source_urls, 'https://www.destinypedia.com/Titan', 'https://www.destinypedia.com/Titan_(moon)'),
  updated_at = now()
where slug = 'titan'
  and 'https://www.destinypedia.com/Titan' = any(source_urls);

update destinycorridors_activities
set source_urls = coalesce(source_urls, '{}'::text[]) || array['https://www.destinypedia.com/Pantheon_(activity)']::text[],
  updated_at = now()
where slug = 'pantheon'
  and not (coalesce(source_urls, '{}'::text[]) @> array['https://www.destinypedia.com/Pantheon_(activity)']::text[]);

commit;
