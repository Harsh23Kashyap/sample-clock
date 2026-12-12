# Sample Clock

[Open the signal bench](https://harsh23kashyap.github.io/sample-clock/)

An independent sampling-component study related to **SimPer: Simple Self-Supervised Learning of Periodic Targets** (Yang et al., ICLR 2023).

The released interpolation helper places N frames over coordinates [0,N]. Matching the physical frame indices [0,N−1] changes one endpoint. In a registered census of authored scalar signals, this correction reduced mean relative frequency error from 0.419020% to 0.003787% on 280 short-clip cases below Nyquist. It had lower error in every paired primary case, but still missed the registered 0.1% tolerance in four cases. This is not evidence of better trained representations or downstream accuracy.

## Inspect the evidence

The application provides all 576 saved cases, actual waveforms for three arms, source-coordinate traces, wrap-seam markers, undefined Nyquist fits, support gates, finite playback, device-local review notes, and JSON/CSV exports. Wrapped outputs and fits at their search boundary carry explicit warnings. The analytic reference is a known-signal oracle, not a practical competing algorithm.

All data is hash-verified before the bench becomes available. The browser replays recorded results; it does not run TensorFlow or train a neural network.

## What ran

Source lengths 150/600 × six frequencies × six speeds × four phases × two requested lengths = 576 cases and 1,728 output sequences. The released native TensorFlow/TFP sampler body was AST-selected unchanged; the corrected arm changes only its interpolation upper endpoint. No patient data, wearable data, real video or model weights were used.

The primary population excludes eight short-clip cases at exact Nyquist. A conservative support gate accepts 432/576 cases overall and 144/288 full-length requests. See [FINDINGS.md](FINDINGS.md), [PROTOCOL.md](PROTOCOL.md), and [FIRST_FAILURE.json](FIRST_FAILURE.json). Initial serialization failures remain recorded; case records match across attempts. A clean fresh subprocess reproduced all three artifacts byte for byte and passed the independent checker.

## Validate locally

```sh
python -m pip install -r requirements.txt
python study/check.py
python study/check_site.py
python study/check_manifest.py
node study/check_engine.mjs
python -m http.server 4543 --directory website
```

`study/check.py` uses NumPy alone to reconstruct interpolation, crops, wraps and residuals; it does not invoke the released sampler. `study/check_site.py` checks the web projection against every saved waveform and the 19 scientific seals. `study/run.py` regenerates the study; run it in a fresh copy to preserve the recorded first artifacts. `study/build_site.py` regenerates the website data projection without rerunning the experiment.

## Source and license

Paper: https://arxiv.org/abs/2210.03115v2. Released code: https://github.com/YyzHarry/SimPer at `1f55d006596596adff2aa116cbd94351ee30741c`. The Responsible AI Source Code License is retained verbatim in LICENSE and the website; retain its restrictions and attribution when redistributing. The reading ledgers distinguish the full paper, selected source files and tutorial cell sources from actual executed work. Stored tutorial outputs are not our results.

The clean noise-free signal census and target-centred fit do not establish a change in any original paper result, a clinical capability or a general-purpose blind frequency estimator.
