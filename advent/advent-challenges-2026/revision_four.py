"""Revised December 1 exercise direction; unchanged takes retain their IDs."""

from revision import build_script as previous


GERMAN_CTA = "Mehr Prüfungstraining findest du in unseren Büchern. Die Links findest du in der Bio oder in der Beschreibung."


EXAM = {
    "german": ("Hörverstehen · Telefonansagen",
               "Im Hörteil gibt es kurze Ansagen. Heute übst du mit drei Nachrichten aus einer Arztpraxis. "
               "Lies zuerst die Frage, höre gut zu und wähle die passende Antwort."),
    "tcf": ("Tâche 1 · Entretien dirigé",
            "Dans la première tâche à l’oral, tu réponds sans préparation aux questions de l’examinateur. "
            "Ici, parle de ton quotidien. Mets la vidéo en pause pour répondre."),
    "tef": ("Section A · Obtenir des renseignements",
            "Dans la section A de l’oral, tu poses des questions sur une annonce. "
            "Aujourd’hui, tu appelles une patinoire. À chaque pause, pose ta question à voix haute."),
}


DIRECT_TITLES = {
    "german": ("DTZ/ÖIF B1 Challenge · 1. Dezember",
               "D T Z, Ö I F, B eins Challenge, erster Dezember.", (6, 2, 1, 0, 1, 1)),
    "tcf": ("TCF IRN Challenge · 1er décembre",
            "T C F I R N. Challenge, premier décembre.", (3, 3, 1, 0, 1, 1)),
    "tef": ("TEF Canada Challenge · 1er décembre",
            "T E F Canada. Challenge, premier décembre.", (3, 1, 1, 0, 1, 1)),
}

TCF_ALTERNATIVES = {
    "answer1": "Autre piste : Le matin, je prépare un sandwich rapide avant de quitter la maison.",
    "answer2": "Autre piste : Cela m’évite d’acheter un repas cher quand j’ai peu de temps à midi.",
    "answer3": "Autre piste : Si je rentre tard, j’achète une salade prête à côté du bureau.",
    "answer4": "Autre piste : Je déjeune souvent avec mon équipe pour discuter d’autre chose que du travail.",
}


def build_script(track, direct_titles=False):
    speech, events = previous(track)
    role = speech["opening"][0]
    if direct_titles:
        title, spoken, groups = DIRECT_TITLES[track]
        speech["opening"] = (role, spoken)
        events[0] = dict(events[0], heading=title, word_groups=groups)
        for event in events:
            event["direct_titles"] = True

    def cue(name, heading, *, text="", rows=(), seconds=0, tail=0, timer=False):
        return dict(name=name, heading=heading, rows=rows, seconds=seconds, tail=tail,
                    timer=timer, effect=None, clips=(name,) if text else ())

    heading, text = EXAM[track]
    speech["intro"] = (role, text)
    intro = cue("intro", heading, text=text, tail=.75)
    if track == "tef":
        events.insert(1, intro)
    else:
        events[1] = intro
    if track == "tcf":
        question = "Au travail, tu manges seul ou avec tes collègues ? Qu’est-ce que tu préfères et pourquoi ?"
        answer = ("Le plus souvent, je mange avec deux collègues. Ça me permet de faire une vraie pause. "
                  "Si j’ai besoin de calme, je préfère manger dehors, mais j’essaie de les rejoindre au moins deux fois par semaine.")
        del speech["retry"]
        speech["question4"] = (role, question)
        speech["answer4"] = (role, answer)
        events[-3:-1] = [
            cue("question4", question, text=question),
            cue("pause4", question, rows=("Mets en pause et réponds à voix haute.",), seconds=10, timer=True),
            cue("answer4", "Un exemple de réponse", text=answer, tail=2),
        ]
        for event in events:
            if event["name"] in TCF_ALTERNATIVES:
                event["rows"] = (TCF_ALTERNATIVES[event["name"]],)
    events = [event for event in events if not event["name"].startswith("book")]
    promo = events[-1]
    if track == "german":
        speech["promo"] = (speech["promo"][0], GERMAN_CTA)
    promo["heading"] = "Weiter üben" if track == "german" else "Pour aller plus loin"
    promo["rows"] = ()
    promo["tail"] = 3 if track == "german" else 4
    if direct_titles:
        for event in events:
            event["direct_titles"] = True
    return speech, events
