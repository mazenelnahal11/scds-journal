"""Local PDF text extraction, literal citation contexts and BM25 passage selection."""
import base64
from collections import Counter
import hashlib
from io import BytesIO
import json
import math
import re
import sys

MAX_TEXT = 60000
WORDS = re.compile(r'[A-Za-z][A-Za-z0-9-]+')
STOP = set('the a an and or of in to for by from with on as is are was were that this these those it its be been'.split())


def tokens(text):
    return [x.lower() for x in WORDS.findall(text) if x.lower() not in STOP]


def retrieve(text, claim):
    if not isinstance(text, str) or not 50 <= len(text) <= MAX_TEXT:
        raise ValueError('Source text length')
    if not isinstance(claim, str) or not 10 <= len(claim) <= 2000:
        raise ValueError('Claim length')
    pieces = [p.strip() for p in re.split(r'(?<=[.!?])\s+|\n\s*\n', text) if p.strip()]
    counts = [Counter(tokens(x)) for x in pieces]
    lengths = [sum(c.values()) for c in counts]; average = sum(lengths) / max(1, len(lengths))
    document_frequency = Counter(word for c in counts for word in c)
    query = set(tokens(claim)); scored = []
    for i, (sentence, count, length) in enumerate(zip(pieces, counts, lengths)):
        score = 0.
        for word in query:
            tf = count[word]
            if tf:
                idf = math.log(1 + (len(pieces) - document_frequency[word] + .5) / (document_frequency[word] + .5))
                score += idf * tf * 2.5 / (tf + 1.5 * (.25 + .75 * length / max(1, average)))
        scored.append((score, i, sentence))
    chosen, characters = [], 0
    for score, i, sentence in sorted(scored, key=lambda x: (-x[0], x[1])):
        if score <= 0 or len(chosen) >= 8: break
        if characters + len(sentence) + 2 <= 12000:
            chosen.append((i, sentence, score)); characters += len(sentence) + 2
    chosen.sort()
    return {'evidence': '\n\n'.join(x[1] for x in chosen),
            'retrieved_sentences': [{'index': i, 'text': sentence, 'score': score} for i, sentence, score in chosen],
            'source_sentence_count': len(pieces), 'method': 'bm25_sentence'}


def extract(payload):
    from pypdf import PdfReader
    encoded = payload.get('pdf_base64')
    if not isinstance(encoded, str) or len(encoded) > 7_000_000: raise ValueError('PDF size')
    data = base64.b64decode(encoded, validate=True)
    if not data.startswith(b'%PDF-') or len(data) > 5_000_000: raise ValueError('Expected a PDF of up to 5 MB')
    reader = PdfReader(BytesIO(data), strict=False)
    if reader.is_encrypted or not 1 <= len(reader.pages) <= 100: raise ValueError('Use an unencrypted PDF of up to 100 pages')
    texts, remaining, truncated = [], MAX_TEXT, False
    for page in reader.pages:
        value = page.extract_text() or ''
        if len(value) > remaining:
            texts.append(value[:remaining]); truncated = True; break
        texts.append(value); remaining -= len(value) + 2
        if remaining <= 0: truncated = True; break
    text = '\n\n'.join(texts)[:MAX_TEXT]
    if len(text.strip()) < 50: raise ValueError('This PDF needs OCR; upload a text PDF or paste extracted source text')
    body = re.split(r'\n\s*(?:References|Bibliography)\s*\n', text, maxsplit=1, flags=re.I)[0]
    contexts, seen = [], set()
    pattern = re.compile(r'\[(?:\d+[\s,;–-]*)+\]|\([A-Z][^()\n]{1,100}\b(?:19|20)\d{2}[a-z]?[^()\n]{0,40}\)')
    for sentence in re.split(r'(?<=[.!?])\s+(?=[A-Z\[(])|\n\s*\n', body):
        sentence = re.sub(r'\s+', ' ', sentence).strip()
        markers = pattern.findall(sentence)
        if markers and 10 <= len(sentence) <= 2000 and sentence not in seen:
            seen.add(sentence); contexts.append({'claim': sentence, 'citation_markers': markers})
            if len(contexts) >= 100: break
    title = str((reader.metadata or {}).get('/Title') or '').strip()
    result = {'text': text, 'title': title[:500], 'document_sha256': hashlib.sha256(data).hexdigest(),
              'page_count': len(reader.pages), 'extracted_pages': len(texts), 'text_truncated': truncated,
              'citation_contexts': contexts}
    if payload.get('claim'):
        result['retrieval'] = retrieve(text, payload['claim'])
    return result


if __name__ == '__main__':
    try:
        payload = json.loads(sys.stdin.buffer.read(8_000_001))
        print(json.dumps(extract(payload), ensure_ascii=False))
    except Exception:
        print(json.dumps({'error': 'Use an unencrypted text PDF of up to 5 MB and 100 pages.'}))
        sys.exit(1)
