# Finca La Lola

Website and dashboard for Finca La Lola, Archidona. One Cloudflare Worker, with:

- **D1** database `fll-db` (binding `DB`): facts, rooms, spaces, events, website pages and blocks, media, tags.
- **R2** bucket `finca-la-lola-media` (binding `MEDIA`): photos.

Deploys automatically from `main` through Cloudflare Workers Builds. Deploy command: `npm run deploy` (applies database migrations, then deploys).

**Never commit secrets.** Tokens and keys live in Cloudflare only. Guest, payment and invoice data never go in this repository.
