window.createPosterCalendar = function createPosterCalendar(root, {
  selectDate, getEntry, getMilestones, formatTime, firstDate, lastDate
}) {
  const tbody = root.querySelector("#poster-date-rows");
  const bar = root.querySelector(".poster-table-bar");
  const barDate = root.querySelector("#poster-table-date");
  const barTime = root.querySelector("#poster-table-time");
  const todayButton = root.querySelector("#poster-table-today");
  const more = root.querySelector("#poster-load-dates");
  const moreContainer = more.parentElement;
  const earliestButton = root.querySelector("#poster-earliest");
  const latestButton = root.querySelector("#poster-latest");
  const readoutDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric"
  });
  const rowDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", weekday: "short", month: "short", day: "numeric"
  });
  const milestoneDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", month: "short", day: "numeric", year: "numeric"
  });
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const batchSize = 48;
  const dayMs = 86400000;
  const shiftDay = (date, amount) => new Date(Date.parse(date + "T00:00:00Z") + amount * dayMs).toISOString().slice(0, 10);
  const rows = [];
  const byDate = new Map();
  let notes = new Map();
  let nextDate;
  let today;
  let selectedDate;
  let displayedRange;
  let readoutDay;
  let framePending = false;

  function showReadout(entry) {
    if (readoutDay === entry.iso) return;
    readoutDay = entry.iso;
    barDate.textContent = readoutDate.format(entry.date);
    barTime.textContent = formatTime(entry);
  }

  function updateReadout() {
    framePending = false;
    if (!rows.length) return;
    const edge = bar.getBoundingClientRect().bottom;
    let first = 0;
    let last = rows.length - 1;
    while (first < last) {
      const middle = Math.floor((first + last) / 2);
      if (rows[middle].row.getBoundingClientRect().bottom <= edge + 1) first = middle + 1;
      else last = middle;
    }
    showReadout(rows[first].entry);
  }

  function scheduleReadout() {
    if (!framePending) {
      framePending = true;
      requestAnimationFrame(updateReadout);
    }
  }

  function markRow(date) {
    const record = byDate.get(date);
    if (!record) return;
    const isToday = date === today;
    if (isToday) record.row.setAttribute("aria-current", "date");
    else record.row.removeAttribute("aria-current");
    record.row.toggleAttribute("data-selected", date === selectedDate);
    record.todayBadge.hidden = !isToday;
    record.note.textContent = notes.get(date) || "";
    record.note.hidden = !record.note.textContent;
  }

  function appendDates() {
    if (!nextDate || nextDate > lastDate) return;
    const fragment = document.createDocumentFragment();
    for (let count = 0; count < batchSize && nextDate <= lastDate; count++) {
      const entry = getEntry(nextDate);
      if (rows.length && nextDate.endsWith("-01-01")) {
        const separator = document.createElement("tr");
        separator.className = "poster-row-year";
        const heading = document.createElement("th");
        heading.colSpan = 2;
        heading.textContent = entry.year;
        separator.append(heading);
        fragment.append(separator);
      }

      const row = document.createElement("tr");
      row.dataset.date = entry.iso;
      const dateCell = document.createElement("th");
      dateCell.scope = "row";
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.date = entry.iso;
      button.textContent = rowDate.format(entry.date);
      const todayBadge = document.createElement("span");
      todayBadge.className = "poster-row-today";
      todayBadge.textContent = "Today";
      const note = document.createElement("span");
      note.className = "poster-row-note";
      dateCell.append(button, todayBadge, note);
      row.append(dateCell);
      row.insertCell().textContent = formatTime(entry);
      const record = { entry, row, todayBadge, note };
      rows.push(record);
      byDate.set(entry.iso, record);
      markRow(entry.iso);
      fragment.append(row);
      nextDate = shiftDay(nextDate, 1);
    }
    tbody.append(fragment);
    more.hidden = nextDate > lastDate;
    scheduleReadout();
  }

  function startAt(date) {
    const before = shiftDay(date, -3);
    nextDate = before < firstDate ? firstDate : before;
    rows.length = 0;
    byDate.clear();
    tbody.replaceChildren();
    appendDates();
  }

  function jumpTo(date) {
    if (!date) return;
    if (!byDate.has(date)) startAt(date);
    selectDate(date);
    const row = byDate.get(date).row;
    window.scrollTo({
      top: Math.max(0, window.scrollY + row.getBoundingClientRect().top - bar.offsetHeight),
      behavior: reducedMotion.matches ? "instant" : "smooth"
    });
    scheduleReadout();
  }

  function updateMilestones(entries) {
    const key = entries[0].iso + "/" + entries.at(-1).iso;
    if (displayedRange === key) return;
    const priorNotes = notes;
    displayedRange = key;
    const { earliest, latest } = getMilestones(entries);
    notes = new Map([[earliest.iso, "Earliest sunset"], [latest.iso, "Latest sunset"]]);
    for (const [button, entry] of [[earliestButton, earliest], [latestButton, latest]]) {
      button.dataset.date = entry.iso;
      button.querySelector("strong").textContent = formatTime(entry);
      button.querySelector("small").textContent = milestoneDate.format(entry.date);
    }
    for (const date of new Set([...priorNotes.keys(), ...notes.keys()])) markRow(date);
  }

  todayButton.addEventListener("click", () => jumpTo(today));
  earliestButton.addEventListener("click", () => jumpTo(earliestButton.dataset.date));
  latestButton.addEventListener("click", () => jumpTo(latestButton.dataset.date));
  tbody.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-date]");
    if (button) selectDate(button.dataset.date);
  });
  more.addEventListener("click", appendDates);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) appendDates();
    }, { rootMargin: "300px 0px" }).observe(moreContainer);
  }
  window.addEventListener("scroll", scheduleReadout, { passive: true });
  window.addEventListener("resize", scheduleReadout);

  return {
    update(entries, selected, newToday) {
      const priorSelection = selectedDate;
      const priorToday = today;
      selectedDate = selected.iso;
      today = newToday;
      todayButton.disabled = !today;
      updateMilestones(entries);
      if (!rows.length) {
        const start = today || selectedDate;
        startAt(start);
        showReadout(getEntry(start));
      }
      for (const date of new Set([priorSelection, selectedDate, priorToday, today])) markRow(date);
    }
  };
};
