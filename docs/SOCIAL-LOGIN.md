# Sign-in with Google, Facebook, X and Zalo

Players can sign in with one tap instead of creating a password. A button appears on `/login` and `/register`
only for providers whose two env values are set; with none set, the pages look exactly as before.

## How it works
- `GET /api/v1/auth/oauth/providers` lists configured providers.
- `GET /api/v1/auth/oauth/<provider>/start?next=/path` sets a signed, HttpOnly, 10-minute `mg_oauth` cookie
  (state + PKCE verifier + return path) and redirects to the provider.
- `GET /api/v1/auth/oauth/<provider>/callback` checks the cookie and `state`, exchanges the code on the server,
  reads the profile, then signs the player in and redirects to `/login?oauth=ok&next=…` (the page merges guest
  favorites/history, then continues to `next`). Accounts with two-step sign-in get `oauth=mfa` and must enter their code.
- Errors redirect to `/login?oauth_error=<code>` (`cancelled`, `state_invalid`, `email_in_use`, `provider_error`, …).

Account matching (table `oauth_accounts`, unique per provider + provider user id):
1. A known provider account signs in to its user.
2. A **Google** profile with a verified email joins the existing account with that email.
   Facebook, X and Zalo never join an existing account by email (Facebook does not say whether an email is
   verified; none is requested from X; Zalo does not share one): the player gets `email_in_use` and signs in with the password instead.
3. Otherwise a new player account is created with no password (password sign-in fails for it). Without an
   email (X, Zalo, some Facebook accounts) the stored address is `<provider>-<id>@oauth.invalid`.

Staff roles are never granted by social sign-in, and staff accounts still need TOTP for admin endpoints.

## Setup (needs a real domain with HTTPS)
Google and Facebook do not accept a bare IP address as a redirect URI. Set `SITE_URL=https://your-domain` and
`COOKIE_SECURE=true` first. The redirect URI to register is `https://your-domain/api/v1/auth/oauth/<provider>/callback`.

| Provider | Where | What to create | Env |
|---|---|---|---|
| Google | console.cloud.google.com → APIs & Services → Credentials | OAuth client ID, type *Web application*, authorized redirect URI as above; OAuth consent screen with scopes `openid email profile` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| Facebook | developers.facebook.com → My Apps → Create app → *Facebook Login* | Valid OAuth Redirect URI as above; privacy policy URL `https://your-domain/privacy`; switch the app to Live | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| X | console.x.com → create an app → User authentication settings | Type *Web App, Automated App or Bot* (confidential client), callback URI as above, website URL. Use the OAuth 2.0 Client ID and Secret, not the API key. The X API is pay-per-use, so the account needs credits | `X_CLIENT_ID`, `X_CLIENT_SECRET` |
| Zalo | developers.zalo.me → create app → *Đăng nhập với Zalo* | Callback URL as above, website domain verified | `ZALO_APP_ID`, `ZALO_APP_SECRET` |

On the server run `scripts/set-social-login.sh <google|facebook|x|zalo>`: it asks for the two values, saves them in `.env`
(never in git or chat) and restarts the API.

Tested: API integration tests (`apps/api/test/oauth.test.ts`) with the Google, Facebook and X endpoints stubbed.
The Zalo exchange follows Zalo's v4 social API (token at `oauth.zaloapp.com/v4/access_token` with the
`secret_key` header, profile at `graph.zalo.me/v2.0/me`); check it once with real credentials.
