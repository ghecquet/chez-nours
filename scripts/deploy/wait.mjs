import { smoke } from './smoke.mjs';

const sha = process.argv[2];
if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid release SHA');
let failure;
for (let attempt = 0; attempt < 50; attempt++) {
  try {
    await smoke('https://staging.chez-nours.com', sha);
    await smoke('https://chez-nours.com', sha);
    console.log(`Verified staging and production: ${sha}`);
    process.exit(0);
  } catch (error) {
    failure = error;
    console.log(`Waiting for release ${sha} (${attempt + 1}/50)`);
    await new Promise(resolve => setTimeout(resolve, 10_000));
  }
}
throw failure;
