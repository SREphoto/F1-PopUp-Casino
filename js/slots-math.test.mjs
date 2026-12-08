// Headless return check. About a million paid spins, play money only.
import { simulate } from './slots-math.mjs';

const spins = Number(process.argv[2] || 1_000_000);
const t0 = Date.now();
const res = simulate(spins);
const secs = ((Date.now() - t0) / 1000).toFixed(1);
const rtp = res.rtp * 100;
console.log(JSON.stringify({ spins, rtp: Number(rtp.toFixed(2)), line: Number((res.lineRtp * 100).toFixed(2)), hit: Number((res.hit * 100).toFixed(2)), secs }, null, 2));
if (rtp < 94 || rtp > 98) {
  console.error(`RTP ${rtp.toFixed(2)}% is outside 94 to 98`);
  process.exit(1);
}
