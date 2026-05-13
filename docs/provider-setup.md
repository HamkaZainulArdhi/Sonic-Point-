# Provider Setup

This setup is for user-owned Supabase and Gemini credentials stored in CLI-owned storage.
Downstream projects should not store Gemini or Supabase secrets just to use the CLI.

## Configure once in `init`

```bash
sonic-point init
```

This stores direct-provider credentials in CLI-owned storage outside the downstream project.

Current provider fields:

- Gemini API key
- Supabase URL
- Supabase publishable/anon key

## CI or headless usage

You can also provide CLI-owned env overrides:

- `SONIC_POINT_GEMINI_API_KEY`
- `SONIC_POINT_SUPABASE_URL`
- `SONIC_POINT_SUPABASE_KEY`

## What still belongs to the project

Backend target execution config still belongs to the project or target environment:

- base URL
- login endpoint
- backend application credentials
- bearer token/session reuse

That setup remains under:

```bash
sonic-point init
```
