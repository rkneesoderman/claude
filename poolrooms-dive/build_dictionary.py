"""Build dictionary.txt: the word list behind Poolrooms Dive's word-puzzle prompts.

Words come from wordfreq's most common English words, kept only if they (or their stem)
are lower-case dictionary words in the Webster's 2nd list, and not on better_profanity's list.
Words are written most-used first, so the page can rank rarity from real usage.

Run with: python build_patterns.py   (needs: pip install wordfreq english-words better_profanity)
"""
import json, os, re
from wordfreq import top_n_list
from english_words import get_english_words_set
import better_profanity

dic = {w for w in get_english_words_set(['web2'], lower=False) if w.islower()}
bad_path = os.path.join(os.path.dirname(better_profanity.__file__), 'profanity_wordlist.txt')
bad = {l.strip().lower() for l in open(bad_path) if l.strip()}
# extra stems the list misses (e.g. its 'whore' doesn't catch 'whorish'): blocked anywhere in a word...
bad_any = ['whor', 'slut', 'nigg', 'fagg', 'retard', 'tranny', 'twat', 'cunt', 'dildo', 'porn', 'molest', 'incest', 'pedophil',
           'paedophil', 'bitch', 'bastard', 'shit', 'fuck', 'orgasm', 'nazi', 'genocid', 'suicid', 'negro']
# ...and stems that hide inside innocent words (scrap, parse, skill, grape), blocked only at the start
bad_start = ['hell', 'damn', 'piss', 'crap', 'arse', 'boob', 'tits', 'penis', 'vagin', 'sperm', 'semen', 'erotic', 'sex',
             'kill', 'murder', 'rape', 'rapist', 'lynch', 'spaz', 'gay', 'homo', 'queer', 'savage', 'gyp', 'slave', 'drug']
# everyday words that better_profanity lists but are fine as game answers
fine = set('''god gods organ organs organic organism organize pot pots potato potter weed weeds stroke strokes strip strips stripe
stripes striped stripped screw screws screwed screwdriver hemp opium vodka rum fat fats fatty fatter drunk drunken naked ugly
stupid stupidity stupidly stupidest dummy jerk jerks pawn pawns knob knobs slope slopes thrust erect erected snatch snatched
paddy muffin muffins tramp trampled trampoline massage massages heroin cumin spices spiced lens lenses spaces seaman pollock
hives peeps peeled prudent prudence potent potion moron morons steamy trashy sleazy kinky woody willy womb urine vomit vomiting
uterus nude nudes potty poop pooping shaggy duchess revue sissy prickly herpes rumor rumors rumble pubic puberty testers tester
snuff bondage thug thugs dong wang hump lust virgin virgins virginity naked crotch gaines heller nipple nipples breasts'''.split())
safe = {'assess', 'arsenal', 'arsenic', 'facial', 'oral', 'orally', 'spikes', 'fates', 'enlargement', 'fingering', 'drugstore', 'heller', 'hello', 'hellebore', 'homogeneous', 'homonym', 'homophone', 'homestead', 'sextant', 'sextet', 'sexton'}

def stems(w):
    yield w
    for suf, rep in [('ies', 'y'), ('es', ''), ('s', ''), ('ied', 'y'), ('ed', ''), ('ed', 'e'), ('ing', ''), ('ing', 'e'),
                     ('er', ''), ('er', 'e'), ('est', ''), ('ly', ''), ('ily', 'y'), ('ness', ''), ('iness', 'y')]:
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            b = w[:-len(suf)] + rep
            yield b
            if len(b) > 3 and b[-1] == b[-2]:
                yield b[:-1]          # running -> run

def ok(w):
    if not re.fullmatch(r'[a-z]{3,}', w): return False
    if w in safe: return any(x in dic for x in stems(w))
    if w not in fine and (w in bad or (w.endswith('s') and w[:-1] in bad) or (w.endswith('es') and w[:-2] in bad)): return False
    if any(b in w for b in bad_any) or any(w.startswith(b) for b in bad_start): return False
    return any(s in dic for s in stems(w))

words = [w for w in top_n_list('en', 120000) if ok(w)]
print(len(words), 'usable words')

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dictionary.txt')
with open(out, 'w') as f:
    f.write('\n'.join(words) + '\n')
print(os.path.getsize(out) // 1024, 'KB written to dictionary.txt')
