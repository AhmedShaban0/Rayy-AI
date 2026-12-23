# Threshold sweep (model=ensemble_past, grouped OOF folds, n=50759)

| threshold | precision | recall | F1 | base_rate | hits | misses | false_alarms |
|---|---|---|---|---|---|---|---|
| -0.08 | 0.776 | 0.595 | 0.673 | 0.141 | 4264 | 2904 | 1232 |
| -0.1 | 0.778 | 0.557 | 0.649 | 0.111 | 3134 | 2496 | 894 |
| -0.12 | 0.774 | 0.525 | 0.625 | 0.087 | 2317 | 2100 | 675 |

-0.10 kept as the operating threshold: middle of the sweep, fixed before evaluation in the hub spec.
