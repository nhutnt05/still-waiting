// "Hear me": reads the kept sentences aloud with the browser's speechSynthesis, preferring a warm
// English voice if one exists. Hidden when the API isn't there (docs/04 §2.3.6).
import { Square, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";

const WARM = /samantha|aria|jenny|ava|allison|google us english|serena|karen|moira/i;

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  return voices.find((v) => WARM.test(v.name)) ?? voices.find((v) => v.lang === "en-US") ?? voices[0];
}

export function HearMeButton({ lines, name }: { lines: string[]; name: string }) {
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => () => {
    if (supported) window.speechSynthesis.cancel();
  }, [supported]);

  if (!supported || lines.length === 0) return null;

  function toggle() {
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(lines.join(" "));
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.rate = 0.95;
    u.pitch = 1.05;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className="inline-flex items-center gap-2 rounded-full border border-edge bg-card px-4 py-2 text-sm font-bold text-ink transition-colors hover:border-ink-soft"
    >
      {speaking ? <Square size={14} strokeWidth={2} aria-hidden /> : <Volume2 size={16} strokeWidth={1.75} aria-hidden />}
      {speaking ? "Stop" : `Hear ${name}`}
    </button>
  );
}
