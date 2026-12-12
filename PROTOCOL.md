# Sample-clock augmentation study

Registered before evaluating any generated sequence. This is an independent component diagnostic related to SimPer, not a trained-model reproduction or clinical study.

## Source and question

SimPer arXiv2210.03115v2, all23pages read. Official source YyzHarry/SimPer at1f55d006596596adff2aa116cbd94351ee30741c. The selected native `arbitrary_speed_subsample` maps N input observations over interpolation endpoints [0,N], although their integer frame indices are [0,N−1]. We test whether physical output frequency follows requested speed. This is our question, not an author-promised numerical tolerance.

## Fixed census and arms

Cartesian product: source lengths150/600, fps30, frequencies0.5/1/2/3/4/5Hz, speeds0.5/0.8/1/1.5/2/3, phases0/pi/2/pi/3pi/2 (four: 0,pi/2,pi,3pi/2), and output lengths floor(N/3) or N. Total576cases. Inputs are authored scalar sinusoids represented as N×1×1×1 videos. All target frequencies remain at or below Nyquist; exact15Hz boundary retained and labelled.

1. Released native augmentation, unchanged function body, TF/TFP CPU; reset seed20261213 per case.
2. Endpoint correction: identical native body with only x_ref_max N changed to N−1. Same seed. No other sampling or interpolation changes.
3. Analytic reference: continuous known sinusoid evaluated at requested source timestamps for the inferred selected offset; a diagnostic oracle, not a deployable competitor.

The corrected arm has two reported views: all outputs, and a conservative eligibility flag. A requested chunk is eligible only if the full requested length fits the speed-trimmed source and its selected interpolation coordinates are in the source support. Ineligible cases are not silently removed. No tuning after outcomes.

## Endpoints and checks

Primary population is floor(N/3) output lengths, excluding exact Nyquist target because real sine phase there can be unidentifiable. Primary endpoint: relative absolute error of fitted output frequency versus requested f×speed; compare released and corrected paired errors. Report all cases, wins/ties/losses with tolerance1e−6 relative error, thresholdpass<=0.001 relative error, by source length and speed. This finite authored census is not a random population sample; no population-confidence interval claimed.

Fit each output to sin/cos/constant using a fixed 401-point frequency scan over [max(0.01,0.8target),min(14.999999,1.2target)], then60 golden-section refinements around the best scan point. Retain residuals and exact-boundary statuses. The analytic reference is a sanity check; high residual, frequency ambiguity and seams remain visible.

Secondary full-length view measures the coverage cost of refusing to wrap a too-short source. Frequency errors there are descriptive and may be invalidated by discontinuity. Also verify all native output samples independently with NumPy interpolation on the correct physical source grid, enumerate every allowable random crop offset, and check corrected support flags. No language, neural training, real wearable/video data, medical benefit, downstream accuracy or general SimPer improvement is established.

## Failure and reproducibility

Preserve the first source/runtime/dependency error. Dependencies must load before scoring; any required compatibility patch must be recorded before results. Source extraction uses only AST-selected native helpers and the unchanged augmentation function; no tutorial notebook or network is executed. Save raw output arrays, records, source hashes and environment. An independent checker reconstructs interpolation/crops without invoking TF, plus a fresh-run byte comparison before publication.
