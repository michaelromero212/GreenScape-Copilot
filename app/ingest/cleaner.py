import re


class Cleaner:
    @staticmethod
    def normalize_whitespace(text: str) -> str:
        """
        Tidy whitespace while keeping the document's structure.

        Runs of spaces/tabs collapse to one space and 3+ blank lines collapse to
        a single blank line, but line and paragraph breaks are kept. The chunker
        relies on those breaks to split on headings and paragraphs instead of
        cutting mid-thought.
        """
        text = text.replace("\r\n", "\n").replace("\r", "\n")
        text = re.sub(r"[ \t\f\v]+", " ", text)
        text = re.sub(r" *\n *", "\n", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        return text.strip()

    @staticmethod
    def clean_text(text: str) -> str:
        """Performs a series of cleaning steps on the text."""
        text = Cleaner.normalize_whitespace(text)
        # Add more cleaning steps here if needed (e.g., removing special chars)
        return text
