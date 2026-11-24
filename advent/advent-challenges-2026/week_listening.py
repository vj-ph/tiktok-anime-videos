"""Original short listening exercises: options, zero-based key, audio, explanation, key excerpt."""

LISTENING = {
    (3, "tef"): ("public_announcement", "À la patinoire", [
        ("À quelle heure commence le patinage libre ?", ("À midi", "À treize heures", "À quatorze heures", "À quinze heures"), 2,
         "Avis aux patineurs. La séance de patinage libre prévue à treize heures est retardée. L’équipe doit refaire la glace avant de vous accueillir. Vous pourrez entrer dès quatorze heures. La séance se terminera à quinze heures, comme prévu.",
         "La séance était prévue à treize heures. L’annonce donne quatorze heures comme nouvelle heure d’entrée.",
         "Vous pourrez entrer dès quatorze heures."),
        ("Quel accès faut-il utiliser ?", ("La porte nord", "L’entrée principale", "La porte du côté du parc", "L’accès du stationnement"), 2,
         "L’entrée principale de la patinoire est fermée pour des travaux. La porte nord reste réservée au personnel. Pour rejoindre les vestiaires, suivez les flèches jusqu’à la porte qui donne sur le parc.",
         "Les flèches dirigent les visiteurs vers la porte qui donne sur le parc.",
         "Pour rejoindre les vestiaires, suivez les flèches jusqu’à la porte qui donne sur le parc."),
    ]),
    (4, "german"): ("tram", "Umleitung bei der Straßenbahn", [
        ("Wo müssen Fahrgäste der Linie sechs heute einsteigen?", ("Am Rathaus", "Am Stadtpark", "An der Post"), 1,
         "Die Linie sechs hält heute wegen Bauarbeiten nicht am Rathaus. Fahrgäste in Richtung Bahnhof steigen bitte am Stadtpark ein. Die Haltestelle an der Post wird nur von der Linie zwei bedient.",
         "Für die Linie sechs ist heute der Stadtpark die Ersatzhaltestelle.",
         "Fahrgäste in Richtung Bahnhof steigen bitte am Stadtpark ein."),
        ("Wo fährt der Ersatzbus ab?", ("Vor dem Bahnhof", "An der Bibliothek", "Auf der Rückseite des Bahnhofs"), 2,
         "Zwischen Bahnhof und Messe fährt heute ein Ersatzbus. Die gewohnte Haltestelle vor dem Bahnhof bleibt frei für Taxis. Gehen Sie durch die Unterführung. Der Bus wartet auf der Rückseite des Bahnhofs.",
         "Die Ansage nennt die Rückseite des Bahnhofs. Der Platz vor dem Bahnhof bleibt für Taxis frei.",
         "Der Bus wartet auf der Rückseite des Bahnhofs."),
    ]),
    (6, "tef"): ("voicemail", "Un retrait à organiser", [
        ("Quelle option la cliente choisit-elle ?", ("La livraison le matin", "Le comptoir du centre-ville", "Le casier extérieur", "Le retrait le lendemain"), 2,
         "Bonjour, c’est Nora. Je pensais passer au comptoir du centre-ville, mais je termine après sa fermeture. La livraison du matin ne m’arrange pas non plus. Finalement, je vais prendre le casier extérieur. Pouvez-vous m’envoyer le code ?",
         "Nora écarte le comptoir et la livraison. Elle choisit le casier et demande le code.",
         "Finalement, je vais prendre le casier extérieur."),
        ("Avec qui le colis repartira-t-il ?", ("Avec le livreur", "Avec le frère de Malik", "Avec Malik", "Avec la voisine"), 1,
         "Salut, c’est Malik. La voisine m’a proposé de récupérer le colis, mais elle travaille finalement. Comme mon frère passe près du point de retrait ce soir, je lui ai envoyé l’autorisation. Il le prendra pour moi.",
         "Malik a envoyé l’autorisation à son frère. C’est lui qui ira au point de retrait.",
         "Comme mon frère passe près du point de retrait ce soir, je lui ai envoyé l’autorisation."),
    ]),
    (7, "german"): ("voicemail", "Was muss ich mitbringen?", [
        ("Was muss im Original mitgebracht werden?", ("Der Lebenslauf", "Das Abschlusszeugnis", "Die Anmeldebestätigung"), 1,
         "Guten Tag, hier ist das Kursbüro. Schicken Sie uns Ihren Lebenslauf bitte noch per E-Mail. Zum Termin brauchen wir Ihr Abschlusszeugnis im Original. Die Anmeldebestätigung liegt bei uns schon vor.",
         "Das Zeugnis muss im Original vorliegen. Der Lebenslauf wird per E-Mail geschickt.",
         "Zum Termin brauchen wir Ihr Abschlusszeugnis im Original."),
        ("Was muss Frau Weber morgen mitbringen?", ("Den Mietvertrag", "Das Antragsformular", "Den Personalausweis"), 2,
         "Guten Tag, Frau Weber. Das Antragsformular haben wir schon bekommen. Eine Kopie des Mietvertrags können Sie später nachreichen. Bringen Sie morgen bitte Ihren Personalausweis mit, damit wir Ihre Daten prüfen können.",
         "Für den Termin braucht Frau Weber ihren Personalausweis. Der Mietvertrag kann später kommen.",
         "Bringen Sie morgen bitte Ihren Personalausweis mit, damit wir Ihre Daten prüfen können."),
    ]),
}
