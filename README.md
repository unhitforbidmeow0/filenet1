# PlexOne core files

extension/  Pterodactyl Blueprint extension (folder "plexone" + install notes)
backend/    Zite backend core: /api/panel/chat route, knowledge base, admin stats, schema, env config

Install the extension: zip the contents of extension/plexone/ as plexone.blueprint, place it in
/var/www/pterodactyl, then run: blueprint -install plexone
Env vars needed on the backend: ZITE_COARENA_API_KEY, ZITE_PANEL_SECRET (+ Discord keys if login is used).
Never commit real secrets.
