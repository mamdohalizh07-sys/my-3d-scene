# Arabic films

Any text with Arabic letters is shaped, joined and set right to left automatically, including Latin words and numbers inside it. Start from the right-to-left template:

```bash
python3 scripts/new_project.py my-film --arabic
python3 scripts/get_fonts.py --project my-film      # sees the Arabic script and fetches the Arabic faces
```

## Script

- `text` is the caption: plain Arabic, digits allowed. `spoken` is for the voice: numbers as words, with tashkeel wherever a voice could misread a word.
- `doc.W(4, "مئتي")` finds the word with or without tashkeel, and treats أ إ آ ا, ى ي and ة ه as the same. Whole words win over word starts, and those win over a match inside a word. Attached prefixes are part of the word: ask for "بالغسل", or "غسل" to match inside it.
- Write dialect the way it is spoken, and use a voice that speaks that dialect.

## Voice

`tts_say.py` picks an Arabic scratch voice by itself (macOS Majed, espeak-ng `ar`). The espeak-ng voice is only for timing. For the final film use a natural Arabic voice (`references/voice.md`). After changing voice, listen to the lines `split_takes.py` flags.

## Layout

- The story runs right to left: put the first cluster on the right and move the camera left. Give `Route` its points in that order.
- `Card`, `PaperDoc`, `OpenLedger`, name labels and label blocks flip by themselves. Use `phrase_spans` for highlights: it already returns right-to-left positions.
- `PenMark(..., rtl=True)` draws a mark from the right; an arrow then points left.
- Letter tracking is ignored on Arabic, because it breaks the joins. `type_on` wipes in from the right.
- Arabic letters drop below the line, so an underline sits lower than under English caps: about a third of the text size under the baseline.
- `Counter(..., digits="arabic")` shows ١٢٣. The default shows 123. Pick one for the whole film.

## Fonts

| Role | Arabic face | Override file |
| --- | --- | --- |
| `cond` (titles, stamps, captions) | Lalezar | `fonts/cond_ar.ttf` |
| `label`, `labelm` (cards, clean captions) | Tajawal | `fonts/label_ar.ttf`, `fonts/labelm_ar.ttf` |
| `serif` (documents) | Amiri | `fonts/serif_ar.ttf` |
| `hand` | Aref Ruqaa | `fonts/hand_ar.ttf` |
| `mono` | IBM Plex Sans Arabic | `fonts/mono_ar.ttf` |

A variable font such as Cairo also works: the engine sets its weight for the role.

## Check in stills

Letters joined, sentence punctuation at the left end, Latin names readable, highlights sitting on their words, and nothing cut off below the baseline.
