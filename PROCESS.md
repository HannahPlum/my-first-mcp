## Design decisions

I asked Claude to help me understand the design decisions that were made in the making of my MCP server and weather tools. Based on this, I’ve determined:

Transport: Stdio over HTT
Claude chose StdioServerTransport instead of an HTTP/SSE transport. This means Claude Code launches my server as a child process and communicates via stdin/stdout. This makes for a simple setup that requires no port management, no CORS, and no authentication.

API: Open-Meteo (no API key)
Upon running into an issue with wttr.in, we swapped to using open-meteo. Additionally, the choice to use a free API like open-meteo instead of one that requires an API key keeps it easy to clone and removes the need for potentially expensive API keys, environmental variables, or signups.

Two-step geocoding
Rather than requiring specific latitude and longitude coordinates from users, the weather tools accept a plain location string (like "Paris") and geocode it first. This makes the tools easier to use as they can be accessed in a conversational tone. The downside is that it adds an extra network call per request.

Friendly error or failure messages:
The weather tools return user-friendly text messages on failure, for example if I ask for weather in “five5”, Claude returns the message:

""five5" wasn't recognized as a valid location. Did you mean a specific place?
For example:

- A city name like "Phoenix" or "London"
- A more specific query like "Five Points, NY"
  Let me know what location you had in mind and I'll try again."

This keeps Claude's conversation flowing.

## Effective prompts

My most effective prompts were the initial prompts that asked Claude to create the weather tools, for example, here is the prompt that created "get-weather", following the provided prompt outline from Canvas:

"The server should have one tool called "[get-weather]" that:

- Accepts [The location in a string format]
- Returns [The user should see a text response formatted in this order: Location name, current temperature, general weather description. If the location is invalid return an error message that says "no location found, please try again"]"

My prompt for the second weather tool expanded on the first prompt by asking:

"Add a second MCP tool to this server called "get-weekly-forecast".
It should:

- Accept [location as a string]
- Fetch 7-day forecast data from open-meteo
- Return [the user should see a formatted text forecast including: Date, high temperature, low temperature, and weather description]"

  ## Errors

Throughout the process there were a few errors:

- I didn't specify in my first prompt to use the free weather checker API so Claude hard coded specific locations. I prompted it to use the weather checker recommended in the directions (wttr.in). Claude remedied this by creating a fetch weather function that calls the wttr.in API

-Shortly after I documented the first error in my notes during the process, Claude had issues accessing the API wttr.in. Claude reported:
" I already retrieved and reviewed that output above. To summarize: wttr.in is unreachable from your machine (connection timed out after 21 seconds). That's why the MCP weather tool is failing — the server code itself is fine, but it can't reach the external API. ".
After a few rounds of trying to fix the access, and why the error was occurring, Claude suggested going with open-meteo. This change allowed the tools to work as intended.

## Architecture

To explain the architecture, my MCP server makes it possible for Claude to communicate with external APIs, and to extend its capabilities to include tools that aren’t available just in Claude Code. For example, generating images with Nanobanana or using the weather API open-meteo to report on weather in a specific area. Without these tools in my server, I would not be able to accomplish those tasks.
The MCP server has two tools currently, each one accepts parameters and has specific output. The server runs locally and is ready when a request is made through Claude either in the terminal or chat, because each tool is essentially a function inside the index.js file that can be called when needed.

## What would I do differently?

I wouldn’t do anything too differently, as this process had fairly minimal errors. However, I would, from the very beginning, clarify that error messages should be given if the user inputs a string that doesn’t match any data in the API, instead of crashing.
