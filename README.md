# Christmas Tree Gift App

A mobile-first web app where you decorate a photorealistic green Christmas tree, tuck a gift, wish, and photo underneath, play **"We Wish You a Merry Christmas"**, share to **WhatsApp / Instagram / Facebook**, and collect received wishes in a **username + 4-character password** inbox.

## Features
- **3 Realistic Green Tree Scenes**: `Classic Pine`, `Frosted Spruce`, and `Noble Fir` (starts clean & bare so you decorate it yourself, plus an optional **Vintage Look** preset).
- **Heirloom Decorations & Lights**: Velvet burgundy bows, burgundy & champagne glitter baubles, etched glass snowflake baubles, crystal snowflakes, nutcracker soldier, rocking horse, pearl garlands, warm fairy lights, and a glowing 3D star topper—saved with normalized `(0..1)` coordinates so positions stay aligned on any screen.
- **5 Gift Box Styles**: Including the featured **Gingerbread & Red** gift box with opening animation, warm glow, and sparkles.
- **Wish & On-Device Photo Processing**: Plain-text wish and optional photo resized to `<= 1200px` and re-encoded via Canvas to strip EXIF/GPS metadata before upload.
- **Social Share Studio**: Automatic `1080×1920` (9:16) Story/Status PNG card (with optional wish toggle) plus one-tap **WhatsApp Chat**, **WhatsApp Status**, **Instagram Story**, and **Facebook** sharing.
- **Music**: Built-in music-box arrangement of *"We Wish You a Merry Christmas"* plays when a gift is opened (with mute/unmute controls).
- **Username + 4-Character Password Inbox (`/inbox` & `/u/<username>`)**: Create an account, share your personal `/u/<username>` link, and sign in to view every Christmas tree and wish sent to you. Passwords are hashed (`PBKDF2-SHA256` locally, `bcrypt` in Supabase) and never stored in plaintext.

## Run Locally

```bash
npm install
npm run dev
```

Without `.env` keys, the app runs in **local browser mode** (`localStorage`) so you can test decorating, sharing, music, and the inbox right away on this device.

## Enable Cross-Device Sharing (Supabase)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   - Sets up `public.gift_trees` (`INSERT`-only RLS; read only by exact `link_code` via `get_gift_tree`).
   - Sets up `public.wish_accounts` (no direct `anon` access; hashed via `pgcrypto` `bcrypt`) and RPCs `register_wish_account`, `verify_wish_account`, and `get_received_wishes`.
   - Creates the `gift-photos` storage bucket (1.5 MB image limit, random UUID filenames, no listing).
3. Copy `.env.example` to `.env` and add your project credentials:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
4. Restart `npm run dev`.

## Deploy to Vercel or Netlify

Both [`vercel.json`](vercel.json) and [`netlify.toml`](netlify.toml) are already configured with SPA rewrites so `/g/<linkCode>`, `/u/<username>`, and `/inbox` routes work cleanly.

- **Vercel**: Import this folder/repo, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Environment Variables**, and deploy.
- **Netlify**: Drag-and-drop `dist/` (after `npm run build`) or connect the repo with those two environment variables set.

## Retention & Cleanup
Gifts and photos expire after **31 January 2027** (`2027-01-31T23:59:59Z`). A commented `pg_cron` cleanup job is included at the bottom of `supabase/schema.sql`.
