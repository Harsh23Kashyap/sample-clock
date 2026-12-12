import { armNames, select, wave, position, seams, csv } from "./engine.mjs";
const $ = (id) => document.getElementById(id);
const colours = ["#a33f23", "#17613e", "#596479"];
let data,
  buffer,
  current,
  arm = 0,
  sample = 0,
  timer = null;
const number = (x) => (x === null ? "Undefined" : x.toFixed(6));
const percent = (x) => (x === null ? "Undefined" : (x * 100).toFixed(6) + "%");
function stop() {
  if (timer) clearInterval(timer);
  timer = null;
  $("play").textContent = "Play sample trace";
}
function sourceLength(r) {
  return r.speed > 1
    ? Math.floor(Math.fround(r.n) / Math.fround(r.speed))
    : r.n;
}
function tracePath(values, w = 900, h = 280) {
  return values
    .map(
      (v, i) =>
        (i ? "L" : "M") +
        (55 + (i / (values.length - 1)) * (w - 80)).toFixed(2) +
        "," +
        (h / 2 - v * (h / 2 - 45)).toFixed(2),
    )
    .join(" ");
}
function drawWave() {
  const series = [0, 1, 2].map((a) => wave(buffer, current, a));
  const r = current;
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
    const y = 140 - val * 95;
    svg += `<line x1="55" x2="875" y1="${y}" y2="${y}" stroke="#aebfc7"/><text x="40" y="${y + 5}" text-anchor="end" font-size="12">${val}</text>`;
  }
  for (let i = 0; i <= 4; i++) {
    const x = 55 + (i / 4) * 820;
    svg += `<text x="${x}" y="268" text-anchor="middle" font-size="12">${(((i / 4) * (r.steps - 1)) / 30).toFixed(2)} s</text>`;
  }
  for (const j of [2, 0, 1])
    svg += `<path d="${tracePath(series[j])}" fill="none" stroke="${colours[j]}" stroke-width="${j === arm ? 3 : 1.5}" ${j === 2 ? 'stroke-dasharray="4 5"' : ""}/>`;
  for (const i of seams(r, arm)) {
    const x = 55 + (i / (r.steps - 1)) * 820;
    svg += `<line x1="${x}" x2="${x}" y1="28" y2="242" stroke="#995b00" stroke-dasharray="5 4" stroke-width="2"/>`;
  }
  svg +=
    '<line id="playhead" x1="55" x2="55" y1="25" y2="242" stroke="#142d42" stroke-width="1.5"/><circle id="sample-dot" r="5" fill="' +
    colours[arm] +
    '"/>';
  $("wave").innerHTML = svg;
  drawSample();
}
function drawSample() {
  sample = Math.min(sample, current.steps - 1);
  $("sample").value = sample;
  $("sample-value").textContent = `${sample + 1} / ${current.steps} samples`;
  const y = wave(buffer, current, arm)[sample];
  const x = 55 + (sample / (current.steps - 1)) * 820;
  $("playhead").setAttribute("x1", x);
  $("playhead").setAttribute("x2", x);
  $("sample-dot").setAttribute("cx", x);
  $("sample-dot").setAttribute("cy", 140 - y * 95);
  const p0 = position(current, 0, sample),
    p1 = position(current, 1, sample);
  $("position").textContent =
    `Sample ${sample}: released source index ${p0.toFixed(6)}; corrected source index ${p1.toFixed(6)}. Selected amplitude ${y.toFixed(6)}.`;
  $("clock").innerHTML =
    `<title id="clockTitle">Source-frame positions for the selected output sample</title><desc id="clockDesc">Released position ${p0.toFixed(6)}; corrected position ${p1.toFixed(6)}; source indices zero through ${current.n - 1}.</desc><text x="10" y="25" font-size="12">RELEASED · ENDPOINT N</text><text x="10" y="90" font-size="12">CORRECTED · ENDPOINT N−1</text><line x1="20" x2="510" y1="47" y2="47" stroke="#718a9a"/><line x1="20" x2="510" y1="110" y2="110" stroke="#718a9a"/><circle cx="${20 + (p0 / (current.n - 1)) * 490}" cy="47" r="7" fill="${colours[0]}"/><circle cx="${20 + (p1 / (current.n - 1)) * 490}" cy="110" r="7" fill="${colours[1]}"/><text x="20" y="143" font-size="12">0</text><text x="510" y="143" text-anchor="end" font-size="12">${current.n - 1} source frames</text>`;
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
        `<tr><th>${armNames[i]}</th><td>${number(a.fitted_frequency)}</td><td>${percent(a.relative_frequency_error)}</td><td>${a.eligible ? "Eligible" : "Not eligible"}</td><td>${a.fit_mse === null ? "Undefined" : a.fit_mse.toExponential(6)}</td></tr>`,
    )
    .join("");
  drawWave();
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
  groups.forEach((g, i) => {
    const y = 30 + i * 90;
    svg += `<text x="0" y="${y}" font-size="13">${g.n} frames</text>`;
    g.v.forEach((v, j) => {
      svg += `<rect x="100" y="${y - 10 + j * 27}" width="${(v / 0.75) * 250}" height="17" fill="${colours[j]}"/><text x="${108 + (v / 0.75) * 250}" y="${y + 3 + j * 27}" font-size="12">${v.toFixed(4)}%</text>`;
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
    stop();
    arm = i;
    render();
  };
  $("arms").append(b);
}
for (const id of ["n", "frequency", "speed", "phase", "mode"])
  $(id).onchange = () => {
    stop();
    sample = 0;
    render();
  };
$("sample").oninput = () => {
  stop();
  sample = Number($("sample").value);
  drawSample();
};
$("play").onclick = () => {
  if (timer) {
    stop();
    return;
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    sample = Math.min(sample + 1, current.steps - 1);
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
$("json").onclick = () =>
  download(
    "sample-clock-review.json",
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
$("csv").onclick = () =>
  download("sample-clock-waveforms.csv", csv(buffer, current), "text/csv");
async function load() {
  stop();
  $("miss").disabled = true;
  $("wrap").disabled = true;
  $("aggregate").hidden = true;
  $("work").hidden = true;
  $("retry").hidden = true;
  $("status").hidden = false;
  $("status").textContent = "Loading and checking saved evidence…";
  try {
    const rs = await Promise.all(
      ["data.json", "waves.bin", "data-pin.json"].map((p) => fetch(p)),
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
    data = JSON.parse(new TextDecoder().decode(raw));
    buffer = b;
    render();
    aggregate();
    $("miss").disabled = false;
    $("wrap").disabled = false;
    $("aggregate").hidden = false;
    $("status").hidden = true;
    $("work").hidden = false;
  } catch {
    $("status").textContent =
      "Saved evidence could not be verified. Retry to open the bench.";
    $("retry").hidden = false;
  }
}
$("retry").onclick = load;
load();
