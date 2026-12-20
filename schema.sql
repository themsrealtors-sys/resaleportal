-- Database: Cloudflare D1 "ms-realtors-portal" (all of this is already applied to the live database)
CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,phone TEXT,designation TEXT,photo_key TEXT,salt TEXT NOT NULL,pass_hash TEXT NOT NULL,created INTEGER,role TEXT DEFAULT 'employee',blocked INTEGER DEFAULT 0);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE listings(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL,name TEXT NOT NULL,price TEXT,location TEXT,config TEXT,loading TEXT,carpet TEXT,floor TEXT,age TEXT,furnishing TEXT,descr TEXT,images TEXT DEFAULT '[]',video_key TEXT,created INTEGER,updated INTEGER,category TEXT DEFAULT 'resale');
CREATE INDEX idx_listings_owner ON listings(owner_id);
CREATE TABLE settings(k TEXT PRIMARY KEY,v TEXT);
INSERT INTO settings VALUES('signups_open','1');
-- Photos are stored in D1 when R2 is not enabled (table is also created automatically on first upload):
CREATE TABLE IF NOT EXISTS media(k TEXT PRIMARY KEY,type TEXT,data TEXT,created INTEGER);
