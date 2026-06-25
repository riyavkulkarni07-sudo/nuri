# curation/draft_prompt.md — draft ONE sentence-lesson from ONE verified line

> This is the AI-draft step (pipeline step 2). It runs **only after** you've picked the clip,
> transcribed the line yourself, and run it through `kiwi_split.py`. Everything the draft returns is a
> **draft to verify by hand** — never final. `built_from[]` is the highest-stakes field: check every
> morpheme against the Kiwi output. A wrong word a learner can't catch is fatal.

## You provide (fill these in before drafting)

- **Korean line (verified by you):** `<<paste exact Hangul you transcribed from the official clip>>`
- **Romanization (Revised Romanization, like s1):** `<<e.g. oneul jeonyeoge ...>>`
- **English meaning:** `<<natural translation>>`
- **timestamp_s / end_s:** `<<line start / end seconds — you watched the clip>>`
- **difficulty:** `beginner | intermediate | advanced` (tag honestly)
- **Kiwi output:** `<<paste the morpheme+tag list from kiwi_split.py>>`
- **sentence id:** `s2` (or next)

## The draft must obey (from app_data_schema.json golden_rules + copyright_rules)

- **Romanization on EVERY Hangul string** — sentence, chunks, built_from parts, pattern formula,
  every example, every quiz prompt AND every quiz option. No exceptions.
- **chunks[]**: split the line into how a native reads it. Tapping a chunk peels it via `built_from[]`
  into stem + endings (each `ko`/`rom`/`meaning`). Atomic chunk (nothing to peel) → empty `built_from`
  + a short `note`. Max ~12 chunks/words taught. Link a chunk to its pattern with `pattern_id`.
- **patterns[]**: one reusable grammar point — `formula` + `formula_rom` + `meaning` + ONE
  `core_example` (`ko`/`rom`/`en`/`explanation`).
- **examples[]**: EXACTLY 5. Built **only** from vocab that appears in THIS line (no new words).
  AT LEAST 2 set `uses_pattern: true` (reuse the headline pattern). Every example has both a plain
  `en` and a separate `explanation` (how it's built / why it works). Include `vocab_from_sentence[]`.
- **quiz[]**: ~4 items, chunk/comprehension level, fully romanized, each with an `explanation` shown
  after answering so a wrong tap still teaches. `answer_index` is 0-based.
- **No core/context vocab tagging.** (Removed by product decision.)
- **Copyright:** this is one sampled line (not consecutive lines, ≤~15–20% of the clip, ≤24 quoted
  lines/video). Examples/quiz/explanations are original — they are NOT quotes from the video.
- **Output VALID JSON only** — no prose, no markdown fences — matching the shape below. Where you are
  unsure of a morpheme split or a romanization, mark it with `"_verify": "reason"` rather than guessing
  confidently, so it gets caught in review.

## Output shape (one sentence object — mirrors s1)

```json
{
  "id": "s2",
  "ko": "", "rom": "", "en": "", "explanation": "",
  "timestamp_s": 0, "end_s": 0,
  "difficulty": "beginner",
  "chunks": [
    {"id": "c1", "ko": "", "rom": "", "meaning": "",
     "built_from": [ {"ko": "", "rom": "", "meaning": ""} ],
     "pattern_id": "p_x"},
    {"id": "c2", "ko": "", "rom": "", "meaning": "", "built_from": [], "note": ""}
  ],
  "patterns": [
    {"id": "p_x", "formula": "", "formula_rom": "", "meaning": "",
     "core_example": {"ko": "", "rom": "", "en": "", "explanation": ""}}
  ],
  "examples": [
    {"ko": "", "rom": "", "en": "", "explanation": "", "uses_pattern": true,  "vocab_from_sentence": []},
    {"ko": "", "rom": "", "en": "", "explanation": "", "uses_pattern": true,  "vocab_from_sentence": []},
    {"ko": "", "rom": "", "en": "", "explanation": "", "uses_pattern": false, "vocab_from_sentence": []},
    {"ko": "", "rom": "", "en": "", "explanation": "", "uses_pattern": false, "vocab_from_sentence": []},
    {"ko": "", "rom": "", "en": "", "explanation": "", "uses_pattern": false, "vocab_from_sentence": []}
  ],
  "quiz": [
    {"id": "q1", "ko": "", "rom": "", "prompt": "", "options": ["", "", "", ""], "answer_index": 0, "explanation": ""}
  ]
}
```

## After the draft — your verification checklist (non-negotiable)

- [ ] Every `built_from[]` entry matches the Kiwi split.
- [ ] Every romanization correct (Revised Romanization).
- [ ] Examples: exactly 5, vocab only from this line, ≥2 `uses_pattern`, each has `explanation`.
- [ ] Quiz distractors plausible; `answer_index` correct; explanations correct.
- [ ] Difficulty tagged honestly.
- [ ] `timestamp_s` AND `end_s` set.
- [ ] No `"_verify"` flags left unresolved.