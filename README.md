# Sunset

[Open Sunset](https://talrme.github.io/sunset/) or [browse all eleven designs](https://talrme.github.io/sunset/designs.html).

Sunset is a mobile-first forecast for Oakland, California. Jump to a day, scrub through a year, find its earliest and latest sunsets, or browse its dates in the monthly calendar. Switch between Oakland local time and fixed Pacific Standard Time to see the effect of daylight saving time. Every design supports all three graph styles, PNG export, and a full CSV download. The [Living Poster](https://talrme.github.io/sunset/designs/living-poster/) adds a draggable illustrated chart and a second date slider.

## Run locally

Open `index.html` in a browser, or run `python3 -m http.server 8080` from this directory and visit `http://localhost:8080`. GitHub Pages can serve the files directly from the branch root.

## Data and time zones

The dataset contains all 18,628 Oakland dates from January 1, 2026 through December 31, 2076, covering the next 50 years from launch. It uses the [NOAA solar calculation equations](https://gml.noaa.gov/grad/solcalc/calcdetails.html) for downtown Oakland (37.8044° N, 122.2712° W), with a 90.833° solar zenith to approximate the standard sea-level horizon and refraction. Actual visibility can vary with terrain, weather, and observer elevation.

The data file stores sunset instants in seconds after UTC midnight of each Oakland calendar date. This representation allows the UTC event to fall on the following day. The browser applies its `America/Los_Angeles` time-zone rules when displaying Oakland local time. Future legislation and browser time-zone updates may change projected local clock times. The fixed PST option always uses UTC−8. Display times round to the nearest minute. Earliest and latest dates use the underlying seconds.

The CSV includes the date, Oakland local time, zone abbreviation, fixed PST time, and UTC timestamp.

## Regenerate

- `python3 tools/generate-data.py` regenerates the daily sun data.
- `node tools/build-pages.cjs` rebuilds the default page, the design gallery, and all eleven editions from the shared markup and design descriptions.
