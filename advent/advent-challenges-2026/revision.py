"""December 1 expanded challenge scripts and preview schedule."""

BOOKS = {
    "german": ["0cs0HDJC", "06BwnZKd", "0ikIifHf"],
    "tcf": ["0hRDZ6zs"],
    "tef": ["06vVUKkE"],
}

GERMAN = [
    ("Wann soll Frau Berger in die Praxis kommen?",
     ["Montag, 10:30 Uhr", "Dienstag, 9:15 Uhr", "Dienstag, 11:45 Uhr"], 2,
     "Guten Tag, Frau Berger. Hier ist die Praxis am Markt. Ihr Termin am Montag um halb elf muss leider ausfallen. Am Dienstag wäre am frühen Vormittag noch etwas frei, aber da arbeiten Sie ja.",
     "Deshalb haben wir Sie für Dienstag um Viertel vor zwölf eingetragen.",
     "Bitte rufen Sie nur zurück, wenn das nicht klappt.",
     "Richtig ist C. Viertel vor zwölf bedeutet elf Uhr fünfundvierzig. Der Termin am Montag fällt aus."),
    ("Wo soll Herr Weber diesmal warten?",
     ["Vor dem Haupteingang", "Im Hof beim Seiteneingang", "Im Wartezimmer im ersten Stock"], 1,
     "Hallo, Herr Weber. Normalerweise melden Sie sich vorne an. Heute bleibt der Haupteingang wegen Bauarbeiten geschlossen. Ihr Termin bleibt aber wie vereinbart.",
     "Gehen Sie bitte durch das Tor in den Hof und warten Sie dort beim Seiteneingang.",
     "Wir holen Sie persönlich ab. Sie müssen nicht nach oben gehen.",
     "Richtig ist B. Heute wartet er im Hof beim Seiteneingang. Die Uhrzeit ändert sich nicht."),
    ("Was muss Frau Yilmaz heute noch tun?",
     ["Eine Kopie der Überweisung schicken", "Die Versichertenkarte abholen", "Den Termin telefonisch bestätigen"], 0,
     "Guten Tag, Frau Yilmaz. Ihren Termin haben wir schon bestätigt. Die Versichertenkarte bringen Sie bitte erst beim Besuch mit. Uns fehlt allerdings noch die Überweisung.",
     "Schicken Sie uns bitte bis heute Abend eine Kopie davon.",
     "Das Original können Sie dann zum Termin mitbringen.",
     "Richtig ist A. Davon bezieht sich auf die Überweisung. Die Versichertenkarte braucht sie erst beim Besuch."),
]

TCF = [
    ("Quelle habitude as-tu avant de partir le matin ? Explique ce que tu fais et à quel moment.",
     "En semaine, je prépare mon déjeuner la veille. Après le dîner, je mets les restes dans une boîte et je la laisse au réfrigérateur. Le lendemain, je la prends en partant."),
    ("Pourquoi cette habitude te convient-elle ? Donne un exemple précis.",
     "Ça me fait gagner du temps. Par exemple, le mardi, je pars tôt pour prendre le bus. Si le repas est déjà prêt, je peux prendre mon petit déjeuner sans me presser."),
    ("Que fais-tu quand tu rentres tard ? Nuance ta réponse et explique ce que tu fais à la place.",
     "Même quand je rentre tard, j’essaie de garder cette habitude. Cela dit, si je n’ai rien à emporter, je prends un fruit et je complète mon repas près du travail. L’important pour moi, ce n’est pas de suivre une règle, mais d’éviter de décider dans l’urgence."),
]

TEF = [
    ("Bonjour ! Vous appelez pour la location de patins ? Je vous écoute.",
     "Demande le prix et la durée de location.",
     "Quel est le tarif pour un adulte, et pour combien de temps peut-on garder les patins ?",
     "Combien coûte une paire pour une heure ?"),
    ("C’est douze dollars pour une heure. Si vous voulez rester plus longtemps, vous pouvez prolonger sur place. Avez-vous une autre question ?",
     "Demande si tu peux réserver pour deux personnes.",
     "Est-ce que je peux réserver deux paires pour samedi après-midi ?",
     "Pour deux personnes, est-ce qu’il vaut mieux réserver ?"),
    ("Oui. Pour réserver, il nous faut un nom et les deux pointures. Vous pouvez nous les donner par téléphone.",
     "Demande quoi faire si les patins ne te vont pas.",
     "Si les patins sont trop serrés, est-ce que je peux changer de pointure sans frais ?",
     "Est-il possible d’essayer une autre taille sur place ?"),
    ("Oui, l’échange est gratuit. Arrivez juste un peu plus tôt pour faire l’essayage.",
     "Vérifie si le casque est inclus et si tu dois apporter quelque chose.",
     "Est-ce que le casque est compris dans le prix ? Est-ce que je dois apporter une pièce d’identité ?",
     "Le casque est-il fourni ? Qu’est-ce que je dois présenter au comptoir ?"),
    ("Le casque est inclus. Il faut seulement présenter une pièce d’identité au comptoir.",
     "Reformule les conditions et termine l’appel.",
     "Donc, pour samedi, je réserve deux paires et j’apporte une pièce d’identité. Merci pour les renseignements !",
     "Si j’ai bien compris, le casque est inclus et je dois présenter une pièce d’identité. Merci !"),
]


def build_script(track):
    narrator = {"german": "dtz-b1", "tcf": "tcf-irn", "tef": "tef-canada"}[track]
    title = {"german": "Advent-Challenge: Hören", "tcf": "Défi de l’Avent : parler",
             "tef": "Défi de l’Avent : location de patins"}[track]
    speech, events = {}, []

    def cue(name, heading, *, text="", voice=narrator, rows=(), seconds=0, tail=0,
            timer=False, effect=None, reuse=()):
        if text:
            speech[name] = (voice, text)
        events.append(dict(name=name, heading=heading, rows=rows, seconds=seconds, tail=tail,
                           timer=timer, effect=effect, clips=(name,) if text else reuse))

    cue("opening", title, text=title + ".", tail=.5)
    if track == "german":
        cue("intro", "Drei Nachrichten. Drei Entscheidungen.",
            text="Lies zuerst die Frage. Hör dann die Nachricht und wähle die richtige Antwort.", tail=1)
        for i, (q, opts, answer, msg, clue, end, correction) in enumerate(GERMAN, 1):
            board = tuple(f"{'ABC'[j]}. {option}" for j, option in enumerate(opts))
            cue(f"read{i}", q, rows=board, seconds=5, timer=True)
            cue(f"start{i}", q, rows=board, effect="start")
            for kind, text in (("msg", msg), ("clue", clue), ("end", end)):
                cue(f"{kind}{i}", q, text=text, voice="oeif-b1", rows=board)
            cue(f"think{i}", q, rows=board, seconds=10, timer=True)
            key = ('ABC'[answer], opts[answer])
            heading = f"Richtig: {key[0]}. {key[1]}"
            cue(f"reveal{i}", q, rows=board, effect="remove")
            events[-1]["correct_index"] = answer
            cue(f"review{i}", q, rows=board, text=correction)
            events[-1]["correct_index"] = answer
            cue(f"replay{i}", "Hör auf die Schlüsselstelle", rows=(f"„{clue}“",), reuse=(f"clue{i}",), tail=.75)
    elif track == "tcf":
        cue("intro", "Eine Gewohnheit · une habitude".split(" · ")[1].capitalize(),
            text="On parle d’une habitude en semaine. Décris-la, donne un exemple, puis explique comment tu t’adaptes.", tail=1)
        for i, (question, model) in enumerate(TCF, 1):
            cue(f"question{i}", question, text=question)
            cue(f"pause{i}", question, rows=("Mets en pause et réponds à voix haute.",), seconds=10, timer=True)
            cue(f"answer{i}", "Exemple B1" if i < 3 else "Vers le B2 : nuancer", text=model, tail=2)
        cue("retry", "Refais ta réponse, sans lire",
            text="Reprends depuis le début. Dis ce que tu fais, explique pourquoi et ajoute ce que tu fais quand ton programme change.",
            tail=2)
        cue("challenge", "Une habitude · une raison · une nuance", rows=("À toi de parler.",), seconds=12, timer=True)
    else:
        cue("ad", "Location de patins", rows=("Patinoire du quartier · Fin de semaine",
            "Adultes et enfants · Réservation par téléphone"), seconds=6)
        for i, (partner, prompt, sample, other) in enumerate(TEF, 1):
            cue(f"partner{i}", "Au comptoir" + f" · {i}/5", text=partner, voice="qc-service")
            cue(f"pause{i}", prompt, rows=("Mets en pause et réponds à voix haute.",), seconds=8, timer=True)
            cue(f"sample{i}", "On continue avec cet exemple" if i < 5 else "Une façon de conclure",
                text=sample, rows=(f"Autre formulation : {other}",), tail=2)
    promo = {
        "german": "Mehr Prüfungstraining findest du in unseren Büchern. Die Links stehen in der Beschreibung.",
        "tcf": "Pour aller plus loin, découvre notre guide TCF IRN, oral et écrit. Le lien est dans la description.",
        "tef": "Pour continuer à t’entraîner, découvre notre livre de préparation au TEF Canada. Le lien est dans la description.",
    }[track]
    if track == "german":
        for i, code in enumerate(BOOKS[track], 1):
            cue(f"book{i}", "Mehr Übungen in unseren Büchern",
                rows=(f"Amazon · amzn.eu/d/{code}", "Links in der Beschreibung"), seconds=4)
        cue("promo", "Deutsch Kompass · Bücher", text=promo, tail=2)
    else:
        cue("promo", "Notre livre de préparation", text=promo,
            rows=(f"Amazon · amzn.eu/d/{BOOKS[track][0]}",), tail=5)
    return speech, events
