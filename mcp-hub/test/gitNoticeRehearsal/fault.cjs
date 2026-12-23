// Loaded with --require in the rehearsal processes: makes only the Hub fail, when the file named in
// C2F_REHEARSAL_FAULT orders it. 'exit' ends it while it records something; 'freeze' stops it for good,
// at the next record or, when it has nothing to do, within milliseconds.
const fs = require('node:fs');
const path = require('node:path');

if (process.argv[1] && path.basename(process.argv[1]) === 'index.js') {
  const file = process.env.C2F_REHEARSAL_FAULT;
  const ordered = what => fs.existsSync(file) && fs.readFileSync(file, 'utf8') === what;
  fs.writeFileSync(`${file}.pid`, String(process.pid));

  const freezeIfOrdered = () => {
    if (!ordered('freeze')) return;
    fs.writeFileSync(`${file}.frozen`, '');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);
  };

  const rename = fs.renameSync;
  fs.renameSync = (...args) => {
    if (ordered('exit')) process.exit(7);
    freezeIfOrdered(); // a join that is quicker than the interval must not be answered
    rename(...args);
  };
  setInterval(freezeIfOrdered, 20).unref();
}
