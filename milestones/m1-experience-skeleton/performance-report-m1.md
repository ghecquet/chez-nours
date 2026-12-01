# M1 local performance profile (supplemental)

Date: 2026-11-03  
Candidate: `m1-fc018cdd024fa98` / SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`; synthetic media and content  
Disposition: useful local lab evidence; **does not close QAF-001**

## Profile and findings

Three cold-context runs used a 390 × 844 CSS-pixel viewport, device scale factor 3, 4× CPU slowdown, 9 Mbps down / 1.5 Mbps up, 85 ms RTT, and disabled cache. The server was loopback-only at `http://127.0.0.1:4396`. Chromium was `145.0.7632.6` and Node was `v26.12.1`.

| Metric | Run 1 | Run 2 | Run 3 | Range | M1 lab budget | Observation |
|---|---:|---:|---:|---:|---:|---|
| Discovery LCP | 376 ms | 312 ms | 300 ms | 300–376 ms | ≤ 2,500 ms | Below budget in this local profile |
| Discovery FCP | 376 ms | 312 ms | 300 ms | 300–376 ms | Informational | Stable across runs |
| Discovery TBT | 34 ms | 11 ms | 2 ms | 2–34 ms | ≤ 200 ms | Below budget in this local profile |
| Discovery CLS | 0 | 0 | 0 | 0 | ≤ 0.1 | Below budget in this local profile |
| Discovery navigation wall time | 1,066 ms | 1,021 ms | 1,011 ms | 1,011–1,066 ms | Informational | Local browser measurement |
| Availability + illustrative quote interaction | 444 ms | 442 ms | 390 ms | 390–444 ms | Informational | Quote appeared in each run |
| Booking-details interaction | 53 ms | 61 ms | 56 ms | 53–61 ms | Informational | Form appeared in each run |
| Transferred JavaScript | 115,249 B | 115,249 B | 115,249 B | 115,249 B | ≤ 170 KiB public entry; ≤ 250 KiB booking | 112.55 KiB, below both limits |

The numeric budgets come from `prd.md` (`QAF-001`): mobile field p75 LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; lab LCP ≤ 2.5 s, TBT ≤ 200 ms, CLS ≤ 0.1; compressed JavaScript ≤ 170 KiB for discovery and ≤ 250 KiB for the booking entry/step bundle.

## Limits and next evidence

These local numbers are supplemental only. The approved M1 matrix in `milestones/m0-feasibility/m1-test-matrix.md` requires Chrome `156.0.8078.x`; the browser used for these captures was version 145. The source revision/build hash was not recorded, so these measurements cannot be attributed to a frozen release candidate. The profile uses the synthetic walking skeleton and placeholder property media, not a release build or rights-cleared property photography. It cannot establish field p75 LCP/INP/CLS or real-device Safari/Android performance. This report therefore does not pass the formal QAF-001 gate.

Reproduce from `walking-skeleton/` while the local demo runs:

```sh
node scripts/m1-performance.mjs chromium http://127.0.0.1:4396 milestones/m1-experience-skeleton/performance-report-m1.json
```

Raw results: [`run 1`](performance-report-m1.json), [`run 2`](performance-report-m1-run2.json), [`run 3`](performance-report-m1-run3.json). Runner: [`m1-performance.mjs`](../../walking-skeleton/scripts/m1-performance.mjs).

## Supplemental Chrome 156 capture — developer run

On 2026-11-02 the Developer added one separate run using Google Chrome `156.0.8078.74` and Node `v22.14.0`; raw data is [`performance-report-chrome156-run1.json`](performance-report-chrome156-run1.json). It uses the same stated mobile lab profile and loopback synthetic skeleton. Values: discovery LCP/FCP 372 ms, TBT 47 ms, CLS 0; availability/quote interaction 595 ms; booking-details interaction 65 ms; transferred JavaScript 122,518 encoded bytes (119.65 KiB). These observations are under the applicable numeric lab thresholds for the measured states.

This is one **developer-owned supplemental lab capture**, not the full performance gate. It has no immutable source/build/asset identity, uses placeholder media and loopback, does not measure field p75 CWV, and does not cover every booking step or representative real-device behavior. QA independently ran the four browser E2E journeys with the installed Chrome 156 (`Q2` in `qa-assessment-m1.md`); that run validates those browser journeys, not these performance measurements. `QAF-001` remains open, as does the full `QAF-004` matrix.

## Latest candidate-bound Chrome 156 capture — 2026-11-02

The reservation-history, controlled reconciliation-recovery, owner keyboard-entry, and trilingual booking-details test updates were captured on candidate `m1-723b484902ca0a8e` (SHA-256 `723b484902ca0a8e7e4bf55bee91ea66b6b226ede6d81081419ed389239a0cb4`), Google Chrome `156.0.8078.74`, and pinned Node `v22.14.0`. Raw results are in [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json). Profile: cold 390 × 844 viewport, 4× CPU slowdown, 9 Mbps down / 1.5 Mbps up, 85 ms RTT, cache disabled.

Measured values: discovery LCP/FCP 364 ms, TBT 36 ms, CLS 0; availability/quote interaction 576 ms; booking-details interaction 58 ms; JavaScript transfer 127,525 encoded bytes (124.54 KiB). All measured values remain below their applicable lab ceilings. This remains one local lab capture, with placeholder media and no field p75 or full booking-step, physical-device, screen-reader, and browser matrix. `QAF-001` and `QAF-004` remain open.

## Current candidate recapture — 2026-11-02

After extending the owner browser test to verify active and naturally expired hold states, the candidate was regenerated as `m1-2da43f7638466ddf` (SHA-256 `2da43f7638466ddfb21921ad8bc6beb0caca01edb7c93d14856495c1f916d582`, 280 files). Raw data in `performance-report-chrome156-current.json` is now bound to this candidate. Chrome `156.0.8078.74` / Node `v22.14.0` measured discovery LCP/FCP 332 ms, TBT 11 ms, CLS 0; availability/quote interaction 542 ms; booking-details interaction 66 ms; JavaScript transfer 127,525 bytes (124.54 KiB).

Developer verification passed the combined suite **88/88** and Chrome browser suite **10/10**, including the updated owner dashboard checks. Independent QA rerun on this exact candidate is pending. This remains supplemental local evidence with placeholder media and no field p75, full booking-step, physical-device, screen-reader, and browser matrix; `QAF-001` and `QAF-004` remain open.

## Six-guest capacity candidate recapture — 2026-11-02

After the owner confirmed the occupancy limit and the form/server enforcement was added, the candidate became `m1-08f52f7974d730ba`. The owner-confirmed value was also recorded in `docs/high-fidelity-content-intake.md`, producing the current candidate `m1-1204e50ccae83048` (SHA-256 `1204e50ccae8304877a7b77adc0f4187b9b6efa51964d7bdeb6d0ae62d4c3d72`, 280 files). The application and test code are unchanged from independently QA-reviewed candidate `m1-08f52f7974d730ba`; the current content-intake wording now records the verified maximum.

The fresh current-candidate Chrome `156.0.8078.74` / Node `v22.14.0` capture reports discovery LCP/FCP 364 ms, TBT 34 ms, CLS 0; availability/quote interaction 596 ms; booking-details interaction 59 ms; JavaScript 129,031 encoded bytes (126.01 KiB). All measurements remain below the applicable lab ceilings. This is a local lab capture with placeholder property media; it does not close `QAF-001` because field p75 and every booking step/device are not covered. `QAF-004` remains open. Independent QA and Lead are verifying the new content-only manifest snapshot.

## Home capacity disclosure candidate recapture — 2026-11-02

The discovery screen now displays the owner-verified maximum of six guests, localized in FR/EN/ES, while guest count remains a booking-details field. The server supplies the same validated configuration used for quote/hold enforcement. Candidate `m1-766d35b955f7fbd3` (SHA-256 `766d35b955f7fbd3f25b4a974ec626d52189bb879749ee806214a7a787fc1b5b`, 280 files) binds the current local capture in [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json).

The saved Chrome `156.0.8078.74` / Node `v22.14.0` capture measured discovery LCP/FCP 372 ms, TBT 45 ms, CLS 0; availability/quote interaction 595 ms; booking-details interaction 76 ms; JavaScript 129,360 encoded bytes (126.33 KiB). All measured values remain below applicable lab ceilings. The raw JSON is bound to the same candidate. This remains local, synthetic-media evidence and does not close `QAF-001` (no field p75/every booking step) or `QAF-004` (manual browser/device/AT rows remain open). Independent QA and Lead review this candidate.

## Owner exception review candidate recapture — 2026-11-02

After adding the French-only owner review-and-close action for eligible unlinked unpaid Stripe expiry events, the current candidate is `m1-4c60edb994400f4d` (SHA-256 `4c60edb994400f4d723fe094951f4fda52a1daeb846281469175ba03a0e3dad4`, 281 files). The raw capture in [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json) was generated at 2026-11-02T15:04:30Z using Google Chrome `156.0.8078.74` and Node `v22.14.0`.

Measured values: discovery LCP/FCP 320 ms, TBT 12 ms, CLS 0; availability/quote interaction 535 ms; booking-details interaction 50 ms; JavaScript transfer 132,344 encoded bytes (129.24 KiB). These are below applicable lab ceilings for the measured states. The capture is local with synthetic media and covers discovery, availability/quote and opening booking details; it still omits subsequent booking/payment states, field p75, physical devices, screen readers and the full browser matrix. `QAF-001` and `QAF-004` remain open.

## Prior code-candidate recapture — m1-137e749efd0ca571 — 2026-11-02

The current test-only candidate was recaptured after QA and Lead independently verified its manifest. Raw results are in [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json), bound to candidate `m1-137e749efd0ca571` / SHA-256 `137e749efd0ca5716b3b359148e48b5ee3dfed94e1243b8d182baf055dcd36b2`. The run used Google Chrome `156.0.8078.74`, Node `v22.14.0`, the existing local preview at `http://127.0.0.1:4396`, and the stated 390 × 844, 4× CPU, 9/1.5 Mbps, 85 ms RTT, cache-disabled lab profile.

Measured values on that snapshot: discovery LCP/FCP 364 ms, TBT 38 ms, CLS 0; availability/quote interaction 579 ms; booking-details interaction 53 ms; JavaScript transfer 132,344 encoded bytes (129.24 KiB). It has been superseded by the exact current-candidate capture below.

## Current candidate recapture — m1-cfcf5d601414a096 — 2026-11-02

The current plan-only manifest snapshot was captured after its candidate hash stabilized. Raw results are in [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json), bound to candidate `m1-cfcf5d601414a096` / SHA-256 `cfcf5d601414a09614471bbf96a41fb7f5df7a5ad65d17ce85fff6e040b6aa23`. The run used Google Chrome `156.0.8078.74`, Node `v22.14.0`, the local preview at `http://127.0.0.1:4396`, and the established 390 × 844, 4× CPU, 9/1.5 Mbps, 85 ms RTT, cache-disabled lab profile.

Measured values: discovery LCP/FCP 320 ms, TBT 11 ms, CLS 0; availability/quote interaction 548 ms; booking-details interaction 56 ms; JavaScript transfer 132,344 encoded bytes (129.24 KiB). All measurements remain below applicable lab ceilings. This is one local lab capture using synthetic media; it does not establish field p75, complete booking/payment-step performance, physical-device behavior, screen-reader behavior, or the full browser/device matrix. `QAF-001` and `QAF-004` remain open.


## Payment-to-account continuity candidate recapture — 2026-11-02

Candidate `m1-70f2a7c8ce16880e` (SHA-256 `70f2a7c8ce16880ed2d7900c686c6d0dc89e343152d0596443ec67661d53f563`, 282 files) binds the latest raw Chrome capture at [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json). Chrome `156.0.8078.74` / Node `v22.14.0`, cold 390 × 844 CSS-pixel profile, 4× CPU slowdown, 9 Mbps down / 1.5 Mbps up, 85 ms RTT, cache disabled: discovery LCP/FCP 320 ms, TBT 7 ms, CLS 0; availability/quote interaction 542 ms; booking-details interaction 55 ms; transferred JavaScript 134,281 bytes (131.13 KiB). These measured states remain below the applicable lab ceilings. This was a local lab capture for candidate `m1-70f2a7c8ce16880e`; it was superseded after Lead/QA found and the developer fixed a payment/account atomicity edge case. Its raw artifact has since been rebound to the successor candidate below. It did not establish field p75 or subsequent payment states, physical devices, screen-reader behavior, or the full browser matrix.


## Successor candidate recapture after atomicity fix — 2026-11-02

Candidate `m1-fa5997595097b0d2` (SHA-256 `fa5997595097b0d24510e66453e07fdece1a28f68961326339be6ed87be35785`, 282 files) was the prior Slice 14 source hash in [`performance-report-chrome156-current.json`](performance-report-chrome156-current.json). Chrome `156.0.8078.74` / Node `v22.14.0` measured discovery LCP/FCP 320 ms, TBT 10 ms, CLS 0; availability/quote interaction 542 ms; booking-details interaction 54 ms; JavaScript 134,281 bytes (131.13 KiB). These measured states remain below the applicable lab ceilings. The artifact is superseded by the current workspace recapture below; all captures remain synthetic loopback evidence and do not establish field p75, later payment/account performance, physical devices, screen-reader behavior, or the full browser matrix. `QAF-001` and `QAF-004` remain open.

## Superseded workspace recapture — m1-87b899483e4a32ce — 2026-11-02

The superseded candidate was `m1-87b899483e4a32ce` (SHA-256 `87b899483e4a32cefbb3172e11c3a2e04b6f568337a0cac3ad8e5e699cef9caf`, 282 files). Its raw capture was subsequently rebound to later candidates. With the same cold 390 × 844 profile, Chrome `156.0.8078.74` and Node `v22.14.0` measured discovery LCP/FCP 324 ms, TBT 11 ms, CLS 0; availability/quote interaction 569 ms; booking-details interaction 50 ms; JavaScript transfer 134,281 bytes (131.13 KiB). This remains historical supplemental local loopback evidence and does not establish field p75, later payment-step performance, physical devices, screen-reader behavior, or the full browser matrix. `QAF-001` and `QAF-004` remain open.

## Exact current workspace recapture — m1-fc018cdd024fa98 — 2026-11-03

The raw current artifact is now bound to candidate `m1-fc018cdd024fa98` / SHA-256 `fc018cdd024fa98eee851e1d87ae393710a165677b4e719369175a3fe472f96d`, using Google Chrome `156.0.8078.80` and Node `v22.14.0` on the established cold 390 × 844 profile (4× CPU, 9/1.5 Mbps, 85 ms RTT, cache disabled). It reports discovery LCP/FCP **320 ms**, TBT **8 ms**, CLS **0**; availability/quote interaction **462 ms**; booking-details interaction **54 ms**; and JavaScript transfer **135,004 bytes** (131.84 KiB). These are exact-candidate local synthetic-media observations below the numeric lab ceilings for the measured states. They do not establish field p75, subsequent payment-step performance, physical-device behavior, screen-reader behavior, or the full QAF-004 matrix; QAF-001 and QAF-004 remain open.
