-- Empties the portal (all users, sessions and listings). Tables stay in place.
-- Run only if the database has test data you want gone:
--   npx wrangler d1 execute ms-realtors-portal --remote --file=reset.sql
DELETE FROM sessions;
DELETE FROM listings;
DELETE FROM users;
