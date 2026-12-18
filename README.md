# MS Realtors property portal

Cloudflare Worker: employee login, resale listings with filters, owner-only edit/delete, ZIP download per listing.
Starts empty: no sample data. The first person to open the site creates a profile and adds the first property.

- Database: Cloudflare D1 `ms-realtors-portal` (id already set in `wrangler.toml`; tables listed in `schema.sql`)
- Media (optional): Cloudflare R2 bucket `ms-realtors-media`
- Live address: https://portal.msrealtors.workers.dev (API + database)
Front-end for GitHub Pages: index.html (https://themsrealtors-sys.github.io/resaleportal/), talks to the Worker above

## Deploy from GitHub
1. Push these files to a GitHub repository.
2. Cloudflare dashboard > Workers & Pages > Create > Import a repository > pick the repo.
3. Worker name must be `portal`. Build command: leave empty. Deploy command: `npx wrangler deploy`.

The D1 database is bound by id, so the existing database and its tables are used as they are.
If the tables were ever missing, run: `npx wrangler d1 execute ms-realtors-portal --remote --file=schema.sql` (safe to re-run).

## Turn on photo and video uploads
1. Cloudflare dashboard > R2 > create a bucket named `ms-realtors-media`.
2. In `wrangler.toml`, remove the `#` from the three `[[r2_buckets]]` lines, commit and push.

Until then the portal works; the upload boxes show "Storage not enabled yet".
Do not uncomment before the bucket exists, or the deploy will fail.

## Start with a clean database
`reset.sql` deletes every user, session and listing (tables are kept):
`npx wrangler d1 execute ms-realtors-portal --remote --file=reset.sql`
