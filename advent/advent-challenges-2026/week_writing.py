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
    (8, "tcf"): (
        "ÉCRIT · TÂCHE 1",
        "Un vélo emprunté",
        "Tu viens de rendre un vélo qu’un ami t’avait prêté. Écris-lui un message court pour le décrire et lui dire où tu l’as laissé.",
        (
            "Écris un message à ton ami Paul.",
            "Décris brièvement le vélo emprunté.",
            "Explique exactement où tu l’as laissé.",
            "Écris de 30 à 60 mots.",
        ),
        "Remercie d’abord ton ami. Ajoute deux détails simples sur le vélo, puis indique l’endroit exact et où trouver la clé.",
        (
            "Salut Paul,\n"
            "Merci encore pour ton vélo bleu avec le panier gris à l’avant.",
            "Je l’ai garé dans ta cour intérieure, juste à côté de la porte du local à vélos. J’ai attaché l’antivol au poteau vert et glissé la clé dans ta boîte aux lettres.\n"
            "À bientôt,\n"
            "Nadia",
        ),
        {
            "hero_ui": ("email", "MESSAGE  ·  À : PAUL", "Objet : Ton vélo est bien rentré",
                        "Décris le vélo emprunté et indique précisément où tu l’as laissé."),
            "vocab": ("EXPRESSIONS UTILES · LOCALISER", "Indiquer un endroit précis",
                      "Pour rassurer ton ami, donne des repères clairs : dans ta cour intérieure, juste à côté de la porte, attaché au poteau vert et dans ta boîte aux lettres."),
            "upgrade": ("VERS LE B2 · AJOUTER UNE PRÉCISION",
                        "J’ai aussi regonflé le pneu arrière ce matin avant de le ranger, car il me semblait un peu mou en rentrant."),
        },
    ),
    (8, "tef"): (
        "ÉCRIT · SECTION A",
        "Le piano de la gare retrouvé",
        "Dans la section A, tu dois écrire la suite d’un fait divers. Aujourd’hui, raconte ce qui est arrivé à un piano de gare qui a disparu avant de réapparaître ailleurs.",
        (
            "Dimanche soir, le piano en libre-service de la gare centrale a disparu sans explication. Le lendemain, les voyageurs étaient surpris de trouver un hall vide.",
            "Écris la suite de l’article : au moins 80 mots.",
        ),
        "Ne répète pas le début. Imagine un indice concret, une explication logique et une conclusion qui explique le retour du piano.",
        (
            "Dès le lundi matin, plusieurs voyageurs habitués ont remarqué l’absence de l’instrument dans le hall principal. Le chef de gare a aussitôt vérifié les registres d’entretien, mais aucun déplacement n’était prévu.",
            "En fin d’après-midi, un professeur de musique a contacté la gare après avoir reconnu le piano dans le foyer de l’école voisine. Deux bénévoles l’avaient emporté par erreur en préparant un concert de quartier, croyant qu’il appartenait au centre culturel.",
            "Le lendemain, l’équipe de l’école a ramené le piano à sa place avec une petite affiche d’excuses. Pour fêter son retour, les élèves ont donné un mini-concert devant les voyageurs ravis.",
        ),
        {
            "hero_ui": ("newspaper", "LE JOURNAL LOCAL", "Un piano de gare disparaît",
                        "FAIT DIVERS  /  ARTICLE FICTIF"),
            "vocab": ("ARTICULATEURS · FAIT DIVERS", "Enchaîner les faits",
                      "Pour structurer la suite de l’article, utilise des repères simples : dès le lundi matin, aussitôt, en fin d’après-midi et dès le lendemain."),
            "upgrade": None,
        },
    ),
    (9, "german"): (
        "SCHREIBEN · E-MAIL",
        "Eine defekte Lampe umtauschen",
        "Du hast eine Lampe gekauft, aber sie funktioniert nicht richtig. Schreib dem Geschäft und bitte um einen Umtausch.",
        (
            "Schreibe eine E-Mail an das Geschäft.",
            "Nenne das Kaufdatum und beschreibe das Problem.",
            "Schreibe klar, welche Lösung du dir wünschst.",
        ),
        "Nenne zuerst das Produkt und das Kaufdatum. Beschreibe den Fehler kurz und konkret, und sag dann deutlich, ob du einen Umtausch oder eine Reparatur möchtest.",
        (
            "Sehr geehrte Damen und Herren,\n"
            "am dritten Dezember habe ich in Ihrer Filiale eine kleine Schreibtischlampe gekauft. Die Quittung habe ich noch.",
            "Leider flackert das Licht schon nach wenigen Minuten, und danach geht die Lampe von selbst aus. Ich habe bereits eine andere Steckdose getestet, aber der Fehler bleibt.",
            "Deshalb möchte ich die Lampe gern gegen ein neues Gerät umtauschen. Könnten Sie mir bitte kurz schreiben, ob ich am Freitagvormittag vorbeikommen kann?\n"
            "Mit freundlichen Grüßen\n"
            "Jonas Berger",
        ),
        {
            "hero_ui": ("email", "NEUE E-MAIL  ·  AN: KUNDENSERVICE", "Betreff: Umtausch Schreibtischlampe",
                        "Nenne Kaufdatum, Fehler und deinen Wunsch nach einem Umtausch."),
            "vocab": ("REDEMITTEL · REKLAMATION", "Höflich reklamieren",
                      "Für eine klare Reklamation helfen feste Wendungen: Am dritten Dezember habe ich gekauft. Leider funktioniert das Gerät nicht richtig. Deshalb möchte ich es gern umtauschen."),
            "upgrade": ("BEISPIEL · ALTERNATIVE NENNEN",
                        "Falls dieses Modell nicht mehr vorrätig ist, wäre für mich auch eine Erstattung des Kaufpreises in Ordnung."),
        },
    ),
    (10, "tcf"): (
        "ÉCRIT · TÂCHE 2",
        "Une journée de troc",
        "Tu as participé à un événement d’échange dans ton quartier. Raconte-le à une amie et dis-lui si tu aimerais y retourner.",
        (
            "Écris à ton amie Claire.",
            "Raconte comment s’est déroulée la journée de troc.",
            "Explique si tu comptes y retourner ou non.",
            "Écris de 40 à 90 mots.",
        ),
        "Décris d’abord le lieu et ce qu’on échangeait. Donne un exemple de ce que tu as trouvé, puis explique pourquoi tu y retournerais.",
        (
            "Salut Claire,\n"
            "Samedi après-midi, je suis allé à une journée de troc dans la salle de mon quartier. Les habitants apportaient des livres, des vêtements et de la vaisselle en bon état.",
            "J’ai échangé deux romans que j’avais déjà lus contre un manteau d’hiver presque neuf. L’ambiance était chaleureuse et j’ai discuté avec plusieurs voisins.",
            "J’y retournerai sans hésiter au printemps, parce que c’est gratuit, utile et très convivial.\n"
            "À vite,\n"
            "Karim",
        ),
        {
            "hero_ui": ("email", "MESSAGE  ·  À : CLAIRE", "Objet : Le troc de samedi",
                        "Raconte l’événement d’échange et explique si tu y retourneras."),
            "vocab": ("EXPRESSIONS UTILES · RACONTER", "Donner son impression",
                      "Pour partager une expérience simplement, relie les faits et ton ressenti : j’ai échangé, l’ambiance était chaleureuse et j’y retournerai sans hésiter."),
            "upgrade": ("VERS LE B2 · PROPOSER UNE AMÉLIORATION",
                        "La prochaine fois, j’espère seulement qu’il y aura un peu plus de tables pour mieux trier les tailles dès le début."),
        },
    ),
    (11, "tef"): (
        "ÉCRIT · SECTION B",
        "Faut-il supprimer les reçus papier ?",
        "Dans la section B, tu réagis à une affirmation pour le journal local. Défends ton point de vue tout en tenant compte d’un contre-argument.",
        (
            "« Les magasins devraient cesser de donner des reçus en papier. »",
            "Réagis à cette affirmation dans le journal local.",
            "Justifie ta position et réponds à un contre-argument.",
            "Écris au moins 200 mots.",
        ),
        "Annonce clairement ta position. Donne deux arguments concrets, reconnais une objection valable, puis propose une solution équilibrée.",
        (
            "Je suis favorable à la fin des reçus en papier distribués automatiquement dans les commerces, à condition que le client puisse toujours en demander un en cas de besoin.",
            "Chaque jour, des milliers de petits tickets finissent à la poubelle quelques secondes après le passage à la caisse. La plupart contiennent des encres difficiles à recycler.",
            "Réduire ce gaspillage permettrait d’économiser du papier et de diminuer les déchets, surtout pour les petits achats du quotidien comme un café ou un pain à la boulangerie.",
            "Pour les achats plus importants, un reçu envoyé par courriel est souvent plus pratique. On le retrouve facilement sur son téléphone lorsqu’on doit échanger un article ou faire jouer une garantie.",
            "Cependant, certains clients n’utilisent pas le courriel ou préfèrent vérifier leur montant tout de suite en sortant du magasin, surtout les personnes âgées ou celles qui surveillent leur budget chaque semaine.",
            "D’autres craignent aussi de devoir donner leur adresse électronique dans chaque boutique et de recevoir ensuite des messages publicitaires non souhaités.",
            "C’est pourquoi la meilleure solution consiste à ne plus imprimer le reçu par défaut, tout en laissant le caissier proposer un ticket en papier sur simple demande.",
            "Cette approche simple réduirait nettement les déchets sans exclure personne et protégerait la vie privée de chaque consommateur.",
        ),
        {
            "hero_ui": ("newspaper", "LE JOURNAL LOCAL", "Supprimer les reçus papier ?",
                        "COURRIER DES LECTEURS  /  CONSOMMATION"),
            "vocab": None,
            "upgrade": None,
        },
    ),
    (12, "german"): (
        "SCHREIBEN · E-MAIL",
        "Einen Kurs verschieben",
        "Du hast dich für einen Weiterbildungskurs angemeldet, aber der Termin passt nicht mehr. Bitte die Schule höflich um einen neuen Termin.",
        (
            "Schreibe eine E-Mail an die Kursschule.",
            "Erkläre kurz, warum du nicht teilnehmen kannst.",
            "Schlage zwei mögliche Ersatztermine vor.",
        ),
        "Nenne zuerst den gebuchten Kurs und das Datum. Erkläre knapp deinen Grund und mach zwei klare Vorschläge, damit die Schule schnell antworten kann.",
        (
            "Guten Tag,\n"
            "ich bin für den Computerkurs am kommenden Montag angemeldet. Leider muss ich meinen Termin verschieben, weil ich an diesem Tag kurzfristig eine Frühschicht übernommen habe.",
            "Gibt es die Möglichkeit, in eine andere Gruppe zu wechseln? Für mich würden entweder der nächste Donnerstagabend oder der übernächste Samstagvormittag sehr gut passen.",
            "Ich freue mich auf eine kurze Rückmeldung, welcher Termin noch frei ist. Vielen Dank für Ihr Verständnis!\n"
            "Freundliche Grüße\n"
            "Lukas Brandt",
        ),
        {
            "hero_ui": ("email", "NEUE E-MAIL  ·  AN: KURSSCHULE", "Betreff: Umbuchung Computerkurs",
                        "Nenne deinen Grund und schlage zwei konkrete Ersatztermine vor."),
            "vocab": ("REDEMITTEL · TERMIN ÄNDERN", "Ersatztermine vorschlagen",
                      "Für eine Umbuchung helfen klare Sätze: Leider muss ich meinen Termin verschieben, weil... Für mich würden entweder Donnerstagabend oder Samstagvormittag passen."),
            "upgrade": ("BEISPIEL · FLEXIBILITÄT ZEIGEN",
                        "Sollten beide Termine bereits voll sein, nehme ich gern auch einen Platz auf der Warteliste für den nächsten Monat."),
        },
    ),
    (12, "tcf"): (
        "ÉCRIT · TÂCHE 3",
        "Téléphoner dans les transports ?",
        "Sur un forum de voyageurs, on débat des appels téléphoniques dans le bus et le métro. Donne un avis argumenté et propose un compromis.",
        (
            "Devrait-on autoriser les appels dans les transports en commun ?",
            "Donne ton avis argumenté sur le forum.",
            "Propose un compromis concret.",
            "Écris de 40 à 90 mots.",
        ),
        "Évite une réponse trop extrême. Explique quand un appel est utile, montre pourquoi le bruit gêne, puis propose une règle simple.",
        (
            "À mon avis, on peut accepter les appels brefs dans les transports en commun, mais pas les longues conversations à voix haute.",
            "Un appel rapide est parfois indispensable pour prévenir d’un retard ou rassurer un proche. En revanche, parler fort pendant vingt minutes dérange les autres passagers qui veulent lire ou se reposer.",
            "Comme compromis, on pourrait limiter les appels aux plateformes près des portes et demander de baisser la voix dans les zones calmes.",
        ),
        {
            "hero_ui": ("forum", "FORUM DES VOYAGEURS  ·  VIE QUOTIDIENNE", "Autoriser les appels dans les transports ?",
                        "Donne ton avis argumenté et propose un compromis."),
            "vocab": ("EXPRESSIONS UTILES · NUANCER", "Proposer un compromis",
                      "Pour nuancer sur un forum, relie deux points de vue : en revanche, un appel rapide est utile, et comme compromis on pourrait limiter les appels près des portes."),
            "upgrade": ("VERS LE B2 · RENFORCER LA PROPOSITION",
                        "De petits pictogrammes visibles près des sièges rappelleraient cette règle poliment sans avoir besoin d’imposer des amendes."),
        },
    ),
    (14, "tcf"): (
        "ÉCRIT · TÂCHE 3",
        "Prêter de petits appareils ?",
        "Un centre communautaire demande si les habitants souhaitent emprunter de petits appareils ménagers. Écris ta recommandation avec une condition.",
        (
            "Les centres communautaires devraient-ils prêter de petits appareils ?",
            "Écris ta recommandation sur le forum du quartier.",
            "Ajoute une condition concrète pour que le service fonctionne.",
            "Écris de 40 à 90 mots.",
        ),
        "Dis clairement si tu recommandes l’idée. Donne un avantage pratique, puis précise une règle simple pour éviter les problèmes.",
        (
            "Je recommande aux centres communautaires de prêter de petits appareils ménagers, comme un appareil à raclette, un mixeur ou un nettoyeur vapeur.",
            "Beaucoup d’habitants manquent de place chez eux et n’utilisent ces objets que deux ou trois fois par an. Le prêt évite des achats inutiles et aide les budgets modestes.",
            "À une condition toutefois : vérifier chaque appareil au retour et demander un nettoyage simple avant de le rendre, afin qu’il reste sûr et durable pour tout le monde.",
        ),
        {
            "hero_ui": ("forum", "FORUM DU QUARTIER  ·  CENTRE COMMUNAUTAIRE", "Prêter de petits appareils ménagers ?",
                        "Écris une recommandation claire avec une condition."),
            "vocab": ("EXPRESSIONS UTILES · RECOMMANDER", "Poser une condition",
                      "Pour formuler une recommandation solide, utilise : je recommande de prêter, le prêt évite des achats inutiles, et à une condition toutefois."),
            "upgrade": ("VERS LE B2 · ASSURER LE SUIVI",
                        "Une courte fiche mode d’emploi glissée dans chaque boîte aiderait aussi chacun à utiliser l’appareil correctement dès le premier essai."),
        },
    ),
}
