# germanwordmaker

Describe a concept and get a new German compound word for it, with audio and star ratings, saved to a public dictionary. Live at <https://www.germanwordmaker.com>.

Static pages plus Vercel serverless functions, with no build step. Words come from Claude, audio from ElevenLabs, and storage is Upstash Redis.

## Layout

| Path | What it is |
| --- | --- |
| `index.html`, `word.html` | Page shells. `word.html` is a template that `api/page.js` fills in for `/word/<word>` |
| `assets/` | CSS and native ES modules: `entry.js` (sign, entry, audio, stars, share), `home.js`, `word-page.js`, `text.js` (pure helpers) |
| `fonts/` | Self-hosted D-DIN and Source Serif 4 (both SIL OFL, licenses alongside) |
| `api/generate.js` | Makes a word with Claude, has a second Claude call check it against the rules in `api/_lib/moderate.js`, adds ElevenLabs audio, saves it |
| `api/gallery.js` | `GET ?sort=new\|top&offset&limit`, the dictionary |
| `api/word.js`, `api/page.js` | Word lookup (JSON), and the server-rendered word page with share tags |
| `api/sitemap.js`, `robots.txt` | Sitemap of the homepage and word pages at `/sitemap.xml`. Words in `api/_lib/unlisted.js` are left out |
| `api/rate.js` | `POST {id, stars}`, one vote per hashed IP per word |
| `api/og.js` | Share image for a word (`?slug=`), rendered with `@vercel/og` |
| `api/social.js` | Instagram and Facebook image for a word as a JPEG: `?slug=&format=post` (1080x1350) or `story` (1080x1920) |
| `social.html`, `api/approvals.js` | `/social`, a password-protected page to approve words for social media, download their images and copy a caption. Also removes any word from the site for good. Its Approved tab has a Google Apps Script (`assets/drive-script.js`) that copies approved words to Google Drive |
| `api/speak.js` | Audio playback, and download at `/api/audio` |
| `api/export.js` | CSV export, `?key=` must match `EXPORT_KEY` |
| `terms.html` | Terms and conditions, at `/terms` |
| `contact.html` | Contact form, at `/contact` |
| `messages.html`, `api/messages.js` | Sends contact form messages, and `/messages`, where contact form messages are read. Same password as `/social` |
| `api/_lib/` | Redis client, word store and usage limits (not routes) |

### Design

The word goes on a German town sign (Ortsschild); everything else is set like a quiet dictionary page. Colors are RAL traffic colors (1023 Verkehrsgelb for the sign), type is D-DIN (a DIN 1451 revival, the road-sign face) and Source Serif 4. Words always stay on one line, to show off how long they are: long ones switch to the condensed cut and then shrink to fit.

## Environment variables

| Name | Needed for |
| --- | --- |
| `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY` | Making words and audio |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Storage (Upstash) |
| `EXPORT_KEY` | `/api/export`, which returns 401 until this is set |
| `WORDS_PER_VISITOR_HOUR`, `WORDS_PER_DAY` | Optional. Word limits per visitor per hour and for the whole site per day; default 10 and 200 |
| `AUDIO_PER_VISITOR_HOUR`, `AUDIO_PER_DAY` | Optional. Same for audio made on request; default 30 and 300 |
| `RESEND_API_KEY`, `CONTACT_EMAIL` | Optional. Emails you each contact form message through [Resend](https://resend.com). `CONTACT_FROM` changes the sender |
| `SOCIAL_PASSWORD` | `/social` and `/messages`, which stay locked until this is set |
| `RATING_SALT` | Optional. Salt for hashing voter IPs; defaults to the KV token |

## Deploys

The official address is `https://www.germanwordmaker.com`. `germanwordmaker.vercel.app` redirects there (see `vercel.json`); preview addresses don't.

Every push to `main` deploys to production on Vercel. Work on a branch.

Vercel's Hobby plan allows 12 functions per deployment, and every file directly in `api/` is one. There are 12 now, so a new one means combining others or upgrading.

## Local development

Needs Node 20+, Docker, and the Vercel CLI (`npm i -g vercel`). No API keys needed.

```sh
npm install
cp .env.example .env
npm run db:up            # local Redis (:8079) + mock Anthropic/ElevenLabs (:8081)
npm run db:seed          # optional: copy the live gallery into local Redis
vercel dev               # http://localhost:3000
npm test                 # unit tests for the pure helpers
```

The first `vercel dev` asks you to log in and link a project. Link it to a new project in your own account, not the production one. Linking deploys nothing. Restart `vercel dev` after adding new files; it only picks them up at startup.

By default, Anthropic and ElevenLabs are mocked by `dev/mock-ai.mjs`. It returns canned words from `dev/mock-words.json` and a short chime for audio. Put a keyword in the concept to get a specific case:

| Concept contains | You get |
| --- | --- |
| `long` | a 71-letter word with 7 parts and long text (layout stress test) |
| `refusal` | an `isRefusal` word, shown struck through and not saved |
| `blocked`, `crisis` | what visitors see when the moderator stops a word |
| `error` | an unparseable reply, which shows the error message |
| `xss` | HTML, quotes and `%` in the definition, example and parts (escaping test) |
| anything else | a random normal word |

To use the real APIs, remove the `*_BASE_URL` lines from `.env` and add your own keys.

`npm run images` regenerates the favicons, `apple-touch-icon.png` and, with `vercel dev` running, `og-image.png`.

Local dev never touches production data: words you generate go into the local Redis. `npm run db:down` stops everything, and the data stays in a Docker volume.
