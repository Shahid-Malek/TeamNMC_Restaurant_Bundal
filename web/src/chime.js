// The kitchen's alert sound. Browsers allow sound only after somebody has tapped the page.

const audio = new AudioContext();
let wanted = localStorage.getItem("rb_sound") !== "off";
const wake = () => audio.state === "running" || audio.resume();
document.addEventListener("click", wake);

/** Without this the tablet locks and nobody hears a new order. Works on https links and localhost. */
const stayAwake = () => navigator.wakeLock?.request("screen").catch(() => {});
document.addEventListener("click", stayAwake, { once: true });
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && stayAwake());

export const soundLabel = () => (!wanted ? "Sound is off" : audio.state === "running" ? "Sound is on" : "Turn on sound");

/** The sound button. The first tap allows sound, later ones switch it off and on. */
export function switchSound() {
  wanted = !wanted || audio.state !== "running";
  localStorage.setItem("rb_sound", wanted ? "on" : "off");
}

/** Two rising bells, loud enough for a kitchen. */
export function chime() {
  if (!wanted || audio.state !== "running") return;
  [784, 1175].forEach((pitch, n) => {
    const start = audio.currentTime + n * 0.22;
    const tone = new OscillatorNode(audio, { type: "triangle", frequency: pitch });
    const volume = new GainNode(audio, { gain: 0 });
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.7, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 1);
  });
}
