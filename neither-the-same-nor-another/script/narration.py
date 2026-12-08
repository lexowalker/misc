"""The narration, as data. Single source for the spoken text, its spacing and its cues.

    python3 script/narration.py        -> script/script.json and script/SCRIPT.md

Each scene is a list of items:
    C(text, after, cues)   a clip: one stretch of speech, the pause after it (seconds),
                           and named moments inside it (see tools/timeline.py)
    W(seconds)             a silence
    M(name)                name the present moment as a cue
One recording ("unit") is made per scene and cut at the pauses between clips.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
TITLE = 'Neither the Same nor Another'
VOICE = dict(name='Kenneth - American Storyteller', voice_id='8z82LG47qQ2qjeeQB8lk', model='eleven_v4')

# how the speech engine is told to say the Pali names (IPA between slashes; American vowels)
SAY = {
    'Nāgasena': '/ˌnɑːɡəˈseɪnə/',
    'Milinda': '/mɪˈlɪndə/',
    'Vajirā': '/ˈvʌdʒɪrɑː/',
    'Vacchagotta': '/ˌvʌtʃəˈɡoʊtə/',
    're-pass': '/ˌriːˈpæs/',
    '1739': 'seventeen thirty-nine',
}


def C(text, after=0.7, cues=None, para=False):
    return dict(text=text, after=after, cues=cues or {}, para=para)


def W(seconds):
    return dict(wait=seconds)


def M(name):
    return dict(mark=name)


S = '@start'

SCENES = [
    dict(id='s01_nothing', name='1. Nothing granted', lead=3.5, tail=1.5, items=[
        C('Begin with nothing.', 2.0, {'no.begin': S}, para=True),
        C('No name. No face. No history.', 1.0, {'no.name': 'No name', 'no.body': 'No face', 'no.history': 'No history'}),
        C('Set them aside for a few minutes. You can have them back.', 2.2, {'no.aside': S}, para=True),
        C('What is left?', 2.6, {'no.left': S}, para=True),
        C('Something is happening.', 1.2, {'no.happening': S}),
        C('A sound.', 1.1, {'no.sound': S}),
        C('A patch of light.', 1.1, {'no.light': S}),
        C('A pressure, where you are sitting.', 1.1, {'no.pressure': S}),
        C('A thought, and then no thought.', 2.4, {'no.thought': S}, para=True),
        C('This much cannot be doubted while it is going on.', 0.9, {'no.doubted': S}),
        C('Experience is occurring.', 2.4, {'no.occurring': S}, para=True),
        C('And it seems to be occurring to someone. To you.', 0.9, {'no.someone': S}),
        C('To a self, somewhere behind the eyes, that receives it all.', 2.4, {'no.self': 'a self'}, para=True),
        C('That self is what we are going to look for.', 2.5, {'no.lookfor': S}, para=True),
        M('no.title'), W(8.5), M('no.title_end'),
    ]),
    dict(id='s02_search', name='2. The search', lead=2.5, tail=2.0, items=[
        C('In 1739, a Scotsman of twenty-seven, David Hume, published an account of just such a search.', 0.8),
        C('Every real idea, he held, must come from some experience.', 0.7),
        C('So he turned his attention around, to catch himself in the act of being himself. He wrote:', 1.3, para=True),
        C('“For my part, when I enter most intimately into what I call myself, I always stumble on some particular '
          'perception or other, of heat or cold, light or shade, love or hatred, pain or pleasure.', 1.3,
          {'se.enter': 'when I enter', 'se.stumble': 'stumble', 'se.heat': 'heat', 'se.cold': 'cold',
           'se.light': 'light', 'se.shade': 'shade', 'se.love': 'love', 'se.hatred': 'hatred', 'se.pain': 'pain',
           'se.pleasure': 'pleasure'}),
        C('I never can catch myself at any time without a perception, and never can observe anything but the '
          'perception.”', 3.5, {'se.never': S}, para=True),
        C('Do not take his word for it. Try it now.', 1.3, {'se.never_end': S, 'se.try': 'Try it now'}),
        C('If the looking turns unsettling, stop, and feel your feet on the floor.', 2.0, {'se.care': S}, para=True),
        C('Look for the one who is looking.', 0.0, {'se.look': S}, para=True),
        W(12.0),
        C('Perhaps you found something. A sense of presence in the head. A slight effort around the eyes.', 1.3,
          {'se.found': S}, para=True),
        C('But whatever you found, you found as something noticed. It is one more thing in view.', 2.0,
          {'se.seen': 'whatever you found', 'se.onemore': 'It is one more'}, para=True),
        C('An eye cannot see itself, you may say.', 1.0, {'se.eye': S}),
        C('Then look at the noticing. Does it stay, or come and go with what it notices?', 3.0,
          {'se.noticing': S}, para=True),
    ]),
    dict(id='s03_bundle', name='3. The bundle and the theatre', lead=2.0, tail=2.5, items=[
        C('If you find more, Hume allowed, you may be right.', 0.9, {'bu.conclusion': S}),
        C('But the rest of mankind, he ventured, are '
          '“nothing but a bundle or collection of different perceptions, which succeed each other with an '
          'inconceivable rapidity, and are in a perpetual flux and movement.”', 2.2,
          {'bu.rest': S, 'bu.bundle': 'nothing but a bundle', 'bu.rapidity': 'inconceivable rapidity',
           'bu.flux': 'perpetual flux'}, para=True),
        C('He reached for an image.', 0.7, {'bu.image': S}),
        C('“The mind is a kind of theatre, where several perceptions successively make their appearance; pass, '
          're-pass, glide away”.', 2.0, {'bu.theatre': 'The mind', 'bu.appear': 'several perceptions'}, para=True),
        C('And then he took the theatre away.', 0.8, {'bu.away': S}),
        C('“The comparison of the theatre must not mislead us. They are the successive perceptions only, that '
          'constitute the mind”.', 2.2, {'bu.mislead': S, 'bu.only': 'They are'}, para=True),
        C('He could find no stage, and no one in the seats.', 1.0, {'bu.nostage': S, 'bu.noseats': 'no one in the seats'}),
        C('Only the play.', 3.0, {'bu.onlyplay': S}, para=True),
    ]),
    dict(id='s04_chariot', name='4. The chariot', lead=2.5, tail=2.5, items=[
        C('Go back nearly nineteen centuries before Hume. In an old Buddhist dialogue, a Greek king named Milinda '
          'asks a monk his name.', 1.2, {'ch.back': S, 'ch.king': 'In an old Buddhist dialogue'}, para=True),
        C('I am called Nāgasena, says the monk.', 0.6, {'ch.name': 'Nāgasena'}),
        C('But that is only a name. No person is found here.', 1.8,
          {'ch.onlyname': 'only a name'}, para=True),
        C('The king protests. Then who keeps your vows? And if a man killed you, would there be no murder?', 1.8,
          para=True),
        C('Nāgasena answers with a question. How did you come here? By chariot. Then tell me what the chariot is.', 1.5,
          {'ch.howcome': 'How did you come'}, para=True),
        C('Is it the pole? No.', 0.8, {'ch.parts': S, 'ch.pole': 'pole'}),
        C('The axle? No.', 0.8, {'ch.axle': 'axle'}),
        C('The wheels, the frame, the yoke, the reins? No.', 1.3,
          {'ch.wheels': 'wheels', 'ch.body': 'frame', 'ch.yoke': 'yoke', 'ch.reins': 'reins'}),
        C('All of them together? No.', 0.9, {'ch.together': S}),
        C('Something apart from them? No.', 1.8, {'ch.apart': S}, para=True),
        C('Then, ask as I may, I find no chariot. So what did you come in?', 2.6, {'ch.nochariot': S}, para=True),
        C('The king sees it. Because of the pole, the axle, the wheels, the word “chariot” comes into use.', 1.0,
          {'ch.word': 'Because of'}),
        C('Just so, says Nāgasena, with my name.', 1.8, para=True),
        C('He quotes a nun, Vajirā. Her word for the parts of a person means “heaps”.', 0.9),
        C('When the parts come together, the word “chariot” is used. So too, when the heaps are there, '
          'by convention we say “a being”.', 3.5, {'ch.verse': S, 'ch.verse2': 'So too'}, para=True),
        C('The chariot is not an illusion. It still carries the king home.', 0.9,
          {'ch.verse_end': S, 'ch.carries': 'It still carries'}),
        C('The vows are still kept, and a killing is still a murder.', 0.9, {'ch.deeds': S}),
        C('The name still works. It simply does not point to one more thing, hidden among the parts or beyond them.', 3.0, para=True),
    ]),
    dict(id='s05_heaps', name='5. The five heaps', lead=2.0, tail=2.0, items=[
        C('And the parts of a person? The Buddha counted five heaps.', 1.6, {'he.parts': S, 'he.five': 'five heaps'},
          para=True),
        C('The body, and the world it meets.', 1.2, {'he.body': S}, para=True),
        C('The tone of each moment: pleasant, painful, or neither.', 1.2,
          {'he.feeling': S, 'he.pleasant': 'pleasant', 'he.unpleasant': 'painful', 'he.neither': 'or neither'}, para=True),
        C('Recognition: this is a face, that is a bell.', 1.2,
          {'he.perception': S, 'he.face': 'a face', 'he.bell': 'a bell'}, para=True),
        C('Intentions, leaning toward one thing and away from another.', 1.2, {'he.intentions': S}, para=True),
        C('And the knowing itself: of a sight, a sound, a thought.', 1.8, {'he.knowing': S}, para=True),
        C('Notice that even the knowing is on the list.', 2.4, {'he.onlist': S}, para=True),
        C('Of each one he asked: does it last? Can it satisfy? Does it obey you?', 1.2,
          {'he.questions': S, 'he.last': 'does it last', 'he.satisfy': 'Can it satisfy', 'he.obey': 'Does it obey'}),
        C('If it were truly you, he reasoned, you could tell it how to be.', 1.4, {'he.reason': S}),
        C('Try it. Tell the next sound not to be heard.', 0.0, {'he.try': S}, para=True),
        M('he.try_silence'), W(6.0), M('he.try_end'),
        C('And of each he said: “This is not mine. This is not what I am. This is not my self.”', 3.5,
          {'he.notmine': 'This is not mine', 'he.iamnot': 'This is not what I am', 'he.notself': 'This is not my self'}, para=True),
        C('He gave each a picture.', 0.9, {'he.notmine_end': S, 'he.images': S}),
        C('The body, a lump of foam.', 1.1, {'he.foam': S}),
        C('The tone of the moment, a bubble on the water.', 1.1, {'he.bubble': S}),
        C('Recognition, a mirage.', 1.1, {'he.mirage': S}),
        C('Intentions, the trunk of a banana tree: peel away layer after layer, and there is no core.', 1.1,
          {'he.trunk': S, 'he.nocore': 'there is no core'}),
        C('And the knowing, a conjuror’s trick.', 2.0, {'he.trick': S}, para=True),
        C('Look closely, he said, and you will find no core in any of them.', 1.0, {'he.hollow': S}, para=True),
        M('he.end'), W(2.5),
    ]),
    dict(id='s06_flame', name='6. Then why does it feel like one?', lead=2.0, tail=2.5, items=[
        C('Then why does it feel like one thing, the same from childhood until now?', 2.0,
          {'fl.why': S, 'fl.childhood': 'childhood'}, para=True),
        C('Hume’s answer: each memory resembles the moment it recalls, and each moment gives rise to the next.', 0.9,
          {'fl.answer': S, 'fl.resembles': 'resembles', 'fl.gives': 'gives rise'}),
        C('Memory shows us the chain, and the mind glides along it so smoothly that it takes the many links for a '
          'single thing.', 2.4, {'fl.memory': S, 'fl.glides': 'glides', 'fl.single': 'a single thing'}, para=True),
        C('King Milinda asks whether a person, once born, stays the same, or becomes another.', 1.0, {'fl.milinda': S}),
        C('Nāgasena points to a lamp, burning all night.', 1.2, {'fl.lamp': 'a lamp', 'fl.allnight': 'all night'}),
        C('The flame at dusk, the flame at midnight, the flame near dawn: is it the same flame? It is not.', 1.0,
          {'fl.same': S, 'fl.w1': 'The flame at dusk', 'fl.w2': 'the flame at midnight', 'fl.w3': 'the flame near dawn',
           'fl.notsame': 'It is not'}),
        C('Then were there three lamps? No. One lamp, all night through.', 2.0,
          {'fl.notanother': S, 'fl.onelamp': 'One lamp'}, para=True),
        C('“Neither the same nor another.”', 3.5, {'fl.neither': S}, para=True),
        C('Less like a stone. More like that flame.', 0.9, {'fl.neither_end': S, 'fl.stone': S, 'fl.flame': 'More like'}),
        C('Not a thing that lasts.', 0.9, {'fl.notthing': S}),
        C('A burning that continues.', 3.0, {'fl.burning': S}, para=True),
    ]),
    dict(id='s07_honest', name='7. The honest part', lead=2.0, tail=2.5, items=[
        C('It would be easy to stop here, and call it a doctrine: there is no self.', 1.0,
          {'ho.easy': S, 'ho.slogan': 'there is no self'}),
        C('Neither Hume nor the Buddha leaves it there.', 1.8, {'ho.neither': S}, para=True),
        C('Within two years, Hume went back over his account. He stood by what he had found.', 0.7, {'ho.hume': S}),
        C('But he could not explain what binds the passing perceptions into one mind, and he said so.', 1.1),
        C('“I find myself involved in such a labyrinth, that, I must confess, I neither know how to correct my '
          'former opinions, nor how to render them consistent.”', 3.5, {'ho.labyrinth': S}, para=True),
        C('A wandering ascetic, Vacchagotta, once asked the Buddha outright: Is there a self?', 1.3,
          {'ho.labyrinth_end': S, 'ho.wanderer': S, 'ho.q1': 'Is there a self'}),
        C('The Buddha was silent.', 2.0, {'ho.silent1': S}),
        C('Then is there no self?', 1.3, {'ho.q2': S}),
        C('Silent again.', 0.0, {'ho.silent2': S}, para=True),
        W(4.0),
        C('When the man had left, the Buddha explained. To say yes would have gone against what he knew: of all things, '
          'not one is self.', 0.8, {'ho.explained': S}),
        C('To say no would have left a confused man thinking he once had a self, and had lost it.', 2.0, para=True),
        C('What he did say, he said of each thing in turn: this is not self.', 1.2, {'ho.taught': S}),
        C('It is meant to be seen, not only believed.', 0.9, {'ho.notbelief': S}),
        C('Look at each thing you take yourself to be, and see whether it really is you.', 3.0,
          {'ho.look': S, 'ho.really': 'whether it really'}, para=True),
    ]),
    dict(id='s08_changes', name='8. What changes', lead=2.0, tail=2.5, items=[
        C('And if you look, and find no owner?', 1.3, {'wc.look': S}),
        C('Nothing has been taken from you.', 0.9, {'wc.nothing': S}),
        C('Seeing goes on. Hearing goes on.', 0.9, {'wc.seeing': S, 'wc.hearing': 'Hearing'}),
        C('The people you love are still loved.', 0.9, {'wc.love': S}),
        C('Your name still answers when it is called, and your promises still bind.', 2.4, {'wc.name': S}, para=True),
        C('What can fall away is a weight.', 1.0, {'wc.weight': S}),
        C('The effort of defending a self. The effort of staying the same tomorrow as yesterday.', 1.4,
          {'wc.defended': S, 'wc.same': 'The effort of staying'}),
        C('The Buddha called the five heaps, held as me and mine, a burden. Craving picks it up, he said. '
          'And when craving ends, it is laid down.', 2.6, {'wc.burden': 'a burden', 'wc.laid': 'it is laid down'}, para=True),
        C('Hume claimed no such release. His doubts about reason itself had left him low, and what rescued him was '
          'not more reasoning, but dinner.', 0.9, {'wc.hume': S}),
        C('“I dine, I play a game of backgammon, I converse, and am merry with my friends”.', 0.0,
          {'wc.backgammon': S}, para=True),
        W(5.0), M('wc.backgammon_end'),
    ]),
    dict(id='s09_look', name='9. Look again', lead=2.5, tail=3.5, items=[
        C('So look once more. Not for an answer.', 1.0, {'lo.once': S, 'lo.answer': 'Not for an answer'}),
        C('Take nothing on Hume’s word, or the Buddha’s, or mine.', 1.0, {'lo.word': S}),
        C('And do not decide in advance what you will find.', 2.2, {'lo.advance': S}, para=True),
        C('Here is a sound.', 1.6, {'lo.sound': S}),
        C('Here is a sensation.', 1.6, {'lo.sensation': S}),
        C('Here is a thought, saying “I”.', 2.4, {'lo.thought': S, 'lo.I': 'saying'}, para=True),
        C('Does any of it last? Does any of it obey you? Look.', 1.0, {'lo.whom': S}, para=True),
        M('lo.silence'), W(16.0), M('lo.silence_end'),
        C('Now take them back. Your name. Your face. Your history.', 1.3,
          {'lo.back': S, 'lo.name': 'Your name', 'lo.face': 'Your face', 'lo.history': 'Your history'}),
        C('And feel your weight, where you are sitting.', 0.0, {'lo.weight': S}, para=True),
        W(3.5), M('lo.title'), W(7.0), M('lo.credits'), W(11.0), M('lo.end'),
    ]),
]


def tts_text(text):
    """What is sent to the speech engine: names and one or two hard words as IPA or spelled out,
    and no quotation marks (an expressive voice may act them)."""
    t = text
    for name, ipa in SAY.items():
        t = t.replace(name, ipa)
    return t.replace('“', '').replace('”', '').replace('"', '').replace('’', "'")


def build():
    scenes, units, md = [], [], []
    words = 0
    md.append('# %s: narration\n' % TITLE)
    md.append('Generated by `script/narration.py`; edit that file, not this one. Spoken text only. '
              'Bracketed lines are silences. Passages inside quotation marks are quotations, sourced in '
              '`SOURCES.md`: Hume\'s and Rhys Davids\'s words are exact, apart from the trims and the one '
              'spelling noted there, and the Buddha\'s formula is the film\'s own rendering from the Pali. '
              'The short terms “chariot”, “heaps”, “a being” and “I” are words being mentioned, not quotations. '
              'A few short phrases of Rhys Davids\'s are used without quotation marks and are credited in '
              '`SOURCES.md`. Everything else is the film\'s own wording.\n')
    for si, sc in enumerate(SCENES):
        items, ids, para = [], [], []
        n = 0
        md.append('## %s\n' % sc['name'])
        for it in sc['items']:
            if 'text' in it:
                n += 1
                cid = 'c%d%02d' % (si + 1, n)
                items.append(dict(clip=cid, text=it['text'], after=it['after'], cues=it['cues']))
                ids.append(cid)
                para.append(it['text'])
                words += len(re.findall(r"[^\W\d_]+(?:[’'-][^\W\d_]+)*|\d+", it['text']))
                if it['para']:
                    md.append(' '.join(para) + '\n')
                    para = []
            elif 'wait' in it:
                items.append(dict(wait=it['wait']))
                if para:
                    md.append(' '.join(para) + '\n')
                    para = []
                if it['wait'] >= 3.0:
                    md.append('[silence, %g s]\n' % it['wait'])
            else:
                items.append(dict(mark=it['mark']))
        if para:
            md.append(' '.join(para) + '\n')
        scenes.append(dict(id=sc['id'], lead=sc['lead'], tail=sc['tail'], items=items))
        by = {i['clip']: i for i in items if 'clip' in i}
        units.append(dict(id='u%d' % (si + 1), clips=ids, tts='\n\n'.join(tts_text(by[c]['text']) for c in ids)))
    md.append('---\n\n%d spoken words.\n' % words)
    with open(os.path.join(HERE, 'script.json'), 'w') as f:
        json.dump(dict(title=TITLE, voice=VOICE, units=units, scenes=scenes), f, indent=1, ensure_ascii=False)
    with open(os.path.join(HERE, 'SCRIPT.md'), 'w') as f:
        f.write('\n'.join(md))
    return words, units


if __name__ == '__main__':
    w, units = build()
    print('%d spoken words, %d units' % (w, len(units)))
    for u in units:
        print('  %s  %2d clips  %4d characters' % (u['id'], len(u['clips']), len(u['tts'])))
