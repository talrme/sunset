const fs = require("node:fs");
const path = require("node:path");
global.window = {};
require("../assets/designs.js");
const designs = window.SUNSET_DESIGNS;
const mainDesign = designs.find((design) => design.poster);
const displays = [mainDesign, ...designs.filter((design) => design.compact)];
const root = path.join(__dirname, "..");

function head(title, base) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Find sunset times in Oakland, California for every day from 2026 through 2076.">
<title>${title}</title>
<link rel="icon" href="${base}assets/sunset.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${base}assets/icon-192.png">
<link rel="stylesheet" href="${base}assets/style.css?v=display-settings">
</head>`;
}

function header(base, gallery = false, poster = false) {
  return `<header class="top frame">
  <a class="brand" href="${base}"><img src="${base}assets/sunset.svg" alt="" width="36" height="36"> Sunset<span>.</span></a>
  <nav aria-label="Main navigation">${gallery ? `<a href="${base}">Oakland forecast</a>` : poster ? '<a href="#calendar">Dates</a>' : '<a href="#forecast">Forecast</a><a href="#calendar">Calendar</a>'}
    <a class="design-link" href="${base}designs.html"${gallery ? ' aria-current="page"' : ""}>Designs <span>${designs.length}</span></a>
  </nav>
</header>`;
}

function displayHeader(base, compact) {
  return `<header class="top frame display-header">
  <a class="brand" href="${base}"><img src="${base}assets/sunset.svg" alt="" width="36" height="36">${compact ? '<span class="sr-only">Sunset</span>' : ' Sunset<span>.</span>'}</a>
  <nav aria-label="Main navigation">
    <a href="#calendar">Dates</a>
    <button type="button" id="open-display-settings" aria-haspopup="dialog" aria-controls="display-settings"><span aria-hidden="true">⚙︎</span> Settings</button>
  </nav>
</header>`;
}

function displaySettings(design, base) {
  return `<dialog id="display-settings" class="display-settings" aria-labelledby="display-settings-title">
    <div class="display-settings-head">
      <h2 id="display-settings-title">Settings</h2>
      <form method="dialog"><button type="submit" aria-label="Close settings" autofocus>×</button></form>
    </div>
    <fieldset><legend>Display</legend>
      <div class="display-options">
        ${displays.map((option) => `<a href="${option.poster ? base : base + "designs/" + option.id + "/"}" data-display="${option.id}"${option.id === design.id ? ' aria-current="page"' : ""}><span class="display-swatch" data-theme="${option.id}" aria-hidden="true"></span><span>${option.name}</span></a>`).join("\n        ")}
      </div>
    </fieldset>
  </dialog>`;
}

function artwork() {
  return `<div class="scene" aria-hidden="true">
    <div class="scene-grid"></div><span class="spark spark-one">✦</span><span class="spark spark-two">✧</span><span class="spark spark-three">✦</span>
    <div class="orb"><div class="face"><i></i><i></i><b></b></div></div>
    <div class="land land-back"></div><div class="land land-front"></div>
    <div class="water"><i></i><i></i><i></i><i></i></div>
  </div>`;
}

const yearControl = '<label>Year <select id="year"></select></label>';

function standardHero(design) {
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <p class="eyebrow"><span class="location-dot"></span> Oakland, California</p>
      <h1 id="hero-title">${design.title}</h1>
      <p class="tagline">${design.line}</p>
      <div class="hero-clock"><p id="hero-date">Oakland sunset</p><p class="clock"><time id="hero-time">—</time> <span id="hero-period"></span></p></div>
    </div>
    <div class="hero-art">${artwork()}
      <div class="art-caption"><span>37.80° N &nbsp; 122.27° W</span><span>THE DAILY DISAPPEARING ACT</span></div>
    </div>
  </section>`;
}

function livingPoster(base) {
  return `<section class="living-poster" id="living-poster" aria-labelledby="hero-title">
    <h1 id="hero-title" class="sr-only">Oakland sunset times</h1>
    <div class="poster-stage">
      <img class="poster-backdrop" src="${base}assets/living-poster-sky.webp" width="1083" height="1452" alt="">
      <div class="poster-horizon-glow" aria-hidden="true"></div>
      <div class="poster-stars" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span></div>
      <div class="poster-meteors" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="poster-year-nav" role="group" aria-label="Change poster year">
        <button class="poster-year-step" id="poster-previous-year" type="button" aria-label="Previous year"></button>
        <span id="poster-year" aria-live="polite" aria-atomic="true"></span>
        <button class="poster-year-step" id="poster-next-year" type="button" aria-label="Next year"></button>
      </div>
      <div class="poster-graph">
        <canvas id="poster-plot" aria-hidden="true"></canvas>
        <div class="poster-annotations" role="group" aria-label="Special days on the poster"></div>
        <div class="poster-marker" aria-hidden="true"><img src="${base}assets/living-poster-sun.webp" width="192" height="192" alt=""></div>
      </div>
      <div class="poster-date">
        <p id="hero-date">Oakland sunset</p>
        <p class="clock"><time id="hero-time">—</time> <span id="hero-period"></span></p>
      </div>
      <div class="poster-ruler">
        <label for="poster-scrubber" class="sr-only">Choose a date on the poster</label>
        <input id="poster-scrubber" aria-describedby="poster-instructions" type="range" min="0" value="0" step="1">
        <div class="poster-today-rail"><button id="poster-today" aria-label="Go to today in Oakland">Today</button></div>
      </div>
    </div>
    <div class="poster-tools">
      <fieldset class="poster-view">
        <legend class="sr-only">Poster date range</legend>
        <label><input type="radio" name="poster-view" value="year" checked><span>Year view</span></label>
        <label><input type="radio" name="poster-view" value="today"><span>From today</span></label>
      </fieldset>
      <label class="poster-special-toggle"><input type="checkbox" id="poster-special-days"><span><b aria-hidden="true">✦</b> Special days</span></label>
      <p id="poster-instructions" class="sr-only">Hover over the graph with a mouse, drag on a touch screen, or use the slider to select a date.</p>
    </div>
  </section>`;
}

function compactSunset(base) {
  return `<section id="compact-sunset" class="compact-sunset" aria-labelledby="hero-title">
    <h1 id="hero-title" class="sr-only">Oakland sunset times</h1>
    <div class="compact-clock">
      <button type="button" id="sun-cycle" class="compact-sun" aria-label="Cycle graph view" title="Cycle graph view">
        <img src="${base}assets/living-poster-sun.webp" width="192" height="192" alt="">
      </button>
      <p class="clock"><time id="hero-time">—</time> <span id="hero-period"></span></p>
      <p id="hero-date">Oakland sunset</p>
    </div>
    <div class="compact-graph">
      <canvas id="plot" role="img" aria-label="Graph of daily sunset times"></canvas>
      <label for="scrubber" class="sr-only">Choose a date</label>
      <input id="scrubber" type="range" min="0" max="364" value="0" step="1">
      <div class="compact-graph-controls">
        <div class="compact-years" role="group" aria-label="Change graph year">
          <button type="button" id="compact-prev-year" aria-label="Previous year">‹</button>
          <span id="compact-year"></span>
          <button type="button" id="compact-next-year" aria-label="Next year">›</button>
        </div>
        <button type="button" id="compact-today">Today</button>
      </div>
      <span id="compact-graph-view" class="sr-only" aria-live="polite"></span>
    </div>
  </section>`;
}

function posterDates(milestones = true) {
  return `<section id="calendar" class="poster-dates" aria-label="Oakland sunset dates">
    ${milestones ? `<div class="poster-milestones" aria-label="Earliest and latest sunsets in the chart">
      <button class="poster-milestone" id="poster-earliest" type="button">
        <span aria-hidden="true" class="poster-milestone-icon">◐</span>
        <span><span class="poster-milestone-label">Earliest sunset</span><strong></strong><small></small></span>
      </button>
      <button class="poster-milestone" id="poster-latest" type="button">
        <span aria-hidden="true" class="poster-milestone-icon">✷</span>
        <span><span class="poster-milestone-label">Latest sunset</span><strong></strong><small></small></span>
      </button>
    </div>
    ` : ""}<div class="poster-table">
      <div class="poster-table-bar">
        <strong id="poster-table-year"></strong>
        <button id="poster-table-today" type="button"><span aria-hidden="true">↶</span> Jump back to today</button>
      </div>
      <table class="poster-date-list">
        <caption class="sr-only">Daily sunset times in Oakland local time</caption>
        <thead class="sr-only"><tr><th scope="col">Date</th><th scope="col">Sunset</th></tr></thead>
        <tbody id="poster-date-rows"></tbody>
      </table>
      <div class="poster-table-more"><button type="button" id="poster-load-dates">Show more dates</button></div>
    </div>
  </section>`;
}

function standardContent(base) {
  return `  <div class="quick" aria-label="Move between dates">
    <div class="quick-buttons"><button id="previous" aria-label="Previous day">−1 day</button><button id="today">Today</button><button id="next" aria-label="Next day">+1 day</button></div>
    <label class="date-field" for="date-picker">Jump to a date <input id="date-picker" type="date" min="2026-01-01" max="2076-12-31" required></label>
  </div>
  <section class="forecast" id="forecast" aria-labelledby="forecast-title">
    <div class="section-head">
      <div><p class="eyebrow">The long game</p><h2 id="forecast-title">Your year in sunsets.</h2></div>
      <div class="field-row">${yearControl}<label>Clock <select id="clock-mode"><option value="local">Oakland local</option><option value="standard">Fixed PST (UTC−8)</option></select></label></div>
    </div>
    <div class="milestones">
      <div class="milestone earliest"><span aria-hidden="true">◒</span><div><p>Earliest sunset <span>· Early bedtime club</span></p><button id="earliest" class="milestone-button"></button></div></div>
      <div class="milestone latest"><span aria-hidden="true">☀</span><div><p>Latest sunset <span>· One more lap</span></p><button id="latest" class="milestone-button"></button></div></div>
    </div>
    <div class="chart-card">
      <div class="chart-top"><div id="chart-selected"><strong id="chart-time"></strong><span id="chart-date"></span></div>
        <label class="chart-control">Graph <select id="chart-style"><option value="curve">Sunset curve</option><option value="ribbons">Daily ribbons</option><option value="seasons">Season blocks</option></select></label>
      </div>
      <canvas id="plot" role="img" aria-label="Graph of daily sunset times"></canvas>
      <label class="scrubber-label" for="scrubber">Scrub through the year</label>
      <input id="scrubber" type="range" min="0" value="0" step="1">
      <div class="chart-footer"><span id="clock-note"></span><button id="save-chart">Save graph as PNG</button></div>
    </div>
  </section>
  <section id="calendar" class="calendar" aria-labelledby="calendar-title">
    <div class="section-head"><div><p class="eyebrow">Every single evening</p><h2 id="calendar-title">Sunset calendar.</h2></div><button id="save-data">Download all data (CSV)</button></div>
    <div class="table-card">
      <div class="table-controls"><button id="previous-month" aria-label="Previous month">Prev</button><label class="month-select"><span class="sr-only">Month</span><select id="month"></select></label><button id="next-month" aria-label="Next month">Next</button></div>
      <table><caption id="table-caption" class="sr-only"></caption><thead><tr><th scope="col">Date</th><th scope="col">Sunset</th><th scope="col">Day to day</th></tr></thead><tbody id="days"></tbody></table>
    </div>
  </section>
  <details class="sunset-poster" id="poster">
    <summary>View the Oakland sunset poster</summary>
    <figure>
      <a href="${base}assets/oakland-sunset-poster-2027.webp" aria-label="Open the Oakland sunset poster at full size"><img src="${base}assets/oakland-sunset-poster-2027.webp" width="1083" height="1452" loading="lazy" alt="Illustrated Oakland poster of 2027 sunset times. March 2 at 6:04 PM, July 11 at 8:33 PM, July 26 at 8:23 PM, and September 14 at 7:19 PM. The latest sunset is June 28 at 8:35 PM and the earliest is December 6 at 4:50 PM. Daylight saving starts March 14 and ends November 7."></a>
      <figcaption>January through December 2027 in Oakland local time. Tap or click the poster to open it full size.</figcaption>
    </figure>
  </details>
  <footer class="foot"><a href="${base}designs.html">Browse all ${designs.length} designs</a><details><summary>Where do these times come from?</summary><p>Sunset estimates use NOAA solar equations at 37.8044° N, 122.2712° W with a standard sea-level horizon. Terrain and weather can shift the visible time. Oakland local time uses your browser’s America/Los_Angeles time-zone rules, which could change before 2076. Sunset times display to the nearest minute. Annual earliest and latest dates use the underlying seconds.</p><p><a href="https://gml.noaa.gov/grad/solcalc/calcdetails.html">NOAA calculation details</a></p></details></footer>`;
}

function page(design, base, isDefault = false) {
  const simplified = design.poster || design.compact;
  const content = design.poster ? livingPoster(base) + "\n" + posterDates()
    : design.compact ? compactSunset(base) + "\n" + posterDates(false)
    : standardHero(design) + "\n" + standardContent(base);
  const scripts = simplified ? [
    "display-settings.js",
    "poster-calendar.js?v=display-settings",
    ...(design.poster ? ["living-poster.js?v=display-settings"] : [])
  ].map((file) => `<script src="${base}assets/${file}" defer></script>`).join("\n") : "";
  return `${head(`Sunset · ${design.name}`, base)}
<body data-theme="${design.id}"${isDefault ? ' data-sunset-default' : ""}>
<a class="skip" href="#main">Skip to content</a>
${simplified ? displayHeader(base, design.compact) : header(base)}
<main id="main" class="frame">
  ${content}
</main>
${simplified ? displaySettings(design, base) + "\n" : ""}<noscript>Enable JavaScript to explore the sunset calendar.</noscript>
<script src="${base}assets/sunsets.js" defer></script>
${scripts}
<script src="${base}assets/app.js?v=display-settings" defer></script>
</body></html>
`;
}

fs.writeFileSync(path.join(root, "index.html"), page(mainDesign, "./", true));
for (const design of designs) {
  const folder = path.join(root, "designs", design.id);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, "index.html"), page(design, "../../"));
}
const gallery = `${head("Sunset · Design gallery", "./")}
<body class="gallery-page" data-theme="golden-hour">
${header("./", true)}
<main class="frame">
  <div class="gallery-head"><p class="eyebrow">The Sunset design gallery</p><h1>Pick your sky.</h1><p>${designs.length} working editions of Oakland’s sunset forecast. Take any of them for a spin.</p></div>
  <div class="design-grid">
  ${designs.map(design => `<a class="design-card" data-theme="${design.id}" href="designs/${design.id}/">
    ${design.poster ? '<img class="poster-preview" src="assets/oakland-sunset-poster-2027.webp" alt="" width="1083" height="1452">' : artwork()}<div><h2>${design.name}</h2><p>${design.art}</p></div>
  </a>`).join("\n")}
  </div>
</main>
</body></html>
`;
fs.writeFileSync(path.join(root, "designs.html"), gallery);
