# Shaadi Planner

## Put it online (about 30 minutes)
1. **Supabase** (supabase.com): new project > SQL Editor > paste `supabase/schema.sql` > Run.
2. Supabase > Authentication > Sign In / Providers > Email: turn **Confirm email** off while testing.
3. Copy the project URL, anon key and service_role key (Project Settings > API keys).
4. Alert keys: `npx web-push generate-vapid-keys`
5. Product search key: create one at firecrawl.dev. Optional: a Google Places API key for shop addresses.
6. Copy `.env.example` to `.env.local` and fill it in.
7. Test on your computer:

```bash
npm install
npm run dev
```

8. **Vercel** (vercel.com): push this folder to a private GitHub repo, import it, add the same variables, Deploy.

The Vercel address is your download link for both Android and iPhone.

## Notes
- Never share `SUPABASE_SERVICE_ROLE_KEY` or `.env.local`.
- Partner and task activity alerts send at once. Due and overdue reminders run daily at about 9am Pakistan time (`vercel.json`).
- Product search is limited to 10 a day per wedding (`app/api/search/route.ts`).
- The mood board can also take a pasted product link.
- Vercel's free Hobby plan is for non-commercial use.
