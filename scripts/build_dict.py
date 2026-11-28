"""Build content/words.txt from the system hunspell en_US dictionary.

Expands prefix/suffix rules, keeps lowercase a-z words of 3-15 letters,
drops proper nouns (capitalised stems) and abbreviations.
Usage: python3 scripts/build_dict.py [dic] [aff]
"""
import re, sys, pathlib

DIC = sys.argv[1] if len(sys.argv) > 1 else '/usr/share/hunspell/en_US.dic'
AFF = sys.argv[2] if len(sys.argv) > 2 else '/usr/share/hunspell/en_US.aff'
OUT = pathlib.Path(__file__).resolve().parent.parent / 'content' / 'words.txt'

def parse_aff(path):
    rules = {}  # flag -> (kind, cross, [(strip, add, regex)])
    lines = open(path, encoding='utf-8', errors='ignore').read().splitlines()
    i = 0
    while i < len(lines):
        parts = lines[i].split()
        if len(parts) == 4 and parts[0] in ('SFX', 'PFX') and parts[3].isdigit():
            kind, flag, cross, n = parts[0], parts[1], parts[2] == 'Y', int(parts[3])
            entries = []
            for line in lines[i + 1:i + 1 + n]:
                p = line.split()
                strip = '' if p[2] == '0' else p[2]
                add = '' if p[3] == '0' else p[3].split('/')[0]
                cond = p[4] if len(p) > 4 else '.'
                pat = re.compile((cond + '$') if kind == 'SFX' else ('^' + cond))
                entries.append((strip, add, pat))
            rules[flag] = (kind, cross, entries)
            i += n + 1
        else:
            i += 1
    return rules

def apply(word, rule):
    kind, _, entries = rule
    out = []
    for strip, add, pat in entries:
        if not pat.search(word):
            continue
        if kind == 'SFX':
            if strip and not word.endswith(strip):
                continue
            out.append((word[:len(word) - len(strip)] if strip else word) + add)
        else:
            if strip and not word.startswith(strip):
                continue
            out.append(add + (word[len(strip):] if strip else word))
    return out

def main():
    rules = parse_aff(AFF)
    words = set()
    lines = open(DIC, encoding='utf-8', errors='ignore').read().splitlines()[1:]
    for line in lines:
        stem, _, flags = line.partition('/')
        stem = stem.strip()
        if not stem or not stem.islower():
            continue
        forms = {stem}
        sfx = [rules[f] for f in flags if f in rules and rules[f][0] == 'SFX']
        pfx = [rules[f] for f in flags if f in rules and rules[f][0] == 'PFX']
        for r in sfx:
            forms.update(apply(stem, r))
        for r in pfx:
            for w in apply(stem, r):
                forms.add(w)
                if r[1]:
                    for s in sfx:
                        if s[1]:
                            forms.update(apply(w, s))
        words.update(forms)
    # Words with no vowel (or y) are almost all abbreviations ("mph"); keep real ones.
    VOWELLESS_OK = {'hmm', 'shh', 'brr', 'tsk', 'psst', 'pfft', 'nth', 'cwm', 'crwth', 'zzz', 'hmmm', 'grr'}
    keep = sorted(
        w for w in words
        if re.fullmatch(r'[a-z]{3,15}', w) and (re.search(r'[aeiouy]', w) or w in VOWELLESS_OK)
    )
    OUT.write_text('\n'.join(keep) + '\n')
    print(f'{len(keep)} words -> {OUT}')

if __name__ == '__main__':
    main()
