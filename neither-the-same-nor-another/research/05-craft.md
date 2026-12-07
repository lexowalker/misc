# Dossier 05: Craft references

Research date: 2026-12-07. Compiled by a research subagent for the film in this folder.
Scope: how others make films of this kind, the numbers that matter (pace, silence, reading
time, text size, loudness), ElevenLabs prompting, and caption conventions.

## 0. Read this first: what was and was not verified

Three things shaped this file.

1. **Web search was not available.** The workflow's shared search allowance was already
   spent when I started. No search of mine returned a result.
2. **Direct fetching was blocked** for `elevenlabs.io`, `www.youtube.com` and
   `partnerhelp.netflixstudios.com` (outside this session's network allowlist). I stopped
   after three hosts, as the tool instructs.
3. **Three routes did work**, and everything marked V below comes from them:
   - `raw.githubusercontent.com`, exact file paths only. This gave first-party files from
     ElevenLabs (official skills repo and Python SDK), W3C (WAI media guide, WCAG),
     FFmpeg, SubtitleEdit, *The Nature of Code*, *The Book of Shaders* and one curated
     link list.
   - The ElevenLabs connector's own guide and schema tools (first-party; they spend no
     credits). I generated no audio.
   - This project's own files, which I measured.

| Label | Meaning | `verified` |
|---|---|---|
| **V** | I read these words in a file or tool output fetched in this session. | true |
| **C** | I computed or measured it in this session from the project's own files. The inputs are stated. | true for the arithmetic |
| **M** | From memory. Not corroborated in this session. | false |
| **J** | My judgment or a practitioner rule of thumb. No source is claimed. | false |

**Consequence for section 2.** The brief said to verify each link by search and not to
invent links. I could do neither for YouTube and Medium. So every film or essay in 2.2
carries a search link (which cannot be wrong) and, separately, the direct link as I remember
it, flagged **M**. Open each remembered link once before it goes into any credit or note.
I found no X posts I could stand behind, so none are listed.

## 1. Ten things to act on

1. **Length (C).** The working narration draft is 949 words plus 42 s of scripted silence.
   At a contemplative pace that is about 9:15 to 10:20, not 8:00. For 8:00 to 8:30 cut to
   roughly 750 to 820 words, or accept a film of about ten minutes. Arithmetic in 3.1.
2. **Pace (M, J).** Aim for 120 to 140 words per minute while speaking and 90 to 110
   overall once pauses are counted. Measure every take with `python3 -m tools.vo stats`.
3. **Silence (J, on M evidence).** A silence reads as a stall when the picture freezes
   *and* the sound drops out together. Keep both alive and a narration gap of 5 to 10 s is
   safe. Announce anything longer. The scripted 20 s silence needs a spoken signpost and a
   visible slow process on screen.
4. **Text size (C).** Cormorant Garamond has a very small x-height (0.386 em, measured).
   The engine's default quote size of 62 px is the bare equivalent of phone body text in
   full-screen landscape and is too small in the portrait player. Use 72 to 84 px for
   quotations and 36 to 40 px for small-caps attributions. The 46 px italic quote in
   `s02_search.py` and the 26 to 28 px labels are under the floor.
5. **Hairlines (C).** Cormorant's thin strokes are 0.019 em: 1.2 px at 62 px. That will
   shimmer and break under YouTube compression. EB Garamond, already in `assets/fonts`,
   has strokes twice as thick (0.038 em) and a slightly larger x-height. Use it for running
   quotations and keep Cormorant for the large title.
6. **Loudness (V, M).** Master to about -14 LUFS integrated with true peak at or under
   -1 dBTP. `audio/mix.py` currently targets -16, which YouTube will not turn up.
7. **Music under voice (V, C).** The mix puts the bed about 16 LU under speech while the
   narrator talks. W3C's accessibility figure is 20 dB. For phone speakers move to 18 to
   20 and let the bed rise in the gaps.
8. **ElevenLabs (V).** `eleven_v4` and `eleven_v3` have no speed control and no `<break>`
   tag: pace comes from `[slowly]`, `[pause]` and punctuation. A tag holds until the next
   one, so every separately generated clip must open with its tags again. Strip the
   script's `[silence 5s]` markers before sending: the model would treat them as tags.
9. **Pali names (V for the method).** On v4 and v3, write the name as IPA between
   slashes, for example `/ˌnɑːɡəˈseɪnə/`. On older models respell it. Table in 4.5.
10. **Captions (V, C).** `captions.srt` is close. Fix three things: one line is 45
    characters (limit 42), one cue runs 8.2 s (limit 7), and 19 gaps between cues are
    shorter than two frames.

## 2. Craft references

### 2.1 Generative imagery (read in this session)

**A. Daniel Shiffman, *The Nature of Code* (2024 p5.js edition), chapter 4, "Particle Systems".**
Site: <https://natureofcode.com/> (V: named in the book's own repository README).
Chapter text read at
`https://raw.githubusercontent.com/nature-of-code/noc-book-2/HEAD/content/04_particles.html` (V).
The chapter's public address is probably `natureofcode.com/particles/` (M, not checked).

- The definition this film can lean on. Shiffman quotes William Reeves, who coined the
  term at Lucasfilm in 1982 (V): "A particle system is a collection of many, many minute
  particles that together represent a fuzzy object. Over a period of time, particles are
  generated into a system, move and change from within the system, and die from the
  system." That is the film's argument stated as a rendering technique. Lesson: never
  draw an outline for the figure, the chariot or the flame. Let density do the drawing.
- Lifespan doubles as opacity (V): "With lifespan ranging from 255 to 0, it can
  conveniently double as the alpha transparency for the circle representing the particle.
  This way, when the particle is dead, it will have literally faded away." Lesson: give
  every mote a birth and a death with a soft fade. No pops. "Returns to motes" should be
  the same code path as ordinary mote death, only synchronised.
- The sprite matters more than the simulation (V): "Both images were generated from
  identical algorithms. The only difference is that each particle is drawn as a plain
  white circle in the image on the left, whereas each particle is drawn as a fuzzy blob in
  the image on the right."
- Additive blending and its cost (V): it "adds the pixel values of one layer to another,
  capping all values at 255. This results in a space-age glow effect, with the colors
  getting brighter and brighter as more layers are added together." Lesson (J): on a dark
  ground dense regions clip to white. Cap or tone-map density so that the bone-white text
  stays the brightest thing in frame.

**B. Patricio Gonzalez Vivo and Jen Lowe, *The Book of Shaders*, chapters 11 (Noise) and 13 (Fractal Brownian Motion).**
Site: <https://thebookofshaders.com/> (V). Chapters at `/11/` and `/13/` (V: the repository's
contents list links "Noise" to `11/` and "Fractional brownian motion" to `13/`). Read at
`https://raw.githubusercontent.com/patriciogonzalezvivo/thebookofshaders/HEAD/13/README.md`
and `.../11/README.md`. The book is "Copyright (c) Patricio Gonzalez Vivo, 2015 ... All
rights reserved" (V): quote sparingly.

- Drift should come from smooth noise, not per-frame random numbers (V): "This *smooth
  randomness* is a game changer for graphical engineers or artists - it provides the
  ability to generate images and geometries with an organic feeling."
- Three dials control how busy the motion feels (V): "By adding different iterations of
  noise (*octaves*), where we successively increment the frequencies in regular steps
  (*lacunarity*) and decrease the amplitude (*gain*) of the **noise** we can obtain a
  finer granularity in the noise and get more fine detail." Lesson (J): contemplative
  means few octaves and a slow time scale. Add octaves only where the script wants
  agitation (the "rapid succession" of the bundle passage), then take them away again.

**Also confirmed to exist, not read.** These appear, with these addresses, in the
curated list `terkelg/awesome-creative-coding` (V, read at
`https://raw.githubusercontent.com/terkelg/awesome-creative-coding/HEAD/readme.md`).
I verified only that the list carries the link.

- "On Generative Algorithms", Anders Hoff: <https://inconvergent.net/generative/>
- "Flow Fields, Part 1": <https://medium.com/@bit101/flow-fields-part-i-3ebebc688fd8>
- "Noise in Creative Coding": <https://varun.ca/noise/>
- "Working With Color in Generative Art", Tyler Hobbs: <https://www.tylerxhobbs.com/words/working-with-color-in-generative-art>
- "Poetic Computation", talk by Zach Lieberman: <https://www.youtube.com/watch?v=bmztlO9_Wvo>

One more, from memory only (M): Robert Bridson and others, "Curl-Noise for Procedural Fluid
Flow" (SIGGRAPH 2007). Taking the curl of a noise field gives a divergence-free flow, so
particles swirl without bunching into sinks. It is the standard way to make drifting motes
look like one medium.

### 2.2 Films and essays on the form (all from memory)

Lessons below are my paraphrase of pieces I know. None was re-watched or re-read in this
session. "Search" links are safe. "Remembered" links are unverified.

**1. Evan Puschak (Nerdwriter), "How YouTube Changed The Essay", TEDx talk, 2016.**
Search: <https://www.youtube.com/results?search_query=Evan+Puschak+How+YouTube+Changed+The+Essay+TEDx>.
Remembered (M): `https://www.youtube.com/watch?v=ald6Lc5TSk8`.

- An essay is an attempt (Montaigne's *essai*), not a proof. The form gives licence to
  think aloud and to end without a verdict. That suits a film whose last move is "look
  again".
- He borrows Aldous Huxley's three poles of the essay: the personal, the concrete and
  factual, and the abstract and universal. The best essays touch all three. Here: your
  own experience now, a chariot and a flame, and identity as such.
- Picture, word and sound should each carry something the others do not.

**2. Tony Zhou and Taylor Ramos, "Postmortem: Every Frame a Painting" (Medium, 2017), with their video "F for Fake (1973): How to Structure a Video Essay" (2015).**
Search: <https://www.google.com/search?q=Postmortem+Every+Frame+a+Painting+Tony+Zhou+Medium>.
Remembered (M): `https://medium.com/@tonyszhou/postmortem-1b338537fabc` and
`https://www.youtube.com/watch?v=1GXv2C7vwX0`.

- Join beats with "therefore" or "but", never "and then" (the rule they take from Trey
  Parker and Matt Stone). Each movement of the film should be forced by the one before:
  you looked and found only perceptions, *therefore* what is the thing we call a self,
  *but* it still feels like one.
- Keep two lines of thought running and cut from one to the other when the first peaks.
  This film has two ready-made: Hume and the Buddhist texts.
- Make the argument in the edit. If the piece works as well with eyes closed, it is a
  lecture with pictures. Cut whatever the audience already knows.

**3. Kurzgesagt, "How to Make a Kurzgesagt Video in 1200 Hours" (about 2020), and "What Are You?" (2014).**
Search: <https://www.youtube.com/results?search_query=How+to+Make+a+Kurzgesagt+Video+in+1200+Hours>
and <https://www.youtube.com/results?search_query=Kurzgesagt+What+Are+You>.
Remembered (M): `https://www.youtube.com/watch?v=uFk0mgljtns` and
`https://www.youtube.com/watch?v=JQVmkDUkZT4`.

- Script first and locked. Research, drafts and outside review come before any picture.
  Changing words after animation is the expensive mistake.
- "What Are You?" is the closest sibling to this film: a few concrete thought experiments
  about what you are made of, each changing one variable, addressed to "you", ending on
  an open question. It runs under five minutes and never names a doctrine.
- One consistent visual vocabulary lets hard ideas feel safe. This film's "one substance"
  rule is the same idea.

**4. melodysheep (John D. Boswell), "TIMELAPSE OF THE FUTURE: A Journey to the End of Time" (2019).**
Search: <https://www.youtube.com/results?search_query=melodysheep+Timelapse+of+the+Future>.
Remembered (M): `https://www.youtube.com/watch?v=uD4izuDMUQA`.

- One strict formal device holds the whole film: an on-screen clock that keeps
  accelerating. The viewer always knows where they are, which buys long wordless
  stretches. This film's equivalent could be the mote count or a single slow orbit.
- Music first. Words are sparse and placed like quotations, with long passages of score
  and image alone.
- Arcs come from changes of scale and density, not from cutting faster.

**5. Sam Harris, guided inquiry in the Waking Up app ("look for the looker"), and Douglas Harding's pointing experiments (*On Having No Head*, 1961; The Headless Way).**
Search: <https://www.google.com/search?q=Sam+Harris+look+for+the+one+who+is+looking+guided+meditation>
and <https://www.google.com/search?q=Douglas+Harding+headless+way+pointing+experiment>.
Remembered (M): `https://www.wakingup.com/` and `https://www.headless.org/`.

- The unit is: settle on one plain sense object, give one short instruction in the
  imperative, then stop talking at once. The silence is the content.
- Afterwards describe what may have been found without leading: "see whether", not
  "you will notice".
- Short looks, repeated, work better than one long one. Two or three looks of 5 to 10 s
  will do more than a single 30 s gap, and are much safer on YouTube.
- For the film (J): during a look, the picture should recede, not perform. Give the eye
  nothing new to parse.

**6. After Skool (Mark Wooding), hand-drawn animations of Alan Watts talks; and Trey Parker and Matt Stone's animation of Watts, "Music and Life".**
Search: <https://www.youtube.com/results?search_query=After+Skool+Alan+Watts>
and <https://www.youtube.com/results?search_query=Alan+Watts+Music+and+Life+animation>.
Remembered (M): `https://www.youtube.com/@AfterSkool` and
`https://www.youtube.com/watch?v=ERbvKrH-GC4`.

- One image per idea, arriving with the phrase or just after it, never before.
- Build a single growing picture and move across it. Do not cut between unrelated ones.
- Watts's own pacing is the model for the narrator: unhurried, conversational, with
  real pauses before the point lands.

**Also (M):** Charles and Ray Eames, *Powers of Ten* (1977). Nine minutes, one continuous
move, a calm narrator, a counter on screen, one step every ten seconds. The classic proof
that a strict metronome and a single device can carry a contemplative film.
Search: <https://www.youtube.com/results?search_query=Powers+of+Ten+1977+Eames+Office>.
Remembered: `https://www.youtube.com/watch?v=0fKBhvDjuy0`.

## 3. The numbers

### 3.1 Narration pace

| Kind of speech | Words per minute | Status |
|---|---|---|
| Conversational English | about 150, range 120 to 180 | M |
| Audiobooks (recommended) | 150 to 160 | M: the figure Wikipedia's "Words per minute" gives, citing Williams (1998) |
| Slide presentations | 100 to 125 | M: same source |
| Guided meditation scripts | about 100 to 130 | M, J: convention, no study known to me |
| Default of a common speech synthesiser (espeak-ng) | 175 | V: its manual says "Speed in words per minute, default is 175" |
| This film's placeholder timeline | 105 while speaking, 77 overall | C |

W3C's guidance for media gives no number, only (V): "Speak as slowly as appropriate. This
will enable listeners to understand better, and make the timing better for captions and
sign language." and "Pause between topics."

**Recommendation (J).** 120 to 140 wpm while speaking (the articulation rate), 90 to 110
wpm overall. Below about 110 a synthetic voice starts to sound drugged, not calm. Above
145 the viewer cannot do the looking the script asks for.

**What that means for length (C).** Measured: the working draft (`narr_final.txt` in the
session scratchpad, 04:16) is 949 words with silences of 5, 10, 7 and 20 s. The two scenes
already in `script/script.json` average 17 words a clip and 1.43 s between clips. Scaled
up that is about 55 clips and 79 s of gaps. Allow 25 s for title and end holds.

| Articulation rate | Speech | + gaps 79 s + silences 42 s + holds 25 s | Total |
|---|---|---|---|
| 140 wpm | 407 s | 553 s | 9:13 |
| 130 wpm | 438 s | 584 s | 9:44 |
| 120 wpm | 475 s | 621 s | 10:21 |
| 105 wpm (the placeholder estimator) | 542 s | 688 s | 11:28 |

Working backwards from 8:00: 480 - 146 = 334 s of speech, which is 724 words at 130 wpm
or 780 at 140. `TREATMENT.md` allows 800 to 950 words in "eight to nine minutes". Those two
figures do not fit together at this pace.

### 3.2 How long can a silence run?

I know of no study that measures when a viewer decides playback has stalled. These are the
nearest anchors, all from memory (M):

- **Interface response limits** (Miller 1968; Nielsen, "Response Times: The 3 Important
  Limits"): 0.1 s feels instant, 1 s keeps the flow of thought, 10 s is the limit for
  holding attention without feedback.
- **Video start-up** (Krishnan and Sitaraman, 2012, on 23 million plays): viewers begin
  to abandon after 2 s of start-up delay, and each further second loses about 5.8% more.
  A frozen picture is read as a fault within a couple of seconds.
- **Conversation** (Koudenburg, Postmes and Gordijn, 2011): a 4 s silence in a
  conversation is long enough to feel that something has gone wrong.
- **Subtitling practice** (BBC Subtitle Guidelines, as I remember them): long speechless
  stretches can make viewers wonder whether the subtitles have failed, so a label such as
  "LONG PAUSE" or "INTRODUCTORY MUSIC" is inserted.

What follows from them (J): the stall signal is a frozen picture together with dead sound.
Remove both and the silence becomes part of the film.

| Narration gap | How it reads | Conditions |
|---|---|---|
| up to 2 s | a breath | none |
| 3 to 5 s | a deliberate pause | score continues |
| 6 to 10 s | "this is time for me to look" | the line before it is an instruction; score audible; picture visibly moving |
| 10 to 20 s | a sit | announce it in words; show a slow process with a visible end, such as a ring closing or motes settling; use once |
| over 20 s | the phone gets checked | avoid in a phone-first film |

Three rules (J). Never hold a fully static frame for more than about a second. Never let
the audio fall to digital silence: keep the bed within about 20 to 25 LU of the programme
level in the gaps. In the caption file, mark each long look with a cue such as
`(silence)` so that Deaf and hard-of-hearing viewers know nothing is being said.

The draft's silences are 5, 10, 7 and 20 s. The first three are fine as scripted. The 20 s
one needs the signpost and the visible process, or should become two looks of 8 to 10 s.

### 3.3 Reading time for on-screen words

- Silent reading of English prose by adults averages about 238 wpm for non-fiction,
  roughly 0.25 s a word (M: Brysbaert 2019 meta-analysis).
- Subtitle practice allows much more time, because the eye is also watching a picture.
  The old "six-second rule" (two full lines held for 6 s) is about 140 to 150 wpm, or
  0.4 s a word (M). The BBC asks for 160 to 180 wpm (M). Netflix caps English at 20
  characters a second for adults and 17 for children (M, with the numbers corroborated
  in SubtitleEdit's "Netflix (English)" profile: maximum 20 characters a second, optimal
  15, V).
- Viewers can follow 20 characters a second (M: Szarkowska and Gerber-Morón 2018), but
  that is a ceiling for drama, not a target for contemplation.

**Rule for this film (J).** Hold = 1.5 s + 0.45 s per word, and never under 3.5 s. Fades
sit outside the hold. When the narrator speaks the quotation, bring the text in just before
the first word and keep it at least 1.5 s after the last. Show the same words that are
spoken, or nothing: text that differs from the voice forces a choice between them.

Worked example (C): Hume's "I never can catch myself at any time without a perception,
and never can observe anything but the perception." is 19 words. Hold at least 10 s.
Spoken at 130 wpm it takes 8.8 s, so 11 to 12 s on screen is right. That is about 10
characters a second, in line with the 6 to 10 the project's captions already run at.

### 3.4 Minimum text size, 1080p frame, phone

**Method (C, on M inputs).** Legibility depends on the angle the lowercase x-height
subtends at the eye. Fluent reading needs roughly 0.2 degrees or more (M: Legge and
Bigelow 2011, who give 0.2 to 2 degrees as the fluent range). People hold phones at about
32 to 36 cm (M: Bababekova and others 2011). On a 6.1 inch phone the short side of the
screen is about 65 mm (M). So a 1080 px tall frame is 65 mm tall in full-screen landscape
and 36.6 mm tall in the portrait player. Apple's default body text, 17 pt, works out at
about 0.26 degrees at 33 cm, and its 11 pt minimum at about 0.17 (C, from remembered
point sizes and a remembered x-height for the system font).

**Measured from the project's font files (C):**

| Font | x-height / em | cap height / em | thinnest stroke / em |
|---|---|---|---|
| Cormorant Garamond | 0.386 | 0.623 | 0.019 |
| Cormorant Garamond Italic | 0.404 | 0.623 | 0.019 |
| EB Garamond | 0.409 | 0.658 | 0.038 |
| Inter Regular | 0.546 | 0.728 | 0.082 |

**Font size in px on a 1920x1080 frame needed to reach each angle (C):**

| Use | Landscape 0.2 (floor) | Landscape 0.25 (phone body text) | Landscape 0.3 (comfortable) | Portrait player 0.2 (floor) |
|---|---|---|---|---|
| Cormorant Garamond, lowercase | 50 | 62 | 74 | 88 |
| EB Garamond, lowercase | 47 | 58 | 70 | 83 |
| Inter, lowercase | 35 | 44 | 53 | 62 |
| Inter, all capitals | 26 | 33 | 39 | 47 |

**Against the current engine (C).** Default quote 62 px: exactly phone body text in
landscape, 0.14 degrees in the portrait player. The 46 px italic quote in
`scenes/s02_search.py`: 0.19 degrees in landscape, under the floor. The 54 px verse in
`s04_chariot.py`: 0.22. Attribution at 26 px capitals: 0.20, on the floor. Labels at 28
and 34 px: 0.21 and 0.26 if set in capitals, 0.16 and 0.19 if in lowercase.

**Recommendation (J).**

- Quotations: 72 to 84 px (6.7% to 7.8% of frame height). Never under 62.
- Attributions and labels in Inter capitals: 36 to 40 px. Never under 32.
- Line length: at 76 px, Cormorant fits about 51 characters in the middle 80% of the
  frame and EB Garamond about 53 (C). Keep quotation lines to 40 characters or fewer and
  break at phrase boundaries.
- Hairlines: at 62 px Cormorant's thin strokes are 1.2 px, at 84 px still 1.6 px (C).
  Strokes under about 2 px do not survive YouTube's 1080p encode over moving particles
  (J). EB Garamond at 76 px gives 2.9 px. Use EB Garamond for quotations, or thicken
  Cormorant, and keep Cormorant for the title at 120 px and up.
- Contrast: WCAG asks 4.5:1 for normal text and 3:1 for large text, where "18 point text
  or 14 point bold text is judged to be large enough to require a lower contrast ratio"
  (V). Bone white on near-black passes easily. The risk is motes passing behind the
  letters: keep a quiet zone or dim the motes under text.
- Position: keep text inside the central 90% of the frame and out of the bottom 15%,
  where the player draws captions and controls (M, J).
- Flashing: W3C says (V) "Avoid anything that flashes more than three times in any one
  second period." Relevant to the "rapid succession" passage.
- Upload at 1440p or 2160p if render time allows. YouTube gives higher resolutions a
  better codec and more bitrate, and dark gradients with fine particles are a worst case
  for compression (M, J; widely reported, not an official statement that I know of). A
  little dither or grain in the darks prevents banding.

### 3.5 Loudness

| Item | Value | Status |
|---|---|---|
| YouTube playback normalisation | about -14 LUFS integrated. Louder uploads are turned down. Quieter uploads are **not** turned up. "Stats for nerds" shows the offset as "content loudness". | M: widely measured. I know of no official YouTube page stating the number. |
| "Streaming video" preset in ffmpeg-normalize | -14.0 LUFS, loudness range target 7.0, true peak -2.0 dBTP: "the standard loudness level for video content" | V |
| Podcast preset, same tool, citing AES TD1004 | -16 LUFS, true peak -2.0 dBTP | V |
| AES TD1004.1.15-10 itself | target no louder than -16 and no quieter than -20 LUFS; peaks no higher than -1.0 dBTP | M |
| EBU R128 (broadcast) | -23 LUFS, maximum true peak -1 dBTP | M |
| Spotify and Apple Podcasts | -14 LUFS and -16 LUFS respectively, both with a -1 dB true-peak ceiling | M |
| FFmpeg `loudnorm` defaults | I = -24.0, LRA = 7.0, TP = -2.0. All three must be set explicitly. | V |
| YouTube upload audio | AAC-LC, 48 kHz, stereo, 384 kbps | M |

**Recommendation (J).** Integrated -14 LUFS, give or take half a unit. True peak at or
under -1.0 dBTP, checked after the AAC encode, since lossy coding can raise peaks by up to
about a decibel (M). The mix's current -1.5 dB ceiling is a sensible margin. Keep the
loudness range small, about 6 to 9 LU, because phone speakers and noisy rooms swallow quiet
passages.

`audio/mix.py` sets `TARGET = -16.0`. At -16 the film plays 2 dB quieter than everything
around it on YouTube. Change it to -14 and re-check the true-peak line of the `ebur128`
summary the script already prints.

### 3.6 Music under voice

- W3C, for accessibility (V): "make the background sounds at least 20 decibels lower than
  the foreground speech content (with the exception of occasional sounds that last for
  only one or two seconds)." This is WCAG 1.4.7, level AAA.
- Listening tests on television documentaries (M: Torcoli and others, Fraunhofer IIS, AES
  2019): recommend at least 10 LU between commentary and music, and at least 15 LU
  between commentary and ambience. Non-expert listeners wanted about 4 LU more separation
  than sound professionals did.
- This project now (C, from `audio/mix.py`): speech at -17 LUFS, bed at -27 before
  ducking, ducked about 6 dB under the voice. So roughly 16 LU while speaking and 10 LU
  in the gaps, before the final normalisation.

**Recommendation (J).** 18 to 20 LU under the voice while it speaks. In gaps longer than
about 1.5 s let the bed rise to 8 to 10 LU under the voice level, over about a second, so
the silences are full rather than empty. Measure the difference directly: loudness of the
music stem only over the stretches where the narration is active, against the speech-gated
loudness the script already computes.

Phone speakers (M, J): they reproduce little below about 250 Hz and are close to mono. A
drone built on low sines vanishes. Make sure the bed has harmonics between 300 Hz and 3 kHz,
dip the bed 2 to 4 dB around 2 to 4 kHz where speech consonants live, and listen once in
mono.

## 4. ElevenLabs: slow, warm, unhurried

Sources, all read in this session: the connector's model guide for `eleven_v3` and
`eleven_v4` (one shared "family" guide, **G**), the connector's parameter schema (**S**),
ElevenLabs' official skills repository (**K**), and docstrings in the official Python SDK
(**P**). Addresses in section 7.

### 4.1 Which model

From K (V): `eleven_v4` is "**Default.** Highest quality, emotional range, audio tags,
voice cloning accuracy". `eleven_v3` is the "Previous generation expressive model".
`eleven_multilingual_v2` is "Previous generation; most stable on very long-form
generations". Both v4 and v3 take audio tags. The v2 family does not: G says those models
"speak bracket text as words, so keep audio tags out."

Use `eleven_v4` unless a test shows a problem. Keep `eleven_multilingual_v2` in reserve:
it is the only one of the three with both a real speed control and `<break>` tags.

### 4.2 What controls delivery

| Control | v4 and v3 | Older models (multilingual v2, flash, turbo) |
|---|---|---|
| Pace | No speed setting. G: "`eleven_v4` and `eleven_v3` have none, so pace with `[slowly]` and `[pause]`." (K disagrees for v3, saying speed and style "work with v2 and v3 models only". The connector's v3 schema exposes only stability, so treat v3 as having none here.) | `speed`: "values less than 1.0 slow down the speech" (P). K gives the REST range as 0.25 to 4.0. |
| Pauses | G: "**Pauses** come from `[pause]` tags and ellipses; `<break>` is for the models in the next section." Tags listed: `[short pause]`, `[pause]`, `[long pause]`. K: "SSML is not supported on v4." | G: "For a precise pause, use `<break time="1.0s" />` (up to 3s), a few per script at most." |
| Punctuation | G: "Commas and periods create natural pauses. Ellipses (…) create longer thoughtful pauses. Em-dashes (—) create short beats." | same |
| Mood | Audio tags. G lists `[softly]`, `[slowly]`, `[warmly]` among others, and notes "calmer is `[softly]`, not `[slowly]`": mood and pace are separate asks. | `stability` up, `style` 0 to 0.1 for calmer (G) |
| Stability | v3 (S): three steps only, "Creative" 0, "Natural" 0.5, "Robust" 1. "Robust (1) for the steadiest, most consistent takes; Creative (0) for the most varied. Mood comes from audio tags. Values above 0.5 go to 1, below to 0." v4 (S): 0 to 1, default 0.5, "Higher (0.7 and up) for steadier, more consistent takes; lower (about 0.3) for more varied ones." | 0 to 1 |
| Similarity | v4 (S): "Higher (about 0.85) keeps the read closer to the selected voice; lower it if the take sounds strained or has artifacts." | 0 to 1 |
| Emphasis | G: "capitalize key words sparingly". For this film: do not. | same |

K's preset for "Audiobooks / Narration" (V): `stability=0.7`, `similarity_boost=0.5`.

How tags behave, from G (V):

- "Tags are free-form words in square brackets, placed right before the words they
  color." So `[calm]` is allowed, but the guide's own list has `[softly]`, `[slowly]` and
  `[warmly]`: prefer those.
- "A tag holds until the next one, so change tags where the delivery changes, not on
  every sentence."
- "**Describe how the line is spoken**, not what the speaker does. Stage directions like
  `[grinning]`, `[pacing]`, `[standing]`, or `[music]` are not performed."
- "**Plain words, no hyphens**".
- The guide's own meditation example: "[softly] [slowly] Breathe in… and let it go.
  [long pause] Notice how your shoulders feel."
- "**Voice choice is at least as important as the text.** Pick a voice whose character
  matches the intended delivery before iterating on wording."
- "**Longer passages give tags more room.** For a one-line script, offer a few takes."

### 4.3 A recipe for this film (J, built on the above)

1. **Voice first.** Choose a voice that is already slow, low and warm at rest. A tag can
   nudge a voice, not replace it. Audition two or three on one representative paragraph.
2. **Open every clip with the same two tags**, for example `[warmly] [slowly]`. The
   project generates clip by clip, and a tag does not carry across requests.
3. **Stability.** v4: 0.7. v3: start at Natural, go to Robust if tone drifts between
   clips. From memory of ElevenLabs' v3 prompting page (M): Robust responds less to tags,
   and Creative is "prone to hallucinations". Avoid Creative for narration.
4. **Write the pace into the text.** Short sentences. One thought per line. A full stop
   where a comma would do. Ellipses only where a trailing-off is wanted: they add
   hesitation as well as time.
5. **Put real silence in the edit, not in the model.** `[long pause]` has no stated
   length. The script's `after` values and `wait` items already do this properly.
6. **Short clips are the risky ones.** "Begin with nothing." and "What is left?" are one
   line each. Generate them inside a longer clip and cut, or choose between takes. The
   connector returns two takes by default (V, its voiceover guide), and says: "Never call
   creative_generate_speech again to retry. It starts and charges a second generation."
7. **If it is still too fast**, slow the finished clip 4% to 7% with a pitch-preserving
   stretch (`rubberband`, or FFmpeg `atempo=0.95`). Past about 10% it becomes audible.
8. **Measure every take**: `python3 -m tools.vo stats` reports `wpm` and
   `articulation_wpm`. Reject takes outside 115 to 145.

Example of text as sent (mine, not from a source):

```
[warmly] [slowly] The king's name is /mɪˈlɪndə/. The monk is called /ˌnɑːɡəˈseɪnə/. [pause] The king asks him a plain question.
```

API-level tools if the work moves from the connector to the SDK (V, docstrings in P):
`seed` ("best effort to sample deterministically ... Determinism is not guaranteed");
`previous_text` and `next_text` ("to improve the speech's continuity when concatenating
together multiple generations"); `convert_with_timestamps`; and a forced-alignment
endpoint ("get the timing information for each character and word in an audio file based
on a provided text transcript"), which could replace the pocketsphinx fallback in
`tools/vo.py`. Output: MP3 at 192 kbps needs the Creator tier and 44.1 kHz PCM or WAV
needs Pro (V). Take the best format the plan allows and resample to 48 kHz once.

### 4.4 Pitfalls

- **`[silence 5s]` in the script.** The working draft carries `[silence 5s]`, `[silence
  10s]`, `[silence 7s]` and `[silence 20s]` (C). On v4 and v3 any bracketed words are
  read as a direction. On v2 models they are spoken aloud (V, G). Strip them before
  sending.
- **Tags that reset.** A clip sent without its opening tags comes back in the voice's
  default manner, and the join is audible (J, following G).
- **No `<break>` on v4 or v3** (V). It may be read aloud or ignored.
- **Quotation marks.** The draft has 20 (C). Expressive models may "perform" quoted
  speech in a different voice (J, untested here). Try one clip with and without them. If
  the shift is unwanted, drop the marks from the text sent and keep them on screen.
- **Old spelling.** Send Hume in modern spelling ("removed", not "remov'd"). `'tis` is
  usually read correctly (J).
- **Numbers.** G: on v4 and v3 "keep them exactly as the user wrote them". The draft
  already spells out "seventeen thirty-nine", which is the safe form for a year.
- **Words with two readings, found in the draft (C).** "the king objects" (verb, stress
  on the second syllable); "aged twenty-seven" (one syllable); "a present image"
  (adjective, stress on the first). Listen to each. The cheap fix is a synonym:
  "the king protests", "at twenty-seven".
- **Do not put IPA into the captions.** G notes that the fix "replaces the word in the
  displayed text and captions" inside the connector. Keep one text for speech and one for
  display, as `tools/vo.py` already assumes.

### 4.5 Pali and other names

Method (V, G): "On `eleven_v4` and `eleven_v3`, replace the word with its IPA between
slashes ("Meet Siobhan" is sent as "Meet /ʃɪˈvɔːn/"). On other models, respell it ("Meet
Shih-VAWN")."

The transcriptions are mine, from the standard account of Pali sounds (M): short `a` is
the vowel of "but", `ā` of "father", `e` of "say", `c` is "ch", `ñ` is "ny", `v` is
between v and w, doubled consonants are held, and `th`, `ph`, `kh` are aspirated stops,
never English "th" or "f". Weight falls on long syllables. They agree with the ARPAbet
entries already in `tools/vo.py` (C).

| Name | IPA for v4 and v3 | Respelling for older models | Likely wrong reading |
|---|---|---|---|
| Nāgasena | `/ˌnɑːɡəˈseɪnə/` | Nah-guh-SAY-nuh | "nag-uh-SEE-nuh" |
| Milinda | `/mɪˈlɪndə/` | Mih-LIN-duh | "my-LIN-duh" |
| Milindapañha | `/mɪˌlɪndəˈpʌnjə/` | Mih-lin-duh-PUN-yuh | "pan-ha" with the a of "cat" |
| Vajirā | `/ˈvʌdʒɪrɑː/` | VUJ-ih-rah | "vah-JEER-uh" |
| Vacchagotta | `/ˌvʌtʃəˈɡɒtə/` | Vuch-uh-GOT-tuh | "vak-uh-GOT-uh" |
| Ānanda | `/ˈɑːnəndə/` | AH-nun-duh | "uh-NAN-duh" (common in English, acceptable) |
| Sāgala | `/ˈsɑːɡələ/` | SAH-guh-luh | "suh-GAH-luh" |
| Pāli | `/ˈpɑːli/` | PAH-lee | "PAL-ee" |
| anattā | `/əˈnʌtɑː/` | uh-NUT-tah | "AN-uh-tuh" |
| La Flèche | `/lɑː ˈflɛʃ/` | lah FLESH | "fletch" |
| Hume | `/hjuːm/` | Hyoom | usually right |

Test each name once in a short carrier sentence before the full run. If IPA in slashes
misfires on the chosen voice, the respelling is the fallback on any model.

## 5. Caption conventions

### 5.1 The SubRip (.srt) file

Plain UTF-8 text. Each cue is: a running number from 1; a timing line
`HH:MM:SS,mmm --> HH:MM:SS,mmm` (comma before the milliseconds); one or two lines of text;
a blank line (M, and the project's file already has this shape). Keep it plain: no
styling or position tags. W3C says (V): "The most common format for captions on the web is"
WebVTT, and "Other caption formats are: SRT and Timed Text Markup Language". YouTube
accepts both (M).

### 5.2 The numbers

| Rule | W3C WAI | Netflix English, as encoded in SubtitleEdit 4.0.3 | BBC | SubtitleEdit default |
|---|---|---|---|---|
| Characters per line | "Generally is is best to keep them under 32 characters per line." (V, typo in the original) | 42 (V) | about 37 (M) | 43 (V) |
| Lines | "Captions are one or two lines." (V) | 2 (V) | 2, 3 at need (M) | 2 (V) |
| Reading speed | none given | max 20 characters a second, optimal 15, max 240 wpm (V) | 160 to 180 wpm (M) | max 25, optimal 15 (V) |
| Minimum duration | none given | 833 ms, five-sixths of a second (V) | about 0.3 s a word (M) | 1000 ms (V) |
| Maximum duration | none given | 7007 ms (V) | none recalled | 8000 ms (V) |
| Gap between cues | none given | 83 ms, "2 frames for 23.976 fps videos" (V) | none recalled | 24 ms (V) |

The Netflix column is V for what SubtitleEdit's source code says and M for the claim that
it matches Netflix's own style guide, which I could not open. From memory the guide reads:
42 characters a line, two lines, up to 20 characters a second for adult programmes and 17
for children's, minimum five-sixths of a second, maximum 7 s, two frames between cues.

Line breaks (V, W3C): "Put a new sentence on a new line." and "If you need to break a
sentence into multiple segments, break it at a logical phrase." From memory of Netflix
(M): break after punctuation and before conjunctions and prepositions; do not split an
article from its noun or a first name from a last name; prefer the lower line longer.

Non-speech (V, W3C): "Put **non-speech sounds** in parentheses, lowercase, italics", and
"**Only include background music if** it's important to understand the content of the
video." W3C also warns that automatic captions are often wrong "sometimes in ways that
change the meaning". They will mangle the Pali names, so upload the file.

### 5.3 For this film (J)

- 42 characters a line at most, 37 or fewer preferred for phones. One or two lines.
- At most 17 characters a second. This film's pace gives 6 to 10 (C), so reading speed
  is not the constraint. Duration and line breaks are.
- Minimum 1 s, maximum 7 s. Split a longer cue at a clause.
- Gaps of at least two frames (67 ms at the project's 30 fps), or exactly zero.
- Time each cue to the voice: in with the first word, out up to half a second after the
  last. Do not hold a caption through a silence.
- For each scripted look, add a cue reading `(silence)`.
- Use the proper spellings with diacritics (Nāgasena). UTF-8 carries them.
- Burned-in quotations and captions will collide at the bottom of the frame. Keep
  quotations in the upper two-thirds.

### 5.4 The current `captions.srt`, measured (C)

33 cues covering the first two scenes. Longest line 45 characters (over 42). Never more
than two lines. Reading speed 6.0 to 10.3 characters a second, median 8.6. Durations 1.26
to 8.22 s (at least one over 7 s). 19 of the 32 gaps are under 83 ms, the shortest 39 ms,
which is 1.2 frames at 30 fps. Fixes: re-break the 45-character line, split the 8.2 s cue,
and snap gaps to two frames.

## 6. Not checked, and what would settle it

| Item | Would be settled by opening |
|---|---|
| Every link in 2.2 | `www.youtube.com`, `medium.com` |
| ElevenLabs' own prompting pages for v3 and v4 (minimum prompt length, the wording on Creative, Natural and Robust, pronunciation dictionaries) | `elevenlabs.io` |
| Netflix English Timed Text Style Guide | `partnerhelp.netflixstudios.com` |
| BBC Subtitle Guidelines, including its device font-size table and the "long pause" label | `www.bbc.co.uk` |
| YouTube upload settings and caption formats | `support.google.com` |
| AES TD1004, TD1008 and AES77; EBU R128 | `www.aes.org`, `tech.ebu.ch` |
| Legge and Bigelow 2011; Brysbaert 2019; Bababekova 2011; Torcoli 2019; Krishnan and Sitaraman 2012; Koudenburg 2011 | publisher sites or PubMed |
| Whether IPA in slashes and `[slowly]` behave as described on the chosen voice | one short paid test generation |

Nothing in section 3 marked M is controversial, but the exact figures should be treated as
"about right" until someone reads the source.

## 7. Sources read in this session

ElevenLabs
- **G**: connector tool `creative_get_model_guide` for `eleven_v3` and `eleven_v4` (same text for both, marked "family"). Tool output, no web address.
- **S**: connector tool `creative_get_model_schema`, node type `tts`, for both models.
- Connector guide `make-voiceover`.
- **K**: `https://raw.githubusercontent.com/elevenlabs/skills/HEAD/text-to-speech/SKILL.md` and `.../text-to-speech/references/voice-settings.md` (front matter: "license: MIT"); `.../speech-to-text/SKILL.md`.
- **P**: `https://raw.githubusercontent.com/elevenlabs/elevenlabs-python/HEAD/src/elevenlabs/types/voice_settings.py`, `.../src/elevenlabs/text_to_speech/client.py`, `.../reference.md`.

W3C
- `https://raw.githubusercontent.com/w3c/wai-media-guide/HEAD/content/av-content.md` (published at `https://www.w3.org/WAI/media/av/av-content/`)
- `.../content/transcribing.md` (published at `https://www.w3.org/WAI/media/av/transcribing/`)
- `.../content/captions.md` (published at `https://www.w3.org/WAI/media/av/captions/`)
- `https://raw.githubusercontent.com/w3c/wcag/HEAD/understanding/20/contrast-minimum.html` and `.../low-or-no-background-audio.html`

Subtitles and loudness tooling
- `https://raw.githubusercontent.com/SubtitleEdit/subtitleedit/4.0.3/src/libse/Common/Settings.cs` (built-in rule profiles) and `.../HEAD/src/libse/Settings/GeneralSettings.cs` (defaults)
- `https://raw.githubusercontent.com/slhck/ffmpeg-normalize/HEAD/docs/usage/presets.md`
- `https://raw.githubusercontent.com/FFmpeg/FFmpeg/HEAD/doc/filters.texi` (section `loudnorm`)
- `https://raw.githubusercontent.com/espeak-ng/espeak-ng/HEAD/src/espeak-ng.1.ronn`

Generative imagery
- `https://raw.githubusercontent.com/nature-of-code/noc-book-2/HEAD/content/04_particles.html` and the repository `README.md`
- `https://raw.githubusercontent.com/patriciogonzalezvivo/thebookofshaders/HEAD/README.md`, `.../11/README.md`, `.../13/README.md`
- `https://raw.githubusercontent.com/terkelg/awesome-creative-coding/HEAD/readme.md`

Project files measured: `captions.srt`, `script/script.json`, `script/timeline.json`,
`audio/mix.py`, `tools/vo.py`, `engine/ui.py`, `scenes/*.py`, `assets/fonts/*`, and the
working narration draft in the session scratchpad.
