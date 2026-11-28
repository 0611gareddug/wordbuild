"""hunspell-dict-ko(index.dic)에서 두 글자 단어만 뽑아 src/data/dict2.txt 생성.
사용법: python3 tools/make_dict.py <index.dic 경로>
"""
import sys, re, unicodedata
OK = set('10 25 67 8 21 24 9 18 13 12 14 17 29 16 44 49 36 55 57 60 56'.split()) | {''}
words = set()
for line in open(sys.argv[1], encoding='utf-8'):
    w, _, f = line.strip().partition('/')
    w = unicodedata.normalize('NFC', w)
    if re.fullmatch('[가-힣]{2}', w) and f in OK:
        words.add(w)
out = ''.join(sorted(words))
open('src/data/dict2.txt', 'w', encoding='utf-8').write(out)
print(len(words), 'words')
