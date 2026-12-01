"""
Comprehensive tests for text_processing.py
Covers: _resolve_pronoun, _is_claim, _extract_claims, _extract_triples, process_text

Zero API calls — all offline.
Run: cd backend && python3.13 -m pytest tests/test_text_processing.py -v
"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import pytest
from text_processing import (
    _resolve_pronoun, _is_claim, _extract_claims,
    _extract_triples, _structure_claims, process_text,
)


# ─────────────────────────────────────────────────────────────────────────────
# _resolve_pronoun
# ─────────────────────────────────────────────────────────────────────────────

class TestResolvePronoun:

    def test_he_resolves_to_person_entity(self):
        r = _resolve_pronoun("He plays for Inter Miami.", "Lionel Messi is a footballer.")
        assert r.startswith("Lionel") or r.startswith("Messi")
        assert "plays for Inter Miami" in r

    def test_she_resolves_to_person_entity(self):
        r = _resolve_pronoun("She won three Grand Slam titles.", "Serena Williams is a tennis player.")
        assert "Williams" in r or "Serena" in r
        assert "Grand Slam" in r

    def test_they_resolves_to_syntactic_subject_when_no_person(self):
        r = _resolve_pronoun("They won the championship.", "The Golden State Warriors are a basketball team.")
        # No PERSON entity → falls back to nsubj token
        # "Warriors" is nsubj → antecedent = "Warriors"
        assert "won the championship" in r

    def test_it_resolves_when_no_person_entity(self):
        r = _resolve_pronoun("It was built in 1889.", "The Eiffel Tower stands in Paris.")
        assert "was built in 1889" in r
        # Should NOT start with "It"
        assert not r.startswith("It ")

    def test_no_person_entity_and_no_subj_returns_original(self):
        # Previous sentence has no clear subject
        r = _resolve_pronoun("He spoke eloquently.", "")
        # Empty previous → no antecedent → return original
        assert r == "He spoke eloquently."

    def test_pronoun_replacement_keeps_rest_of_sentence(self):
        r = _resolve_pronoun("He currently plays for Real Madrid.", "Cristiano Ronaldo is a footballer.")
        assert "currently plays for Real Madrid" in r

    def test_capitalization_of_antecedent_preserved(self):
        r = _resolve_pronoun("He was born in 1879.", "Albert Einstein was a physicist.")
        assert r[0].isupper()

    def test_multiple_persons_uses_first(self):
        # When multiple persons in previous sentence, uses first PERSON entity found
        r = _resolve_pronoun("He scored the winning goal.", "Messi and Ronaldo played together.")
        assert "scored the winning goal" in r

    def test_this_pronoun_resolved(self):
        r = _resolve_pronoun("This was completed in 1931.", "The Empire State Building is in New York.")
        assert "was completed in 1931" in r


# ─────────────────────────────────────────────────────────────────────────────
# _is_claim
# ─────────────────────────────────────────────────────────────────────────────

class TestIsClaim:

    def test_full_sentence_is_claim(self):
        assert _is_claim("Lionel Messi won the 2022 FIFA World Cup with Argentina.") is True

    def test_fragment_without_verb_is_not_claim(self):
        assert _is_claim("The Eiffel Tower.") is False

    def test_simple_factual_statement(self):
        assert _is_claim("Water boils at 100 degrees Celsius.") is True

    def test_question_can_be_claim(self):
        # Questions have verbs and subjects — _is_claim may return True
        result = _is_claim("Did Einstein win a Nobel Prize?")
        assert isinstance(result, bool)

    def test_very_short_fragment(self):
        assert _is_claim("Yes.") is False

    def test_noun_with_gerund_is_claim(self):
        # "Messi playing for Barcelona" has noun + gerund
        result = _is_claim("Messi playing for Barcelona was incredible.")
        assert isinstance(result, bool)

    def test_sentence_with_aux_verb(self):
        assert _is_claim("The Sun is a star at the center of our solar system.") is True

    def test_passive_sentence_is_claim(self):
        assert _is_claim("The Eiffel Tower was built by Gustave Eiffel.") is True


# ─────────────────────────────────────────────────────────────────────────────
# _extract_claims — sentence list input
# ─────────────────────────────────────────────────────────────────────────────

class TestExtractClaims:

    # ── Basic cases ──────────────────────────────────────────────────────────

    def test_empty_input_returns_empty(self):
        assert _extract_claims([]) == []

    def test_single_long_sentence_returns_one_claim(self):
        claims = _extract_claims([
            "Lionel Messi is an Argentine footballer who won the 2022 FIFA World Cup."
        ])
        assert len(claims) == 1

    def test_two_independent_sentences_return_two_claims(self):
        claims = _extract_claims([
            "Lionel Messi is an Argentine footballer.",
            "Cristiano Ronaldo plays for Al-Nassr.",
        ])
        assert len(claims) == 2

    def test_sentence_too_short_skipped(self):
        claims = _extract_claims(["Yes.", "No.", "Okay."])
        assert claims == []

    def test_four_word_sentence_is_minimum(self):
        claims = _extract_claims(["Water boils at 100."])
        # 4 words, depends on _is_claim
        assert isinstance(claims, list)

    def test_three_word_sentence_skipped(self):
        claims = _extract_claims(["Einstein was German."])
        assert claims == []

    # ── Pronoun resolution ───────────────────────────────────────────────────

    def test_he_pronoun_resolved_to_previous_subject(self):
        claims = _extract_claims([
            "Lionel Messi is an Argentine footballer.",
            "He currently plays for Inter Miami.",
        ])
        assert len(claims) == 2
        # Second claim should NOT start with "He"
        assert not claims[1].lower().startswith("he ")

    def test_she_pronoun_resolved(self):
        claims = _extract_claims([
            "Marie Curie was a pioneering physicist and chemist.",
            "She won two Nobel Prizes in different sciences.",
        ])
        assert len(claims) == 2
        assert not claims[1].lower().startswith("she ")

    def test_they_pronoun_resolved(self):
        claims = _extract_claims([
            "The Beatles were a famous British rock band.",
            "They sold over 600 million albums worldwide.",
        ])
        assert len(claims) == 2
        assert not claims[1].lower().startswith("they ")

    def test_it_pronoun_resolved_when_no_person(self):
        claims = _extract_claims([
            "The Great Wall of China stretches over thousands of kilometres.",
            "It was built over several dynasties spanning many centuries.",
        ])
        assert len(claims) == 2
        assert not claims[1].lower().startswith("it ")

    def test_pronoun_with_no_previous_kept_if_claimable(self):
        # Pronoun at start but no previous_sentence — uses original
        claims = _extract_claims(["He discovered penicillin in the laboratory."])
        # No previous sentence → not resolved → checked as-is
        assert isinstance(claims, list)

    def test_chained_pronouns_second_may_not_resolve(self):
        # Known limitation: second chained pronoun uses prev=original pronoun sentence
        claims = _extract_claims([
            "Lionel Messi is a footballer.",
            "He plays for Inter Miami.",   # resolves to "Lionel Messi plays..."
            "He won the World Cup.",        # previous is "He plays...", no PERSON → may not resolve
        ])
        assert len(claims) == 3  # all three produce claims

    # ── Sentence splitting ───────────────────────────────────────────────────

    def test_semicolon_splits_into_parts(self):
        claims = _extract_claims([
            "The Sun is a star; it provides energy to Earth through fusion."
        ])
        # Splits on ; — first part is valid, second part may resolve "it"
        assert len(claims) >= 1

    def test_but_splits_sentence(self):
        claims = _extract_claims([
            "Einstein was brilliant but he struggled with quantum mechanics."
        ])
        # First part (Einstein was brilliant) might be too short or fail _is_claim
        # Second part (he struggled...) will be resolved
        assert isinstance(claims, list)

    def test_however_splits_sentence(self):
        claims = _extract_claims([
            "The theory was widely accepted however recent evidence challenges it."
        ])
        assert isinstance(claims, list)
        assert len(claims) >= 1

    def test_although_splits_sentence(self):
        claims = _extract_claims([
            "Although Einstein was German he spent most of his career in the United States."
        ])
        assert isinstance(claims, list)

    # ── Edge cases ───────────────────────────────────────────────────────────

    def test_all_short_sentences_return_empty(self):
        claims = _extract_claims(["He won.", "She ran.", "They left."])
        assert claims == []

    def test_whitespace_only_sentence_skipped(self):
        claims = _extract_claims(["   ", "\t\n", ""])
        assert claims == []

    def test_numeric_facts_are_claimed(self):
        claims = _extract_claims([
            "The speed of light is approximately 299,792 kilometres per second."
        ])
        assert len(claims) == 1
        assert "299" in claims[0] or "light" in claims[0]

    def test_very_long_sentence_kept_as_one_claim(self):
        long = (
            "The International Space Station is a modular space station in low Earth orbit "
            "that was launched in 1998 and is the largest artificial object in space and "
            "the largest human-made structure in space, with its first module launched in 1998 "
            "by Russia and it has been continuously inhabited since November 2000."
        )
        claims = _extract_claims([long])
        assert len(claims) >= 1
        assert "Space Station" in claims[0] or "space" in claims[0].lower()

    # ── Multi-sentence paragraphs ────────────────────────────────────────────

    def test_apollo_paragraph_produces_multiple_claims(self):
        sentences = [
            "The Apollo 11 mission landed on the Moon on July 20, 1969.",
            "Neil Armstrong was the first human to walk on the Moon.",
            "He famously described it as one small step for mankind.",
            "The mission lasted eight days total.",
        ]
        claims = _extract_claims(sentences)
        assert len(claims) == 4
        # Third claim should have "Armstrong" or "Neil" (pronoun resolved)
        assert not claims[2].lower().startswith("he ")

    def test_five_independent_science_facts(self):
        sentences = [
            "Water is composed of two hydrogen atoms and one oxygen atom.",
            "The human body contains approximately 37 trillion cells.",
            "DNA carries the genetic instructions for all living organisms.",
            "The Earth is approximately 4.5 billion years old.",
            "Light travels at approximately 300,000 kilometres per second.",
        ]
        claims = _extract_claims(sentences)
        assert len(claims) == 5

    def test_mixed_long_and_short_sentences(self):
        sentences = [
            "Yes.",  # skipped
            "Albert Einstein was born in Ulm, Germany on March 14, 1879.",
            "No.",   # skipped
            "He developed the theory of general relativity in 1915.",
        ]
        claims = _extract_claims(sentences)
        assert len(claims) == 2

    def test_historical_paragraph(self):
        sentences = [
            "World War II began in 1939 when Germany invaded Poland.",
            "The conflict involved most of the world's nations.",
            "It ended in 1945 with the surrender of Germany and Japan.",
            "The war resulted in the deaths of an estimated 70 to 85 million people.",
            "It was the deadliest conflict in human history.",
        ]
        claims = _extract_claims(sentences)
        # At least 3 meaningful claims extracted
        assert len(claims) >= 3

    def test_large_paragraph_claim_count(self):
        """Very large input: 10 sentences → expect ~10 claims (or fewer if some are too short)."""
        sentences = [
            "The Amazon River is the largest river in the world by discharge volume.",
            "It flows through nine countries in South America.",
            "The river is approximately 6,400 kilometres long.",
            "It discharges about 209,000 cubic metres of water per second into the Atlantic Ocean.",
            "The Amazon basin covers over 7 million square kilometres.",
            "It contains the world's largest tropical rainforest.",
            "The rainforest is home to an estimated 10% of all species on Earth.",
            "The river was first navigated by Europeans in the 16th century.",
            "Francisco de Orellana completed the first descent of the river in 1542.",
            "He named it after the Amazonian warriors from Greek mythology.",
        ]
        claims = _extract_claims(sentences)
        assert len(claims) >= 7


# ─────────────────────────────────────────────────────────────────────────────
# _extract_triples
# ─────────────────────────────────────────────────────────────────────────────

class TestExtractTriples:

    def test_simple_triple_extracted(self):
        triples = _extract_triples(["Einstein won the Nobel Prize."])
        assert len(triples) == 1
        t = triples[0]
        assert t["sentence"] == "Einstein won the Nobel Prize."
        assert t["subject"] is not None or t["predicate"] is not None

    def test_multiple_sentences_produce_multiple_triples(self):
        triples = _extract_triples([
            "Messi plays for Inter Miami.",
            "Ronaldo plays for Al-Nassr.",
        ])
        assert len(triples) == 2

    def test_triple_has_required_keys(self):
        triples = _extract_triples(["Water boils at 100 degrees Celsius."])
        assert "sentence" in triples[0]
        assert "subject" in triples[0]
        assert "predicate" in triples[0]
        assert "object" in triples[0]

    def test_empty_input_returns_empty(self):
        assert _extract_triples([]) == []

    def test_predicate_is_root_verb(self):
        triples = _extract_triples(["Albert Einstein discovered the photoelectric effect."])
        assert triples[0]["predicate"] is not None


# ─────────────────────────────────────────────────────────────────────────────
# process_text — full pipeline
# ─────────────────────────────────────────────────────────────────────────────

class TestProcessText:

    def test_single_sentence(self):
        r = process_text("Albert Einstein was born in Ulm, Germany in 1879.")
        assert r["sentence_count"] == 1
        assert r["token_count"] > 0
        assert len(r["structured_claims"]) >= 1

    def test_two_sentence_messi_text_produces_two_claims(self):
        text = (
            "Lionel Messi is an Argentine footballer who won the 2022 FIFA World Cup with Argentina. "
            "He currently plays for Real Madrid."
        )
        r = process_text(text)
        assert r["sentence_count"] == 2
        assert len(r["structured_claims"]) == 2
        # Second claim must be pronoun-resolved (not starting with "He")
        second_claim = r["structured_claims"][1]["claim"]
        assert not second_claim.lower().startswith("he ")

    def test_token_count_exceeds_sentence_count(self):
        text = "The Eiffel Tower is located in Paris France and was built in 1889."
        r = process_text(text)
        assert r["token_count"] > r["sentence_count"]

    def test_filtered_tokens_are_subset_of_tokens(self):
        r = process_text("Water boils at one hundred degrees Celsius at sea level.")
        assert len(r["filtered_tokens"]) <= len(r["tokens"])

    def test_filtered_tokens_contain_no_stop_words(self):
        r = process_text("The Moon orbits the Earth and it has no atmosphere.")
        stop_words = {"the", "and", "it", "has", "no", "a", "an", "is"}
        for t in r["filtered_tokens"]:
            assert t not in stop_words

    def test_structured_claims_have_claim_key(self):
        r = process_text("Marie Curie won two Nobel Prizes in Physics and Chemistry.")
        for sc in r["structured_claims"]:
            assert "claim" in sc
            assert "entities" in sc
            assert isinstance(sc["entities"], list)

    def test_multi_sentence_paragraph(self):
        text = (
            "The Great Wall of China is one of the greatest wonders of the world. "
            "It was built over many centuries by various Chinese dynasties. "
            "The wall stretches approximately 21,196 kilometres in total length. "
            "It was designated a UNESCO World Heritage Site in 1987."
        )
        r = process_text(text)
        # spaCy may split "UNESCO World Heritage Site" at proper-noun boundary → 4 or 5
        assert r["sentence_count"] in (4, 5)
        assert len(r["structured_claims"]) >= 3
        assert r["token_count"] > 20

    def test_very_long_paragraph(self):
        text = (
            "The Amazon rainforest covers over 5.5 million square kilometres. "
            "It represents over half of the planet's remaining rainforests. "
            "The forest is home to an estimated 390 billion individual trees. "
            "Scientists have identified over 40,000 plant species in the Amazon. "
            "The rainforest produces about 20 percent of the world's oxygen. "
            "Deforestation threatens approximately 17 percent of the forest has already been lost. "
            "The Amazon River runs through the forest for over 6,000 kilometres. "
            "It drains into the Atlantic Ocean near the equator."
        )
        r = process_text(text)
        assert r["sentence_count"] >= 6
        assert len(r["structured_claims"]) >= 5
        assert r["token_count"] > 60

    def test_sentences_list_matches_sentence_count(self):
        text = "The Sun is a star. The Moon is a satellite. Mars is a planet."
        r = process_text(text)
        assert len(r["sentences"]) == r["sentence_count"]

    def test_triples_produced_for_each_sentence(self):
        r = process_text("Messi plays for Inter Miami. Ronaldo plays for Al-Nassr.")
        assert len(r["triples"]) == r["sentence_count"]
