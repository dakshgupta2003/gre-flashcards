# GRE Flashcards

230 high-consensus GRE vocabulary words as a flashcard deck. Static site, no
build step, works offline once loaded, installable to a phone home screen.

**Live:** https://dakshgupta2003.github.io/gre-flashcards/

## Why these 230 words

ETS publishes no vocabulary list and real test content is confidential, so
nobody can honestly claim to know "the words the GRE asks". What can be measured
is agreement between the people who study the test professionally.

Eleven published word lists from eight independent publishers were compared —
Barron's (333/800/1100), GregMat, Kaplan, Magoosh, Manhattan Prep, PowerScore,
SparkNotes and Princeton Review's Word Smart 1–2. Agreement was counted per
publisher, not per file, so Barron's three editions do not carry triple weight.

All 230 are in one deck, shuffled on each visit.

Across all of them there are 3,822 distinct words, and the agreement is thin:

| Publishers listing the word | Words |
|---|---|
| 8 of 8 | 26 |
| 7 of 8 | 73 |
| 6 of 8 | 131 |
| 5 of 8 | 196 |
| 1 of 8 only | 1,919 |

Half of all "GRE vocabulary" appears on exactly one list. This deck is the 230
words carrying 6-of-8 agreement or better. The 1,919 single-list words are
deliberately excluded.

## What is on a card

Front: the word and its part of speech.

Back, always visible:

1. **Meaning** — written plainly, one sense, the one the GRE tests
2. **Simpler word** — a common synonym to anchor it

Behind **Show more**:

3. **In a sentence** — the word in context, since Text Completion and Sentence
   Equivalence test meaning in context rather than definitions
4. **How to remember** — a root, an etymology or a sound-alike

The card is a fixed-size box. "Show more" scrolls content inside it rather than
growing it, so the card never stretches off the screen.

## Using it

- **Tap** the card to flip it
- **Swipe left / right**, or press the arrow keys, to move between words
- **Shuffle** reorders the deck

The order wraps at both ends, so there is no dead end in either direction.

There is no grading, no scheduler and no saved progress — it is a deck of cards
you flip through. Nothing is stored and nothing is sent anywhere.

The slide between cards runs on the Web Animations API rather than on inline
styles. Setting `style.transition` and `style.transform` in the same block lets
the browser collapse both into one frame, so the card swapped words with no
visible movement; `animate()` cannot be batched away like that.

## Running it locally

Any static server; it needs `http://`, not `file://`, because it fetches
`deck.json`.

```powershell
python -m http.server 5174
```

Then open http://localhost:5174.

## Content and licensing

Definitions, example sentences and memory hooks were written for this deck.
Word senses were checked against [Open English WordNet](https://en-word.net/)
(CC BY 4.0). The word *selection* is an overlap analysis of published lists; the
lists themselves are not reproduced here.

**No ETS material is reproduced anywhere.** ETS does not publish a vocabulary
list, and none of the text here is taken from an official test or practice book.
