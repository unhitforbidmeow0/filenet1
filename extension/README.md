# PlexOne Blueprint extension

Install on a Pterodactyl panel with Blueprint:

1. Copy `plexone.blueprint` into your Pterodactyl folder (usually `/var/www/pterodactyl`).
2. Run `blueprint -install plexone`.
3. Open Admin > Extensions > PlexOne and set:
   - Backend URL: your published PlexOne app URL (https only).
   - Panel secret: the same value saved as ZITE_PANEL_SECRET in Zite.
   - Base credits, costs per effort, per-server limits and extra credits, enable/disable, status.

A "PlexOne" tab appears on every server. File and console actions run through the panel's own API with the user's permissions.
