"""Everything the crew say, in one place. voices.py (free, offline) and movie_voices.py (ElevenLabs) both record from this.

Who they are is in block/CAST.md. To add a conversation, add it to CHATS. Seats: S Silas, V Vern, R Rafe, P Perry.
"""
import re

CREW = ['silas', 'vern', 'rafe', 'perry']
SEAT = {'S': 0, 'V': 1, 'R': 2, 'P': 3}
_rude = re.compile(r"\b(fuck\w*|shit\w*|bastards?|ass|arse|assholes?|bollocks|bugger|bitch\w*|damn|goddamn)\b", re.I)
rude = lambda text: bool(_rude.search(text))

# One person, one moment. In polite mode only the lines without swearing are used, so every kind has at least one of those
LINES = {
    'silas': {
        # Flying: heading, start, held vowel, end, the word itself, seconds, whereabouts in the word the vowel is
        'fly': [('THIS IS NOT ON THE', 'SCH', 'E', 'DULE', 'schedule!', 1.0, .2), ('', 'F', 'U', 'CK', 'fuck!', 1.3, None), ('OH', 'SH', 'I', 'T', 'shit!', 1.2, None)],
        'clean-fly': [('THIS IS NOT ON THE', 'SCH', 'E', 'DULE', 'schedule!', 1.0, .2), ('', 'N', 'O', '', 'no!', 1.4, None)],
        'dive': ['Unnecessary!', 'Excuse me.', 'Oh, fuck off!'],
        'rant': ['You have made me late.', 'That was my good coat. You will pay for the fucking coat.', 'I had a plan. You were not in it.', 'I am extremely calm. Ow. Fuck.', 'I know where you live. You have damp.'],
        'tada': ['I meant to do that.'], 'cool': ['We will not speak of this.'], 'bow': ['Thank you. No photographs.'], 'jelly': ['My legs have resigned.'], 'faint': ['Wake me at nine.'],
        'rob': ['Nobody move. Thank you.', 'This will take forty seconds.', 'Good evening. This is a fucking robbery.'],
        'cops': ['We have company. Fuck.', 'They are four seconds early.'],
        'late': ['Get in the car. Get in the fucking car.', 'You said one minute. It has been one minute.', 'I am leaving. I am not leaving. Hurry up.'],
        'away': ['Thirty seconds late. Acceptable.', 'Nobody died. Write that down.', 'That was a fucking disgrace. Same time tomorrow.'],
        'cuffed': ['This is not how today ends.', 'Mind the coat.'], 'freed': ['You took your time.', 'We never discuss this.'],
        'nav-hit': ['That wall was not in the plan.', 'I saw it. I disagreed with it.', 'It was in my fucking way.'],
        'anyway': ['As I was saying.', 'Where was I.'],
        'alone': ['Finally. Some quiet.', 'Vern? Rafe? Perry? Good.', 'I should do this fucking job alone.'],
        'close': ['Plenty of room.', 'He knew I was coming.'], 'person': ['He walked into us.', 'He will want to ice that.'], 'hotdog': ['That was lunch.'],
        'passed': ['I am parking. This is how I park.'],
        'cargo-atm': ['It is behind us. Do not brake.'], 'cargo-crates': ['Corners are now a moral question.'], 'cargo-swan': ['Nobody breathe.'], 'cargo-vault': ['We have stolen the door. Just the door.'], 'cargo-hurt': ['That was four hundred dollars. I counted.', 'I heard that. My wallet heard that.'], 'cargo-gone': ['We will tell people it was smaller.'],
    },
    'vern': {
        'fly': [('OH JEEZ, OH', 'F', 'U', 'CK', 'fuck!', 1.2, None), ('HOLY', 'SH', 'I', 'T', 'shit!', 1.2, None), ('MY', 'H', 'I', 'P', 'hip!', 1.0, None)],
        'clean-fly': [('OH', 'J', 'EE', 'Z', 'jeez!', 1.2, None), ('MY', 'H', 'I', 'P', 'hip!', 1.0, None)],
        'dive': ["Oh, for Pete's sake!", 'Oops! Sorry!', 'Whoa, shit! Sorry!'],
        'rant': ['Well now, that was just fucking rude!', "My hip! That's the good one!", 'Sorry! Why am I sorry? You hit me, you bastard!', "I've got a casserole in the oven!", 'I drove the senior bus for twelve winters! I know rude!'],
        'tada': ["Well, that could've gone better."], 'cool': ["Don't mind me, just resting."], 'bow': ['Thank you! Drive safe!'], 'jelly': ['Whoa. Who moved the road?'], 'faint': ['Night, everybody.'],
        'rob': ['Sorry! Robbing you! Sorry!', 'Love what you did with the shelves! Hands up!', 'Is there a line? Oh, shit, sorry, you were first.'],
        'cops': ["Oh, fuck, it's Walt! Hi, Walt!", "That'd be the police, then."],
        'away': ["Well, that was fun! Nobody died!", 'We fucking did it! Pardon me.', 'Same again Thursday?'],
        'cuffed': ['Fair enough. Is Walt about?', 'Ow! Not so tight, hon!'], 'freed': ['Oh, bless you, you sweet bastard!', "Aw, you came back! That's real nice."],
        'nav-hit': ['That was a wall! I told you about the wall!', 'Twelve winters on the senior bus! I never hit a fucking building!', 'The car is crying! I can hear it!'],
        'nav-lost': ['Left! I said left! That is a building!', 'Why do I even have the fucking map?', "This isn't a shortcut! This is somebody's garden!"],
        'nav-fast': ['Medium right! Medium! That was not medium!', 'Slow down! My sandwich!', "Slow the fuck down! Please!"],
        'go-left': ['Left!', 'Left, hon, left!'], 'go-right': ['Right!', 'Right, hon, right!'], 'go-up': ['Straight on!', 'Keep going, hon!'], 'go-down': ['Brake! Brake!', 'Whoa, slow down!'],
        'go-left-again': ["Left! For fuck's sake, left!", 'Left! For crying out loud, left!'], 'go-right-again': ["Right! For fuck's sake, right!", 'Right! For crying out loud, right!'], 'go-up-again': ['Go! Oh, just fucking go!', 'Go! Would you please go!'], 'go-down-again': ['Brake! Oh, fuck, brake!', 'Brake! Oh, please, brake!'],
        'anyway': ['Where were we? Oh, yeah.', 'So, anyway.'],
        'close': ['Sorry! Go ahead! Sorry!', 'I saw what he had for lunch!'], 'person': ["Sorry, hon! Is he up? He's up!", "Oh, shit, that's my dentist!"], 'hotdog': ['Aw, not the hot dog fella!'],
        'cops-left': ['Police on the left! Wave, everybody!'], 'cops-right': ['Police on the right! Act natural!'], 'cops-behind': ["They're right behind us! Should we signal?"],
        'there-left': ["There's the store! On your left!"], 'there-right': ["There's the store! On your right!"], 'passed': ['Oh. You drove right past it.', "That was it! That was the fucking store!"],
        'cargo-atm': ['Oh, she tows real nice!', "It's gaining on us! It's a fucking cash machine and it's gaining on us!"], 'cargo-crates': ['Easy on the turns, hon, that is my whole weekend up there!'], 'cargo-swan': ["Isn't she pretty? I'm gonna call her Linda."], 'cargo-vault': ['I think I pulled something. I think I pulled everything.'], 'cargo-hurt': ['Oh, no! Linda!', 'Aw, that was the good stuff!'], 'cargo-gone': ["Well, shit. We had a good run.", 'Aw, geez. Bye, sweetheart.'],
    },
    'rafe': {
        'fly': [('NOT THE', 'H', 'AI', 'R', 'hair!', 1.2, None), ('', 'F', 'U', 'CK', 'fuck!', 1.4, None), ('WHAT THE', 'F', 'U', 'CK', 'fuck!', 1.15, None)],
        'clean-fly': [('NOT THE', 'H', 'AI', 'R', 'hair!', 1.2, None), ('NOT THE', 'F', 'A', 'CE', 'face!', 1.1, None)],
        'dive': ['Not the face!', 'Fuck! The shirt!', 'Look out! I am priceless!'],
        'rant': ['Do you know what this shirt costs, you animal?', 'I am too beautiful to be roadkill!', 'Somebody get my good side! Shit, not that side!', 'The pavement. It kissed me first.', 'Tell the pavement I am seeing somebody!'],
        'tada': ['Did you see me? I was magnificent.'], 'cool': ['Even my bruises are handsome.'], 'bow': ['Thank you! You may clap!'], 'jelly': ['There are two of me. Finally.'], 'faint': ['Catch me. Somebody handsome.'],
        'rob': ['Nobody panic! I am only this handsome in person!', 'Hands up! Yes, you may also wave!', 'Give me the money! And the fucking mirror!'],
        'cops': ['Police! Quickly, how do I look?', 'They want my autograph. Fucking drive!'],
        'away': ['We were magnificent. Mostly me.', 'Tell me somebody filmed that.', 'Rich and gorgeous. It is not fucking fair.'],
        'cuffed': ['Careful! These wrists are insured!', 'Get my left side in the photograph.'], 'freed': ['I was about to seduce him.', 'My hero. Watch the fucking hair.'],
        'nav-hit': ['My side! You hit my good side!', 'There is glass in my fucking hair!', 'The mirror! How will I see me?'],
        'nav-fast': ['Slower! My hair is not built for this!'],
        'go-left': ['Left!', 'Left, my friend, left!'], 'go-right': ['Right!', 'Right, my friend, right!'], 'go-up': ['Forward!', 'Faster, faster!'], 'go-down': ['Slower!', 'Brake, brake!'],
        'go-left-again': ['Left! Are you fucking blind? Left!', 'Left! Use your eyes! Left!'], 'go-right-again': ['Right! Are you fucking blind? Right!', 'Right! Use your eyes! Right!'], 'go-up-again': ['Drive! Like you fucking mean it!', 'Drive! Like you mean it!'], 'go-down-again': ['Stop the fucking car!', 'Stop the car! Stop it!'],
        'anyway': ['Before I was so rudely interrupted.', 'Now. Back to the conversation.'],
        'close': ['I felt him in my hair!', 'He wanted to be close to me. They all do.'], 'person': ['He is fine! He is dancing!', 'He saw my face and fell. It happens.'], 'hotdog': ['I have never felt so hungry. Or so guilty.'],
        'cops-left': ['On your left! An ugly car!'], 'cops-right': ['On your right! Do not look! Okay, look!'], 'cops-behind': ['They are admiring my behind!'],
        'passed': ['You drove past it! You were looking at me!'],
        'cargo-atm': ['It follows me. They always follow me.'], 'cargo-crates': ['Gentle! Like you are driving my mother! My drunk mother!'], 'cargo-swan': ['Finally. Something as beautiful as me.'], 'cargo-vault': ['Why is the front of the car in the sky?'], 'cargo-hurt': ['Its face! You broke its fucking face!', 'That is coming out of your share!'], 'cargo-gone': ['I cannot look. Tell me when I am rich again.'],
    },
    'perry': {
        'fly': [('I HAVE', 'K', 'I', 'DS', 'kids!', 1.2, None), ('SON OF A', 'B', 'I', 'TCH', 'bitch!', 1.1, None), ('OH', 'F', 'U', 'CK', 'fuck!', 1.3, None)],
        'clean-fly': [('I HAVE', 'K', 'I', 'DS', 'kids!', 1.2, None), ('', 'N', 'O', '', 'no!', 1.4, None)],
        'dive': ['Not today! Not today!', 'Shit, shit, shit, shit!', "I'm not even here!"],
        'rant': ['I used to sell dental plans! What the fuck am I doing here!', 'Great feedback! Really great! Ow, fuck!', "That's going on my permanent record!", 'Nobody saw that! If you saw that, fuck off!', 'I am a father! I coach soccer!'],
        'tada': ["I'm fine! I'm fine. I'm not fine."], 'cool': ["Let's circle back to that."], 'bow': ['Thank you! Tip your driver!'], 'jelly': ['I can taste colours.'], 'faint': ['Goodnight. Thank you for calling.'],
        'rob': ["Health inspector! Everything's fucking wrong!", 'Give me everything! Do you do bags?', "I'm a customer! I'm a customer with a sack!"],
        'cops': ['Cops! Act natural! Act fucking natural!', "I'm not here! I was never here!"],
        'away': ["We did it! I'm gonna be sick! We did it!", 'Best team meeting ever!', "I'm never doing this shit again! Same time tomorrow?"],
        'cuffed': ["I'm a hostage! I'm a fucking hostage!", 'I want to speak to your manager!'], 'freed': ['I told them nothing! Just your name! And address!', "I cried! It worked! I'm fucking brilliant!"],
        'nav-hit': ['Is this insured? Tell me this is fucking insured!', 'I have a family! They think I play golf!', 'Oh, good! A shortcut! Through my spine!'],
        'nav-lost': ["Are we lost? We're lost. I'm going to die in a cul-de-sac."],
        'go-left': ['Left!', 'Left, left, left!'], 'go-right': ['Right!', 'Right, right, right!'], 'go-up': ['Go, go, go!', 'Straight! Straight!'], 'go-down': ['Brake! Brake!', 'Stop! Stop!'],
        'go-left-again': ['Left! The other fucking left!', 'Left! The other left!'], 'go-right-again': ['Right! The other fucking right!', 'Right! The other right!'], 'go-up-again': ['Floor it! Fucking floor it!', 'Floor it! Just floor it!'], 'go-down-again': ['The brake! The big fucking one!', 'The brake! The big one!'],
        'anyway': ['Anyway! Anyway.', 'Okay. We lived. Anyway.'],
        'close': ['Jesus! I saw his fillings!', 'My whole life just flashed! It was mostly the lawn!'], 'person': ["Is he dead? He's standing! He's standing!", 'We are so fucking sued!'], 'hotdog': ['We hit a fucking hot dog!', 'That was a hot dog! With legs!'],
        'cops-left': ['Cops! Left! My left! Your left!'], 'cops-right': ['Cops! Right side! Oh, God, he saw me!'], 'cops-behind': ['Behind us! Right fucking behind us!', "Behind us! He's reading our plate!"],
        'there-left': ['There! Left! The big sign!'], 'there-right': ['There! Right! The big sign!'], 'passed': ['You missed it! How do you miss a whole store!'],
        'cargo-atm': ['Why is it on a rope? Who approved the rope?'], 'cargo-crates': ["There's booze on the roof! We're a drink driving pun!"], 'cargo-swan': ["Nobody hit anything! Nobody fucking hit anything!", 'It is worth more than my house! Slow down!'], 'cargo-vault': ["The brakes aren't braking! The brakes are a suggestion!"], 'cargo-hurt': ['Our bonus! That was our bonus!', 'I had plans for that bit!'], 'cargo-gone': ['It is fine. It is only everything we had.'],
    },
}

# What they talk about when nobody's chasing them. A number is a longer pause before the line, in seconds
CHATS = {
    'tip': ['V I left a little something on the counter back there.', 'S Define something.', 'V Just a tip.', 'P You tipped? We robbed them!', "V Twenty percent, Perry. I'm not a fucking animal."],
    'basement': ['S That house has damp.', 'P Which house?', 'S All of them.', "V Oh, I've got a bit in my basement.", 'S .5 I know.', "V .8 How'd you know that?", 'P Vern. Sell the house.'],
    'lawn': ['P My neighbour bought a ride-on mower.', "V Oh, that's nice.", "P It is not nice, Vern. It's an act of fucking war.", 'R How big is this lawn?', 'P About the size of this car.', 'S .4 Kill him.', 'P .3 What?', 'S The grass. I said kill the grass.'],
    'names': ['R We need code names. I am the Panther.', 'V Ooh, can I be Vern?', 'R You are already Vern.', "V Nobody'd suspect it.", 'S .6 Fuck. That is good.'],
    'sandwich': ['V I packed sandwiches. Egg salad.', 'P Is that the smell? I thought we hit somebody.', 'V We did hit somebody.', "P Then what's the fucking smell?", 'S .5 I like egg salad.'],
    'career': ["P My kid's school wants me in for career day.", 'R Tell them you are in acquisitions.', "V Say you're in retail.", 'S Tell them nothing.', 'P I already made a slideshow.', 'S .4 Am I in the slideshow?', 'P .6 You are most of the slideshow.'],
    'hair': ['R How is my hair?', "V It's real nice, Rafe.", 'R And when I do this?', 'S Put your head back in the car.', 'R The wind, Silas. The wind fucking loves me.'],
    'rich': ['R When we are rich, I will buy a yacht.', "V I'd like a new snowblower.", 'P New identity. New gutters.', 'S A quiet room.', "V What'll you do in it?", 'S .4 Not answer questions.'],
    'therapist': ['P My therapist says I should avoid stress.', 'V Does she know about the robbing?', 'P She thinks I do triathlons.', 'R With that body?', "P She's very supportive, Rafe!", 'S She is paid to be.'],
    'bathroom': ["V I'm gonna need a bathroom.", 'S You had a whole store, Vern.', 'V I was busy robbing it!', 'P I went.', 'S .4 Went where?', 'P .5 Just keep driving.'],
    'abs': ['R I once sold nine hundred ab machines in one weekend.', 'V Did they work?', 'R Vern. Look at me.', "P So that's a no.", 'R I sold you one, Perry.', "P And I've still got the fucking receipt!"],
    'masks': ['P Should we be wearing masks?', 'R And hide this?', "V I've got a scarf.", 'S They have seen us eleven times.', 'P Then why does nobody catch us?', 'V .3 Well, have you met them?'],
    'wave': ['V Did we wave at that fella?', 'S We hit that fella.', "V .5 Should've waved, then."],
    'walt': ['P You think the cops talk about us?', 'R Of course. I am unforgettable.', 'V Walt says they call us the idiots.', 'S .3 You spoke to Walt?', 'V Just about the snowblower!', 'S Vern. He is a cop.', "V He's got the parts, Silas!"],
    'noise': ['P Is the car supposed to make that noise?', 'V What noise?', 'P That noise.', 'S That is Rafe. Humming.', 'R It is opera, you fucking peasants.'],
    'belts': ['V Folks, we should really wear the seat belts.', 'R It creases the shirt.', 'P Mine broke in the last crash.', 'S I trust my driving.', "V You've thrown me out the window four times!", 'S .3 And you came back.'],
    'count': ['S Somebody count the money.', 'V Four hundred and ten.', 'R Three hundred and ninety.', "P Why's everyone looking at me?", 'S I have not looked at you.', 'P It was a sandwich! I bought a fucking sandwich!'],
    'manners': ['V You know what I miss? Manners.', 'P We just robbed a grandmother.', 'V And I held the door for her.', 'R I kissed her hand.', 'S .4 I validated her parking.'],
}

# They've got a police scanner. When the radio says this, somebody answers it. The names on the left are radio/lines.json's
ANSWERS = {
    'call': "V Aw, that's Ruth. She sounds tired.", 'return': 'S We have become predictable.', 'again': 'V Walt left his coffee! Should we bring it?',
    'air': 'P Separated? He went out like a fucking cork!', 'air2': 'S Five dollars on the car.', 'belt': "P In pencil! That's cold!", 'hatch': 'S It is called efficiency.',
    'wreck': 'R The best parts of us never stop.', 'wreck2': "P We don't have a plate? That's a fine!", 'shopper': "V Well, that's only right.", 'pair2': 'P I love these guys.',
    'joker': 'R I would have given it a full point.', 'big': 'V What a nice young man.', 'silent': 'P Nobody say my name. My mother listens to this.', 'cold': 'S Did she say keys?',
    'glass': 'V Well, it was stuffy in there.', 'bumper': 'V Could you? Thanks, hon!', 'door': 'R I prefer it. The breeze.', 'open0': 'P How are we losing to these people?', 'open1': 'R Ten.', 'open3': 'S It was Kit.',
    'wrecked1': "P Tell him he can keep it!", 'wrecked2': 'S Amicably, I hope.', 'wrecked3': 'V Oh, no! At these prices?', 'friendly2': 'P Yes! That was you, buddy!', 'friendly5': 'R The attractive one.',
    'miss1': 'R Eight. He bent his knees.', 'leak0': 'R Like silk, baby.', 'leak5': 'V Bye, Ruth!', 'jam1': 'V Is it? I could eat.', 'medic3': "V You've earned it, Walt!", 'name0': "P Oh, Dale's in trouble.", 'name3': 'S That explains a great deal.',
    'borrow1': 'R Ask him what tape.', 'ride2': 'P Not now, buddy! We are fucking busy!', 'rescue2': 'V One, two, three, me. Four!',
}

# These only make sense once they've robbed somewhere
AFTER = {'tip', 'count', 'manners', 'bathroom'}

def talk(name):
    """One person's share of the conversations: (kind, line)"""
    return [(f'chat-{key}-{i}', text) for key, lines in CHATS.items() for i, (who, _, text) in enumerate(scene(key)) if CREW[who] == name] + [(f'answer-{k}', q[2:]) for k, q in ANSWERS.items() if CREW[SEAT[q[0]]] == name]
def scene(key):
    out = []
    for q in CHATS[key]:
        who, rest = q.split(' ', 1); first, _, more = rest.partition(' ')
        out.append((SEAT[who], float(first), more) if re.fullmatch(r'[\d.]+', first) else (SEAT[who], 0, rest))
    return out
def chats():
    """For index.json: who says each line, the pause before it, and whether the conversation is fit for polite company"""
    return {k: {'who': [[w, p] for w, p, _ in scene(k)], **({'after': 1} if k in AFTER else {}), **({} if any(rude(t) for _, _, t in scene(k)) else {'clean': 1})} for k in CHATS}
def answers(): return {k: {'who': SEAT[q[0]], **({} if rude(q) else {'clean': 1})} for k, q in ANSWERS.items()}
def politely(clips):
    """The lines without swearing again, under their polite name. Same recording, so it costs nothing"""
    have = {c['k'] for c in clips}; clips = clips + [{**c, 'k': c['k'] + '-again'} for c in clips if c['k'].startswith('go-') and c['k'] + '-again' not in have and not c['k'].endswith('-again')]
    kinds = {c['k'] for c in clips}; words = lambda c: c.get('t') or ''
    swears = {c['k'] for c in clips if rude(words(c))}
    out = clips + [{**c, 'k': 'clean-' + c['k']} for c in clips if c['k'] in swears and not c['k'].startswith(('clean-', 'chat-', 'answer-')) and 'clean-' + c['k'] not in kinds and not rude(words(c))]
    # Nothing polite was recorded for these? Something close will do
    kinds = {c['k'] for c in out}; near = {k: k[:-6] for k in kinds if k.endswith('-again') and not k.startswith('clean-')} | ({'mega': 'clean-fly'} if 'mega' in kinds else {})
    return out + [{**c, 'k': 'clean-' + k} for k, other in near.items() if 'clean-' + k not in kinds for c in clips if c['k'] == other][:]

if __name__ == '__main__':
    radio = open(__file__.replace('tools/crew.py', 'block/radio/bank.js')).read(); assert not [k for k in ANSWERS if f'"{k}":' not in radio], 'that radio line is gone'
    # Is everything there?
    for n in CREW:
        for k, l in LINES[n].items():
            if k != 'fly': assert any(isinstance(q, tuple) or not rude(q) for q in l), f'{n} {k} has nothing for polite mode'
    print({n: sum(len(q) for l in LINES[n].values() for q in l if isinstance(q, str)) for n in CREW}, 'chats', sum(len(t) for k in CHATS for *_, t in scene(k)), 'answers', sum(len(q) - 2 for q in ANSWERS.values()), 'clean chats', sum('clean' in c for c in chats().values()), 'of', len(CHATS))
