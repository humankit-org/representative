This is the code for a website that tells you all of your government representatives.

You input your zip code and country, and it shows you every government official who represents you, i.e. for denmark: "local mayor, region representative, prime minister, EU representative for denmark, EU leader" or something like that.

For US: "Local mayor, county official, state official, representatives in house of representatives (if applicable?), senator, president, etc."

At most ~5 per category, so things like the danish "folketing" or american congress doesn't show all members, even though all of course represent you.

This is done on a country by country basis. Each country gets its own folder, and when you type your zipcode and country into the site, it calls the functions in the associated country. Maybe we can make some general categories as well, as multiple countries want to fetch EU data. For now, the goal is just denmark.

Eventually we may want a database
