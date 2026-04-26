# SiteSentinel AI — Validation Report

*GeoSTL x TwelveLabs Hackathon 2026 — Track 4: Advanced Manufacturing / Construction Safety Monitoring*

---

## Table of Contents

1. [Validation Objective](#1-validation-objective)
2. [Test Dataset Description](#2-test-dataset-description)
3. [Ground Truth Labeling Approach](#3-ground-truth-labeling-approach)
4. [Evaluation Categories](#4-evaluation-categories)
5. [Metrics Definitions](#5-metrics-definitions)
6. [Per-Category Results](#6-per-category-results)
7. [Confusion Matrix](#7-confusion-matrix)
8. [Timestamp Accuracy](#8-timestamp-accuracy)
9. [False Positive Analysis](#9-false-positive-analysis)
10. [False Negative Analysis](#10-false-negative-analysis)
11. [Validation Limitations](#11-validation-limitations)
12. [Next Validation Steps](#12-next-validation-steps)

---

## 1. Validation Objective

The purpose of this validation is to measure the accuracy of the SiteSentinel AI detection pipeline against human-annotated ground truth for construction site safety violations.

The system is evaluated on three dimensions:

1. **Detection accuracy** — does the system identify the correct violation type at the correct moment?
2. **Severity ranking quality** — do high-severity findings rank above medium and low findings?
3. **Timestamp precision** — does the detected timestamp fall within an acceptable window of the actual violation?

This report documents the methodology, metric definitions, result tables, and analysis templates. Where a formal validation run against a labeled dataset has not yet been completed, values are marked as **TBD** and the method for populating them is described.

---

## 2. Test Dataset Description

A valid validation dataset for SiteSentinel AI must meet the following criteria:

| Requirement | Specification |
|---|---|
| Minimum clip count | 20 distinct construction site video clips (30+ recommended) |
| Minimum violation coverage | At least one example per supported violation category |
| Ground truth format | Per-event CSV: timestamp (seconds), violation type, severity, zone |
| Severity distribution | At least 5 high, 5 medium, 5 low ground truth events |
| Camera condition diversity | Mix of overhead, angled, indoor, outdoor, day, overcast |
| Video duration range | Clips from 30 seconds to 10 minutes in length |
| Negative examples | At least 5 clips with no violations (for false positive measurement) |

A minimum of 20–30 labeled ground-truth events is required to produce statistically meaningful precision, recall, and F1 estimates across the primary violation categories.

**Current status:** A formal labeled validation dataset has not been assembled at submission time. The tables in this report use TBD placeholders. Instructions for populating them are provided in Section 12.

---

## 3. Ground Truth Labeling Approach

Ground truth is annotated by a qualified safety reviewer (ideally OSHA 30-hour certified or equivalent) who watches each validation video independently and records:

| Field | Description |
|---|---|
| `timestamp_seconds` | The second at which the violation is clearly observable |
| `violation_type` | One of the supported `ViolationType` values from `types/index.ts` |
| `severity_expected` | High / medium / low per OSHA guidance |
| `zone` | Site zone if discernible from the camera angle |
| `notes` | Any relevant context (occlusion, camera distance, ambiguity) |

**Match criterion:** A system-generated finding is counted as a True Positive if:

1. The `violationType` matches the ground truth violation type (or is a recognized equivalent — e.g., "Missing hardhat" matches "Worker without head protection").
2. The detected `timestampSeconds` falls within ±10 seconds of the ground truth `timestamp_seconds`.

If either condition is not met, the detection is counted as a False Positive and the ground truth event is counted as a False Negative.

**Reviewers:** All ground truth annotations should be produced by at least one qualified reviewer. Inter-rater agreement (Cohen's kappa) should be computed if two reviewers annotate the same clips independently.

---

## 4. Evaluation Categories

The following categories are evaluated. They correspond directly to the `ViolationType` values implemented in the system.

| Category | OSHA Reference | Notes |
|---|---|---|
| Missing hardhat | 29 CFR 1926.100 | Primary PPE category; highest expected recall |
| Missing safety vest | 29 CFR 1926.201 | High-visibility vest; second primary PPE category |
| Missing eye protection | 29 CFR 1926.102 | Goggles, face shield; requires close-up camera |
| Missing gloves | 29 CFR 1926.28 | Requires clear hand visibility |
| Missing fall protection | 29 CFR 1926.502 | Harness, anchor; difficult to confirm visually |
| Working at height without protection | 29 CFR 1926.502 | Scene-level; assessed by elevation + absence of visible protection |
| Missing foot protection | 29 CFR 1926.28 | Boot type; requires clear foot visibility |
| Missing hearing protection | 29 CFR 1926.101 | Earmuffs / plugs; requires close-up camera |
| Missing respiratory protection | 29 CFR 1926.103 | Respirator; requires face-level camera |
| Equipment operation hazard | 29 CFR 1926.602 | Worker within machinery strike/crush zone |
| Excavation zone violation | 29 CFR 1926.651 | Worker in unprotected excavation zone |
| Restricted area access | 29 CFR 1926.200 | Entry through marked boundary |
| Electrical hazard | 29 CFR 1926.416 | Proximity to live electrical equipment |
| Scaffolding violation | 29 CFR 1926.451 | Improper use or missing fall protection on scaffold |
| Housekeeping hazard | 29 CFR 1926.25 | Blocked egress, trip hazards |
| Danger zone | 29 CFR 1926.200 | Entry into marked danger area |

---

## 5. Metrics Definitions

### Precision

The fraction of system-flagged moments that correspond to actual violations.

```
Precision = True Positives / (True Positives + False Positives)
```

A precision of 1.0 means every flagged moment is a real violation. A low precision means many false alarms.

### Recall

The fraction of actual violations that the system detected.

```
Recall = True Positives / (True Positives + False Negatives)
```

A recall of 1.0 means no actual violation was missed. A low recall means violations are being overlooked.

### F1 Score

The harmonic mean of precision and recall. Balances the two metrics into a single score.

```
F1 = 2 × (Precision × Recall) / (Precision + Recall)
```

### Timestamp Error

The absolute difference in seconds between the system-predicted violation timestamp and the ground truth timestamp.

```
Timestamp Error (seconds) = |predicted_timestamp_seconds − ground_truth_timestamp_seconds|
```

**Acceptable window:** ±10 seconds. Any detection within this window is counted as a timestamp-accurate True Positive.

**Mean Absolute Timestamp Error (MATE):** Average timestamp error across all True Positives.

### Severity Ranking Quality

Assessed by checking whether the system's severity assignment matches the ground truth severity label. Reported as:

```
Severity Match Rate = (Findings where severity matches ground truth) / (Total True Positives)
```

---

## 6. Per-Category Results

*Values are TBD pending a formal validation run against a labeled dataset. See Section 12 for how to populate this table.*

| Category | Ground Truth Events | Detected Events | True Positives | False Positives | False Negatives | Precision | Recall | F1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Missing hardhat | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing safety vest | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing eye protection | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing gloves | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing fall protection | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Working at height without protection | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing foot protection | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing hearing protection | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Missing respiratory protection | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Equipment operation hazard | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Excavation zone violation | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Restricted area access | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Electrical hazard | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Scaffolding violation | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Housekeeping hazard | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| Danger zone | TBD | TBD | TBD | TBD | TBD | TBD | TBD | TBD |
| **Overall** | **TBD** | **TBD** | **TBD** | **TBD** | **TBD** | **TBD** | **TBD** | **TBD** |

---

## 7. Confusion Matrix

A confusion matrix for the primary violation categories. Each cell shows the number of ground truth events from the row category that were detected as the column category (or as no violation).

*Values are TBD pending a formal validation run.*

| Actual \ Predicted | Missing Hard Hat | Missing Vest | Equipment Zone Risk | Restricted Area | No Violation |
|---|---:|---:|---:|---:|---:|
| Missing Hard Hat | TBD | TBD | TBD | TBD | TBD |
| Missing Vest | TBD | TBD | TBD | TBD | TBD |
| Equipment Zone Risk | TBD | TBD | TBD | TBD | TBD |
| Restricted Area | TBD | TBD | TBD | TBD | TBD |
| No Violation | TBD | TBD | TBD | TBD | TBD |

**Reading the matrix:** Diagonal cells are correct detections (True Positives). Off-diagonal cells in violation rows are misclassifications (a type of False Positive or False Negative depending on perspective). The rightmost column of violation rows shows missed detections (False Negatives). The bottom row shows false alarms on clips that had no ground truth violation.

---

## 8. Timestamp Accuracy

A detection is considered timestamp-accurate if the predicted `timestampSeconds` falls within ±10 seconds of the ground truth event timestamp.

| Metric | Value |
|---|---|
| Acceptable window | ±10 seconds |
| Mean Absolute Timestamp Error (MATE) | TBD seconds |
| Median Absolute Timestamp Error | TBD seconds |
| % of True Positives within ±5 seconds | TBD% |
| % of True Positives within ±10 seconds | TBD% |
| % of True Positives outside ±10 seconds | TBD% |

**Note on the clip window:** Each finding includes a `clipStart` and `clipEnd` field defining a window (typically 5–10 seconds) around the detected violation moment. A timestamp is counted as accurate if the ground truth event falls anywhere within the `[clipStart, clipEnd]` interval. This is a more permissive and operationally meaningful criterion than point-to-point timestamp distance, since safety officers navigate to the clip window rather than an exact frame.

---

## 9. False Positive Analysis

False positives are system-flagged findings that do not correspond to a real violation in the ground truth.

**Expected primary sources of false positives:**

| Source | Description |
|---|---|
| Distant or unclear PPE visibility | Worker PPE cannot be confirmed at distance; Marengo scores a query hit, Pegasus reports `unclear`, finding is preserved with reduced confidence |
| Camera angle occlusion | PPE may be present but not visible from the camera angle; leads to a false `missing` classification |
| Activity pattern similarity | Non-violation activities that are semantically similar to violation queries (e.g., a worker picking up a hardhat momentarily matches "worker without hard hat") |
| Normal zone traversal | A worker walking through a zone boundary on the way to an authorized area may trigger a restricted zone query hit |
| Unclear safety-critical bias | The Pegasus prompt intentionally preserves uncertain findings (0.40–0.60 confidence) as `Unclear` rather than discarding them, accepting some false positives to reduce false negatives |

**False positive rate target:** TBD (to be established after a labeled validation run). For safety tooling, a moderate false positive rate is acceptable; the cost of a reviewer dismissing a low-confidence finding is low relative to the cost of a missed real violation.

| False Positive Count | Rate (FP / Total Detections) |
|---|---|
| TBD | TBD |

---

## 10. False Negative Analysis

False negatives are ground truth violations that the system failed to detect.

**Expected primary sources of false negatives:**

| Source | Description |
|---|---|
| Low-contrast PPE | Safety vest and hardhat in colors or materials that reduce visual salience for Marengo embedding |
| Worker fully occluded | Worker is present in the scene but not visible to the camera at the moment of violation |
| Fall protection not visible | Harnesses and anchor connections are structurally difficult to confirm from camera angle; this category is expected to have the highest false negative rate |
| Very brief violation | Worker violates PPE requirement for only one to two seconds; Marengo embedding may not score the moment above threshold |
| Low-resolution or compressed video | Fine PPE detail lost in encoding artifacts |
| Novel violation patterns | A violation type that is represented in the system's query set but whose visual pattern in the footage differs substantially from the training distribution |

**False negative rate target:** TBD. The system's safety-critical bias (preserving uncertain findings as `Unclear`) is designed to keep recall high at the cost of some precision.

| False Negative Count | Rate (FN / Total Ground Truth Events) |
|---|---|
| TBD | TBD |

---

## 11. Validation Limitations

| Limitation | Description |
|---|---|
| No labeled dataset at submission | The validation tables contain TBD placeholders. The methodology is fully specified; population requires a ground truth annotation effort. |
| Single annotator | Ground truth labeled by a single reviewer introduces annotation bias. Inter-rater agreement (Cohen's kappa) should be measured using two independent reviewers on the same clips. |
| Construction site variability | Camera placement, lighting, worker density, and site type vary significantly across real-world sites. A validation set drawn from a single site may not generalize. |
| Model version dependency | Validation results are specific to Marengo 3.0 and Pegasus 1.2. Model updates on AWS Bedrock may change accuracy characteristics. |
| Threshold calibration | Category-specific Marengo thresholds (0.09–0.16) were set heuristically. Formal calibration against a validation set may improve recall for low-threshold categories. |
| Timestamp window definition | The ±10 second acceptable window was chosen operationally. A stricter window (e.g., ±5 seconds) would likely reduce True Positive counts, especially for gradual or extended violations. |

---

## 12. Next Validation Steps

The following steps are required to complete a formal validation:

1. **Assemble a labeled test set** of at least 20 construction site video clips with ground truth annotations in the format described in Section 3. A set of 30+ clips is recommended for reliable per-category estimates.

2. **Run the system** on each validation clip using live Bedrock inference (not mock mode). Record the full `SafetyFinding[]` output for each clip.

3. **Compare detections to ground truth** using the ±10-second window match criterion. Count TP, FP, FN per category.

4. **Enter counts into the `/validation` calculator** at `/validation` in the running application. The calculator computes precision, recall, and F1 automatically from TP/FP/FN input.

5. **Populate this report** with the computed values. Replace all TBD entries in Sections 6–10.

6. **Compute severity match rate** by comparing `severity` field values to ground truth severity labels for all True Positives.

7. **Export results** as CSV from the `/validation` page for documentation.

8. **Document failure modes** observed during the validation run. Update the false positive and false negative analysis sections with concrete examples.

9. **Iterate on thresholds** if recall for specific categories is below an acceptable threshold. Category-specific Marengo thresholds in `lib/marengo.ts` can be adjusted and re-evaluated.
