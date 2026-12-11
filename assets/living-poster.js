window.createSunsetPoster = function createSunsetPoster(root, selectDate, clockSeconds) {
  const canvas = root.querySelector("#poster-plot");
  const slider = root.querySelector("#poster-scrubber");
  const marker = root.querySelector(".poster-marker");
  const todayButton = root.querySelector("#poster-today");
  const ruler = root.querySelector(".poster-ruler");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let state;
  let plot;
  let drawn;
  let pointerId;
  let settle;

  function positionSun() {
    if (!plot) return;
    const { selected } = state;
    marker.style.left = plot.x(selected.index) + "px";
    marker.style.top = plot.y(clockSeconds(selected)) + "px";
  }

  function paint() {
    if (!state) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (width < 110 || height < 70) return;
    const { entries, selected, mode, today } = state;
    const key = [selected.year, mode, today, width, height, window.devicePixelRatio].join(":");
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
      plot = { x, y, left, step };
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
      entries.forEach((entry) => {
        if (entry.date.getUTCDate() !== 1) return;
        if (mobile && entry.month % 2 && entry.month !== 11) return;
        context.textAlign = entry.index === 0 ? "left" : "center";
        context.fillText(months[entry.month], x(entry.index), bottom + (mobile ? 11 : 15));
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
          section.push([x(index), y(before)]);
          stroke(section, "#ffcd80", mobile ? 2 : 3);
          stroke([[x(index), y(before)], [x(index), y(seconds)]], "#ffcd80", mobile ? 1.5 : 2, [3, 3]);
          section = [];
        }
        section.push([x(index), y(seconds)]);
      });
      stroke(section, "#ffcd80", mobile ? 2 : 3);
    }
    positionSun();
  }

  function animateSelection() {
    root.classList.add("is-scrubbing");
    clearTimeout(settle);
    settle = setTimeout(() => root.classList.remove("is-scrubbing"), 160);
  }

  function pickPointer(event) {
    if (!plot) return;
    const { entries, selected } = state;
    const offset = event.clientX - canvas.getBoundingClientRect().left;
    const index = Math.max(0, Math.min(entries.length - 1, Math.round((offset - plot.left) / plot.step)));
    if (index !== selected.index) selectDate(entries[index].iso);
    animateSelection();
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (pointerId !== undefined || event.button !== 0) return;
    pointerId = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    pickPointer(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId === pointerId) pickPointer(event);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === pointerId) {
        pointerId = undefined;
        root.classList.remove("is-scrubbing");
      }
    });
  }
  slider.addEventListener("input", () => {
    selectDate(state.entries[Number(slider.value)].iso);
    animateSelection();
  });
  todayButton.addEventListener("click", () => {
    selectDate(state.today);
    animateSelection();
  });
  new ResizeObserver(paint).observe(canvas);

  return {
    update(entries, selected, mode, today, currentLabel) {
      state = { entries, selected, mode, today };
      slider.max = entries.length - 1;
      slider.value = selected.index;
      slider.setAttribute("aria-valuetext", currentLabel);
      todayButton.disabled = !today;
      paint();
    }
  };
};
