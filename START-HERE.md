# DCENTRIC 2.0 | Local preview
1. Extract the ZIP into a new folder. Keep your current website as a backup.
2. Copy your existing media folder and favicon.svg beside index.html. Keep filename capitalization. The local server redirects missing media to your published site, so the portrait, film and poster depend on those files being available. No media binaries are bundled.
3. Install Node.js 24 if needed. On Windows double-click START-WINDOWS.cmd or open PowerShell in this folder and run `node server.mjs`. No npm packages needed.
4. Keep that window open. Copy the temporary owner key. Open http://127.0.0.1:8080 in Chrome. Use demo details only.
5. Try V.I.B.E., choose a goal, select extras and a timeline, print to PDF or use the brief. Extras are listed for review without invented charges. Submit the contact form.
6. Open Client access in the footer. Paste the owner key to see the inbox. Change the stage and note, save, then issue a client key. Test that key in a private window on this machine. It shows only that job's stage and note. Reissuing replaces the previous key. Anyone holding a key has its access.
7. Ctrl+C stops the server. The owner key changes on restart unless STUDIO_KEY is set to a strong random secret of 32+ characters. The SQLite file persists at %USERPROFILE%\.dcentric.sqlite. Keep it and all keys outside Git. The original localStorage board is a separate demo.

## Publishing the public pages
Review the founder copy, prices, demo links, service descriptions and mobile layouts. Copy the HTML, CSS, browser JS and sitemap.xml into your existing project on a separate branch. Preserve media and other project files. Leave the server, launcher and these notes out of the public folder. Canonicals target the existing GitHub Pages URL. Update them and the sitemap together when moving domains.

GitHub Pages cannot run this Node server. In index.html replace YOUR_FORM_ID with a verified Formspree form ID for public delivery. Test receipt with your own details before promoting the site. Otherwise visitors can only download a brief. Local Node mode uses the original placeholder to switch to SQLite, so keep a separate local copy. Formspree submissions do not sync to SQLite. Hide the Client access footer link until a hosted portal is available.

## Scope
This is a local starter. Do not expose this server publicly. Before handling real client records add production identity and access management, HTTPS, rate limits, key expiry, backups, retention and privacy controls. The guided menu runs locally without an AI model. Live AI, booking, payment processing, client uploads, approvals, automated emails, analytics and revenue reporting are future integrations. No testimonials, credential links or client outcome