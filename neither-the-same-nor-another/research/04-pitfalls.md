# Dossier 04: Scholarly pitfalls and honest nuance

Research date: 2026-12-07. Compiled by a research subagent acting as a sceptical reviewer
(Hume scholarship and Buddhist studies) for the film in this folder.

Purpose: list the errors that films pairing Hume's "bundle" with Buddhist not-self usually
make, give the accurate version of each with sources, and end with ten rules for the script.

## 0. Read this first: what was and was not verified

Direct fetching was blocked for almost every host (`plato.stanford.edu`, `iep.utm.edu`,
`suttacentral.net`, `davidhume.org`, Wikipedia, PubMed and the rest are outside this
session's network allowlist). Two things did work:

1. `raw.githubusercontent.com` was reachable. That gave me three primary sources in full,
   which I read line by line:
   - **SuttaCentral `bilara-data`, branch `published`**: Bhikkhu Sujato's translations of
     the Pali discourses, his translator's notes, and the Mahāsaṅgīti Pali root text.
     Licence metadata in the same repository (`_publication.json`) says Creative Commons
     Zero (CC0) for the Long, Middle, Linked and Numbered Discourses and the Dhammapada.
   - **SuttaCentral `sc-data`, branch `main`**: T. W. Rhys Davids, *The Questions of King
     Milinda* (Sacred Books of the East 35, Oxford 1890). The page itself states: "This
     text is in the public domain."
   - **GITenberg mirror of Project Gutenberg ebook 4705**: Hume's *Treatise*, modern
     spelling. Public domain. **Warning: this transcription has OCR damage** (examples I
     saw: "coued" for "could", "I call reason no longer" for "I can reason no longer",
     "have no Deed of tiny thing to support their existence" for "have no need of any
     thing"). It is good enough to confirm that Hume said a thing and where. It is not
     good enough to copy from. For on-screen wording use dossier 01 and check against
     `davidhume.org`.
2. The web *search* tool worked until the turn's shared search budget ran out. Search
   results are a model's summary of pages, not pages I read.

So every item below carries one of four labels:

| Label | Meaning | `verified` in the structured return |
|---|---|---|
| **V** | I read these exact words in a file fetched in this session. | true |
| **SM** | Search-matched: I submitted the wording and the search tool reported it present at the named source, usually echoing it back. Strong, but not a page I read. | false |
| **SP** | Search-partial: the search tool confirmed the source exists and says roughly this. Wording not confirmed. | false |
| **M** | From memory. Not corroborated in this session. | false |

Things I wanted to check and could not are listed in section 12.

**Mechanical check.** After writing, I ran a script that takes each of 73 quotations marked
V and tests it as an exact substring of the fetched source file, after stripping layout
tags and normalising quotation marks and dashes. All 73 matched.

**Typography.** In this file apostrophes and outer double quotation marks are typed
straight (`'`, `"`). The SuttaCentral files use typographic marks (`’`, `“ ”`); inner
single quotation marks (`‘ ’`) are reproduced as in the source. Words, word order and all
other punctuation are exact. The structured return that accompanies this dossier carries
the same quotations with the source's own typographic marks. Sujato's text marks emphasis
with `<em>` (shown here with asterisks) and occasionally carries a layout tag `<j>`; strip
both for the screen.

### URL conventions

- `BD/` = `https://raw.githubusercontent.com/suttacentral/bilara-data/published/`
  - translations: `BD/translation/en/sujato/sutta/...`
  - Sujato's notes: `BD/comment/en/sujato/sutta/...`
  - Pali: `BD/root/pli/ms/sutta/...`
- `SC/` = `https://raw.githubusercontent.com/suttacentral/sc-data/main/html_text/en/pli/sutta/kn/mil/`
- `GB` = `https://raw.githubusercontent.com/GITenberg/A-Treatise-of-Human-Nature_4705/master/4705.txt`
- For citation in credits, the human-readable address is `https://suttacentral.net/<id>/en/sujato`
  (for example `https://suttacentral.net/sn44.10/en/sujato`). I could not open those pages;
  the GitHub files are the data they are built from.
- Segment numbers such as `sn44.10:2.3` are SuttaCentral's own and are stable.
- Hume paragraph numbers (T 1.4.6.4 and so on) are the Norton numbering, given here **from
  memory** because the Gutenberg text has no paragraph numbers. Dossier 01 has them
  search-matched against `davidhume.org`.

---

## 1. "The Buddha taught there is no self"

### The usual error

Three opposite mistakes, often in the same film:

- (a) "The Buddha taught that there is no self" stated flatly, as a metaphysical thesis.
- (b) "The Buddha refused to say whether there is a self, so he had no view" (agnosticism),
  or "so he secretly taught a higher Self".
- (c) "Not-self is only a technique, not a claim about how things are", stated as settled.

### What the texts say

**The formula is predicated of things, one at a time.** *Anattā* is an adjective or
predicate: this is not self. It is applied to each of the five aggregates and then to
everything.

> "So you should truly see any kind of form at all—past, future, or present; internal or
> external; solid or subtle; inferior or superior; far or near: *all* form—with right
> understanding: ‘This is not mine, I am not this, this is not my self.’"

SN 22.59 (Anattalakkhaṇa), segment 7.1. **V.** `BD/translation/en/sujato/sutta/sn/sn22/sn22.59_translation-en-sujato.json`. CC0.

> "All things are not-self—"

Dhammapada 279, line 1. **V.** `BD/translation/en/sujato/sutta/kn/dhp/dhp273-289_translation-en-sujato.json`. CC0.
The same sentence, "all things are not-self", is called a "law of nature" that holds
"whether Realized Ones arise or not" at AN 3.136, segments 1.11 to 1.12. **V.**
`BD/translation/en/sujato/sutta/an/an3/an3.136_translation-en-sujato.json`. Pali, **V**:
*sabbe dhammā anattā*.

**The Vacchagotta silence (SN 44.10).** This is the passage every such film uses. Read all
of it, not just the silence.

Pali of the two questions, **V** (`BD/root/pli/ms/sutta/sn/sn44/sn44.10_root-pli-ms.json`):
*"kiṁ nu kho, bho gotama, atthattā"ti?* and *"Kiṁ pana, bho gotama, natthattā"ti?*
Literally: "Is there a self?" and "Is there no self?" (my gloss of two words; *atthi attā*,
*natthi attā*).

Sujato's CC0 translation, **V**
(`BD/translation/en/sujato/sutta/sn/sn44/sn44.10_translation-en-sujato.json`):

> 1.3 "Worthy Gotama, does the self survive?"
> 1.4 But when he said this, the Buddha kept silent.
> 1.5 "Then does the self not survive?"
> 1.6 But for a second time the Buddha kept silent.
> 1.7 Then the wanderer Vacchagotta rose from his seat and left.

Then the explanation to Ānanda, which is the point of the discourse:

> 2.3 "Ānanda, when Vacchagotta asked me whether the self survives, if I had answered that
> ‘the self survives’ I would have been siding with the ascetics and brahmins who are
> eternalists.
> 2.4 When Vacchagotta asked me whether the self does not survive, if I had answered that
> ‘the self does not survive’ I would have been siding with the ascetics and brahmins who
> are annihilationists.
> 2.5 When Vacchagotta asked me whether the self survives, if I had answered that ‘the self
> survives’, would that have facilitated the arising of the knowledge that
> 2.6 all things are not-self?"
> 2.7 "No, sir."
> 2.8 "When Vacchagotta asked me whether the self does not survive, if I had answered that
> ‘the self does not survive’, Vacchagotta—who is already confused—would have got even
> more confused, thinking:
> 2.9 ‘It seems that the self that I once had no longer survives.’"

**A translation trap for this film.** The only CC0 English of SN 44.10 does *not* say "Is
there a self?". Sujato renders *atthattā* as "does the self survive?" and explains why in
his note to segment 1.3 (**V**, `BD/comment/en/sujato/sutta/sn/sn44/sn44.10_comment-en-sujato.json`):
"In each case the question is whether the self continues to exist (*atthi*) or not
(*natthi*) after death." Bhikkhu Bodhi and Thanissaro both translate "Is there a self?"
(their wording is copyrighted; **M** for the exact strings). If the script speaks "Is there
a self?", say it as the narrator's own literal rendering of the Pali and do not put
Sujato's name under it. If the screen shows Sujato's text, the narration must match it.

**What the silence shows, in order of how safely it can be said:**

1. Safe: he would not answer yes or no to that questioner, and gave four reasons. Two are
   doctrinal (a yes sides with eternalism, a no with annihilationism). Two are about the
   listener (a yes would not help him see that all things are not-self; a no would confuse
   him further).
2. Safe: the silence is framed by the statement "all things are not-self". He is not
   withholding that.
3. Not safe: "the Buddha had no position". Not safe: "the Buddha left room for a true
   Self". Not safe: "the Buddha said there is no self".

**"I have a self" and "I have no self" are both listed as views to drop.** MN 2
(Sabbāsava), segments 8.1 to 8.3 and 8.9, **V**
(`BD/translation/en/sujato/sutta/mn/mn2_translation-en-sujato.json`):

> "When they apply the mind irrationally in this way, one of the following six views arises
> in them and is taken as a genuine fact. The view: ‘My self survives.’ The view: ‘My self
> does not survive.’ ... This is called a misconception, the thicket of views, the desert
> of views, the twist of views, the dodge of views, the fetter of views."

(Pali *atthi me attā*, *natthi me attā*, as quoted in Sujato's note to SN 44.10:1.3, **V**.
Older translations: "I have a self", "I have no self". **M** for those strings.)

**The two rejected extremes.** Eternalism (*sassatavāda*) and annihilationism
(*ucchedavāda*) are named in SN 44.10 above. The same pair is spelled out in terms of
action and result at SN 12.17, segments 5.1 to 5.3, **V**
(`BD/translation/en/sujato/sutta/sn/sn12/sn12.17_translation-en-sujato.json`):

> "Suppose that he who does the deed and he who experiences the result are one and the
> same. ... In speaking like this, one implies this is eternal. Suppose that he who does
> the deed is one, and he who experiences the result is another. ... In speaking like
> this, one implies this is annihilated. Avoiding these two extremes, the Realized One
> teaches by the middle way:"

And in terms of existence at SN 12.15 (Kaccānagotta), segments 3.1 to 3.3, **V**
(`BD/translation/en/sujato/sutta/sn/sn12/sn12.15_translation-en-sujato.json`):

> "‘All exists’: this is one extreme. ‘All does not exist’: this is the second extreme.
> Avoiding these two extremes, the Realized One teaches by the middle way:"

This is the canonical ground for the film's title. "Neither the same nor another" is the
middle between "the same one acts and experiences" and "one acts, another experiences".

**He denied being a nihilist about persons.** MN 22 (Alagaddūpama), segments 37.1 to 37.5,
**V** (`BD/translation/en/sujato/sutta/mn/mn22_translation-en-sujato.json`):

> "Though I state and assert this, certain ascetics and brahmins misrepresent me with the
> incorrect, hollow, false, untruthful claim: ‘The ascetic Gotama is an exterminator. He
> advocates the annihilation, eradication, and nonexistence of an existing being.’ They
> misrepresent me as what I am not, and saying what I do not say. In the past, as today,
> what I describe is suffering and the cessation of suffering."

**A monk who concluded "the awakened one is annihilated at death" is corrected.** SN 22.85
(Yamaka), segments 1.3 and 4.1, **V**
(`BD/translation/en/sujato/sutta/sn/sn22/sn22.85_translation-en-sujato.json`). The view is
called "a harmful misconception".

### The "no-self doctrine" reading versus the "not-self strategy" reading

**Thanissaro Bhikkhu.** In "The Not-self Strategy" (1993) and "No-self or Not-self?" (1996)
he argues that the teaching was not an answer to the question "Is there a self?" but a way
of perceiving that undoes clinging. The search tool reports that "No-self or Not-self?"
concludes that "the anatta teaching is not a doctrine of no-self, but a not-self strategy
for shedding suffering by letting go of its cause" (**SM**;
`https://www.accesstoinsight.org/lib/authors/thanissaro/notself2.html`, not fetched). He
rests the case mainly on SN 44.10 and MN 2. His later reply to critics is "Not-Self
Revisited" (dhammatalks.org; **SP**). Copyright: Thanissaro's work is free to distribute
but not public domain (dhammatalks.org uses a non-commercial licence, **M**). Paraphrase.

**Bhikkhu Bodhi against it.** *The Connected Discourses of the Buddha* (Wisdom, 2000), note
385 to SN 44:10. The search tool reports the note present and says it gives two reasons for
the silence (the formula "there is no self" was the annihilationists', and it would confuse
those attached to self) and explicitly rejects two readings: that the Buddha "recognizes a
transcendent self of some kind", and that he is "concerned only with delineating 'a
strategy of perception' devoid of ontological implications". It adds that "all phenomena
are nonself" rules out a transcendent, ineffable self, since "all phenomena" covers the
conditioned and the unconditioned. **SM** for the gist and those phrases; exact wording and
the page (p. 1457) are **M**. Bodhi also wrote a full essay, "Anattā as Strategy and
Ontology" (in *Investigating the Dhamma*, BPS; **SP**, cited in Thanissaro's reply).
Copyrighted. Paraphrase.

**Bhikkhu Sujato's own gloss** on the same passage, note to SN 44.10:2.5, **V**: "The
existence or survival of the self is incompatible with the Buddha's teaching of not-self."

**Mainstream academic position.** With the confidence I can honestly give each:

- Rupert Gethin, *The Foundations of Buddhism* (Oxford, 1998), p. 145: a later paper
  summarises the scholarly consensus, citing this page, as the teaching being "most widely
  understood as the denial of an enduring substance that explains personal identity over
  time". **SP** (the summary is the citing paper's, not Gethin's words).
- Stanford Encyclopedia of Philosophy, "Buddha" (Mark Siderits), section on non-self: lays
  out the dispute. One camp notes that "the Buddha never categorically denies the existence
  of a self that transcends what is empirically given, namely the five skandhas", and reads
  non-self as "not a bit of metaphysics, just some practical advice". The entry's reply is
  that "all of classical Indian philosophy—Buddhist and orthodox alike—understood the
  Buddha to have denied the self tout court". **SM** for those three phrases, reported by
  the search tool from archived versions (2012 to 2018) of
  `https://plato.stanford.edu/entries/buddha/`. The live wording may differ.
- Peter Harvey, *The Selfless Mind* (Curzon, 1995): the early texts treat every candidate
  as not-Self and find no Self anywhere, but do not state the bald sentence "Self does not
  exist", because the denial would itself trade on the concept. **SP** (via a summary of
  Harvey, not Harvey's page).
- Richard Gombrich, *What the Buddha Thought* (2009), and Alexander Wynne, "The ātman and
  its negation", *Journal of the International Association of Buddhist Studies* 33 (2010
  [2011]), pp. 103 to 171: the earliest statements are a "not-self" teaching about what the
  aggregates are not, which later Buddhist thought hardened into an explicit "no-self"
  doctrine. **SP.**
- Steven Collins, *Selfless Persons* (Cambridge, 1982): the standard study. Ordinary talk
  of persons and selves stays in use; what is ruled out is a self as a term of ultimate
  analysis. **M.**
- Walpola Rahula, *What the Buddha Taught*, ch. 6, is the best-known statement of the flat
  "no-self" reading. The search tool reports him saying Buddhism "stands unique in the
  history of human thought in denying the existence of such a Soul, Self or Ātman". **SM**
  for that phrase. This is a respected Theravāda voice, so reading (a) is not a blunder. It
  is one side.

**Fair summary for the film.** Almost nobody in the academy holds that the Buddha was
neutral about a permanent soul: the texts plainly deny that anything findable is one, and
the tradition took that as a denial. What is disputed is whether the *earliest* teaching
should be put as the sentence "there is no self". The texts themselves avoid that sentence
and treat it as the annihilationists' slogan. Thanissaro's pure-strategy reading is a
minority position among scholars, though widely repeated in Western meditation circles.

### Accurate one-line versions

- "Of everything he could point to, the Buddha said: this is not self."
- "Asked point blank whether there is a self, he stayed silent, and later explained that
  either answer would mislead."
- Avoid: "The Buddha taught that you do not exist." Avoid: "The Buddha never denied the
  self."

---

## 2. Conventional and ultimate: persons, names and responsibility are not denied

### The usual error

"You don't exist." "There is no one here." "The self is an illusion." Followed, usually
without noticing, by an appeal to the viewer to be kinder.

### What the texts say

**The chariot verse uses the word "convention".** SN 5.10 (Vajirā), segments 4.1 to 5.4,
**V** (`BD/translation/en/sujato/sutta/sn/sn5/sn5.10_translation-en-sujato.json`). CC0:

> "Why do you believe there's such a thing as a ‘sentient being’?
> Māra, is this your theory?
> This is just a pile of conditions,
> you won't find a sentient being here.
>
> When the parts are assembled
> we use the word ‘chariot’.
> So too, when the aggregates are present
> ‘sentient being’ is the convention we use."

Pali of the last line, **V** (`BD/root/pli/ms/sutta/sn/sn5/sn5.10_root-pli-ms.json`):
*hoti sattoti sammuti*. *Sammuti* is the word later used for "conventional" truth. Note the
speaker is the nun Vajirā, answering Māra, not the Buddha. (The on-screen file has a stray
`<j>` layout tag inside the first line; strip it.)

**An awakened person still says "I".** SN 1.25, segments 2.3 to 2.6, **V**
(`BD/translation/en/sujato/sutta/sn/sn1/sn1.25_translation-en-sujato.json`):

> "they would say, ‘I speak’, and also ‘they speak to me’. Skillful, understanding the
> world's labels, they'd use these terms as mere expressions."

**The Buddha on ordinary language.** DN 9 (Poṭṭhapāda), segment 53.5, **V**
(`BD/translation/en/sujato/sutta/dn/dn9_translation-en-sujato.json`):

> "These are the world's common usages, definitions, expressions, and descriptions, which
> the Realized One uses to communicate without getting stuck on them."

**The person is named as the bearer of the burden.** SN 22.22, segments 2.1 to 2.3, **V**
(`BD/translation/en/sujato/sutta/sn/sn22/sn22.22_translation-en-sujato.json`):

> "And who is the bearer of the burden? The individual, it should be said; the venerable
> of such name and such clan."

This discourse is the source of the phrase "laying the burden down". In it the burden is
"the five grasping aggregates" (1.5) and putting it down is "the fading away and cessation
of that very same craving" (4.2). It is not "realising you have no self".

**Responsibility.** Dhammapada 165, **V**
(`BD/translation/en/sujato/sutta/kn/dhp/dhp157-166_translation-en-sujato.json`):

> "For it is by oneself that evil's done, one is corrupted by oneself. It's by oneself that
> evil's not done, one is purified by oneself."

**The inference "no self, therefore no consequences" is rebuked in the canon.** MN 109,
segments 14.2 to 14.5, **V**
(`BD/translation/en/sujato/sutta/mn/mn109_translation-en-sujato.json`). A monk thinks: "So
it seems, worthy sir, that form, feeling, perception, choices, and consciousness are
not-self. Then how will the deeds done by not-self affect the self?" The Buddha calls this
the thought of "some futile person here—unknowing and ignorant, his mind dominated by
craving".

**King Milinda raises the same objection, and Nāgasena does not accept it.** Rhys Davids
1890, Mil 3.1.1, **V** (`SC/mil3.1.1.html`). The king:

> "If that be so there is neither merit nor demerit; there is neither doer nor causer of
> good or evil deeds; there is neither fruit nor result of good or evil Karma."

(The SuttaCentral file has a stray space before the second semicolon, "deeds ;". Removed
here.)

The king's own conclusion, which Nāgasena approves:

> "It is on account of its having all these things—the pole, and the axle, the wheels,
> and the framework, the ropes, the yoke, the spokes, and the goad—that it comes under the
> generally understood term, the designation in common use, of “chariot.”"

Nāgasena's answer on identity over a life, Mil 3.2.1, **V** (`SC/mil3.2.1.html`):

> "‘He who is born, Nāgasena, does he remain the same or become another?’
> ‘Neither the same nor another.’"

and, a few lines on, a sentence films leave out:

> "I should say that I am the same person, now I am grown up, as I was when I was a tender
> tiny baby, flat on my back. For all these states are included in one by means of this
> body."

and his answer on guilt, Mil 3.2.6, **V** (`SC/mil3.2.6.html`), the mango thief:

> "Just so, great king, deeds good or evil are done by this name-and-form and another is
> reborn. But that other is not thereby released from its deeds (its Karma)."

Pali for the title, **V** (`BD/root/pli/ms/sutta/kn/mil/mil3.2.1_root-pli-ms.json`,
segment 1.4): *"na ca so, na ca añño"ti.*

**The Pali of the chariot dialogue says "ultimately".** Segment 7.2 of the Pali, **V**
(`BD/root/pli/ms/sutta/kn/mil/mil3.1.1_root-pli-ms.json`), ends: *‘nāgaseno’ti saṅkhā
samaññā paññatti vohāro nāmamattaṁ pavattati, paramatthato panettha puggalo nūpalabbhati.*
My literal rendering: "‘Nāgasena’ occurs as a reckoning, a term, a designation, a usage, a
mere name; but in the ultimate sense no person is found here." The Rhys Davids English
carried on SuttaCentral has no clause matching *paramatthato* ("in the ultimate sense") at
that point; I could not check his printed page. This matters: the text does not say "there
is no Nāgasena". It says that at the level of final analysis no person turns up, while the
name goes on working.

### The nuance scholars would insist on

- **A formal "two truths" doctrine is later than the early discourses.** Sujato's note to
  DN 9:53.5, **V** (`BD/comment/en/sujato/sutta/dn/dn9_comment-en-sujato.json`): "Words
  such as “self” have a conventional usage and in that context are perfectly fine. ...
  Note, however, that the Buddha is *not* asserting that there are two levels of truth,
  conventional and ultimate, a distinction not found in early Buddhism." The Stanford
  Encyclopedia entry "The Theory of Two Truths in India" (Sonam Thakchoe) agrees that the
  Nikāyas and Āgamas do "not make explicit mention of the distinction of the two truths",
  and gives the Sanskrit pair *saṁvṛti-satya* and *paramārtha-satya* (**SM**,
  `https://plato.stanford.edu/entries/twotruths-india/`, not fetched).
- The early seed is the distinction between discourses "whose meaning is explicit" and
  those "in need of interpretation": AN 2.24 to 2.25, **V**
  (`BD/translation/en/sujato/sutta/an/an2/an2.21-31_translation-en-sujato.json`).
- So say "convention" (that is in the suttas) freely. Say "ultimate truth" only when
  speaking of the Milinda dialogue, the Abhidharma or later schools.
- **Reductionism is not eliminativism.** On Siderits's widely used reading, "person" is a
  "convenient designator" for a causal series of elements; persons are "conventionally
  real". Eliminativism, the view that there are no persons and person-talk should be
  dropped, is a different position that mainstream Buddhist philosophy rejects. **SP**
  (reviews of Siderits, *Personal Identity and Buddhist Philosophy: Empty Persons*).
- **Not all early Buddhists agreed.** The Pudgalavāda schools held that there is a
  "person" who is neither the same as nor different from the aggregates. The Internet
  Encyclopedia of Philosophy calls them "a group of five Early Schools of Buddhism" and
  reports that one of them, the Sāmmitīya, at one time made up "about a quarter of the
  entire Buddhist monastic population of India" (**SM**,
  `https://iep.utm.edu/pudgalavada-buddhist-philosophy/`, not fetched). They cited the
  burden discourse above. "Buddhism says X about the self" always hides a debate.

### Accurate one-line versions

- "The name still works. It just does not point to an extra thing hidden among the parts."
- "Nothing here denies that you are a person with a history and things to answer for."
- Avoid "illusion" for the person. The early image is a convention or a designation, not a
  hallucination. (Consciousness is compared to a conjuror's illusion in SN 22.95, **V**;
  that is a simile for its lack of a core, not a statement that persons are unreal.)

---

## 3. Hume does not say that persons do not exist

### The usual error

"Hume proved there is no self." "Hume said the self is an illusion." "Hume's bundle
theory", presented as his name for a settled doctrine he held to the end.

### What Hume wrote

All from Treatise Book 1, Part 4, Section 6 unless marked. **V** on `GB` (modern spelling;
do not copy the wording from there, see section 0).

1. **What he denies is an *idea* with certain features.** "It cannot, therefore, be from
   any of these impressions, or from any other, that the idea of self is derived; and
   consequently there is no such idea." (T 1.4.6.2.) The qualifier comes just before: "nor
   have we any idea of self, after the manner it is here explained", that is, as something
   of "perfect identity and simplicity". In the Appendix he states the target exactly: the
   arguments "that induced me to deny the strict and proper identity and simplicity of a
   self or thinking being". **V.**
2. **He then says what persons are.** "I may venture to affirm of the rest of mankind, that
   they are nothing but a bundle or collection of different perceptions, which succeed each
   other with an inconceivable rapidity, and are in a perpetual flux and movement."
   (T 1.4.6.4.) **V.** The subject of the sentence is "the rest of mankind". It is a claim
   about what people are, not that there are none.
3. **He leaves the door open with a joke.** "All I can allow him is, that he may be in the
   right as well as I, and that we are essentially different in this particular."
   (T 1.4.6.3.) **V.** It is irony, but it is also the correct logical form: a report of
   what he finds.
4. **He restricts his topic.** "we must distinguish betwixt personal identity, as it
   regards our thought or imagination, and as it regards our passions or the concern we
   take in ourselves. The first is our present subject". (T 1.4.6.5.) **V.**
5. **"Fictitious" is a technical term.** "The identity, which we ascribe to the mind of
   man, is only a fictitious one, and of a like kind with that which we ascribe to
   vegetables and animal bodies." (T 1.4.6.15.) **V.** For Hume a "fiction" is something
   the imagination "feigns" to smooth over change. He uses the same word for the continued
   existence of unperceived objects ("the fiction of a continued existence", T 1.4.2,
   **V**) and for the state of nature (Book 3, **V**). It does not mean "a lie to be given
   up". The secondary literature stresses that the fiction is of *perfect* identity, not of
   there being any person at all (Corliss Swain, "Personal Identity and the Skeptical
   System of Philosophy", citing Swoyer 1982 and Traiger 1987 on Hume's fictions; **SP**).
6. **He affirms a person's identity through change, in so many words.** "in like manner
   the same person may vary his character and disposition, as well as his impressions and
   ideas, without losing his identity. Whatever changes he endures, his several parts are
   still connected by the relation of causation." (T 1.4.6.19, the republic paragraph.)
   **V.**
7. **He treats the big questions as verbal.** "all the nice and subtile questions
   concerning personal identity can never possibly be decided, and are to be regarded
   rather as gramatical than as philosophical difficulties." (T 1.4.6.21.) **V** (the
   spelling "gramatical" is in the file).
8. **Book 2 uses the self constantly.** "This object is self, or that succession of related
   ideas and impressions, of which we have an intimate memory and consciousness."
   (T 2.1.2.2.) **V.** And: "It is evident, that the idea, or rather impression of
   ourselves is always intimately present with us". (T 2.1.11.4.) **V.** Readers have long
   noticed the tension with Book 1's "no impression of self"; the usual resolution is the
   distinction in item 4 (**M** for the scholarship: Kemp Smith, Penelhum, McIntyre,
   Ainslie).

### "Bundle theory" is a later label

Hume's own nouns are "bundle or collection", "system", "theatre" and "republic or
commonwealth". In the whole Gutenberg text of the *Treatise* the word "bundle" occurs once,
in the sentence quoted in item 2 (**V**: I searched the file). He never writes "bundle
theory". I could not establish who coined the phrase; the search found no answer and I will
not guess. The Stanford Encyclopedia entry "Personal Identity" (Eric Olson) uses the hedged
form: "Hume suggested that each of us is 'a bundle of perceptions'" (**SM**,
`https://plato.stanford.edu/entries/identity-personal/`). Galen Strawson, *The Evident
Connexion* (Oxford, 2011), argues that Hume "is not properly understood as a metaphysical
bundle theorist, who reduces the mind to a mere bundle of perceptions" and that the bundle
view "does not, as widely supposed, claim that there are no subjects of experience" (**SM**
for both phrases, from reviews and the publisher's description; Strawson's reading is
contested, see Abe Roth's review in *Journal of the History of Philosophy* 51.3).

Safe wording: "what later came to be called the bundle theory".

### The Appendix (published 1740 with Book 3)

**V** on `GB`:

> "But upon a more strict review of the section concerning personal identity, I find myself
> involved in such a labyrinth, that, I must confess, I neither know how to correct my
> former opinions, nor how to render them consistent."

> "So far I seem to be attended with sufficient evidence. But having thus loosened all our
> particular perceptions, when I proceed to explain the principle of connexion, which
> binds them together, and makes us attribute to them a real simplicity and identity; I am
> sensible, that my account is very defective"

> "In short there are two principles, which I cannot render consistent; nor is it in my
> power to renounce either of them, viz, that all our distinct perceptions are distinct
> existences, and that the mind never perceives any real connexion among distinct
> existences. Did our perceptions either inhere in something simple and individual, or did
> the mind perceive some real connexion among them, there would be no difficulty in the
> case. For my part, I must plead the privilege of a sceptic, and confess, that this
> difficulty is too hard for my understanding. I pretend not, however, to pronounce it
> absolutely insuperable."

**What a film usually gets wrong here.** It says "Hume took it back". He did not. The
second passage shows he still accepts the negative result ("So far I seem to be attended
with sufficient evidence"). What he gives up on is his *positive* explanation of what ties
the perceptions together and makes us take them for one thing.

**How scholars read the problem.** There is no agreed answer.

- The two principles he names are not inconsistent with each other, and "virtually every
  interpreter agrees" on that, so the clash must be with some third commitment he does not
  spell out (**SM**, from a survey article).
- One survey counts "over thirty" incompatible interpretations and sorts them into
  families (**SM**; the search tool did not say which paper the phrase came from. The
  likeliest of those it listed is "Hume's Second Thoughts on Personal Identity" in
  *Problemos*, `https://journals.vu.lt/problemos/article/view/11989`, not fetched).
- **Metaphysics of bundling.** The worry is what makes a given perception belong to *this*
  bundle and not another. Barry Stroud, *Hume* (1977); Don Garrett, "Hume's Self-Doubts
  about Personal Identity", *Philosophical Review* 90 (1981), and his 2011 "Rethinking
  Hume's Second Thoughts about Personal Identity"; Peter Kail. (**SP** for the grouping;
  the details of each argument are **M**.)
- **Psychology of ascription.** The worry is that his associative story cannot explain how
  we come to *believe* in a single continuing mind. Jonathan Ellis, "The Contents of Hume's
  Appendix and the Source of His Despair", *Hume Studies* 32 (2006), argues Hume's own
  footnote favours this reading (**SP**). Donald Ainslie, "Hume's Reflections on the
  Identity and Simplicity of Mind", *Philosophy and Phenomenological Research* 62 (2001),
  is in this family (**M**).
- Robert Fogelin (1992): the trouble follows from rejecting a soul in which perceptions
  could inhere (**SP**). Galen Strawson (2011): Hume came to see that his principles of
  association need a real ground that his empiricism cannot supply (**SP**, from the NDPR
  review). Andrew Ward (2022): the Appendix sharpens the scepticism and is not a
  retraction (**SP**).
- He never returned to the subject. The first *Enquiry* (1748) has no section on personal
  identity (**M**, well known).

### Accurate one-line versions

- "Hume looked for a simple, unchanging self and reported that he could not find one."
- "He called the identity we give ourselves a fiction of the imagination, and then
  admitted he could not explain how the fiction is put together."
- Avoid "Hume proved". Avoid "Hume recanted".

---

## 4. Real differences between Hume and early Buddhism

A fair film can pair them. It should not merge them. The first scholar to call the pairing
"spurious" in print seems to have been Edward Conze, "Spurious Parallels to Buddhist
Philosophy", *Philosophy East and West* 13 (1963), pp. 105 to 115; L. Stafford Betty
returned to the question in the same journal in 1971 (**SP**; I could not read either
argument and will not characterise them). The
standard comparative paper is James Giles, "The No-Self Theory: Hume, Buddhism, and
Personal Identity", *Philosophy East and West* 43 (1993) (**M**).

| | Hume | Early Buddhism |
|---|---|---|
| **What the inquiry is for** | A "science of man": explain where the idea of identity comes from. It ends in doubt, and he walks away from it: "I dine, I play a game of backgammon, I converse, and am merry with my friends" and the speculations then "appear so cold, and strained, and ridiculous" (T 1.4.7.9, **V** on `GB`). | Ending suffering. The not-self formula ends: "Being disillusioned, desire fades away. When desire fades away they're freed." (SN 22.59:11.2, **V**.) |
| **Can the sense of self be undone?** | No. It is a "natural propension" (T 1.4.6.4, **V**). Nature reasserts it the moment he leaves the study. | Yes, by stages. The monk Khemaka says "I do not regard anything among these five grasping aggregates as self or as belonging to self, yet I am not a perfected one", because such a person "still [has] a lingering residue of the conceit ‘I am’" (SN 22.89, segments 5.8 and 11.1, **V**; the bracketed word replaces "have"). |
| **Death** | "were all my perceptions removed by death ... I should be entirely annihilated" (T 1.4.6.3, **V**). | That is the annihilationist extreme, rejected by name (SN 44.10, SN 12.17, SN 22.85, all **V**). |
| **What holds the stream together** | Resemblance and causation as the imagination feels them. He cannot find a "real connexion" and says so (Appendix, **V**). | Dependent origination, asserted as a real regularity: "when this exists, this comes to be; due to the arising of this, this arises" (SN 12.61:5.2, **V**), a "law of nature" that "persists" (AN 3.136, **V**). |
| **Moral continuity** | Set aside in 1.4.6 ("The first is our present subject"), touched once: causation gives us "a present concern for our past or future pains or pleasures" (T 1.4.6.19, **V**). | Central. Deeds have results for the continuing stream, across lives (Mil 3.2.6, MN 109, **V**). |
| **The items in the bundle** | "Perceptions": impressions and ideas. All mental. The body is not a member of the bundle. | Five "grasping aggregates": bodily form, feeling, perception, choices (volitional formations), consciousness. The body is in. The will is in. They are defined as what is clung to (SN 22.22:1.5, **V**). |
| **Test for selfhood** | Simplicity at a time and identity over time ("no impression constant and invariable", T 1.4.6.2, **V**). | Permanence, freedom from suffering, and control: "if form were self, it wouldn't lead to affliction. And you could compel form" (SN 22.59:2.2, **V**). |
| **Whose self is the target** | The simple thinking substance of "some metaphysicians" (T 1.4.6.4, **V**). | Both the philosophers' eternal *ātman* and the ordinary, pre-philosophical sense "I am". |

### Specific points the brief asks about

**Karma and rebirth.** They cannot be subtracted from the early Buddhist account without
changing it. The whole reason Milinda's question has bite is that the one reborn must be
answerable for the deeds of the one who died: "Where there is no transmigration, Nāgasena,
can there be rebirth?" "Yes, there can." "Suppose a man, O king, were to light a lamp from
another lamp, can it be said that the one transmigrates from, or to, the other?" (Mil
3.5.5, **V**, `SC/mil3.5.5.html`). A film may leave rebirth out. It should not say or imply
that the Buddha's view of the person was Hume's. By the canon's own classification Hume's
sentence about death is the view the Buddha refused to endorse.

**Momentariness.** The picture of the mind as a string of discrete, instantaneous events is
Abhidharma, not the early discourses. Sujato's note to SN 12.61:4.1, **V**
(`BD/comment/en/sujato/sutta/sn/sn12/sn12.61_comment-en-sujato.json`): "Note that
impermanence is described as constantly changing during the day rather than in terms of
momentariness, which is not found in the Suttas." The sutta itself, **V**:

> "But that which is called ‘mind’ and also ‘sentience’ and also ‘consciousness’ arises as
> one thing and ceases as another all day and all night. It's like a monkey moving through
> the forest. It grabs hold of one branch, lets it go, and grabs another"

The Stanford Encyclopedia entry "Abhidharma" (Noa Ronkin) has a section titled "Time: from
impermanence to momentariness" (**SM** for the title only; I could not read the section).
Hume's "inconceivable rapidity" is a remark, not a theory of moments. Do not have the
narrator say "the Buddha taught that the self is reborn every instant".

**Is there a witness consciousness in Buddhism?** In the early texts consciousness is one
of the five aggregates, arises on conditions, and is itself "not-self":

- "Consciousness is not-self." (SN 22.59:5.1, **V**.)
- A monk named Sāti held that "it is this very same consciousness that roams and
  transmigrates, not another". The Buddha: "Futile man, who on earth have you ever known me
  to teach in that way? Haven't I said in many ways that consciousness is dependently
  originated, that without a cause, consciousness does not come to be?" and "Consciousness
  is reckoned according to the very same condition dependent upon which it arises." (MN 38,
  segments 2.2, 5.12 to 5.13, 8.1, **V**,
  `BD/translation/en/sujato/sutta/mn/mn38_translation-en-sujato.json`.)
- "‘Apart from form, feeling, perception, and choices, I will describe the coming and going
  of consciousness ...’ That is not possible." (SN 22.53:2.2, **V**.)
- An ordinary person "would be better off taking this body ... to be their self, rather
  than the mind" (SN 12.61:3.1, **V**).
- The question "who feels?" is rejected as badly formed: "“But sir, who feels?” “That's not
  a cogent question,” said the Buddha. “I don't speak of one who feels. ... Hence it would
  be cogent to ask: ‘What is a requirement for feeling?’”" (SN 12.12, segments 4.1 to 4.8,
  **V**, `BD/translation/en/sujato/sutta/sn/sn12/sn12.12_translation-en-sujato.json`.)

Honest complications, so the film does not overclaim in the other direction:

- There are passages people cite for a pure knowing. "This mind, mendicants, is radiant.
  But it is corrupted by visiting corruptions." (AN 1.51, **V**.) And the verse about
  consciousness "where no form appears, infinite, radiant all-round" (DN 11, MN 49).
  Sujato reads the verse as a quotation of the Brahmanical view, there to be superseded:
  "to emphasize that *even this* most sublime form of consciousness will cease" (note to DN
  11:85.18, **V**). Other translators and teachers read it as pointing to an unconditioned
  awareness (**M**: Thanissaro, Ñāṇananda, some Thai forest masters). This is a live
  dispute.
- Miri Albahari, *Analytical Buddhism* (Palgrave, 2006), argues that the Pali canon
  implicitly assumes a "witness-consciousness" that survives the loss of the self-illusion.
  The editors of *Self, No Self?* (Siderits, Thompson, Zahavi, Oxford 2011) place her at
  the far end of Buddhist readings and note that her witness "appears to preserve many of
  the defining characteristics of theories of self" (**SM**). So the witness reading
  exists in the literature, as a contested minority view.
- Later Buddhism has more awareness-language: Yogācāra reflexive awareness, Buddha-nature,
  Dzogchen *rigpa*, the Thai forest "one who knows" (**M**). A film that says "Buddhism has
  no notion of awareness" is as wrong as one that says "Buddhism says you are awareness".

**Was there a historical link?** Alison Gopnik, "Could David Hume Have Known about
Buddhism? Charles François Dolu, the Royal College of La Flèche, and the Global Jesuit
Intellectual Network", *Hume Studies* 35 (2009), pp. 5 to 28. Her own conclusion is that
"it was possible for Hume to have had contact with Buddhist philosophical views" (**SM**,
abstract). Possible, not shown. See dossier 01, section 3. Do not say "Hume learned it
from the Buddhists".

### What may fairly be said to be shared

1. A method: look at experience and report what is and is not found.
2. A negative finding: no simple, unchanging owner turns up among the things experienced.
3. A positive picture: a person as a system of changing parts unified by their relations
   (Hume's republic; the chariot).
4. An explanation of the appearance of unity in terms of how the mind works (Hume's
   imagination gliding along resemblance and causation; the Buddhist "conceit ‘I am’" and
   grasping).
5. The survival of ordinary talk: questions of identity are "grammatical" (Hume);
   "sentient being" is "the convention we use" (Vajirā).
6. Derek Parfit thought so too (section 8).

A sentence that is true of both: "Each looked for the owner of experience and found only
experience, connected."

A sentence that is true of neither: "Each discovered that you do not exist."

---

## 5. "You are pure awareness" is Advaita Vedānta, not early Buddhism

### The usual error

The guided section says: look for the looker; whatever you find is an object; therefore you
are not any object; you are the awareness in which objects appear. That last step is the
doctrine of the Upaniṣads and of Advaita Vedānta, arrived at by the method of "not this,
not this". The early Buddhist texts know that doctrine and treat it as the last and
subtlest thing to let go of.

### Sources

- Stanford Encyclopedia, "Śaṅkara": "The fundamental thrust of Advaita Vedānta is that the
  ātman is pure non-intentional consciousness. It is one without a second, nondual,
  infinite existence, and numerically identical with brahman." (**SM**,
  `https://plato.stanford.edu/entries/shankara/`, not fetched.) The Internet Encyclopedia
  entry "Advaita Vedanta" says consciousness is not a property of Brahman but its very
  nature (**SP**). The technical term for the self as witness is *sākṣin* (**SP**;
  Wolfgang Fasching's papers on witness-consciousness; Śvetāśvatara Upaniṣad 6.11 is the
  usual proof text, **M**).
- Sujato's notes show the early discourses answering exactly this. Note to SN 22.59:2.1,
  **V**: the Buddha moves "through successively more refined conceptions of self,
  culminating with the most subtle conception of the Upaniṣads, the identification of self
  with consciousness." Note to MN 2:8.5, **V**: "The method of negation was employed by
  Yājñavalkya to discard false, shallow views of the Self: “This Self is that which is not
  that, not that” ... Bṛhadāraṇyaka Upaniṣad 4.5.15". Note to MN 2:8.6, **V**, quoting
  Bṛhadāraṇyaka 2.4.14: "Through what should one know the Knower?"
- MN 22, segments 15.10 to 16.9, **V**: even the view "The cosmos and the self are one and
  the same. After death I will be that, permanent, everlasting, eternal, imperishable" is
  to be regarded as "This is not mine, I am not this, this is not my self."
- "All is oneness" is listed as one of four speculative cosmologies the Buddha sets aside:
  "“Well, is all oneness?” “‘All is oneness’: this is the third cosmology.”" (SN 12.48,
  segments 4.1 to 4.2, **V**,
  `BD/translation/en/sujato/sutta/sn/sn12/sn12.48_translation-en-sujato.json`.)
- The modern "Who am I?" and "To whom does this thought arise?" inquiry is Ramana
  Maharshi's (*ātma-vicāra*), an Advaita method (**M**).

### How to phrase a look-for-the-looker exercise without smuggling it in

The exercise itself is fine and is close to Hume's own report. The smuggling happens in the
sentence that interprets the result.

Do:

- Report only what turns up. "Whatever you find arrives as one more experience: a
  pressure, an image, a thought that says ‘I’."
- Then turn the same look on the looking. "And the noticing? See whether it stays, or
  comes and goes with what it notices." (This is MN 38's point: consciousness is named by
  what it depends on.)
- Leave the result open, as Hume does. "Perhaps you find something simple and lasting.
  Hume said he could not."
- Prefer "what does this depend on?" to "who is aware of this?". The early texts call the
  second "not a cogent question" (SN 12.12, **V**).

Do not:

- Say "that which sees cannot be seen", "you are the one who is aware", "you are the space
  in which it appears", "the witness", "pure awareness", "your true nature", "what you
  really are".
- Say "it is not the viewer" of each thing found. That sentence presupposes a viewer left
  over once every object has been set aside. It is the seer-and-seen discrimination of
  Advaita.
- Capitalise Awareness or Consciousness.
- End on "To whom does it appear?" as though it had an answer waiting. If the line stays,
  let the film undercut it: the question may be the last place the assumption hides.

If the film *wants* the awareness reading on the table, name it honestly as a third
tradition's answer, and say the early Buddhist reply is that the knowing, too, is
conditioned and not to be taken as "mine".

---

## 6. Popular science: what to avoid and what is safe

### "Every atom in your body is replaced every seven years"

**Status: no scientific source.** I found no study that says this. There are two different
claims hiding in it.

- *Atoms.* The claim that about 98 percent of the body's atoms are replaced each year goes
  back to Paul C. Aebersold of Oak Ridge, discussed in the Smithsonian Institution's annual
  report in the early 1950s and repeated by *Time* and, decades later, NPR (**SP**; I could
  not read the report, and it rests on early radio-tracer estimates). No one has measured
  "every atom".
- *Cells.* Kirsty Spalding, Jonas Frisén and colleagues dated cells by the carbon-14 that
  atmospheric bomb tests put into DNA: "Retrospective birth dating of cells in humans",
  *Cell* 122 (2005), pp. 133 to 143. The search tool reports the paper finding that
  "nonneuronal cells are exchanged" while "occipital neurons are as old as the individual",
  and a 2006 follow-up in *PNAS* (Bhardwaj and others) finding that cortical "neurons are
  approximately as old as the individual" (**SM**). Press coverage of that work said most
  body cells are under ten years old (**SP**); "seven to ten years" comes from the
  coverage, not from a measured whole-body average.

**What persists** (so "every" is false):

- Neurons of the cerebral cortex (Spalding 2005; Bhardwaj 2006; **SM**).
- Heart muscle: "cardiomyocytes renew, with a gradual decrease from 1% turning over
  annually at the age of 25 to 0.45% at the age of 75. Fewer than 50% of cardiomyocytes are
  exchanged during a normal life span." Bergmann and others, "Evidence for cardiomyocyte
  renewal in humans", *Science* 324 (2009), pp. 98 to 102 (**SM**, abstract).
- The core of the lens of the eye: its crystallin proteins form "around the time of birth"
  with very little later turnover. Lynnerup and others, "Radiocarbon dating of the human
  eye lens crystallines reveal proteins without carbon turnover throughout life", *PLoS
  ONE* 3 (2008), e1529 (**SM**).
- Tooth enamel, which has no living cells once formed (**SP**).
- The method itself proves the point: carbon-14 dating of DNA only works because the DNA
  of a non-dividing cell keeps the carbon atoms it was built with.

**What does turn over, and how fast:** about 330 billion cells a day, roughly 80 grams,
about 86 percent of them blood cells. Sender and Milo, "The distribution of cellular
turnover in the human body", *Nature Medicine* 27 (2021), pp. 45 to 48 (**SM**: "0.33 ±
0.02 × 10^12 cells" per day; "80 ± 20 grams").

**Safe sentence:** "Most of the matter in your body is exchanged as you live, the blood in
months, much else in years; but not all of it. Many of the neurons you are thinking with,
and the core of the lens you are seeing through, are as old as you are."

**Even better for this film:** the exception is philosophically more interesting than the
myth. The brain cells persist and the sense of self still cannot find a fixed thing to rest
on. And Hume's own example, the republic that changes "its members" and "its laws and
constitutions" and stays the same republic, makes the point without any biology.

**Avoid:** "every atom", "every cell", "seven years", "you are literally a different
person". Also avoid attributing a ship-of-Theseus argument to the Buddha.

### Memory as reconstruction

**Supported:** remembering is constructive. Bartlett, *Remembering* (1932); Loftus and
Palmer (1974); Elizabeth Loftus, "Planting misinformation in the human mind: a 30-year
investigation of the malleability of memory", *Learning & Memory* 12 (2005), pp. 361 to
366 (**SM** that the review exists and is about post-event misinformation altering
reports); Schacter and Addis, "The cognitive neuroscience of constructive memory", *Phil.
Trans. R. Soc. B* 362 (2007) (**M**).

**Overstated:** "every time you remember something you rewrite it" or "you only remember
the last time you remembered". This leans on reconsolidation: Nader, Schafe and LeDoux,
*Nature* 406 (2000), showed in rats that reactivating a fear memory "returned the memory
to a labile state" in which a drug could disrupt it (**SM**). That is a conditional finding
about one kind of memory in rodents under drug blockade. Human evidence is narrower and
depends on timing and memory type (**SP**).

**Safe sentence:** "Memory does not replay the past. It rebuilds it each time, from
fragments, which is why a memory can be vivid, confident and wrong."

**Note for the Hume section:** do not say "Hume thought memory makes the self". He says
memory mostly *discovers* the chain of causes and that we extend our identity beyond what
we remember ("to give a reason why we can thus extend our identity beyond our memory",
T 1.4.6.20, **V** on `GB` with an OCR slip). That was his objection to Locke.

### Split-brain

**The textbook story:** after surgery cutting the corpus callosum, each hemisphere can be
shown things the other cannot report, and the speaking hemisphere invents explanations
(Sperry; Gazzaniga's "interpreter"; **M**).

**The current state:** Pinto and others, "Split brain: divided perception but undivided
consciousness", *Brain* 140 (2017), pp. 1231 to 1237, tested two patients and argued that
perception is split without two independent conscious agents (**SM**). De Haan and
colleagues, "Split-Brain: What We Know Now and Why This is Important for
Understanding Consciousness", *Neuropsychology Review* 30 (2020), pp. 224 to 233: the
abstract says the consensus is that the evidence is insufficient to settle whether
split-brains have split consciousness, and that the answer may not be a simple yes or no
(**SM**).

**Safe sentence:** "When the bridge between the two halves of the brain is cut, tests can
show each half responding to things the other cannot report. Whether that makes two
streams of experience or one is still argued over."

**Avoid:** "split-brain patients have two selves", "two minds in one skull", presented as
fact. Also avoid using it at all unless it earns its place; the film's argument does not
need it.

### General rule

Hume's and the Buddha's arguments are introspective and conceptual. They do not need
neuroscience to prop them up, and "science has proved there is no self" is false. If a
science line is used, it should illustrate change and construction, not clinch the case.

---

## 7. Indra's net

**It is Mahāyāna, and specifically Chinese Huayan. It is not early Buddhism, and it is not
Hume.**

- The image of a net of jewels each reflecting all the others belongs to the tradition of
  the *Avataṃsaka* (Flower Ornament) *Sūtra*, a Mahāyāna scripture, and was worked out by
  the Huayan school in China between the sixth and eighth centuries. Dushun (557 to 640) is
  counted as the first patriarch and Fazang (643 to 712) as the third and the great
  systematiser. (**SP**: search summaries of the Wikipedia article "Indra's net", the IEP
  entry "Fazang", `https://iep.utm.edu/fazang/`, and the Stanford Encyclopedia entry
  "Huayan Buddhism", `https://plato.stanford.edu/entries/buddhism-huayan/`. None fetched.)
- The sūtra itself mentions the net "a number of times", briefly. The extended simile that
  everyone quotes is the Huayan teachers' elaboration (**SP**). The fullest classical
  statement is in a treatise attributed to Dushun, translated in Thomas Cleary, *Entry into
  the Inconceivable* (1983); Fazang uses the net in his own works (**M** for both; I could
  not check the texts).
- **The famous English paragraph is not scripture.** "Far away in the heavenly abode of the
  great god Indra, there is a wonderful net ..." is Francis H. Cook's own prose, from
  *Hua-yen Buddhism: The Jewel Net of Indra* (Pennsylvania State University Press, 1977),
  p. 2 (**SP** that the opening words are Cook's 1977 description; the page number is
  **M**). It is copyrighted. It is routinely miscredited to the Avataṃsaka Sūtra or to "the
  Buddha".
- The older Vedic "net of Indra" (Atharva Veda) is a weapon or snare, a different idea
  (**SP**).
- What it teaches, mutual interpenetration of all things, is a different doctrine from the
  early Buddhist dependent origination, which is a specific sequence of conditions for
  suffering. And the early discourses list "All is oneness" among views to avoid (SN 12.48,
  **V**, quoted in section 5).

**For the script:** if the net appears, caption it "Huayan Buddhism, China, 7th century",
do not put it in the Buddha's mouth, do not display Cook's paragraph, and do not use it to
say "we are all one". Lines such as "this moment of you leans on everything that is not
you" are fine as the narrator's own reflection if they are not attributed to the early
texts.

---

## 8. Derek Parfit

### The passage

*Reasons and Persons* (Oxford: Clarendon Press, 1984), Part Three, Chapter 13 "What Does
Matter", section 95 "Liberation from the Self", p. 281. The search tool confirmed from the
book's table of contents that section 95 is titled "Liberation From the Self" and begins on
p. 281, where Chapter 13 also begins (**SM**).

The text, **from memory, checked in part by search**:

> "Is the truth depressing? Some may find it so. But I find it liberating, and consoling.
> When I believed that my existence was such a further fact, I seemed imprisoned in myself.
> My life seemed like a glass tunnel, through which I was moving faster every year, and at
> the end of which there was darkness. When I changed my view, the walls of my glass tunnel
> disappeared. I now live in the open air. There is still a difference between my life and
> the lives of other people. But the difference is less. Other people are closer. I am less
> concerned about the rest of my own life, and more concerned about the lives of others."

Status by sentence:

- **SM** (echoed back by the search tool from pages quoting Parfit): "When I believed that
  my existence was such a further fact, I seemed imprisoned in myself. My life seemed like
  a glass tunnel, through which I was moving faster every year, and at the end of which
  there was darkness."; "I now live in the open air."; "There is still a difference between
  my life and the lives of other people."; "But the difference is less."
- **M** (not echoed): the first three sentences ("Is the truth depressing? ... and
  consoling."); "When I changed my view, the walls of my glass tunnel disappeared."; the
  last two sentences.
- `verified = false` for the whole. I did not see the page. Someone must check a printed
  copy before a word of it is shown or spoken. Some later printings repaginate.

### "Buddha would have agreed"

- p. 273: "As Appendix J shows, Buddha would have agreed." (**SM**: two scholarly articles
  cite "Buddha would have agreed" to Parfit 1984, p. 273, and a third source gives the
  sentence with "As Appendix J shows".) From memory, the lines that follow are: "The
  Reductionist View is not merely part of one cultural tradition. It may be, as I have
  claimed, the true view about all people at all times." The last clause, "the true view
  about all people at all times", is **SM**; the rest is **M**.
- p. 280: "Nagel once claimed that it is psychologically impossible to believe the
  Reductionist View. Buddha claimed that, though this is very hard, it is possible. I find
  Buddha's claim to be true." (**SM**: the search tool matched my wording and located it at
  p. 280.)
- Appendix J, "Buddha's View", near pp. 502 to 503 (one article cites pp. 501 to 502;
  **SP**), consists of short extracts from later Buddhist sources: Vasubandhu via
  Stcherbatsky, and the *Visuddhimagga* (**SP** for the Visuddhimagga, **M** for the rest).
- Parfit writes "Buddha", without the article.

### Cautions

1. **Copyright.** Parfit died in 2017. The book is in copyright (© Derek Parfit 1984) and
   will be for decades. The glass-tunnel paragraph is about 110 words and is the most
   quoted passage in the book. A short attributed quotation in a film that discusses it is
   the kind of use that quotation and fair-dealing exceptions exist for, but that is a
   judgement for the film's owner, not a fact I can certify. Safer: quote one or two
   sentences with full attribution on screen, or paraphrase and name him. Do not show the
   whole paragraph as a text card. This is not legal advice.
2. **What he was agreeing with.** Parfit's "Buddha" is the reductionist reading drawn from
   Abhidharma and commentarial sources, not the Vacchagotta silence. Scholars who accept
   the comparison (Siderits) and those who qualify it both note this (**SP**).
3. **Parfit did not say persons do not exist.** His claim is that a person's existence
   consists in a body, a brain and a series of connected events, that there is no "further
   fact", and that identity "is not what matters". (**M**, standard.) "Parfit showed the
   self is an illusion" is the same error as with Hume.
4. He is a third voice. Introduce him as such: a twentieth-century Oxford philosopher who
   reached a similar view by argument and said the Buddha would have agreed.

---

## 9. Risk for vulnerable viewers

### Is there a risk?

Small for a few minutes of guided looking in a film; not zero; and worth one sentence.

- **A translator-monk's warning, in a CC0 source.** Sujato's note to SN 22.59:6.8, **V**
  (`BD/comment/en/sujato/sutta/sn/sn22/sn22.59_comment-en-sujato.json`):

  > "This metaphysical “self” has only a contingent relationship with the empirical “self”
  > of psychology or popular usage. The psychological self grows and changes, and must
  > develop emotional wholeness and coherence for a person to become a healthy individual.
  > If someone with a fractured psychological self latches on to the Buddhist teaching of
  > no metaphysical self, they can easily mistake one for the other, leading to further
  > disintegration of the psyche. That is why contemplation of not-self is recommended for
  > those who have practiced *samādhi*, a state of deep emotional integration."

- **Research on meditators.** Lindahl, Fisher, Cooper, Rosen and Britton, "The varieties of
  contemplative experience: A mixed-methods study of meditation-related challenges in
  Western Buddhists", *PLoS ONE* 12(5) (2017), e0176239: interviews produced "a taxonomy of
  59 meditation-related experiences across 7 domains", one of which is "sense of self"
  (**SM**). Lindahl and Britton, "‘I Have This Feeling of Not Really Being Here’: Buddhist
  Meditation and Changes in Sense of Self", *Journal of Consciousness Studies* 26 (2019),
  pp. 157 to 183, distinguish six kinds of change, from change in narrative self to "loss
  of sense of basic self", and report that the more global changes went with more distress
  (**SM** for the categories; the finding is from a truncated summary, **SP**). These are
  mostly intensive practitioners, often on retreat, not people watching a video.
- **How common are adverse effects of meditation in general?** Farias, Maraldi, Wallenkampf
  and Lucchetti, "Adverse events in meditation practices and meditation-based therapies: a
  systematic review", *Acta Psychiatrica Scandinavica* 142 (2020), pp. 374 to 393: 83
  studies, 6,703 participants, total prevalence of adverse events 8.3 percent (3.7 percent
  in experimental studies, 33.2 percent in observational ones); the commonest were anxiety,
  depression and cognitive anomalies (**SM**; one summary gives 8.1 percent).
- **Depersonalisation itself.** Transient depersonalisation or derealisation is common in
  the general population (lifetime 26 to 74 percent); the disorder is found in about 1 to 2
  percent (Hunter, Sierra and David, systematic review, 2004; MSD Manual; a 2023 review
  puts it nearer 1 percent) (**SM**). For people who already have it, the feeling of being
  unreal or absent is frightening, not freeing. A film that tells them "see, there is no
  one there" can land badly.

### What responsible framing looks like

One sentence, spoken before the first exercise or placed in the description:

> "This is an invitation to look, not an instruction to let go of anything: if the looking
> turns unsettling rather than interesting, stop, feel your feet on the floor, and leave it
> for another day."

Supporting choices, all cheap:

- Keep the frame the draft already has: "Set them aside for a few minutes. You can have
  them back."
- Say what is *not* being claimed (section 2): the person, the name, the people you love,
  remain.
- Keep the silences short and return to ordinary sensation afterwards (sound, breath,
  weight).
- Do not use imagery or language of dissolving, disappearing, dying, emptiness as void, or
  "there is no one here".
- Do not promise an experience or a cure.

---

## 10. Checklist: ten rules for the script

1. **Do** say "not-self" of things looked at ("this is not mine, I am not this, this is not
   my self"). **Do not** say "the Buddha taught there is no self", "you do not exist" or
   "the self is an illusion".
2. **Do** tell the whole Vacchagotta episode: the silence *and* the reasons (either answer
   sides with an extreme; "all things are not-self"). **Do not** present the silence as
   agnosticism, as a hidden Self, or as proof that not-self is only a technique.
3. **Do** keep the person at the conventional level in every scene: the name works, the
   chariot carries the king, deeds have owners. **Do not** let any line imply that
   responsibility, love or memory are unreal.
4. **Do** say Hume "looked for a simple, unchanging self and could not find one", and
   "called our identity a fiction of the imagination". **Do not** say he "proved" there is
   no self, denied that persons exist, or called his view "the bundle theory".
5. **Do** show the Appendix as a doubt about his *explanation* of how the bundle hangs
   together. **Do not** say he retracted the search or changed his mind about the result.
6. **Do** mark at least one real difference aloud: Hume went back to dinner and
   backgammon and thought the feeling of self could not be shaken; the Buddha taught a path
   on which it can, bound up with craving, karma and rebirth. **Do not** say they "reached
   the same conclusion" or hint that Hume got it from Buddhism.
7. **Do** phrase the exercise as a report of what turns up, and turn the same look on the
   noticing. **Do not** say "you are the awareness", "the witness", "that which sees cannot
   be seen", or "it is not the viewer".
8. **Do** attribute each image to its real home: the chariot to the nun Vajirā and to
   Nāgasena (about 2,000 years ago, a later text than the Buddha), momentariness to the
   Abhidharma, Indra's net to Huayan China, the glass tunnel to Parfit (1984). **Do not**
   put any of them in the Buddha's mouth, and do not display Francis Cook's paragraph as
   scripture.
9. **Do** keep science to hedged illustration ("most of the body's matter is exchanged, but
   not all"; "memory rebuilds"). **Do not** say "every atom", "every cell", "seven years",
   "two selves in a split brain", or "science has shown there is no self".
10. **Do** display only public-domain or CC0 wording, exactly as sourced (Hume's 1739 to
    1740 text; Rhys Davids 1890; Sujato), credit it, and include the one-sentence
    invitation in section 9. **Do not** display Bodhi, Thanissaro, Horner, Cook or more
    than a line or two of Parfit, and do not put quotation marks round a paraphrase.

---

## 11. Notes against the director's draft (`script/draft-director.md`, an early script since replaced by `script/narration.py`)

The draft is already more careful than most. It may have moved on since I read it. These
are the places a reviewer would mark.

1. **Section 2, "It is one more thing in view. It is not the viewer."** The second
   sentence assumes a viewer distinct from everything viewed. See section 5. Suggested:
   "It is one more thing in view. And the viewing? Look for that too."
2. **Section 3, "What we call a self, he said, is ‘nothing but a bundle or collection ...’"**
   Hume's subject is "the rest of mankind": "they are nothing but a bundle or collection of
   different perceptions". Either quote from "I may venture to affirm of the rest of
   mankind, that they are ..." or introduce it as "Of everyone else, he wrote, they are
   ‘nothing but ...’".
3. **Section 4, "Some two thousand years earlier".** King Menander ruled in the second
   century BCE and the dialogue was composed later, so the gap to Hume's 1739 is nearer
   eighteen or nineteen centuries (**M**; my search budget ran out before I could confirm
   the dates). "About two thousand years ago" (from now) is safe. Also: it is a literary
   dialogue, not a transcript.
4. **Section 4, Nāgasena's speech in quotation marks.** "I am called Nāgasena ... But that
   is only a name, a designation. No person is found there." is a paraphrase. "No person
   is found" does render the Pali *na hettha puggalo upalabbhati* (**V**), but Rhys Davids
   has "this, Sire—Nāgasena and so on—is only a generally understood term, a designation
   in common use. For there is no permanent individuality (no soul) involved in the
   matter." (**V**). Either use his words or drop the quotation marks.
5. **Section 4, Vajirā's verse.** The draft's wording ("Just as, with an assemblage of
   parts, the word ‘chariot’ is used, so, when the aggregates are present, there is the
   convention ‘a being’") is almost word for word Bhikkhu Bodhi's copyrighted translation
   (**M**). Replace with Sujato (CC0, section 2 above) or Rhys Davids's version inside the
   Milinda (public domain, **V**): "Just as it is by the condition precedent / Of the
   co-existence of its various parts / That the word ‘chariot’ is used, / Just so is it
   that when the Skandhas / Are there we talk of a ‘being.’" The draft's sentence "A nun
   named Vajirā had already put it in a verse" is correct.
6. **Section 5, "The Buddha counted five."** Fine. "consciousness is like a magic trick":
   Sujato has "consciousness like an illusion" and "an illusionist ... was to demonstrate
   an illusion at the crossroads" (SN 22.95, **V**). "Magic trick" is fair as paraphrase,
   not as quotation.
7. **Section 6, the lamp.** Matches Mil 3.2.1 (**V**). Consider adding Nāgasena's "I
   should say that I am the same person" so that "neither the same nor another" is not
   heard as "not the same".
8. **Section 7, "the Buddha was silent"**, with "Is there a self?". See the translation
   trap in section 1. And add the reasons, in one line, or the silence will be heard as
   "he did not know".
9. **Section 7, "Not-self is not a belief to adopt. It is an invitation to look".** This is
   Thanissaro's reading stated as fact. Most scholars hold it is both a way of looking and
   a claim ("all things are not-self" is called a law of nature). Suggested: "Not-self is
   not offered first as a belief. It is offered as a way of looking ..."
10. **Section 7, Hume "admitted he could not make it hold together".** True of his
    explanation, not of his result. One clause fixes it: "he could not explain what binds
    the bundle".
11. **Section 8, "The early texts call it laying the burden down."** They do (SN 22.22,
    **V**), but there the burden is the five aggregates as grasped, put down by the ending
    of craving, and the bearer is "the individual". Keep the line; do not gloss it as
    "dropping the self".
12. **Section 8, Hume and backgammon.** In context this is Hume *escaping* a sceptical
    melancholy he could not reason his way out of, not Hume at peace with what he found.
    Set beside "laying the burden down" it invites the false reading that both men were
    freed by the insight. Use it instead as the honest contrast (rule 6).
13. **Section 9, "To whom does it appear?"** This is the form of Ramana Maharshi's
    self-inquiry, and the early discourses call "who feels?" "not a cogent question"
    (SN 12.12, **V**). If it stays as the last line, it should be heard as a question the
    film has taught the viewer to distrust.

---

## 12. What I did not check

- **No encyclopedia or journal page was read.** Every Stanford Encyclopedia, Internet
  Encyclopedia, PubMed and journal item above is SM or SP at best. Hosts that need to be
  allowed to finish the job: `plato.stanford.edu`, `iep.utm.edu`, `suttacentral.net`,
  `davidhume.org`, `pubmed.ncbi.nlm.nih.gov`, `pmc.ncbi.nlm.nih.gov`,
  `www.accesstoinsight.org`, `www.dhammatalks.org`, `archive.org`.
- **Parfit, p. 281.** Not seen. About half the passage was echoed by search; the rest is
  memory. Page numbers for p. 273, p. 280 and Appendix J are from citing articles.
- **Bodhi's note 385** and the phrases "Is there a self?" (Bodhi, Thanissaro): gist
  confirmed by search, wording from memory.
- **Hume paragraph numbers** are from memory (the Gutenberg file has none). The Gutenberg
  wording is modernised and has OCR errors; nothing here should be copied to screen from
  it.
- **Who coined "bundle theory".** Not found.
- **The Stanford Encyclopedia "Hume" entry** (Morris and Brown): two searches failed to
  surface its treatment of personal identity. I cite nothing from it.
- **Conze 1963, Giles 1993, Collins 1982, Harvey 1995, Gombrich 2009, Wynne 2010, Garrett,
  Stroud, Ainslie, Ellis, Fogelin, Strawson:** known to me and confirmed to exist with
  roughly the positions stated; none read in this session.
- **Indra's net:** I did not see the Avataṃsaka passages, Dushun's or Fazang's texts, or
  Cook's page.
- **Menander's dates and the date of the Milindapañha:** from memory; the search budget ran
  out.
- **Rhys Davids's printed page** for the end of the chariot dialogue: I read SuttaCentral's
  edition of his text, which says it adopted his corrigenda and made "minor editorial
  changes". I did not compare it with the 1890 printing.
- **Licence of Sujato's notes.** The repository metadata I read states CC0 for the
  translations. The notes ship in the same repository and edition, and I believe they are
  covered, but I did not see a licence line that names the notes specifically. Attribute
  them if quoted.
- **Science numbers** are from abstracts as echoed by the search tool. The count of
  participants in Lindahl 2017 and the details of the Aebersold report are not confirmed.
- The search tool once suggested the glass-tunnel passage was Tolstoy's. It is not; that
  was the tool guessing after a failed match. I mention it only as a reminder of how far
  search summaries can be trusted.
