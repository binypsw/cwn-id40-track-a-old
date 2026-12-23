# DATA-CARD · hw-40a-jfk4by

Generated 2026-12-22T17:34:32.373Z by `hw/app/ai/data/prepare_data.py`.

| item | value |
|---|---|
| dataset | construction-site-safety, Roboflow Universe `roboflow-universe-projects`, version 28, YOLO format, CC BY 4.0 |
| train images | 2605 |
| validation images | 114 (used for checkpoint choice and `conf_threshold` only) |
| test split | **not used, not listed, not hashed** (rule: no test split in training, checkpoint or threshold selection) |
| images without any label | train 6 · valid 10 |
| sha256 overlap train/valid (identical files) | 0 |
| validation images with NO-Hardhat (true positives for F1) | **37** of 114 |

## Classes (from `data.yaml` of the downloaded dataset; the task classes are mapped by NAME)

| id | class | task key | boxes train | boxes valid | images w/ class train | images w/ class valid |
|---|---|---|---|---|---|---|
| 0 | Hardhat | - | 3145 | 79 | 1314 | 42 |
| 1 | Mask | - | 1651 | 21 | 1096 | 19 |
| 2 | NO-Hardhat | NH | 2317 | 69 | 1380 | 37 |
| 3 | NO-Mask | NM | 3097 | 74 | 1531 | 44 |
| 4 | NO-Safety Vest | NV | 3962 | 106 | 1864 | 56 |
| 5 | Person | P | 9532 | 166 | 2526 | 84 |
| 6 | Safety Cone | - | 3366 | 44 | 631 | 13 |
| 7 | Safety Vest | - | 3033 | 41 | 1319 | 28 |
| 8 | machinery | - | 5247 | 55 | 2101 | 26 |
| 9 | vehicle | - | 1545 | 42 | 744 | 16 |

Mapping used everywhere in the code: `NO-Hardhat`->NH, `NO-Mask`->NM, `NO-Safety Vest`->NV, `Person`->P (by class name, never by index).
