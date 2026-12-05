This is the code for a website that tells you all of your government representatives.

You input your zip code and country, and it shows you every government official who represents you, i.e. for denmark: "local mayor, region representative, prime minister, EU representative for denmark, EU leader" or something like that.

For US: "Local mayor, county official, state official, representatives in house of representatives (if applicable?), senator, president, etc."

At most ~5 per category, so things like the danish "folketing" or american congress doesn't show all members, even though all of course represent you.

This is done on a country by country basis. Each country gets its own folder, and when you type your zipcode and country into the site, it calls the functions in the associated country. Maybe we can make some general categories as well, as multiple countries want to fetch EU data. For now, the goal is just denmark.

Eventually we may want a database

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
