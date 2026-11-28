# Hand-written days

To set a specific day's puzzle, add `YYYY-MM-DD.json` here (local date):

```json
{
  "prompts": [
    { "id": "my-1", "text": "A Beatles studio album", "answers": [
      { "a": "Abbey Road" }, { "a": "Help!", "alt": ["Help"] }
    ] }
  ]
}
```

- `a` is the answer shown to players. `alt` holds other accepted spellings or names.
- The first letter banked comes from the name the player typed (a leading "The" is ignored).
- Give each day about 30 prompts. Most players get through 10–20 in two minutes.
- If a file exists for today, it replaces the automatic pick from `content/prompts.json`.

To edit the main library, change `scripts/prompts_*.py` and run `python3 scripts/build_prompts.py`, then `npm test`.
