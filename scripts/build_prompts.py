"""Build content/prompts.json from the prompt source files in scripts/.

Each source line is (id, text, answers) where answers are separated by ";"
and each answer's aliases by "|" (the first name is the canonical one).
Usage: python3 scripts/build_prompts.py
"""
import json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import prompts_geo, prompts_us, prompts_misc, prompts_more

OUT = pathlib.Path(__file__).resolve().parent.parent / 'content' / 'prompts.json'

def parse(answers):
    out = []
    for chunk in answers.split(';'):
        names = [n.strip() for n in chunk.split('|') if n.strip()]
        if not names:
            continue
        entry = {'a': names[0]}
        if len(names) > 1:
            entry['alt'] = names[1:]
        out.append(entry)
    return out

prompts = []
for mod in (prompts_geo, prompts_us, prompts_misc, prompts_more):
    for pid, text, answers in mod.PROMPTS:
        prompts.append({'id': pid, 'text': text, 'answers': parse(answers)})

OUT.write_text(json.dumps({'prompts': prompts}, ensure_ascii=False, indent=1) + '\n')
print(f'{len(prompts)} prompts -> {OUT}')
