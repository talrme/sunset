window.createSunsetPoster = function createSunsetPoster(root, { selectDate, selectYear, getUpcomingYear, clockSeconds, firstYear, lastYear }) {
  const canvas = root.querySelector("#poster-plot");
  const slider = root.querySelector("#poster-scrubber");
  const marker = root.querySelector(".poster-marker");
  const todayButton = root.querySelector("#poster-today");
  const ruler = root.querySelector(".poster-ruler");
  const yearNav = root.querySelector(".poster-year-nav");
  const yearLabel = root.querySelector("#poster-year");
  const yearView = root.querySelector('input[value="year"]');
  const todayView = root.querySelector('input[value="today"]');
  const previousYear = root.querySelector("#poster-previous-year");
  const nextYear = root.querySelector("#poster-next-year");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let state;
  let plot;
  let drawn;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let pointer;
  let scrubbing = false;
  let settle;
  let frame;
  let markerDistance;
  let rolling = false;
  let upcoming = [];

  function placeSun(distance) {
    const { points } = plot;
    const endIndex = points.findIndex((point) => point.distance >= distance);
    const end = points[endIndex === -1 ? points.length - 1 : endIndex];
    const start = points[Math.max(0, endIndex - 1)];
    const span = end.distance - start.distance;
    const fraction = span ? Math.min(1, (distance - start.distance) / span) : 0;
    marker.style.left = start.x + (end.x - start.x) * fraction + "px";
    marker.style.top = start.y + (end.y - start.y) * fraction + "px";
    markerDistance = distance;
  }

  function stopFlight() {
    cancelAnimationFrame(frame);
    root.classList.remove("is-flying");
  }

  function moveSun(index) {
    const target = plot.points[plot.dayPoints[index]].distance;
    const from = markerDistance;
    stopFlight();
    if (scrubbing || reducedMotion.matches || Math.abs(target - from) < 3) {
      placeSun(target);
      return;
    }
    root.classList.add("is-flying");
    const start = performance.now();
    const duration = Math.min(920, 230 + Math.abs(target - from) * 1.45);
    function fly(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = progress * progress * (3 - 2 * progress);
      placeSun(from + (target - from) * eased);
      if (progress < 1) frame = requestAnimationFrame(fly);
      else stopFlight();
    }
    frame = requestAnimationFrame(fly);
  }

  function paint() {
    if (!state) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 110 || height < 70) return;
    const { entries, selectedIndex, mode, today } = state;
    const key = [entries[0].iso, entries.at(-1).iso, mode, today, width, height, window.devicePixelRatio].join(":");
    if (key !== drawn) {
      drawn = key;
      const mobile = width < 430;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const context = canvas.getContext("2d");
      context.scale(scale, scale);
      const left = mobile ? 31 : 47;
      const right = width - (mobile ? 9 : 13);
      const top = mobile ? 8 : 10;
      const bottom = height - (mobile ? 18 : 25);
      const step = (right - left) / (entries.length - 1);
      const x = (index) => left + index * step;
      const y = (seconds) => bottom - (seconds / 3600 - 16.5) / 4.5 * (bottom - top);
      const points = [];
      const dayPoints = [];
      function addPoint(px, py) {
        const last = points.at(-1);
        points.push({ x: px, y: py, distance: last ? last.distance + Math.hypot(px - last.x, py - last.y) : 0 });
        return [px, py];
      }
      ruler.style.setProperty("--rail-left", left - 8 + "px");
      ruler.style.setProperty("--rail-right", width - right - 8 + "px");
      const todayIndex = entries.findIndex((day) => day.iso === today);
      todayButton.toggleAttribute("data-in-year", todayIndex !== -1);
      ruler.style.setProperty("--today-at", todayIndex === -1 ? "50%" : (todayIndex / (entries.length - 1) * 100) + "%");

      function stroke(points, color, weight, dash = []) {
        context.beginPath();
        points.forEach(([px, py], index) => {
          if (index === 0) context.moveTo(px, py);
          else context.lineTo(px, py);
        });
        context.strokeStyle = color;
        context.lineWidth = weight;
        context.setLineDash(dash);
        context.stroke();
        context.setLineDash([]);
      }

      context.font = (mobile ? "10px" : "14px") + ' Georgia, serif';
      context.fillStyle = "#ffdfac";
      context.textBaseline = "middle";
      context.textAlign = "right";
      for (let hour = 17; hour <= 21; hour++) {
        const lineY = y(hour * 3600);
        stroke([[left, lineY], [right, lineY]], "#f9cd8a52", 1, [3, 5]);
        context.fillText((hour - 12) + " PM", left - 4, lineY);
      }
      stroke([[left, top], [left, bottom], [right, bottom]], "#f9cd8a9c", 1);
      let lastLabel = -Infinity;
      entries.forEach((entry, index) => {
        if (index !== 0 && entry.date.getUTCDate() !== 1) return;
        const position = x(index);
        if (position - lastLabel < (mobile ? 26 : 43)) return;
        lastLabel = position;
        context.textAlign = index === 0 ? "left" : position > right - 16 ? "right" : "center";
        context.fillText(months[entry.month], position, bottom + (mobile ? 11 : 15));
      });
      if (todayIndex !== -1) {
        const todayX = x(todayIndex);
        stroke([[todayX, top], [todayX, bottom]], "#fcd282a8", 1, [2, 4]);
      }

      let section = [];
      entries.forEach((entry, index) => {
        const seconds = clockSeconds(entry);
        const offsetChange = index && mode === "local" ? entry.offset - entries[index - 1].offset : 0;
        if (offsetChange) {
          const before = seconds - offsetChange * 3600;
          section.push(addPoint(x(index), y(before)));
          stroke(section, "#ffcd80", mobile ? 2 : 3);
          stroke([[x(index), y(before)], [x(index), y(seconds)]], "#ffcd80", mobile ? 1.5 : 2, [3, 3]);
          section = [];
        }
        dayPoints.push(points.length);
        section.push(addPoint(x(index), y(seconds)));
      });
      stroke(section, "#ffcd80", mobile ? 2 : 3);
      plot = { left, step, points, dayPoints };
      stopFlight();
      placeSun(points[dayPoints[selectedIndex]].distance);
      return true;
    }
    return false;
  }

  function animateSelection() {
    root.classList.add("is-scrubbing");
    clearTimeout(settle);
    settle = setTimeout(() => root.classList.remove("is-scrubbing"), 160);
  }

  function chooseDay(index, drag = false) {
    if (index !== state.selectedIndex) {
      scrubbing = drag;
      selectDate(state.entries[index].iso);
      scrubbing = false;
    }
    if (drag) animateSelection();
  }

  function pickPointer(event, drag) {
    if (!plot) return;
    const offset = event.clientX - canvas.getBoundingClientRect().left;
    const index = Math.max(0, Math.min(state.entries.length - 1, Math.round((offset - plot.left) / plot.step)));
    chooseDay(index, drag);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (pointer || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, dragging: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer?.id) return;
    if (Math.abs(event.clientX - pointer.x) > 5) pointer.dragging = true;
    if (pointer.dragging) pickPointer(event, true);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId !== pointer?.id) return;
      if (type === "pointerup") pickPointer(event, pointer.dragging);
      pointer = undefined;
      root.classList.remove("is-scrubbing");
    });
  }

  slider.addEventListener("input", () => chooseDay(Number(slider.value), true));
  todayButton.addEventListener("click", () => selectDate(state.today));
  previousYear.addEventListener("click", () => selectYear(state.selected.year - 1));
  nextYear.addEventListener("click", () => selectYear(state.selected.year + 1));
  for (const input of [yearView, todayView]) {
    input.addEventListener("change", () => {
      rolling = todayView.checked;
      selectDate(rolling ? state.today : state.selected.iso);
    });
  }
  new ResizeObserver(paint).observe(canvas);

  return {
    update(calendar, selected, mode, today, currentLabel) {
      const previous = state;
      if (previous?.today !== today) upcoming = getUpcomingYear(today);
      const upcomingIndex = rolling ? upcoming.findIndex((entry) => entry.iso === selected.iso) : -1;
      rolling = upcomingIndex !== -1;
      const entries = rolling ? upcoming : calendar;
      const selectedIndex = rolling ? upcomingIndex : selected.index;
      state = { entries, selected, selectedIndex, mode, today };

      yearNav.hidden = rolling;
      yearView.checked = !rolling;
      todayView.checked = rolling;
      todayView.disabled = !upcoming.length;

      if (previous?.selected.year !== selected.year) {
        yearLabel.textContent = selected.year;
        previousYear.disabled = selected.year <= firstYear;
        nextYear.disabled = selected.year >= lastYear;
      }
      slider.max = entries.length - 1;
      slider.value = selectedIndex;
      slider.setAttribute("aria-valuetext", currentLabel);
      todayButton.disabled = !today;
      if (!paint() && plot && previous?.selectedIndex !== selectedIndex) moveSun(selectedIndex);
    }
  };
};
