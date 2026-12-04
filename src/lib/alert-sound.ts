/** Âm báo ngắn trong trang quản trị (không cần file âm thanh). */

const SOUND_KEY = "vd_alert_sound";
let ctx: AudioContext | null = null;

export function soundEnabled() {
  try {
    return localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean) {
  try {
    localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    /* trình duyệt chặn lưu trữ: bỏ qua */
  }
}

/** Trình duyệt chỉ cho phát âm thanh sau khi người dùng đã bấm vào trang: gọi hàm này một lần khi trang tải. */
export function unlockAudioOnFirstInteraction() {
  const unlock = () => {
    try {
      ctx ??= new AudioContext();
      void ctx.resume();
    } catch {
      /* không hỗ trợ Web Audio */
    }
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

export function playAlert() {
  if (!soundEnabled()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    // Hai nốt "ding-dong".
    [
      { f: 880, t: 0 },
      { f: 660, t: 0.18 },
    ].forEach(({ f, t }) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, now + t);
      gain.gain.exponentialRampToValueAtTime(0.25, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.35);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(now + t);
      osc.stop(now + t + 0.4);
    });
  } catch {
    /* bỏ qua */
  }
}
