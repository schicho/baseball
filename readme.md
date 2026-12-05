# Charging The Mound

An interactive poster exploring Major League Baseball mound-charging incidents from 1950 to 2025. The chart summarizes brawls by decade. Hover over a team on the map to explore its rivalries and incident details.

[Online Version](https://schicho.github.io/baseball)

## Run locally

From this directory, start a local web server, then open its address in your browser:

```bash
python3 -m http.server 8000
```

Visit `http://localhost:8000`. The visualization loads D3 from a CDN, so an internet connection is required.

## Data

Incident data is based on the [Secret Base mound-charging database](https://www.patreon.com/SecretBase/posts/database-of-weve-142735794). See [data/readme.md](data/readme.md) for field definitions and inclusion criteria.

