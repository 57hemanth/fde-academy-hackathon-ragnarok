# Retrieval results

55 questions in `eval/retrieval_golden.jsonl` (3 with no answer in LaneSure's data). Generation is off.

| Configuration | recall@1 | recall@5 | MRR | stale citations in top 5 | ms / query |
|---|---|---|---|---|---|
| 1 BM25 only, no filters | 0.5 | 0.865 | 0.657 | 35 | 0.4 |
| 2 + dense embeddings (RRF) | 0.538 | 0.923 | 0.694 | 28 | 2802.5 |
| 3 + in-force / version filters | 0.538 | 0.962 | 0.714 | 2 | 1.0 |
| 4 + authority prior | 0.538 | 0.962 | 0.706 | 2 | 0.6 |
| 5 + evidence-graph hop (shipped) | 0.538 | 0.981 | 0.708 | 2 | 0.5 |

## Shipped configuration by segment

| Segment | n | recall@1 | recall@5 | MRR |
|---|---|---|---|---|
| all | 52 | 0.538 | 0.981 | 0.708 |
| modality:image_table | 1 | 0.0 | 1.0 | 0.5 |
| modality:markdown | 3 | 0.333 | 0.667 | 0.444 |
| modality:scan | 2 | 0.5 | 1.0 | 0.75 |
| modality:spreadsheet | 3 | 0.333 | 1.0 | 0.483 |
| modality:text_pdf | 39 | 0.615 | 1.0 | 0.764 |
| modality:word | 4 | 0.25 | 1.0 | 0.562 |
| type:hinglish | 2 | 1.0 | 1.0 | 1.0 |
| type:identifier | 7 | 0.429 | 0.857 | 0.576 |
| type:lookup | 23 | 0.391 | 1.0 | 0.626 |
| type:multi-step | 9 | 0.444 | 1.0 | 0.656 |
| type:paraphrase | 11 | 0.909 | 1.0 | 0.955 |

## Misses in the shipped configuration

- R45: gold ['bulletin_2026-06-22.md', 'bulletin_2026-06-29.md', 'bulletin_2026-06-15.md']; got ['16_Motor_Claims_Manual_2026.pdf, section 12.1', '07_Network_Garages_as_of_2026-11-01.xlsx, sheet Network, rows 122-122', '16_Motor_Claims_Manual_2026.pdf, section 1.4']

_Recall@5 counts the top 5 search results plus up to 3 chunks added by the evidence-graph hop in configuration 5, which is what the agent receives._
