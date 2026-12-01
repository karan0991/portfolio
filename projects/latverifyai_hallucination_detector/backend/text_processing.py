"""
Text preprocessing module
Handles tokenisation, sentence splitting, stopword removal,
claim extraction, and SPO triples extraction.

Setup (run once): python -m spacy download en_core_web_sm
"""

import re
import spacy
from typing import TypedDict


# Load model once at module level — avoids reloading on every request
_nlp = spacy.load("en_core_web_sm")


class Triple(TypedDict):
    sentence: str
    subject: str | None
    predicate: str | None
    object: str | None


class ProcessedText(TypedDict):
    sentences: list[str]
    tokens: list[str]
    filtered_tokens: list[str]
    claims: list[str]
    structured_claims: list[dict]
    triples: list[Triple]
    sentence_count: int
    token_count: int


def _is_claim(text: str) -> bool:
    """Returns True if the text contains a subject+verb or noun+gerund pattern."""
    doc = _nlp(text)
    has_subject = any("subj" in token.dep_ for token in doc)
    has_verb = any(token.pos_ in ["VERB", "AUX"] for token in doc)
    has_noun = any(token.pos_ in ["NOUN", "PROPN"] for token in doc)
    has_gerund = any(token.tag_ == "VBG" for token in doc)
    return (has_subject and has_verb) or (has_noun and has_gerund)


def _resolve_pronoun(sent: str, previous_sentence: str) -> str:
    """Replace a leading pronoun with the main subject from the previous sentence."""
    prev_doc = _nlp(previous_sentence)
    # Prefer a named PERSON entity as the antecedent
    antecedent = next(
        (ent.text for ent in prev_doc.ents if ent.label_ == "PERSON"),
        None,
    )
    if not antecedent:
        antecedent = next(
            (t.text for t in prev_doc if "subj" in t.dep_ and t.pos_ in ("NOUN", "PROPN")),
            None,
        )
    if antecedent:
        pronoun = sent.split()[0]
        # Possessive pronouns need "'s" so the resolved claim is grammatical:
        # "Its capital is Canberra." → "Australia's capital is Canberra."
        if pronoun.lower() in ("its", "his", "her", "their"):
            return antecedent + "'s" + sent[len(pronoun):]
        return antecedent + sent[len(pronoun):]
    return sent


def _extract_claims(sentences: list[str]) -> list[str]:
    """
    Claim extraction: each sentence becomes a separate verifiable claim.
    Pronouns at the start of a sentence are resolved to the subject of
    the previous sentence so claims are self-contained.
    """
    claims = []
    previous_sentence = ""

    pronoun_starters = ("it ", "its ", "his ", "her ", "their ", "this ", "that ", "they ", "these ", "those ", "he ", "she ")

    for sent in sentences:
        sent = sent.strip()
        if not sent or len(sent.split()) < 4:
            continue

        lower_sent = sent.lower()

        if lower_sent.startswith(pronoun_starters) and previous_sentence:
            resolved = _resolve_pronoun(sent, previous_sentence)
            if _is_claim(resolved):
                claims.append(resolved)
            previous_sentence = sent
            continue

        parts = re.split(
            r";|\s+but\s+|\s+however\s+|\s+although\s+|\s+while\s+",
            sent,
            flags=re.IGNORECASE,
)

        added = False
        for part in parts:
            part = part.strip()
            if len(part.split()) >= 4 and _is_claim(part):
                claims.append(part)
                added = True

        if not added and _is_claim(sent):
            claims.append(sent)

        previous_sentence = sent

    return claims

def _structure_claims(claims: list[str]) -> list[dict]:
    """
    Enrich each extracted claim with entities for later NER / verification stages.
    """
    structured = []

    for claim in claims:
        doc = _nlp(claim)

        entities = []
        for ent in doc.ents:
            if ent.label_ in ["PERSON", "GPE", "LOC", "DATE", "ORG"]:
                entities.append({
                    "text": ent.text,
                    "label": ent.label_
                })

        structured.append({
            "claim": claim,
            "entities": entities,
            "source_sentence": claim
        })

    return structured

def _extract_triples(sentences: list[str]) -> list[Triple]:
    """Basic subject-predicate-object extraction from each sentence."""
    triples: list[Triple] = []
    for sent in sentences:
        doc = _nlp(sent)
        subject = next((t.text for t in doc if "subj" in t.dep_), None)
        predicate = next((t.text for t in doc if t.dep_ == "ROOT"), None)
        obj = next((t.text for t in doc if "obj" in t.dep_), None)
        if subject or predicate or obj:
            triples.append({
                "sentence": sent,
                "subject": subject,
                "predicate": predicate,
                "object": obj,
            })
    return triples


def process_text(text: str) -> ProcessedText:
    """
    Full preprocessing pipeline for validated input text.

    Args:
        text: Stripped, validated string from the /detect endpoint.

    Returns:
        ProcessedText with sentences, tokens, filtered_tokens,
        claims, triples, and their counts.
    """
    doc = _nlp(text)

    sentences: list[str] = [
        sent.text.strip() for sent in doc.sents if sent.text.strip()
    ]

    tokens: list[str] = [
        token.text for token in doc if not token.is_space and not token.is_punct
    ]

    filtered_tokens: list[str] = [
        token.text.lower()
        for token in doc
        if not token.is_space and not token.is_punct and not token.is_stop
    ]

    claims = _extract_claims(sentences)
    structured_claims = _structure_claims(claims)
    triples = _extract_triples(sentences)

    return {
        "sentences": sentences,
        "tokens": tokens,
        "filtered_tokens": filtered_tokens,
        "claims": claims,
        "structured_claims": structured_claims,
        "triples": triples,
        "sentence_count": len(sentences),
        "token_count": len(tokens),
    }


if __name__ == "__main__":
    sample = (
        "The Eiffel Tower was built in 1887. "
        "It is located in Paris, France. "
        "Dr. Smith visited it last year and said it was amazing!"
    )
    result = process_text(sample)
    print(f"Sentences ({result['sentence_count']}):")
    for i, s in enumerate(result["sentences"], 1):
        print(f"  {i}. {s}")
    print(f"\nFiltered tokens: {result['filtered_tokens']}")
    print(f"\nClaims ({len(result['claims'])}):")
    for c in result["claims"]:
        print(f"  - {c}")
    print(f"\nTriples ({len(result['triples'])}):")
    for t in result["triples"]:
        print(f"  {t}")
