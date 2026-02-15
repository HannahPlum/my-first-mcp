// ===========================================
// My First MCP Server - Weather Tool
// ===========================================
// MCP (Model Context Protocol) lets you give Claude new abilities.
// This server adds a "get-weather" tool that returns weather info
// for a given location.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// -------------------------------------------
// Fetch weather from Open-Meteo
// -------------------------------------------
// Open-Meteo is a free weather API — no API key needed!
// Step 1: Geocode the location name to lat/lon
// Step 2: Fetch current weather using those coordinates
async function fetchWeather(location) {
  // Geocode location name to coordinates
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1`;
  const geoResponse = await fetch(geoUrl);

  if (!geoResponse.ok) return null;

  const geoData = await geoResponse.json();
  if (!geoData.results || geoData.results.length === 0) return null;

  const { latitude, longitude, name, country } = geoData.results[0];

  // Fetch current weather
  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
  const weatherResponse = await fetch(weatherUrl);

  if (!weatherResponse.ok) return null;

  const weatherData = await weatherResponse.json();
  const current = weatherData.current;

  // Map WMO weather codes to descriptions
  const weatherCodes = {
    0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Foggy", 48: "Depositing rime fog",
    51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
    61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
    71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
    80: "Slight rain showers", 81: "Moderate rain showers", 82: "Violent rain showers",
    85: "Slight snow showers", 86: "Heavy snow showers",
    95: "Thunderstorm", 96: "Thunderstorm with slight hail", 99: "Thunderstorm with heavy hail",
  };

  const conditions = weatherCodes[current.weather_code] ?? `Code ${current.weather_code}`;

  return {
    location: `${name}, ${country}`,
    temp: `${current.temperature_2m}°C`,
    conditions,
    humidity: `${current.relative_humidity_2m}%`,
    wind: `${current.wind_speed_10m} km/h`,
  };
}

// -------------------------------------------
// Create the MCP server
// -------------------------------------------
// The server object is where you register all your tools.
const server = new McpServer({
  name: "weather-server",   // A name for this server
  version: "1.0.0",         // Version number
});

// -------------------------------------------
// Register the "get-weather" tool
// -------------------------------------------
// server.tool() takes three arguments:
//   1. Tool name  – what Claude sees and calls
//   2. Input schema – defines what parameters the tool accepts (uses Zod)
//   3. Handler function – runs when Claude calls the tool
server.tool(
  "get-weather",
  { location: z.string() },
  async ({ location }) => {
    // Call the wttr.in API to get real weather data
    const weather = await fetchWeather(location);

    // If the location wasn't found, return an error message
    if (!weather) {
      return {
        content: [
          {
            type: "text",
            text: "no location found, please try again",
          },
        ],
      };
    }

    // Format the response
    const response = [
      `Location: ${weather.location}`,
      `Temperature: ${weather.temp}`,
      `Conditions: ${weather.conditions}`,
      `Humidity: ${weather.humidity}`,
      `Wind: ${weather.wind}`,
    ].join("\n");

    return {
      content: [
        {
          type: "text",
          text: response,
        },
      ],
    };
  }
);

// -------------------------------------------
// Register the "get-weekly-forecast" tool
// -------------------------------------------
server.tool(
  "get-weekly-forecast",
  { location: z.string() },
  async ({ location }) => {
    try {
      // Geocode location to coordinates (reuse Open-Meteo geocoding)
      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1`;
      const geoResponse = await fetch(geoUrl);

      if (!geoResponse.ok) {
        return { content: [{ type: "text", text: "Failed to geocode location." }] };
      }

      const geoData = await geoResponse.json();
      if (!geoData.results || geoData.results.length === 0) {
        return { content: [{ type: "text", text: "No location found, please try again." }] };
      }

      const { latitude, longitude, name, country } = geoData.results[0];

      // Fetch 7-day forecast from Open-Meteo
      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto`;
      const forecastResponse = await fetch(forecastUrl);

      if (!forecastResponse.ok) {
        return { content: [{ type: "text", text: "Failed to fetch forecast data." }] };
      }

      const forecastData = await forecastResponse.json();
      const daily = forecastData.daily;

      // Map WMO weather codes to descriptions
      const weatherCodes = {
        0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
        45: "Foggy", 48: "Depositing rime fog",
        51: "Light drizzle", 53: "Moderate drizzle", 55: "Dense drizzle",
        61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
        71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow",
        80: "Slight rain showers", 81: "Moderate rain showers", 82: "Violent rain showers",
        85: "Slight snow showers", 86: "Heavy snow showers",
        95: "Thunderstorm", 96: "Thunderstorm with slight hail", 99: "Thunderstorm with heavy hail",
      };

      // Format each day's forecast
      const lines = [`7-Day Forecast for ${name}, ${country}`, ""];
      for (let i = 0; i < daily.time.length; i++) {
        const date = daily.time[i];
        const high = daily.temperature_2m_max[i];
        const low = daily.temperature_2m_min[i];
        const description = weatherCodes[daily.weather_code[i]] ?? `Code ${daily.weather_code[i]}`;
        lines.push(`${date}: High ${high}°C / Low ${low}°C — ${description}`);
      }

      return { content: [{ type: "text", text: lines.join("\n") }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error fetching forecast: ${error.message}` }] };
    }
  }
);

// -------------------------------------------
// Start the server
// -------------------------------------------
// StdioServerTransport connects the server to Claude Code
// through standard input/output (stdin/stdout).
const transport = new StdioServerTransport();
await server.connect(transport);
