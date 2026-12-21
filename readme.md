# Charging The Mound

An interactive poster exploring Major League Baseball mound-charging incidents from 1950 to 2025.

Explore the interactive version at [schicho.github.io/baseball](https://schicho.github.io/baseball).

Developed as part of the course "Models and Algorithms for Data Visualization" at the Università di Perugia under Professor Giuseppe Liotta.

## Run locally

From this directory, start a local web server, then open its address in your browser:

```bash
python3 -m http.server 8000
```

Visit `http://localhost:8000`. The visualization loads D3 from a CDN, so an internet connection is required.

## Data

Incident data is based on the [Secret Base mound-charging database](https://www.patreon.com/SecretBase/posts/database-of-weve-142735794). See [data/readme.md](data/readme.md) for field definitions and inclusion criteria.

Team emblems are sourced from Public-domain Wikimedia Commons. More information in [data/teamlogo/readme.md](data/teamlogo/readme.md).
