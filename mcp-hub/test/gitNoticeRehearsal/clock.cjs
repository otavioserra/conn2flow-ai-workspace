// Loaded with --require in the rehearsal processes: moves Date.now by the milliseconds written in a file, so
// that presence expires without waiting. Nothing else of the Hub is replaced.
const fs = require('node:fs');

const real = Date.now;
Date.now = () => real() + Number(fs.readFileSync(process.env.C2F_REHEARSAL_CLOCK, 'utf8'));
