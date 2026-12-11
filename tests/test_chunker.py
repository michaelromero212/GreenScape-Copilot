"""
Chunking regression tests (no API keys or models needed).

Run with:  python -m pytest tests/test_chunker.py -v
"""

import os
import re
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.ingest.chunker import TextChunker
from app.ingest.cleaner import Cleaner


def _sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n", text) if len(s.strip()) > 20]


def test_overlap_is_applied_once_not_compounded():
    # Long paragraphs force the recursive (sentence-level) split path, which is
    # where overlap used to be applied at every level and repeat sentences.
    para = " ".join(f"Sentence number {i} talks about lawn care step {i}." for i in range(40))
    text = "\n\n".join([para, para.replace("lawn", "sprinkler")])
    chunks = TextChunker(chunk_size=400, chunk_overlap=80).chunk_text(text)
    assert len(chunks) > 2
    for chunk in chunks:
        sents = _sentences(chunk)
        assert len(sents) == len(set(sents)), f"Repeated sentence inside chunk: {chunk[:120]}"


def test_cleaner_keeps_paragraph_breaks():
    raw = "# Title\n\n\n\nFirst   paragraph.\t\n\nSecond paragraph.  "
    assert Cleaner.clean_text(raw) == "# Title\n\nFirst paragraph.\n\nSecond paragraph."


def test_cleaner_collapses_inline_whitespace():
    assert Cleaner.clean_text("  This   is  a   test.  ") == "This is a test."


if __name__ == "__main__":
    import subprocess
    subprocess.run([sys.executable, "-m", "pytest", __file__, "-v"])
