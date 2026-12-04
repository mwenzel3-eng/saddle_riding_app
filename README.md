# Saddle Up — your riding world

Shared React/TypeScript/Vite interface for the web and Capacitor iOS, with Supabase Auth, private per-account documents, private clip storage, optimistic save conflicts, retained versions, and an encrypted Google Drive backup workflow.

**New: [Community, stables, trophies and purchase setup](COMMUNITY_AND_STABLE_SETUP.md).**

**Read [START_HERE.md](START_HERE.md), then [CLOUD_SETUP.md](CLOUD_SETUP.md).** The existing dedicated riding Supabase project is used. The backend feature migrations are deployed; website and merchant/email rollout steps are in the new setup guide. Neither Rangebook project is changed.

## Commands

For AI video critiques, see [AI_SETUP.md](AI_SETUP.md). To create or replace the OpenAI key and save it in Supabase, follow [OPENAI_KEY_SETUP.md](OPENAI_KEY_SETUP.md).

- npm ci — install locked dependencies
- npm run dev — development server, requires public Supabase values in .env
- npm run build — type-check and produce dist/
- npm test — backup-schema, Postgres authorization/conflict, and mocked encrypted-backup round-trip tests
- npm run ios:sync — build/copy web assets into existing native project
- npm run ios:open — open Xcode (Mac)
- npm run backup — server-only full application backup; requires privileged environment variables

## Files

src/Auth.tsx handles email/password sign-in and public signup. src/cloud.ts loads/saves private records and media. src/storage.ts retains legacy local reads for explicit migration only. supabase/setup.sql creates the dedicated-project schema and policies. scripts/backup.mjs, unpack-backup.mjs and recover-account.mjs handle encrypted backups, verification and a guarded isolated recovery drill. .github/workflows/private-backup.yml schedules copies at approximately 3 a.m. Arizona once configured.

AI coach supports video critique with private saved history; configure its OpenAI key using the guide above. General AI chat remains pending. Guides are starter material awaiting instructor review. Password reset uses an email link that opens the public web app. In the Saddle School Supabase project, add the exact redirect URL `https://saddleschool.com/?reset-password=1` under Authentication → URL Configuration. The Reset Password email template must use Supabase’s `{{ .ConfirmationURL }}`. The web app must be deployed before testing reset from either web or iOS. Media and document history are retained indefinitely without automatic pruning.

No cloud project, account, provider billing, backup schedule or live Render setting was created by this package. Live end-to-end deployment, private-media access, Drive transfer and native iOS compilation remain to be verified after setup.

## iPhone

Run npm ci then npm run iphone on a Mac. See IPHONE_SETUP.md. Native configuration is in config/public-cloud.json. The native backup share sheet is available through the Filesystem and Share plugins.
