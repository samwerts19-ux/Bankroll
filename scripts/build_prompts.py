"""Build content/prompts.json from the prompt source files in scripts/.

Each source line is (id, text, answers) where answers are separated by ";"
and each answer's aliases by "|" (the first name is the canonical one).
Usage: python3 scripts/build_prompts.py
"""
import json, pathlib, re, sys, unicodedata
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import prompts_geo, prompts_us, prompts_misc, prompts_more
from topics import TOPIC_OF
import prompts_geo2, prompts_sports2, prompts_culture2, prompts_science2, prompts_money2, prompts_more2
import prompts_us3, prompts_sports3, prompts_culture3, prompts_music3, prompts_food3, prompts_science3, prompts_money3, prompts_words3, prompts_life3, prompts_more3
import prompts_geo4, prompts_culture4, prompts_more4

OUT = pathlib.Path(__file__).resolve().parent.parent / 'content' / 'prompts.json'

def norm(name):
    """Roughly what src/core/match.js normalize() compares on."""
    t = unicodedata.normalize('NFD', name)
    t = re.sub('[\u0300-\u036f]', '', t).lower().replace('&', ' and ').strip()
    t = re.sub(r'^the\s+', '', t)
    t = re.sub(r'\bst\.?\s', 'saint ', t)
    return re.sub('[^a-z0-9]', '', t)

def parse(answers):
    """Split an answer string. A name listed twice is merged into its first entry."""
    out, owner = [], {}
    for chunk in answers.split(';'):
        names = [n.strip() for n in chunk.split('|') if n.strip()]
        if not names:
            continue
        first = owner.get(norm(names[0]))
        entry = first if first is not None else {'a': names[0]}
        for n in names:
            key = norm(n)
            if owner.get(key, entry) is not entry:
                continue  # already a name for another answer
            owner[key] = entry
            if n != entry['a'] and n not in entry.get('alt', []):
                entry.setdefault('alt', []).append(n)
        if first is None:
            out.append(entry)
    return out

prompts = []
for mod in (prompts_geo, prompts_us, prompts_misc, prompts_more,
            prompts_geo2, prompts_sports2, prompts_culture2, prompts_science2, prompts_money2, prompts_more2,
            prompts_us3, prompts_sports3, prompts_culture3, prompts_music3, prompts_food3, prompts_science3,
            prompts_money3, prompts_words3, prompts_life3, prompts_more3,
            prompts_geo4, prompts_culture4, prompts_more4):
    for pid, text, answers in mod.PROMPTS:
        prompts.append({'id': pid, 'text': text, 'topic': TOPIC_OF.get(pid, 'Other'), 'answers': parse(answers)})

untagged = [p['id'] for p in prompts if p['topic'] == 'Other']
if untagged:
    print('note: no topic in scripts/topics.py for ' + ', '.join(untagged))
REMOVED = OUT.parent / 'removed.json'
known = {p['id'] for p in prompts}
for r in json.loads(REMOVED.read_text()).get('removed', []) if REMOVED.exists() else []:
    if r.get('id') not in known:
        print(f"warning: content/removed.json names {r.get('id')!r}, which is no longer in the library")

OUT.write_text(json.dumps({'prompts': prompts}, ensure_ascii=False, indent=1) + '\n')
print(f'{len(prompts)} prompts -> {OUT}')
