// DRAFT face expressions per word. NOT verified PSL grammar: check with a deaf teacher.
const BROWS = (v) => ({ 'brow_up.L': v, 'brow_up.R': v });
const SQUINT = (v) => ({ 'squint.L': v, 'squint.R': v });
const WORDS = {
  happy: { mouth_smile: 1 }, hello: { mouth_smile: 0.8 }, friend: { mouth_smile: 0.7 },
  good: { mouth_smile: 0.6 }, thankyou: { mouth_smile: 0.7 }, yes: { mouth_smile: 0.3 },
  sad: { mouth_frown: 0.9, ...BROWS(0.3) }, sorry: { mouth_frown: 0.6, ...BROWS(0.4) },
  angry: { mouth_frown: 1, ...SQUINT(0.8) }, bad: { mouth_frown: 0.7, ...SQUINT(0.4) },
  no: { mouth_frown: 0.4 }, pain: { mouth_wide: 0.6, ...SQUINT(1) },
  scared: { mouth_open: 0.5, ...BROWS(1) }, cold: { mouth_wide: 0.6, ...SQUINT(0.5) },
  hot: { mouth_open: 0.4 }, tired: { 'blink.L': 0.35, 'blink.R': 0.35, mouth_open: 0.2 },
  please: { mouth_smile: 0.2, ...BROWS(0.5) }, help: BROWS(0.5), stop: SQUINT(0.4),
  what: SQUINT(0.6), where: SQUINT(0.6), how: SQUINT(0.6),
};
// Shown now and then after 30 seconds without a sign.
const IDLE = [{ mouth_smile: 0.8 }, BROWS(0.6), { mouth_smile: 0.5, ...SQUINT(0.3) }];

// Joe's face: automatic blinking plus named expressions (strength 0 to 1).
// Names: brow_up.L brow_up.R mouth_wide mouth_pucker mouth_smile mouth_frown
//        mouth_open blink.L blink.R squint.L squint.R
export function createFace(joe) {
  const meshes = [];
  joe.traverse((o) => { if (o.morphTargetDictionary) meshes.push(o); });

  const current = {};
  const target = {};
  let nextBlink = 3;
  let blinkTime = -1;
  let signing = false;
  let quiet = 0;      // seconds since the last sign
  let showing = 0;    // seconds left for an idle expression

  const apply = (name, value) => {
    for (const mesh of meshes) {
      const i = mesh.morphTargetDictionary[name];
      if (i !== undefined) mesh.morphTargetInfluences[i] = value;
    }
  };

  const set = (name, value) => { target[name] = value; };
  const reset = () => { for (const name in target) target[name] = 0; };
  const show = (shapes) => {
    reset();
    for (const name in shapes) set(name, shapes[name]);
  };

  return {
    set,
    reset,
    // Call when a word starts.
    sign(word) {
      signing = true;
      showing = 0;
      show(WORDS[word.toLowerCase().replace(/[^a-z]/g, '')] ?? {});
    },
    // Call when the last word has finished.
    done() {
      signing = false;
      quiet = 0;
      reset();
    },
    // Call every frame with the seconds since the last frame.
    update(delta) {
      if (!signing) {
        quiet += delta;
        if (showing > 0) {
          showing -= delta;
          if (showing <= 0) reset();
        }
        if (quiet >= 30) {
          show(IDLE[Math.floor(Math.random() * IDLE.length)]);
          showing = 2;
          quiet = 20; // next one in 10 seconds
        }
      }
      for (const name in target) {
        const now = current[name] ?? 0;
        current[name] = now + (target[name] - now) * Math.min(1, delta * 10);
        apply(name, current[name]);
      }
      nextBlink -= delta;
      if (nextBlink <= 0) { blinkTime = 0; nextBlink = 2 + Math.random() * 3; }
      if (blinkTime >= 0) {
        blinkTime += delta;
        const closed = Math.max(0, Math.sin(Math.PI * blinkTime / 0.18));
        if (blinkTime >= 0.18) blinkTime = -1;
        for (const name of ['blink.L', 'blink.R']) {
          apply(name, blinkTime < 0 ? current[name] ?? 0 : Math.max(closed, current[name] ?? 0));
        }
      }
    },
  };
}
