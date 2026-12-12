# A sample-clock check for SimPer's speed augmentation

The selected released interpolation helper places N frames on the closed interval [0,N]. Interpreting the original frame indices as [0,N−1] means that, away from clipping and wrap boundaries, a requested speed s samples the input at effective speed s×(N−1)/N. Changing only the upper endpoint to N−1 removes that coordinate discrepancy.

This is an independent component diagnostic related to **SimPer: Simple Self-Supervised Learning of Periodic Targets** (Yang et al., ICLR 2023). It does not reproduce the paper's trained representations or establish improved downstream performance.

## What ran

576 authored scalar-sinusoid cases: two source lengths, six frequencies, six speed factors, four phases, and two requested clip lengths. Each was passed through the unchanged released TensorFlow/TFP augmentation, a single-endpoint correction, and an analytic reference. No patient, wearable, real video, neural network, model weights or training was used.

The primary population contains 280 short-clip cases below the exact Nyquist boundary. The excluded 8 short-clip boundary cases remain recorded with undefined frequency fits; they are not labelled successes. The full-length cases remain in a secondary view because wrapping can create seams and invalidate a single-frequency interpretation.

| Primary result | Released helper | Endpoint correction | Analytic reference |
|---|---:|---:|---:|
| Mean relative frequency error | 0.419020% | 0.003787% | approximately 0 |
| Cases at or below 0.1% relative error | 0/280 | 276/280 | 280/280 |

The corrected arm has lower error in all 280 paired primary cases, using the registered 1e−6 relative-error tie tolerance. This is a finite authored census, not a sample of real deployment data; no population confidence interval or general SimPer performance gain is claimed.

By source length, released mean error was 0.670714% at 150 frames and 0.167325% at 600 frames; corrected error was 0.007237% and 0.000338%, respectively. Four corrected threshold misses all occurred at 150 frames,4 Hz,speed 0.8 across the four phases: relative errors 0.1123–0.1314%. The correction therefore does not make interpolation frequency-exact.

## Coverage and application

432/576 cases pass the conservative support/length gate. All 288 short-clip cases are eligible, including the 8 unfit Nyquist cases; only 144/288 full-length cases are eligible. Refusing to wrap a source that is too short sacrifices coverage. Both raw wrapped outputs and eligibility flags are retained. The analytic reference is an oracle, not a practical competing algorithm.

The planned review application lets a reader inspect the sample coordinates and actual saved waveforms, compare requested versus fitted frequency, see wrap seams and unsupported requests, and export a sampling-contract case. Its value is debugging augmentation timing, not diagnosing a person.

## Evidence and execution history

Protocol `65e9bd6`, runner `b6bb799` and independent checker `bad1764` preceded scoring. All four released Python source files, README, tutorial README, full RAIL license and 31 notebook cell sources were read; the notebook's stored outputs were not our runs. The paper was read through all 23 pages and its appendices; the authors already discuss frequency priors for multiple periodic processes, which we do not claim as our idea.

The first execution processed all 576 cases and saved case records, then failed to serialize a NumPy integer in the summary. The second execution saved all primary artifacts but hit the same issue in its final stdout print. Both logs are retained. Case records are byte-identical across those attempts. Only serialization was changed; no input, fit, threshold or scoring logic changed. FIRST_FAILURE.json records this sequence. A clean fresh subprocess exited successfully, reproduced all three primary artifacts byte for byte, and passed the independent checker; see FRESH_REPRODUCTION.json.

The independent checker reconstructs all 1,728 sequences with explicit NumPy linear interpolation, selected crop offsets and wrap indices without importing TensorFlow or the native sampler. It checks support flags, Nyquist exclusions, fit residuals, error arithmetic and primary summaries. Fit estimates use a predeclared local scan around the known authored target and are not a general blind-frequency estimator.

## Limits

This is one helper at one pinned source revision, with simple noise-free scalar signals. The endpoint correction may matter differently after encoding, training, noise, complex periodic signals or real video transforms. No such experiment ran here. The original authors did not promise the numerical tolerance introduced by this study. We do not infer an effect on any table in the paper, claim a general bug throughout its experiments, or equate a sampler correction with a better representation-learning method.

Source: https://github.com/YyzHarry/SimPer at `1f55d006596596adff2aa116cbd94351ee30741c`. Paper: https://arxiv.org/abs/2210.03115v2. The Responsible AI Source Code License is retained verbatim; necessary scientific/license terminology is preserved.
