// Ratchet counter (#642): spacing values off the 4px scale in the stylesheets
// named on stdin, one path per line. Reads padding, margin and gap
// declarations, comments stripped, and counts each px value above 2px that
// is not a multiple of 4. 0 to 2px are hairlines and nudges, not spacing.
const fs = require("node:fs");

const files = fs
  .readFileSync(0, "utf8")
  .split("\n")
  .map((file) => file.replace(/\r$/, ""))
  .filter(Boolean);

let count = 0;
for (const file of files) {
  const css = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, " ");
  for (const m of css.matchAll(/(?:^|[;{\s])(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:\s*([^;}]+)/g)) {
    for (const px of m[1].matchAll(/(-?\d*\.?\d+)px/g)) {
      const n = Math.abs(Number(px[1]));
      if (n > 2 && n % 4 !== 0) count += 1;
    }
  }
}

process.stdout.write(`${count}\n`);
