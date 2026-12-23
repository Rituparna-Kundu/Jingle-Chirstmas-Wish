# Jingle Christmas Wish

A mobile-first web app where you decorate a photorealistic Christmas tree, tuck a gift box, wish, and optional photo underneath, play **"We Wish You a Merry Christmas"**, share a 9:16 story card or private link on **WhatsApp / Instagram / Facebook**, and receive wishes in a **username + 4-character password** inbox.

## Features

- **3 Realistic Tree Scenes**: `Classic Pine`, `Frosted Spruce`, and `Noble Fir` — starts clean so you can decorate from scratch, or tap **Vintage Look** for a curated starter layout.
- **10 Heirloom Ornaments & Lights** (up to 60 per tree, normalized `0..1` coordinates so placement scales cleanly across screens):
  - `Bow` (velvet burgundy), `Burgundy` bauble, `Glitter` champagne bauble, `Glass` mercury bauble, `Snowflake`, `Soldier` (nutcracker), `Horse` (rocking horse), `Pearls` garland, `Lights` (warm fairy lights), and `Star` topper.
- **5 Gift Box Styles**: `Kraft & Velvet`, `Burgundy & Gold`, `Pine & Linen`, `Champagne & Silk`, and the featured `Gingerbread & Red` box with opening animation, glow, and sparkles.
- **Private Wish & Safe On-Device Photo Processing**: Plain-text wish (up to 500 characters) and optional photo resized to `<= 1200px` and re-encoded via Canvas to strip EXIF/GPS metadata before upload (1.5 MB bucket limit).
- **Social Share Studio**: Auto-generated `1080×1920` (9:16) PNG story/status card (with optional wish toggle) plus one-tap **WhatsApp Chat**, **WhatsApp Status**, **Instagram Story**, **Facebook**, and direct link sharing.
- **Music-Box Audio**: Built-in Web Audio arrangement of *"We Wish You a Merry Christmas"* plays when a gift is opened, with mute/unmute controls.
- **Wish Inbox (`/inbox` & `/u/<username>`)**: Create an account with a username and 4-character password, share your personal `/u/<username>` link, and open every Christmas tree and wish sent to you. Passwords are hashed (`PBKDF2-SHA256` locally, `bcrypt` via `pgcrypto` in Supabase) and never stored in plaintext.

## App Routes

| Route | Purpose |
| --- | --- |
| `/` | Decorate a tree, wrap a gift, and generate a share link |
| `/g/<linkCode>` (or `?gift=<linkCode>`) | Open a friend's shared tree and gift |
| `/u/<username>` (or `?to=<username>`) | Decorate a tree pre-addressed to `@username`'s inbox |
| `/inbox` | Sign in or create a wish inbox account |

## Tech Stack

- **Frontend**: React 19, TypeScript 5, Vite 6, `lucide-react`
- **Backend (optional for cross-device sync)**: Supabase (PostgreSQL, Row Level Security, `SECURITY DEFINER` RPCs, `pgcrypto`, Storage)
- **Testing**: Vitest

## Run Locally

```bash
npm install
npm run dev
```

Without `.env` keys, the app runs in **local browser mode** (`localStorage`). This is great for testing on a single device, but accounts and wishes **do not sync across browsers or phones** until Supabase is configured.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the built `dist/` app locally |
| `npm test` | Run unit tests with Vitest |

## Enable Cross-Device Sharing (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor**, paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. This creates:
   - `public.gift_trees` (`INSERT`-only RLS; read only by exact `link_code` via `get_gift_tree`)
   - `public.wish_accounts` (no direct `anon`/`authenticated` access; passwords hashed with `pgcrypto` `bcrypt`)
   - RPCs `register_wish_account`, `verify_wish_account`, and `get_received_wishes` (configured with `set search_path = public, extensions` so Supabase's `extensions.pgcrypto` functions resolve correctly)
   - Storage bucket `gift-photos` (public read by exact random UUID URL, upload-only for `anon`, 1.5 MB image limit, no listing)
   - `notify pgrst, 'reload schema';` to refresh the PostgREST API cache immediately
3. Copy `.env.example` to `.env` and fill in your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
4. Restart `npm run dev` (or redeploy on Vercel/Netlify).

### Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | For cross-device sync | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | For cross-device sync | Your Supabase anon/public API key |

## Deploy to Vercel or Netlify

Both [`vercel.json`](vercel.json) and [`netlify.toml`](netlify.toml) include SPA rewrites so `/g/<linkCode>`, `/u/<username>`, and `/inbox` resolve properly on refresh and direct links.

- **Vercel**: Import this repository, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Project Settings → Environment Variables** (Production), and deploy.
- **Netlify**: Connect the repository (build command `npm run build`, publish directory `dist`) and set the same two environment variables, or deploy `dist/` manually.

## Project Structure

```text
├── public/
│   ├── gifts/                  # Gift box artwork (gingerbread-cream.png)
│   └── trees/                  # Photorealistic tree scene backgrounds
├── src/
│   ├── components/             # Screens & SVG/canvas UI components
│   │   ├── DecorateScreen.tsx
│   │   ├── GiftScreen.tsx
│   │   ├── PreviewShareScreen.tsx
│   │   ├── FriendScreen.tsx
│   │   ├── InboxScreen.tsx
│   │   ├── GiftRevealModal.tsx
│   │   ├── TreeCanvas.tsx
│   │   ├── TreeArtwork.tsx
│   │   └── GiftBoxArtwork.tsx
│   ├── lib/                    # Storage, auth, audio, export & geometry helpers
│   │   ├── authRepository.ts
│   │   ├── giftRepository.ts
│   │   ├── security.ts
│   │   ├── treeGeometry.ts
│   │   ├── imageProcessor.ts
│   │   ├── shareLinks.ts
│   │   ├── storyCardGenerator.ts
│   │   ├── christmasMusic.ts
│   │   └── __tests__/core.test.ts
│   ├── App.tsx                 # Client-side routing & app state
│   ├── styles.css
│   └── types.ts
├── supabase/
│   └── schema.sql              # Database tables, RLS, RPCs & storage setup
├── .env.example
├── netlify.toml
└── vercel.json
```

## Security & Retention

- **Unguessable links**: Each gift uses a random 128-bit URL-safe `link_code` (`16–64` chars). Visitors cannot list gifts or uploaded photos.
- **Input & upload limits**: Sender name max `40` chars, wish max `500` chars, decorations max `60`, photos stripped of EXIF/GPS and capped at `1.5 MB`.
- **Rate limiting**: Client-side submission quota (`6` gifts per `10` minutes) and login cooldown (`5` failed attempts → `2` minute lockout).
- **Password handling**: 4-character passwords (no spaces) are hashed with `PBKDF2-SHA256` (100,000 iterations) in local mode and `bcrypt` (cost 10) in Supabase. Note: the 4-character password is meant strictly for lightweight greeting-app privacy — do not reuse an important password.
- **Automatic expiry**: Gifts and photos expire after **31 December 2026** (`2026-12-31T23:59:59Z`). A commented `pg_cron` cleanup job is included at the bottom of [`supabase/schema.sql`](supabase/schema.sql).

## Troubleshooting

- **"Local browser mode active" banner on Sign In / Inbox**: `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing from your deployment environment. Add both in Vercel/Netlify and trigger a redeploy.
- **"Database setup is incomplete" or `pgcrypto` error**: Re-run the latest [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor. It sets `search_path = public, extensions` and refreshes the PostgREST schema cache.
- **"Wrong username or 4-character password." on mobile**: Check the eye toggle to make sure your browser didn't autofill a longer saved password (truncated to 4 characters) or capitalize a letter. Also verify you created the account in the same mode/database you're signing into.

## License

Licensed under the [MIT License](LICENSE).
