// All derived numbers (harmonics, RPN) come from here, never typed by hand.
const CSCalc = {
  rpn: r => r.S * r.O * r.D,

  // Harmonic number if fMHz is an integer multiple of the clock (within 0.01), else null.
  harmonic(fMHz, clockMHz) {
    const n = fMHz / clockMHz;
    return Math.abs(n - Math.round(n)) < 0.01 && Math.round(n) >= 1 ? Math.round(n) : null;
  }
};
if (typeof module !== 'undefined') module.exports = CSCalc;
