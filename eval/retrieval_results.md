# Retrieval results

55 questions in `eval/retrieval_golden.jsonl` (3 with no answer in LaneSure's data). Generation is off.

| Configuration | recall@1 | recall@5 | MRR | stale citations in top 5 | ms / query |
|---|---|---|---|---|---|
| 5 + evidence-graph hop (shipped) | 0.577 | 0.962 | 0.713 | 2 | 8065.8 |

## Shipped configuration by segment

| Segment | n | recall@1 | recall@5 | MRR |
|---|---|---|---|---|
| all | 52 | 0.577 | 0.962 | 0.713 |
| modality:image_table | 1 | 0.0 | 1.0 | 0.333 |
| modality:markdown | 3 | 0.333 | 0.667 | 0.444 |
| modality:scan | 2 | 0.0 | 1.0 | 0.333 |
| modality:spreadsheet | 3 | 0.333 | 0.667 | 0.444 |
| modality:text_pdf | 39 | 0.667 | 1.0 | 0.79 |
| modality:word | 4 | 0.5 | 1.0 | 0.646 |
| type:hinglish | 2 | 1.0 | 1.0 | 1.0 |
| type:identifier | 7 | 0.571 | 0.857 | 0.69 |
| type:lookup | 23 | 0.478 | 0.957 | 0.654 |
| type:multi-step | 9 | 0.333 | 1.0 | 0.541 |
| type:paraphrase | 11 | 0.909 | 1.0 | 0.939 |

## Misses in the shipped configuration

- R40: gold ['26_Labour_Rate_Card_2026.xlsx, sheet Rates_2026']; got ['01_Policy_Wording_Private_Car_v4.pdf, clause C3', '15_Policy_Wording_Private_Car_v5.pdf, clause C3', '16_Motor_Claims_Manual_2026.pdf, section 12.2']
- R45: gold ['bulletin_2026-06-22.md', 'bulletin_2026-06-29.md', 'bulletin_2026-06-15.md']; got ['16_Motor_Claims_Manual_2026.pdf, section 1.4', '16_Motor_Claims_Manual_2026.pdf, section 1.15', '02_Policy_Wording_Private_Car_v3.pdf, clause B7']

_Recall@5 counts the top 5 search results plus up to 3 chunks added by the evidence-graph hop in configuration 5, which is what the agent receives._
