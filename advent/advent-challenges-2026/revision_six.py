"""French dialogue cast and book-search wording."""

from revision_four import build_script as previous

SEARCH = {
    "tcf": ("amazon.fr", "TCF IRN French Compass",
            "Retrouve nos guides sur Amazon point F R. Recherche T C F I R N French Compass."),
    "tef": ("amazon.ca", "TEF Canada French Compass",
            "Retrouve notre guide sur Amazon point C A. Recherche T E F Canada French Compass."),
}


def build_script(track, natural_cta=False, exercise_lead_in=False, reading_countdown=False):
    domain, keywords, cta = SEARCH[track]
    if natural_cta:
        cta = f"Sur Amazon.{domain.split('.')[1]}, recherche «{keywords}»."
    if exercise_lead_in:
        cta = f"Pour plus d’exercices, recherche «{keywords}» sur Amazon.{domain.split('.')[1]}."
    speech, events = previous(track, True)
    speech["promo"] = (speech["promo"][0], cta)
    if track == "tcf":
        for name in speech:
            if name.startswith("question"):
                speech[name] = ("fr-examiner", speech[name][1])
    for event in events:
        event["search"] = (domain, keywords)
        name = event["name"]
        if reading_countdown and name == "ad":
            event.update(
                timer=True,
                phase_label="LECTURE · LIS L’ANNONCE",
                hide_scene=True,
                hero_ui=("ad", "ANNONCE · LOISIRS D’HIVER", "Location de patins",
                         ("Patinoire du quartier · Fin de semaine",
                          "Adultes et enfants · Réservation par téléphone")),
            )
        if track == "tef" and name.startswith("pause"):
            event["rows"] = ("Rappel : fin de semaine · adultes et enfants · réservation tél.",
                             "Mets en pause et réponds à voix haute.")
        event["speaker"] = (
            "examiner" if name.startswith(("question", "partner")) else
            "candidate" if name.startswith(("answer", "sample")) else None
        )
    return speech, events
