(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const data = window.OAKLAND_SUNSETS;
  const years = Object.keys(data).map(Number);
  const firstYear = years[0];
  const lastYear = years.at(-1);
  const dayMs = 86400000;
  const zone = "America/Los_Angeles";
  const utcDate = (value) => new Date(value + "T00:00:00Z");
  const iso = (value) => new Date(value).toISOString().slice(0, 10);
  const firstDate = firstYear + "-01-01";
  const lastDate = lastYear + "-12-31";
  const localDate = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit"
  });
  const offsetFormat = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" });
  const fullDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric", weekday: "long" });
  const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const tableDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", weekday: "short" });
  const monthFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long" });
  const months = Array.from({ length: 12 }, (_, month) => monthFormatter.format(Date.UTC(2026, month)));
  const today = () => localDate.format(new Date());
  const params = new URLSearchParams(location.search);
  const cache = new Map();
  const plot = byId("plot");
  const posterRoot = byId("living-poster");
  const compact = byId("compact-sunset");
  const simplified = posterRoot || compact;
  const compactViews = [["curve", "Sunset curve"], ["ribbons", "Daily ribbons"], ["seasons", "Season blocks"], ["dots", "Daily dots"]];
  let compactView = 0;
  const colors = getComputedStyle(document.body);
  let current;
  let mode = !simplified && params.get("clock") === "pst" ? "standard" : "local";
  let tableKey = "";
  let tableRows = new Map();

  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < firstDate || value > lastDate) return false;
    const date = utcDate(value);
    return Number.isFinite(+date) && iso(date) === value;
  }

  function getYear(year) {
    if (!cache.has(year)) {
      const start = Date.UTC(year, 0, 1);
      cache.set(year, data[year].map((seconds, index) => {
        const date = new Date(start + index * dayMs);
        const timestamp = +date + seconds * 1000;
        const tz = offsetFormat.formatToParts(timestamp).find((part) => part.type === "timeZoneName").value;
        const offset = Number(tz.replace("GMT", ""));
        return { date, iso: iso(date), timestamp, seconds, offset, index, year, month: date.getUTCMonth() };
      }));
    }
    return cache.get(year);
  }

  const clockSeconds = (entry, view = mode) => entry.seconds + 3600 * (view === "local" ? entry.offset : -8);
  const clockMinutes = (entry, view = mode) => Math.round(clockSeconds(entry, view) / 60);
  const zoneSuffix = (entry) => mode === "local" && entry.offset === -7 ? " PDT" : " PST";
  const poster = posterRoot && window.createSunsetPoster(posterRoot, {
    selectDate: setDate, selectYear: setYear, getUpcomingYear, clockSeconds, firstYear, lastYear
  });
  const posterCalendar = simplified && window.createPosterCalendar(byId("calendar"), {
    selectDate: setDate, getEntry, getMilestones, firstDate, lastDate,
    formatTime: (entry) => timeText(clockMinutes(entry))
  });
  const posterDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const pad = (value) => String(value).padStart(2, "0");

  function timeText(minutes) {
    const hour = Math.floor(minutes / 60);
    return (hour % 12 || 12) + ":" + pad(minutes % 60) + (hour < 12 ? " AM" : " PM");
  }

  function csvTime(minutes) {
    return pad(Math.floor(minutes / 60)) + ":" + pad(minutes % 60);
  }

  function getEntry(value) {
    const date = utcDate(value);
    const year = date.getUTCFullYear();
    return getYear(year)[(+date - Date.UTC(year, 0, 1)) / dayMs];
  }

  function setDate(value, updateUrl = true) {
    if (!validDate(value)) return;
    current = getEntry(value);
    render();
    if (updateUrl) syncUrl();
  }

  function syncUrl() {
    const url = new URL(location.href);
    if (simplified || current.iso === today()) url.searchParams.delete("date");
    else url.searchParams.set("date", current.iso);
    if (mode === "standard") url.searchParams.set("clock", "pst");
    else url.searchParams.delete("clock");
    if (url.href === location.href) return;
    try { history.replaceState(null, "", url); } catch { /* Date selection also works for local files. */ }
  }

  function moveDay(direction) {
    setDate(iso(+current.date + direction * dayMs));
  }

  function moveMonth(direction) {
    const date = new Date(Date.UTC(current.year, current.month + direction, 1));
    setDate(iso(date));
  }

  function dateInYear(date, year) {
    const month = date.getUTCMonth();
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return iso(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
  }

  function setYear(year) {
    setDate(dateInYear(current.date, year));
  }

  function getUpcomingYear(start) {
    if (!validDate(start)) return [];
    const date = utcDate(start);
    const year = date.getUTCFullYear();
    const end = dateInYear(date, year + 1);
    if (end > lastDate) return [];
    return getYear(year).filter((entry) => entry.iso >= start)
      .concat(getYear(year + 1).filter((entry) => entry.iso <= end));
  }

  function extrema(entries, compare) {
    return entries.reduce((best, entry) => compare(clockSeconds(entry), clockSeconds(best)) ? entry : best);
  }

  function getMilestones(entries) {
    return {
      earliest: extrema(entries, (a, b) => a < b),
      latest: extrema(entries, (a, b) => a > b)
    };
  }

  function updateMilestone(id, entry) {
    const element = byId(id);
    element.textContent = timeText(clockMinutes(entry)) + " · " + shortDate.format(entry.date);
    element.dataset.date = entry.iso;
  }

  function render() {
    const day = current;
    const entries = getYear(day.year);
    const time = timeText(clockMinutes(day));
    const [digits, period] = time.split(" ");
    const oaklandToday = today();
    const dateLabel = day.iso === oaklandToday ? "Today’s sunset" : shortDate.format(day.date) + " sunset";
    byId("hero-date").textContent = simplified ? posterDate.format(day.date) : dateLabel;
    byId("hero-time").textContent = digits;
    byId("hero-time").dateTime = new Date(day.timestamp).toISOString();
    byId("hero-period").textContent = simplified ? period : period + zoneSuffix(day);
    const currentLabel = fullDate.format(day.date) + ", " + time;
    if (simplified) {
      const visibleToday = validDate(oaklandToday) ? oaklandToday : "";
      const shownEntries = poster ? poster.update(entries, day, mode, visibleToday, currentLabel) : entries;
      if (compact) {
        byId("compact-year").textContent = day.year;
        byId("compact-prev-year").disabled = day.year === firstYear;
        byId("compact-next-year").disabled = day.year === lastYear;
        byId("compact-today").hidden = !visibleToday.startsWith(day.year + "-");
        byId("scrubber").max = entries.length - 1;
        byId("scrubber").value = day.index;
        byId("scrubber").setAttribute("aria-valuetext", currentLabel);
        drawPlot();
      }
      posterCalendar.update(shownEntries, day, visibleToday);
      return;
    }
    byId("date-picker").value = day.iso;
    byId("year").value = day.year;
    byId("previous").disabled = day.iso === firstDate;
    byId("next").disabled = day.iso === lastDate;
    byId("today").disabled = !validDate(oaklandToday);
    byId("chart-time").textContent = time + zoneSuffix(day);
    byId("chart-date").textContent = fullDate.format(day.date);
    byId("scrubber").max = entries.length - 1;
    byId("scrubber").value = day.index;
    byId("scrubber").setAttribute("aria-valuetext", currentLabel);
    byId("clock-note").textContent = mode === "local"
      ? "Shaded dates are on daylight saving time (PDT)."
      : "All dates use Pacific Standard Time (UTC−8).";
    const { earliest, latest } = getMilestones(entries);
    updateMilestone("earliest", earliest);
    updateMilestone("latest", latest);
    renderTable(entries);
    drawPlot();
  }

  function renderTable(entries) {
    byId("month").value = current.month;
    byId("previous-month").disabled = current.year === firstYear && current.month === 0;
    byId("next-month").disabled = current.year === lastYear && current.month === 11;
    const key = [current.year, current.month, mode].join("-");
    if (key !== tableKey) {
      tableKey = key;
      tableRows = new Map();
      const rows = document.createDocumentFragment();
      byId("table-caption").textContent = months[current.month] + " " + current.year + " sunset times";
      for (const entry of entries) {
        if (entry.month !== current.month) continue;
        const before = entries[entry.index - 1] ?? (entry.year > firstYear ? getYear(entry.year - 1).at(-1) : undefined);
        const change = before ? clockMinutes(entry) - clockMinutes(before) : undefined;
        const delta = change === undefined ? "—" : (change > 0 ? "+" : change < 0 ? "−" : "") + Math.abs(change) + " min";
        const tr = document.createElement("tr");
        const dateCell = tr.insertCell();
        const dateButton = document.createElement("button");
        dateButton.textContent = tableDate.format(entry.date);
        dateButton.dataset.date = entry.iso;
        dateCell.append(dateButton);
        tr.insertCell().textContent = timeText(clockMinutes(entry)) + zoneSuffix(entry);
        tr.insertCell().textContent = delta;
        tableRows.set(entry.iso, tr);
        rows.append(tr);
      }
      byId("days").replaceChildren(rows);
    }
    for (const [date, row] of tableRows) {
      if (date === current.iso) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    }
  }

  function chartGeometry(width, height, exportImage) {
    const left = exportImage ? 81 : compact ? 36 : 49;
    const right = width - (exportImage ? 36 : 10);
    const top = exportImage ? 103 : 13;
    const bottom = height - (exportImage ? 83 : 29);
    return { left, right, top, bottom };
  }

  function drawChart(context, width, height, exportImage = false) {
    const tint = (name) => colors.getPropertyValue("--" + name).trim();
    const entries = getYear(current.year);
    const [style, chartName] = compact ? compactViews[compactView]
      : [byId("chart-style").value, byId("chart-style").selectedOptions[0].text];
    const { left, right, top, bottom } = chartGeometry(width, height, exportImage);
    const step = (right - left) / (entries.length - 1);
    const x = (index) => left + index * step;
    const y = (minutes) => bottom - (minutes - 16 * 60) / (5 * 60) * (bottom - top);
    const values = entries.map((entry) => clockSeconds(entry) / 60);

    context.fillStyle = tint("panel");
    context.fillRect(0, 0, width, height);
    context.font = exportImage ? "16px system-ui" : "12px system-ui";
    context.textAlign = "right";
    context.textBaseline = "middle";

    if (mode === "local") {
      const start = entries.findIndex((entry) => entry.offset === -7);
      const end = entries.findLastIndex((entry) => entry.offset === -7);
      if (start >= 0) {
        context.fillStyle = tint("cool");
        context.fillRect(x(start) - step / 2, top, (end - start + 1) * step, bottom - top);
      }
    }
    for (let hour = 16; hour <= 21; hour++) {
      const lineY = y(hour * 60);
      context.strokeStyle = tint("line");
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(left, lineY);
      context.lineTo(right, lineY);
      context.stroke();
      context.fillStyle = tint("muted");
      context.fillText((hour - 12) + " PM", left - 6, lineY);
    }
    context.fillStyle = tint("muted");
    for (const entry of entries) {
      if (entry.date.getUTCDate() !== 1 || (width < 520 && entry.month % 2 !== 0)) continue;
      context.textAlign = entry.month === 0 ? "left" : "center";
      context.fillText(months[entry.month].slice(0, 3), x(entry.index), bottom + 14);
    }

    if (style === "ribbons") {
      const barWidth = Math.max(1, step * .8);
      entries.forEach((entry, index) => {
        context.fillStyle = entry.month % 2 === 0 ? tint("accent") : tint("highlight");
        context.fillRect(x(index) - barWidth / 2, y(values[index]), barWidth, bottom - y(values[index]));
      });
    } else if (style === "dots") {
      context.fillStyle = tint("accent");
      const stride = Math.max(2, Math.ceil(4 / step));
      for (let index = 0; index < entries.length; index += stride) {
        context.beginPath();
        context.arc(x(index), y(values[index]), 2, 0, 2 * Math.PI);
        context.fill();
      }
    } else if (style === "seasons") {
      for (let month = 0; month < 12; month++) {
        const dates = entries.filter((entry) => entry.month === month);
        const sample = dates.map((entry) => values[entry.index]);
        const start = x(dates[0].index);
        const end = x(dates.at(-1).index);
        const middle = (start + end) / 2;
        const mean = sample.reduce((sum, value) => sum + value, 0) / sample.length;
        context.fillStyle = month % 3 === 0 ? tint("highlight") : tint("accent-soft");
        context.fillRect(start, y(Math.max(...sample)), end - start, Math.max(3, y(Math.min(...sample)) - y(Math.max(...sample))));
        context.fillStyle = tint("accent");
        context.beginPath();
        context.arc(middle, y(mean), 3, 0, 2 * Math.PI);
        context.fill();
      }
    } else {
      context.beginPath();
      values.forEach((value, index) => {
        if (index === 0) context.moveTo(x(index), y(value));
        else context.lineTo(x(index), y(value));
      });
      context.strokeStyle = tint("accent");
      context.lineWidth = exportImage ? 3 : 2.5;
      context.lineJoin = "round";
      context.stroke();
      context.lineTo(right, bottom);
      context.lineTo(left, bottom);
      context.closePath();
      const gradient = context.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, tint("highlight") + "85");
      gradient.addColorStop(1, tint("highlight") + "00");
      context.fillStyle = gradient;
      context.fill();
    }

    const activeX = x(current.index);
    const activeY = y(values[current.index]);
    context.fillStyle = tint("ink");
    context.fillRect(activeX - .5, top, 1, bottom - top);
    context.beginPath();
    context.arc(activeX, activeY, exportImage ? 7 : 5, 0, 2 * Math.PI);
    context.fillStyle = tint("accent");
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = tint("panel");
    context.stroke();

    if (exportImage) {
      context.textAlign = "left";
      context.fillStyle = tint("ink");
      context.font = "bold 34px Georgia";
      context.fillText("Oakland sunsets · " + current.year, left, 42);
      context.font = "16px system-ui";
      const subtitle = chartName + "  ·  " + (mode === "local" ? "Oakland local time" : "Fixed PST (UTC−8)");
      context.fillText(style === "seasons" ? subtitle + "  ·  Monthly ranges and means" : subtitle, left, 72);
      const foot = shortDate.format(current.date) + " · " + timeText(clockMinutes(current)) + zoneSuffix(current);
      context.fillText(foot + (mode === "local" ? "     |     Shading marks daylight saving time" : ""), left, height - 27);
    } else {
      const description = style === "seasons" ? " Blocks show monthly ranges and dots show monthly means." : "";
      plot.setAttribute("aria-label", chartName + " for Oakland in " + current.year + "." + description + " Use the slider below to select any day.");
    }
  }

  function drawPlot() {
    const { width, height } = plot.getBoundingClientRect();
    if (width < 75 || height < 75) return;
    const scale = window.devicePixelRatio || 1;
    plot.width = Math.round(width * scale);
    plot.height = Math.round(height * scale);
    const context = plot.getContext("2d");
    context.scale(scale, scale);
    drawChart(context, width, height);
  }

  function selectPlotDay(event) {
    const bounds = plot.getBoundingClientRect();
    const entries = getYear(current.year);
    const { left, right } = chartGeometry(bounds.width, bounds.height, false);
    const fraction = (event.clientX - bounds.left - left) / (right - left);
    const index = Math.max(0, Math.min(entries.length - 1, Math.round(fraction * (entries.length - 1))));
    if (index !== current.index) setDate(entries[index].iso);
  }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function saveChart() {
    const image = document.createElement("canvas");
    image.width = 1120;
    image.height = 640;
    drawChart(image.getContext("2d"), image.width, image.height, true);
    image.toBlob((blob) => {
      if (blob) download(blob, "oakland-" + current.year + "-" + byId("chart-style").value + ".png");
    });
  }

  function saveData() {
    const rows = ["oakland_date,sunset_local,zone,sunset_fixed_pst,sunset_utc"];
    for (const year of years) {
      for (const entry of getYear(year)) {
        rows.push([entry.iso, csvTime(clockMinutes(entry, "local")), entry.offset === -7 ? "PDT" : "PST",
          csvTime(clockMinutes(entry, "standard")), new Date(entry.timestamp).toISOString()].join(","));
      }
    }
    download(new Blob([rows.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }), "oakland-sunsets-2026-2076.csv");
  }

  if (compact) {
    const sun = byId("sun-cycle");
    sun.addEventListener("click", () => {
      compactView = (compactView + 1) % compactViews.length;
      byId("compact-graph-view").textContent = compactViews[compactView][1];
      drawPlot();
    });
    byId("compact-prev-year").addEventListener("click", () => setYear(current.year - 1));
    byId("compact-next-year").addEventListener("click", () => setYear(current.year + 1));
    byId("compact-today").addEventListener("click", () => setDate(today()));
    byId("scrubber").addEventListener("input", (event) => setDate(getYear(current.year)[event.target.value].iso));
    plot.addEventListener("click", selectPlotDay);
    plot.addEventListener("pointerdown", (event) => {
      if (event.button === 0) plot.setPointerCapture(event.pointerId);
    });
    plot.addEventListener("pointermove", (event) => {
      if (plot.hasPointerCapture(event.pointerId) && event.buttons === 1) selectPlotDay(event);
    });
    new ResizeObserver(drawPlot).observe(plot);
  }

  if (simplified) {
    const initial = today();
    setDate(validDate(initial) ? initial : initial > lastDate ? lastDate : firstDate, false);
    if (params.has("date") || params.has("clock")) syncUrl();
    return;
  }

  byId("year").replaceChildren(...years.map((year) => new Option(year, year)));
  byId("month").replaceChildren(...months.map((month, index) => new Option(month, index)));
  byId("clock-mode").value = mode;
  const initial = params.get("date") || today();
  setDate(validDate(initial) ? initial : today() > lastDate ? lastDate : firstDate, false);
  byId("previous").addEventListener("click", () => moveDay(-1));
  byId("next").addEventListener("click", () => moveDay(1));
  byId("today").addEventListener("click", () => setDate(today()));
  byId("year").addEventListener("change", (event) => setYear(Number(event.target.value)));
  byId("clock-mode").addEventListener("change", (event) => {
    mode = event.target.value;
    render();
    syncUrl();
  });
  byId("date-picker").addEventListener("change", (event) => {
    if (validDate(event.target.value)) setDate(event.target.value);
    else event.target.value = current.iso;
  });
  byId("previous-month").addEventListener("click", () => moveMonth(-1));
  byId("next-month").addEventListener("click", () => moveMonth(1));
  byId("month").addEventListener("change", (event) => setDate(iso(Date.UTC(current.year, Number(event.target.value), 1))));
  for (const id of ["earliest", "latest", "days"]) {
    byId(id).addEventListener("click", (event) => {
      const button = event.target.closest("button[data-date]");
      if (button) setDate(button.dataset.date);
    });
  }
  byId("chart-style").addEventListener("change", drawPlot);
  byId("scrubber").addEventListener("input", (event) => setDate(getYear(current.year)[event.target.value].iso));
  plot.addEventListener("click", selectPlotDay);
  plot.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && event.buttons === 1) selectPlotDay(event);
  });
  byId("save-chart").addEventListener("click", saveChart);
  byId("save-data").addEventListener("click", saveData);
  new ResizeObserver(drawPlot).observe(plot);
})();
