// The normal curve, for the statistics finance rules. Plain JavaScript maths,
// like every rule, so it runs in the browser too.
//
// This is W. J. Cody's ANORM, from his SPECFUN package (ACM Transactions on
// Mathematical Software 19, 1993, Algorithm 715), which rests on his rational
// Chebyshev approximations to the error function (Mathematics of Computation
// 23, 1969). It is within about 1e-15 of the true share everywhere, and in the
// lower tail within about 1e-13 of the share itself, so the share below six
// standard deviations is right to about fourteen significant figures. Hart's
// method as West gives it (Wilmott, 2005) is as close in absolute terms, but
// in the tail its error reaches about a billionth of the share around six
// standard deviations, a move the Course teaches. The coefficients are Cody's,
// written as the shortest decimals that give the same doubles.

/** Coefficients for within 0.66291 of the middle. */
const middle = {
  top: [
    2.2352520354606837, 161.02823106855587, 1067.6894854603709,
    18154.98125334356, 0.06568233791820745,
  ],
  bottom: [
    47.202581904688245, 976.0985517377767, 10260.932208618979,
    45507.78933502673,
  ],
};

/** Coefficients for 0.66291 to √32 from the middle. */
const near = {
  top: [
    0.39894151208813466, 8.883149794388377, 93.50665613217785,
    597.2702763948002, 2494.5375852903726, 6848.190450536283, 11602.65143764735,
    9842.714838383978, 1.0765576773720192e-8,
  ],
  bottom: [
    22.266688044328117, 235.387901782625, 1519.3775994075547, 6485.558298266761,
    18615.571640885097, 34900.95272114598, 38912.00328609327,
    19685.429676859992,
  ],
};

/** Coefficients for beyond √32 from the middle. */
const far = {
  top: [
    0.215898534057957, 0.12740116116024736, 0.022235277870649807,
    0.0014216191932278934, 2.9112874951168793e-5, 0.023073441764940174,
  ],
  bottom: [
    1.284260096144911, 0.4682382124808651, 0.06598813786892856,
    0.0037823963320275824, 7.297515550839662e-5,
  ],
};

/** 1 / √(2π), the height of the curve at its middle. */
const peak = 0.3989422804014327;

/**
 * The share of a standard normal curve that lies below z: the chance that a
 * figure lands less than z standard deviations above its mean. Below zero it
 * is the lower tail; above zero, one less the tail beyond z.
 */
export function normalShareBelow(z: number): number {
  const distance = Math.abs(z);
  if (distance <= 0.66291) {
    // Near the middle the share is a half plus an odd series in z.
    const square = distance > 1.11e-16 ? z * z : 0;
    let top = middle.top[4] * square;
    let bottom = square;
    for (let i = 0; i < 3; i++) {
      top = (top + middle.top[i]) * square;
      bottom = (bottom + middle.bottom[i]) * square;
    }
    return 0.5 + (z * (top + middle.top[3])) / (bottom + middle.bottom[3]);
  }

  // Further out, the tail beyond the distance is e^(−z²/2) times a ratio
  // Cody fits in two pieces, one either side of √32.
  let ratio: number;
  if (distance <= 5.656854248) {
    let top = near.top[8] * distance;
    let bottom = distance;
    for (let i = 0; i < 7; i++) {
      top = (top + near.top[i]) * distance;
      bottom = (bottom + near.bottom[i]) * distance;
    }
    ratio = (top + near.top[7]) / (bottom + near.bottom[7]);
  } else {
    const inverseSquare = 1 / (distance * distance);
    let top = far.top[5] * inverseSquare;
    let bottom = inverseSquare;
    for (let i = 0; i < 4; i++) {
      top = (top + far.top[i]) * inverseSquare;
      bottom = (bottom + far.bottom[i]) * inverseSquare;
    }
    ratio =
      (peak - (inverseSquare * (top + far.top[4])) / (bottom + far.bottom[4])) /
      distance;
  }
  // The height e^(−z²/2), with z² split into a part held exactly and a small
  // rest, so that rounding z² does not cost accuracy far out in the tail.
  const held = Math.trunc(distance * 16) / 16;
  const rest = (distance - held) * (distance + held);
  const tail = Math.exp((-held * held) / 2) * Math.exp(-rest / 2) * ratio;
  return z > 0 ? 1 - tail : tail;
}
