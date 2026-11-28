"""Read the species master list from data/species.js (the app's own data)."""
import json
import re
from pathlib import Path

_JS = Path(__file__).resolve().parent.parent / 'data' / 'species.js'
_SRC = _JS.read_text()

SPECIES = json.loads(re.search(r'export const SPECIES = (\[.*?\]);', _SRC, re.S).group(1))
LOOKS = json.loads(re.search(r'export const LOOKS = (\{.*?\});', _SRC, re.S).group(1))
