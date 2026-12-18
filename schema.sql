CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,phone TEXT,designation TEXT,photo_key TEXT,salt TEXT NOT NULL,pass_hash TEXT NOT NULL,created INTEGER);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS listings(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,name TEXT NOT NULL,price TEXT,location TEXT,config TEXT,loading TEXT,carpet TEXT,floor TEXT,age TEXT,furnishing TEXT,descr TEXT,images TEXT DEFAULT '[]',video_key TEXT,created INTEGER,updated INTEGER);
CREATE INDEX IF NOT EXISTS idx_listings_owner ON listings(owner_id);
