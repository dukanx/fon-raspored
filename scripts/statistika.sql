-- Dnevni brojevi statistike (functions/api/stat.ts), Cloudflare D1.
-- Jedan red je jedan broj za jedan dan: ('2026-12-24', 'novi', 5).
-- WITHOUT ROWID: tabela je poređana po primarnom ključu i nema poseban indeks,
-- pa se i nov red u dnevni limit upisa računa jednom, a ne dvaput.
CREATE TABLE IF NOT EXISTS stat (
  dan   TEXT NOT NULL,
  polje TEXT NOT NULL,
  broj  INTEGER NOT NULL,
  PRIMARY KEY (dan, polje)
) WITHOUT ROWID;
