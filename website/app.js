import { armNames, select, wave, position, seams, csv } from "./engine.mjs";
const $ = (id) => document.getElementById(id);
const colours = ["#a33f23", "#17613e", "#596479"];
let data,
  buffer,
  current,
  arm = 0,
  sample = 0,
  timer = null,
  loadEpoch = 0;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const ready = () => Boolean(data && buffer && current && !$("work").hidden);
const number = (x) => (x === null ? "Undefined" : x.toFixed(6));
const percent = (x) => (x === null ? "Undefined" : (x * 100).toFixed(6) + "%");
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  $("play").textContent = motion.matches
    ? current && sample === current.steps - 1
      ? "Restart sample trace"
      : "Next sample"
    : "Play sample trace";
}
function waveGeometry() {
  const width = Math.max(260, $("wave").getBoundingClientRect().width);
  return {
    width,
    height: 270,
    left: 38,
    span: width - 68,
    centre: 135,
    amplitude: 95,
  };
}
function tracePath(values) {
  const g = waveGeometry();
  return values
    .map(
      (v, i) =>
        `${i ? "L" : "M"}${(g.left + (i / (values.length - 1)) * g.span).toFixed(2)},${(g.centre - v * g.amplitude).toFixed(2)}`,
    )
    .join(" ");
}
function drawWave() {
  const series = [0, 1, 2].map((a) => wave(buffer, current, a));
  const r = current,
    g = waveGeometry();
  $("wave").setAttribute("viewBox", `0 0 ${g.width} ${g.height}`);
  let svg =
    '<title id="waveTitle">Saved output for the selected sampling case</title><desc id="waveDesc">' +
    armNames
      .map(
        (n, i) =>
          n +
          ": fitted frequency " +
          number(r.arms[i].fitted_frequency) +
          " Hz, relative error " +
          percent(r.arms[i].relative_frequency_error),
      )
      .join(". ") +
    ". Exact waveforms are available in the CSV download.</desc>";
  for (const val of [-1, 0, 1]) {
    const y = g.centre - val * g.amplitude;
    svg += `<line x1="${g.left}" x2="${g.left + g.span}" y1="${y}" y2="${y}" stroke="#aebfc7"/><text x="${g.left - 10}" y="${y + 5}" text-anchor="end" font-size="14">${val}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const x = g.left + (i / 4) * g.span;
    svg += `<text x="${x}" y="262" text-anchor="middle" font-size="14">${(((i / 4) * (r.steps - 1)) / 30).toFixed(2)} s</text>`;
  }
  for (const j of [2, 0, 1])
    svg += `<path d="${tracePath(series[j])}" fill="none" stroke="${colours[j]}" stroke-width="${j === arm ? 3 : 1.5}" ${j === 2 ? 'stroke-dasharray="4 5"' : ""}/>`;
  for (const i of seams(r, arm)) {
    const x = g.left + (i / (r.steps - 1)) * g.span;
    svg += `<line x1="${x}" x2="${x}" y1="28" y2="242" stroke="#995b00" stroke-dasharray="5 4" stroke-width="2"/>`;
  }
  svg +=
    '<line id="playhead" y1="25" y2="242" stroke="#142d42" stroke-width="1.5"/><circle id="sample-dot" r="5" fill="' +
    colours[arm] +
    '"/>';
  $("wave").innerHTML = svg;
  drawSample();
}
function drawSample() {
  if (!current || !buffer) return;
  sample = Math.min(sample, current.steps - 1);
  $("sample").value = sample;
  $("sample").setAttribute(
    "aria-valuetext",
    `Sample index ${sample}, ${(sample / 30).toFixed(6)} seconds`,
  );
  $("sample-value").textContent = `${sample + 1} / ${current.steps} samples`;
  const y = wave(buffer, current, arm)[sample];
  const g = waveGeometry(),
    x = g.left + (sample / (current.steps - 1)) * g.span;
  $("playhead").setAttribute("x1", x);
  $("playhead").setAttribute("x2", x);
  $("sample-dot").setAttribute("cx", x);
  $("sample-dot").setAttribute("cy", g.centre - y * g.amplitude);
  const p0 = position(current, 0, sample),
    p1 = position(current, 1, sample);
  $("position").textContent =
    `Sample ${sample}: released source index ${p0.toFixed(6)}; corrected source index ${p1.toFixed(6)}. Selected amplitude ${y.toFixed(6)}.`;
  const width = Math.max(260, $("clock").getBoundingClientRect().width),
    left = 14,
    span = width - 28;
  $("clock").setAttribute("viewBox", `0 0 ${width} 170`);
  $("clock").innerHTML =
    `<title id="clockTitle">Source-frame positions for output sample ${sample}</title><desc id="clockDesc">Released position ${p0.toFixed(6)}; corrected position ${p1.toFixed(6)}; source indices zero through ${current.n - 1}.</desc>
    <text x="14" y="22" font-size="14">RELEASED · ENDPOINT N</text><text x="14" y="91" font-size="14">CORRECTED · ENDPOINT N−1</text>
    <line x1="${left}" x2="${left + span}" y1="46" y2="46" stroke="#718a9a"/><line x1="${left}" x2="${left + span}" y1="115" y2="115" stroke="#718a9a"/>
    <circle cx="${left + (p0 / (current.n - 1)) * span}" cy="46" r="7" fill="${colours[0]}"/><circle cx="${left + (p1 / (current.n - 1)) * span}" cy="115" r="7" fill="${colours[1]}"/>
    <text x="14" y="157" font-size="14">0</text><text x="${left + span}" y="157" text-anchor="end" font-size="14">${current.n - 1} source frames</text>`;
  if (!timer) stop();
}
function drawSampleRows() {
  if (!ready() || !$("sample-table").open) return;
  const series = [0, 1, 2].map((a) => wave(buffer, current, a));
  $("sample-rows").innerHTML = series[0]
    .map(
      (_, i) =>
        `<tr><th scope="row">${i}</th><td>${i / 30}</td>${series.map((w) => `<td>${w[i]}</td>`).join("")}</tr>`,
    )
    .join("");
}
function render() {
  current = select(
    data,
    $("n").value,
    $("frequency").value,
    $("speed").value,
    $("phase").value,
    $("mode").value,
  );
  if (!current) throw Error("Saved case unavailable");
  const r = current,
    a = r.arms[arm];
  $("case-id").textContent = `CASE ${String(r.id + 1).padStart(3, "0")} / 576`;
  $("target").textContent = r.target.toFixed(3) + " Hz";
  $("observed").textContent =
    a.fitted_frequency === null
      ? "Undefined"
      : a.fitted_frequency.toFixed(6) + " Hz";
  $("error").textContent = percent(a.relative_frequency_error);
  $("eligibility").className =
    "notice" + (!a.eligible || a.fitted_frequency === null ? " warn" : "");
  $("eligibility").textContent =
    a.fitted_frequency === null
      ? "Exact Nyquist boundary: fitted frequency is undefined. This case is excluded from the primary result."
      : a.eligible
        ? "Supported clip: the requested samples fit without wrapping outside source support."
        : "Unsupported as a continuous clip: the source wraps to fill this request. Frequency error is descriptive; inspect the seams.";
  const fitBoundary =
    a.fitted_frequency !== null &&
    (Math.abs(a.fitted_frequency - Math.max(0.01, 0.8 * r.target)) < 1e-5 ||
      Math.abs(a.fitted_frequency - Math.min(14.999999, 1.2 * r.target)) <
        1e-5);
  if (fitBoundary) {
    $("eligibility").className = "notice warn";
    $("eligibility").textContent +=
      " Fit reached the registered search boundary; this is not an identified output frequency.";
  }
  $("case-context").textContent =
    `${r.n} source frames at 30 fps · ${r.frequency} Hz × ${r.speed} speed · ${r.steps} output samples · ${seams(r, arm).length} wrap seam(s) for this arm. ${arm === 2 ? "The analytic reference is a known-signal oracle." : "These are actual saved TensorFlow/TFP outputs."}`;
  for (const [i, b] of Array.from($("arms").children).entries())
    b.setAttribute("aria-pressed", String(i === arm));
  $("sample").max = r.steps - 1;
  $("case-rows").innerHTML = r.arms
    .map(
      (a, i) =>
        `<tr><th scope="row">${armNames[i]}</th><td>${number(a.fitted_frequency)}</td><td>${percent(a.relative_frequency_error)}</td><td>${a.eligible ? "Eligible" : "Not eligible"}</td><td>${a.fit_mse === null ? "Undefined" : a.fit_mse.toExponential(6)}</td></tr>`,
    )
    .join("");
  drawWave();
  drawSampleRows();
}
function aggregate() {
  let svg =
    '<title id="aggregateTitle">Primary mean relative frequency error by source length</title><desc id="aggregateDesc">';
  const groups = [150, 600].map((n) => {
    const rr = data.records.filter(
      (r) => r.n === n && r.mode === "short" && r.target < 15,
    );
    return {
      n,
      v: [0, 1].map(
        (j) =>
          (rr.reduce((s, r) => s + r.arms[j].relative_frequency_error, 0) /
            rr.length) *
          100,
      ),
    };
  });
  svg +=
    groups
      .map(
        (g) =>
          g.n +
          " frames: released " +
          g.v[0].toFixed(6) +
          " percent, correction " +
          g.v[1].toFixed(6) +
          " percent",
      )
      .join(". ") + "</desc>";
  const width = Math.max(260, $("aggregate").getBoundingClientRect().width),
    span = width - 24;
  $("aggregate").setAttribute("viewBox", `0 0 ${width} 280`);
  groups.forEach((g, i) => {
    const y = 24 + i * 140;
    svg += `<text x="12" y="${y}" font-size="14">${g.n} frames · mean relative error</text>`;
    g.v.forEach((v, j) => {
      const top = y + 25 + j * 46;
      svg += `<text x="12" y="${top}" font-size="14">${j ? "Correction" : "Released"}: ${v.toFixed(6)}%</text><rect x="12" y="${top + 8}" width="${(v / 0.75) * span}" height="12" fill="${colours[j]}"/>`;
    });
  });
  $("aggregate").innerHTML = svg;
  $("coverage").innerHTML = [0.5, 0.8, 1, 1.5, 2, 3]
    .map((s) => {
      const rr = data.records.filter((r) => r.mode === "full" && r.speed === s);
      const k = rr.filter((r) => r.arms[1].eligible).length;
      return `<span class="${k ? "" : "no"}">×${s}<br>${k}/${rr.length}</span>`;
    })
    .join("");
}
for (let i = 0; i < 3; i++) {
  const b = document.createElement("button");
  b.textContent = armNames[i];
  b.setAttribute("aria-pressed", String(i === 0));
  b.onclick = () => {
    if (!ready()) return;
    stop();
    arm = i;
    render();
  };
  $("arms").append(b);
}
for (const id of ["n", "frequency", "speed", "phase", "mode"])
  $(id).onchange = () => {
    if (!ready()) return;
    stop();
    sample = 0;
    render();
  };
$("sample").oninput = () => {
  if (!ready()) return;
  stop();
  sample = Number($("sample").value);
  drawSample();
};
$("play").onclick = () => {
  if (!ready()) return;
  if (timer) {
    stop();
    return;
  }
  if (motion.matches) {
    sample = sample === current.steps - 1 ? 0 : sample + 1;
    drawSample();
    return;
  }
  sample = 0;
  drawSample();
  $("play").textContent = "Pause sample trace";
  const start = performance.now();
  timer = setInterval(() => {
    sample = Math.min(
      current.steps - 1,
      Math.floor(((performance.now() - start) / 6000) * (current.steps - 1)),
    );
    drawSample();
    if (sample === current.steps - 1) stop();
  }, 50);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
new IntersectionObserver((entries) => {
  if (!entries[0].isIntersecting) stop();
}).observe($("wave"));
function preset(id) {
  if (!ready()) return;
  const r = data.records[id];
  for (const [key, field] of [
    ["n", "n"],
    ["frequency", "frequency"],
    ["speed", "speed"],
    ["phase", "phase_id"],
    ["mode", "mode"],
  ])
    $(key).value = r[field];
  arm = 1;
  sample = 0;
  stop();
  render();
  $("bench").focus();
  $("bench").scrollIntoView({ block: "start" });
}
$("miss").onclick = () => preset(200);
$("wrap").onclick = () => preset(33);
try {
  $("note").value = localStorage.getItem("sample-clock-note") || "";
} catch {
  $("saved").textContent =
    "Device storage unavailable. Download your note to keep it.";
}
$("note").oninput = () => {
  stop();
  try {
    localStorage.setItem("sample-clock-note", $("note").value);
    $("saved").textContent = "Saved on this device.";
  } catch {
    $("saved").textContent =
      "Could not save locally. Download your note to keep it.";
  }
};
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("json").onclick = () => {
  if (!ready()) return;
  stop();
  download(
    `sample-clock-case-${current.id + 1}-arm-${arm}-review.json`,
    JSON.stringify(
      {
        source_revision: data.source_revision,
        case: current,
        selected_arm: armNames[arm],
        scope:
          "Authored scalar-signal component diagnostic; no trained-model or clinical gain",
        note: $("note").value,
      },
      null,
      2,
    ),
    "application/json",
  );
};
$("csv").onclick = () => {
  if (!ready()) return;
  stop();
  download(
    `sample-clock-case-${current.id + 1}-waveforms.csv`,
    csv(buffer, current),
    "text/csv",
  );
};
async function load() {
  const epoch = ++loadEpoch;
  stop();
  data = buffer = current = null;
  $("json").disabled = true;
  $("csv").disabled = true;
  $("coverage").innerHTML = "";
  $("miss").disabled = true;
  $("wrap").disabled = true;
  $("aggregate").setAttribute("hidden", "");
  $("work").hidden = true;
  $("retry").hidden = true;
  $("status").hidden = false;
  $("status").textContent = "Loading and checking saved evidence…";
  try {
    const rs = await Promise.all(
      ["data.json", "waves.bin", "data-pin.json"].map((p) =>
        fetch(p, { cache: "no-store" }),
      ),
    );
    if (rs.some((r) => !r.ok)) throw Error("Evidence unavailable");
    const [raw, b, pin] = await Promise.all([
      rs[0].arrayBuffer(),
      rs[1].arrayBuffer(),
      rs[2].json(),
    ]);
    const hash = async (x) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", x)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
    if (
      (await hash(raw)) !== pin.data_sha256 ||
      (await hash(b)) !== pin.waves_sha256
    )
      throw Error("Evidence hash mismatch");
    if (epoch !== loadEpoch) return;
    const parsed = JSON.parse(new TextDecoder().decode(raw));
    data = parsed;
    buffer = b;
    $("work").hidden = false;
    $("aggregate").removeAttribute("hidden");
    render();
    aggregate();
    $("miss").disabled = false;
    $("wrap").disabled = false;
    $("json").disabled = false;
    $("csv").disabled = false;
    $("status").hidden = true;
    if (epoch > 1) $("n").focus({ preventScroll: true });
  } catch {
    if (epoch !== loadEpoch) return;
    data = buffer = current = null;
    $("work").hidden = true;
    $("aggregate").setAttribute("hidden", "");
    $("status").textContent =
      "Saved evidence could not be verified. Retry to open the bench.";
    $("retry").hidden = false;
  }
}
motion.addEventListener("change", stop);
$("note").addEventListener("focus", stop);
$("sample-table").addEventListener("toggle", () => {
  stop();
  drawSampleRows();
});
$("sample-table").addEventListener("focusin", stop);
let width = 0;
new ResizeObserver(() => {
  const next = $("wave").getBoundingClientRect().width;
  if (ready() && next && Math.abs(next - width) > 0.5) {
    width = next;
    drawWave();
    aggregate();
  }
}).observe($("bench"));
$("retry").onclick = load;
load();
