# curation/kiwi_split.py
# Offline morpheme splitter for built_from[] verification (Phase 6 curation).
# Kiwi is the CHECK, not the author — YOU decide the pedagogical grouping and write the meanings.
# It splits a line into morphemes + grammatical tags so you can confirm a chunk's built_from[] is real.
#
# Setup (once):  pip install kiwipiepy
# Run (Windows/PowerShell):
#   python curation/kiwi_split.py "오늘 저녁에 제가 운동하는 모습을 좀 담아보도록 하겠습니다."
#   python curation/kiwi_split.py        # then paste a line when prompted

import sys
from kiwipiepy import Kiwi

# Common tags you'll see, so you can read the output:
TAGS = {
    "NNG": "common noun",       "NNP": "proper noun",        "NNB": "bound noun",
    "NP":  "pronoun",           "NR":  "number",
    "VV":  "verb",              "VA":  "adjective",          "VX": "auxiliary verb",
    "VCP": "copula 이다",        "VCN": "negative copula",
    "MM":  "determiner",        "MAG": "adverb",             "MAJ": "conjunctive adverb",
    "JKS": "subject particle",  "JKO": "object particle",    "JKB": "adverbial particle",
    "JKG": "possessive 의",      "JX":  "aux particle 은/는/도", "JC": "connective particle",
    "EP":  "pre-final ending (e.g. -겠-)", "EF": "final ending", "EC": "connective ending",
    "ETM": "modifier ending (e.g. -는/-ㄴ)", "ETN": "nominalizing ending",
    "XSV": "verb-deriving suffix (하다)",  "XSA": "adj-deriving suffix",
    "SF":  "sentence-final punctuation",
}


def split(line: str) -> None:
    kiwi = Kiwi()
    print(f"\nLINE: {line}\n")
    print(f"{'FORM':<14}{'TAG':<6}MEANS")
    print("-" * 46)
    for t in kiwi.tokenize(line):
        print(f"{t.form:<14}{t.tag:<6}{TAGS.get(t.tag, '(look up this tag)')}")
    print("\nKiwi split the morphemes. YOU group them into chunks, write rom + meaning,")
    print("and verify every built_from[] entry against this before the lesson ships.\n")


if __name__ == "__main__":
    line = " ".join(sys.argv[1:]).strip() or input("Paste the Korean line: ").strip()
    if not line:
        sys.exit("No line given.")
    split(line)