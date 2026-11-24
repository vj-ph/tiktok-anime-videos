"""Original writing drills: label, title, intro, prompt rows, strategy, model clips, extras."""

# Format references: France Éducation international (TCF IRN expression écrite)
# and Le français des affaires, CCI Paris Île-de-France (TEF Canada, passation).

WRITING = {
    (3, "german"): (
        "SCHREIBEN · E-MAIL",
        "Einen Kurstermin verpasst",
        "Du hast im Deutschkurs gefehlt. Jetzt schreibst du dem Kursbüro, damit du den Stoff bis zur nächsten Stunde nachholen kannst.",
        (
            "Schreibe eine E-Mail an dein Kursbüro.",
            "Nenne den verpassten Termin und den Grund.",
            "Bitte um die Unterlagen und die Hausaufgabe.",
        ),
        "Sag zuerst, in welchem Kurs du bist. So kann das Büro deinen Termin zuordnen. Frag dann konkret nach dem, was du zum Nachholen brauchst.",
        (
            "Guten Tag,\n"
            "ich besuche Ihren Deutschkurs am Dienstagabend. Letzten Dienstag konnte ich leider nicht zum Unterricht kommen, weil mein Sohn krank war und ich bei ihm bleiben musste.",
            "Könnten Sie mir bitte die Arbeitsblätter aus der Stunde per E-Mail schicken? Ich würde auch gern wissen, welche Aufgaben wir bis zum nächsten Termin machen sollen.",
            "Falls ich die Unterlagen im Kursbüro abholen soll, komme ich am Donnerstag nach der Arbeit gern vorbei. Vielen Dank für Ihre Hilfe!\n"
            "Viele Grüße\n"
            "Mina Keller",
        ),
        {
            "hero_ui": ("email", "NEUE E-MAIL  ·  AN: KURSBÜRO", "Betreff: Dienstagskurs – Unterlagen",
                        "Nenne den verpassten Termin, den Grund und bitte um die Aufgaben."),
            "vocab": ("REDEMITTEL · HÖFLICHE BITTE", "Nützliche Satzanfänge",
                      "Für eine höfliche E-Mail passen klare Sätze: Leider konnte ich letzten Dienstag nicht kommen, weil mein Sohn krank war. Könnten Sie mir bitte die Arbeitsblätter schicken?"),
            "upgrade": ("BEISPIEL · ALTERNATIVE ANBIETEN",
                        "Ich kann mir die Notizen auch von einem Kursteilnehmer fotografieren lassen, falls das für das Kursbüro einfacher ist."),
        },
    ),
    (4, "tcf"): (
        "ÉCRIT · TÂCHE 2",
        "Un imprévu en voyage",
        "Un trajet ne se passe pas comme prévu. Raconte à une amie ce qui t’est arrivé et comment tu as trouvé une solution.",
        (
            "Écris à ton amie Lina au sujet d’un voyage.",
            "Raconte le problème et explique comment tu l’as résolu.",
            "Écris de 40 à 90 mots.",
        ),
        "Présente le trajet en une phrase. Raconte ensuite le problème, puis décris ce que tu as fait et le résultat.",
        (
            "Salut Lina,\n"
            "Samedi, je devais rejoindre ma sœur à Rouen. Mon premier train est arrivé en retard et j’ai raté ma correspondance à Paris.",
            "Au guichet, une employée m’a trouvé une place dans le train suivant. Pendant que j’attendais, j’ai appelé ma sœur pour lui donner ma nouvelle heure d’arrivée.",
            "Elle m’a finalement retrouvé devant la gare, deux heures plus tard que prévu. On a quand même eu le temps de dîner ensemble.\n"
            "À bientôt,\n"
            "Samir",
        ),
        {
            "hero_ui": ("email", "MESSAGE  ·  À : LINA", "Objet : Mon trajet de samedi",
                        "Raconte l’imprévu pendant le voyage et la solution trouvée."),
            "vocab": ("CONNECTEURS · RACONTER DANS L’ORDRE", "Relier les actions",
                      "Pour raconter un imprévu clairement, relie chaque étape avec des repères simples : samedi matin, au guichet, pendant que j’attendais et finalement."),
            "upgrade": ("VERS LE B2 · EXPRIMER SON RESSENTI",
                        "Au début, j’étais stressé à l’idée de gâcher notre soirée, mais cet imprévu m’a appris à toujours prévoir une marge entre deux trains."),
        },
    ),
    (5, "tef"): (
        "ÉCRIT · SECTION B",
        "Les transports en commun gratuits ?",
        "Dans ta ville, on débat de la gratuité des transports en commun. Écris une réaction pour le journal local.",
        (
            "« Les transports en commun devraient être gratuits pour tout le monde. »",
            "Réagis à cette affirmation dans le journal local.",
            "Justifie ta position avec des arguments et un exemple concret.",
            "Écris au moins 200 mots.",
        ),
        "Annonce ton avis. Donne un exemple concret, puis réponds à une objection avant de conclure.",
        (
            "Je suis favorable à la gratuité des transports en commun dans notre ville, à condition de préserver la qualité du service, notamment aux heures de pointe.",
            "Le prix d’un billet paraît modeste, mais pour quelqu’un qui doit prendre le bus tous les jours sans avoir de revenu stable, la dépense s’accumule vite.",
            "Pensons à une personne qui cherche du travail. Si elle doit traverser la ville pour plusieurs entretiens dans la même semaine, chaque trajet compte dans son budget.",
            "La gratuité lui permettrait de se présenter à ces entretiens sans renoncer à un autre déplacement utile, comme aller à la bibliothèque pour imprimer son CV.",
            "Elle simplifierait aussi les déplacements occasionnels. Une famille qui se rend au marché le samedi pourrait monter dans le bus sans chercher quel billet acheter pour chaque enfant.",
            "Cependant, sans la vente des billets, il faudrait trouver un autre financement. Des bus gratuits mais pleins ne rendraient pas service aux personnes qui comptent sur eux.",
            "Je propose donc de faire un essai sur deux lignes qui desservent des quartiers différents, tout en gardant assez de bus aux heures où ils sont les plus fréquentés.",
            "Après quelques mois, la ville pourrait comparer la fréquentation et les coûts. Elle saurait alors si elle peut étendre la gratuité sans réduire la fréquence des passages.",
        ),
        {
            "hero_ui": ("newspaper", "LE JOURNAL LOCAL", "Les transports en commun gratuits ?",
                        "COURRIER DES LECTEURS  /  DÉBAT MUNICIPAL"),
            "vocab": None,
            "upgrade": None,
        },
    ),
    (6, "german"): (
        "SCHREIBEN · E-MAIL",
        "Das Licht am Hauseingang",
        "Am Eingang deines Hauses ist es abends dunkel. Schreib der Hausverwaltung so genau, dass sie die richtige Lampe findet und einen Termin vereinbaren kann.",
        (
            "Schreibe eine E-Mail an die Hausverwaltung.",
            "Erkläre, welche Lampe kaputt ist und wo sie hängt.",
            "Bitte um eine Reparatur und nenne einen möglichen Termin.",
        ),
        "Beschreibe zuerst den genauen Ort. Erkläre kurz, warum die Reparatur wichtig ist, und biete ein Zeitfenster an, in dem du erreichbar bist.",
        (
            "Guten Tag,\n"
            "die Lampe über der hinteren Eingangstür unseres Hauses funktioniert seit gestern nicht mehr. Ich meine den Eingang vom Hof, nicht die Tür zur Straße.",
            "Abends ist es dort so dunkel, dass man die Stufe vor der Tür kaum sieht. Könnten Sie bitte jemanden schicken, der die Lampe repariert?",
            "Am Mittwoch bin ich ab vierzehn Uhr zu Hause und kann die Hoftür öffnen. Bitte geben Sie mir kurz Bescheid, ob das passt.\n"
            "Freundliche Grüße\n"
            "Nora Wolf",
        ),
        {
            "hero_ui": ("email", "NEUE E-MAIL  ·  AN: HAUSVERWALTUNG", "Betreff: Defekte Lampe am Hofeingang",
                        "Beschreibe den genauen Ort und schlage einen Reparaturtermin vor."),
            "vocab": ("REDEMITTEL · SCHADEN MELDEN", "Wichtige Formulierungen",
                      "Nenne den genauen Ort gleich am Anfang: Seit gestern funktioniert die Lampe über der hinteren Tür nicht mehr. Könnten Sie bitte jemanden zur Reparatur schicken?"),
            "upgrade": ("BEISPIEL · ZUGANG ERKLÄREN",
                        "Falls niemand persönlich da sein muss: Der Hof ist tagsüber offen, sodass die Elektrofirma jederzeit an die Lampe kommt."),
        },
    ),
    (6, "tcf"): (
        "ÉCRIT · TÂCHE 3",
        "Des outils à partager ?",
        "Sur le forum du quartier, des voisins proposent de mettre des outils en commun. Donne ton avis et appuie-le sur un exemple.",
        (
            "Les habitants du quartier devraient-ils partager leurs outils ?",
            "Réponds aux voisins sur leur forum.",
            "Prends position et donne un exemple concret.",
            "Écris de 40 à 90 mots.",
        ),
        "Dis d’abord si tu es d’accord, puis donne une raison. Choisis un outil précis et montre dans quelle situation le partage serait utile.",
        (
            "Je suis pour le partage des outils entre voisins. On n’a pas tous besoin d’acheter du matériel qu’on utilise seulement une ou deux fois par an.",
            "Par exemple, pour installer une étagère, je pourrais emprunter une perceuse le samedi matin et la rendre le jour même pour que quelqu’un d’autre puisse l’utiliser.",
            "Pour éviter les malentendus, on pourrait noter sur le forum qui a pris chaque outil et quand il sera de nouveau disponible.",
        ),
        {
            "hero_ui": ("forum", "FORUM DU QUARTIER  ·  ENTRAIDE", "Les habitants devraient-ils partager leurs outils ?",
                        "Donne ton avis et appuie-le sur un exemple concret."),
            "vocab": ("EXPRESSIONS UTILES · DONNER SON AVIS", "Structurer ton message",
                      "Sur un forum, annonce d’abord ta position puis appuie-la : je suis pour le partage, par exemple pour une perceuse, à condition de noter chaque emprunt."),
            "upgrade": ("VERS LE B2 · POSER UNE CONDITION",
                        "Bien sûr, chacun devrait vérifier le bon état de l’outil en le rendant et prévenir tout de suite le groupe si une pièce s’abîme."),
        },
    ),
}
