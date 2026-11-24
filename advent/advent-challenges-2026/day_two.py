"""December 2 picture-speaking and writing practice scripts."""

from revision_six import SEARCH
from revision_four import GERMAN_CTA


ORGANIZERS = {
    "german": [
        "https://www.gast.de/fileadmin/gast.de/GAST/5_DTZ/PDF/DTZ_UEbungssatz_1_Erwachsene.pdf",
        "https://sprachportal.at/fileadmin/user_upload/meinsprachportal-at/Materialen_zur_Pruefungsvorbereitung/B1/B1_DTOE_Modelltest.pdf",
    ],
    "tcf": ["https://www.france-education-international.fr/en/test/tcf-irn?langue=pl"],
    "tef": ["https://www.lefrancaisdesaffaires.fr/candidat/test-evaluation-francais/tef-canada/passation/"],
}

TITLES = {
    "german": ("DTZ/ÖIF B1 Challenge · 2. Dezember",
               "D T Z, Ö I F, B eins. Challenge, zweiter Dezember.", (6, 2, 1, 0, 1, 1)),
    "tcf": ("TCF IRN Challenge · 2 décembre",
            "T C F I R N Challenge, deux décembre.", (3, 3, 1, 0, 1, 1)),
    "tef": ("TEF Canada Challenge · 2 décembre",
            "T E F Canada. Challenge, deux décembre.", (3, 1, 1, 0, 1, 1)),
}

TCF_MODEL = (
    "Salut Lina ! On se retrouve samedi à quatorze heures devant la médiathèque, près du grand panneau bleu.",
    "En sortant du métro, prends la sortie du marché, puis tourne à gauche après la boulangerie. La médiathèque est au bout de la rue. À samedi !",
)

TEF_MODEL = (
    "En début d’après-midi, une bénévole a reconnu la boîte sur une photo publiée par le centre sportif du quartier. Elle a aussitôt appelé le responsable.",
    "Celui-ci a expliqué que deux employés avaient déplacé la boîte la veille. La pluie menaçait, et le couvercle ne fermait plus correctement. Les livres étaient restés au sec.",
    "Le lendemain, les bénévoles ont rapporté la boîte devant la bibliothèque. Ils ont remplacé le couvercle et ajouté une étiquette avec un numéro à appeler si la boîte devait être déplacée.",
)


def build_script(track):
    speech, events = {}, []
    voice = {"german": "dtz-b1", "tcf": "tcf-irn", "tef": "tef-canada"}[track]
    search = SEARCH[track][:2] if track in SEARCH else None

    def cue(name, label, title, *, text="", rows=(), seconds=0, tail=0, highlight=False, groups=None):
        if text:
            speech[name] = (voice, text)
        event = dict(name=name, heading=title, rows=rows, seconds=seconds, tail=tail,
                     timer=not text and seconds > 0, effect=None, clips=(name,) if text else (),
                     day=2, phase_label=label, search=search, highlight_heading=highlight)
        if groups:
            event["word_groups"] = groups
        events.append(event)

    title, spoken, groups = TITLES[track]
    cue("opening", "SPRECHEN" if track == "german" else "EXPRESSION ÉCRITE",
        title, text=spoken, groups=groups, tail=.75)
    if track == "german":
        cue("intro", "SPRECHEN · TEIL 2", "Ein Foto beschreiben",
            text="Heute übst du das Sprechen mit einem Foto. Beschreibe zuerst, was du siehst. Erzähle danach, was du selbst schon erlebt hast.")
        cue("picture", "BILDIMPULS", "Was passiert hier?",
            text="Schau dir das Foto an. Wo sind die Personen? Was macht die Frau hinter dem Tresen? Nenne auch ein Detail im Hintergrund.")
        cue("pause-picture", "JETZT DU · LAUT SPRECHEN", "Beschreibe das Foto",
            rows=("Wo? Wer? Was passiert?", "Mehr Zeit? Pausiere das Video."), seconds=20)
        cue("model-picture", "BEISPIEL · BILDBESCHREIBUNG",
            "Eine Mitarbeiterin reicht einer Kundin ein Paket über den Tresen. Die Kundin hält ein Handy in der Hand. Hinter ihr wartet eine weitere Person. Im Regal stehen viele Kartons.",
            highlight=True, text="Eine Mitarbeiterin reicht einer Kundin ein Paket über den Tresen. Die Kundin hält ein Handy in der Hand. Hinter ihr wartet eine weitere Person. Im Regal stehen viele Kartons.", tail=2)
        details = ("Links steht die Mitarbeiterin, rechts die Kundin mit der dunklen Jacke. "
                   "Vielleicht zeigt die Kundin auf dem Handy einen Abholcode. "
                   "Ich vermute, dass die Szene in einem Paketshop spielt.")
        cue("model-picture-details", "BEISPIEL · BILDBESCHREIBUNG",
            details, highlight=True, text=details, tail=2)
        cue("experience", "NACHFRAGE", "Was hast du erlebt?",
            text="Hast du schon einmal ein Paket abgeholt? Erzähl, warum du es abholen musstest und wie es geklappt hat. Wenn nicht, beschreibe, was du in dieser Situation tun würdest.")
        cue("pause-experience", "JETZT DU · LAUT SPRECHEN", "Erzähl von dir",
            rows=("Was war der Grund?", "Wie ist es ausgegangen?", "Bei Bedarf: Video pausieren."), seconds=20)
        cue("model-experience", "BEISPIEL · EIGENE ERFAHRUNG",
            "Letzte Woche war ich nicht zu Hause, als mein Paket ankam. Deshalb musste ich es im Laden abholen. Ich habe den Code auf meinem Handy gezeigt, und die Mitarbeiterin hat das Paket sofort gefunden.",
            highlight=True, text="Letzte Woche war ich nicht zu Hause, als mein Paket ankam. Deshalb musste ich es im Laden abholen. Ich habe den Code auf meinem Handy gezeigt, und die Mitarbeiterin hat das Paket sofort gefunden.", tail=2)
        cue("promo", "WEITER ÜBEN", "Unsere Übungsbücher",
            text=GERMAN_CTA, tail=4)
    else:
        if track == "tcf":
            intro = "Dans la tâche un, tu réponds à un message court. Aujourd’hui, tu décris un nouveau lieu de rendez-vous à une amie."
            prompt = ("Lina : « Où est-ce qu’on se retrouve samedi ? »", "Décris le nouveau lieu et explique le trajet.", "Objectif : 30 à 60 mots.")
            exam_part = "TÂCHE 1"
            method = "Commence par le lieu et l’heure. Donne un repère facile à reconnaître et explique le trajet dans l’ordre."
            vocab = ("EXPRESSIONS UTILES · GUIDER QUELQU’UN", "Repères de lieu",
                     "Utilise des repères concrets et faciles à suivre : devant la médiathèque, en sortant du métro, puis tourne à gauche après la boulangerie.")
            upgrade = ("VERS LE B2 · PRÉCISER UN DÉTAIL",
                       "Si jamais j’ai cinq minutes de retard, attends-moi à l’intérieur près de l’accueil pour rester au chaud. J’ai hâte de te voir !")
            model = TCF_MODEL
        else:
            intro = "Dans la section A, tu dois écrire la suite d’un article. Aujourd’hui, imagine ce qui est arrivé à une boîte de livres qui a disparu."
            prompt = ("Samedi matin, la boîte de livres devant la bibliothèque avait disparu. Les bénévoles ont cherché dans le quartier.", "Écris la suite : au moins 80 mots.")
            exam_part = "SECTION A"
            method = "Ne répète pas le début. Ajoute des faits nouveaux : un indice, une explication et une fin qui répond à la question de départ."
            vocab = ("ARTICULATEURS · FAIT DIVERS", "Enchaîner les étapes",
                     "Pour structurer la suite de l’article, marque clairement chaque étape : en début d’après-midi, aussitôt, la veille et dès le lendemain.")
            upgrade = None
            model = TEF_MODEL
        cue("intro", exam_part, "Expression écrite", text=intro, tail=1)
        cue("read-prompt", "LECTURE · LIS LA CONSIGNE", "Ton sujet", rows=prompt, seconds=12)
        cue("strategy", "AVANT D’ÉCRIRE", "Prépare tes idées", text=method, tail=1)
        cue("vocab", vocab[0], vocab[1], text=vocab[2], tail=1.5)
        cue("pause-write", "À TOI", "Écris ta réponse",
            rows=(*prompt, "Mets la vidéo en pause si besoin."), seconds=18)
        for i, paragraph in enumerate(model, 1):
            cue(f"model-{i}", f"MODÈLE · {i} / {len(model)}", paragraph, text=paragraph, highlight=True, tail=2.5)
        if upgrade:
            cue("upgrade", upgrade[0], upgrade[1], text=upgrade[1], highlight=True, tail=2.5)
        domain, keywords = search
        cue("promo", "POUR ALLER PLUS LOIN", "Plus d’exercices",
            text=f"Pour plus d’exercices, recherche «{keywords}» sur {domain.capitalize()}.", tail=4)
    return speech, events
