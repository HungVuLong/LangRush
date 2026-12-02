import unittest

from src.schema import (
    GeneratedQuestion, GenerationRequest, ReviewStatus, Difficulty, Category, QuestionType,
    detect_duplicates, normalize_key, question_key,
)


def base_q(**kw):
    d = dict(
        japanese="バグ", romaji="bagu", english="Bug", category="it", difficulty="easy",
        question_type="translation", options=["Feature", "Bug", "Test", "Build"], correct_index=1,
    )
    d.update(kw)
    return d


class TestGenerationInput(unittest.TestCase):
    def test_defaults(self):
        r = GenerationRequest()
        self.assertEqual(r.category, Category.VOCABULARY)
        self.assertEqual(r.difficulty, Difficulty.EASY)
        self.assertEqual(r.count, 10)
        self.assertEqual(r.language, "ja")

    def test_count_bounds(self):
        with self.assertRaises(Exception):
            GenerationRequest(count=0)
        with self.assertRaises(Exception):
            GenerationRequest(count=999)


class TestOutputValidation(unittest.TestCase):
    def test_valid(self):
        q = GeneratedQuestion(**base_q())
        self.assertEqual(q.review_status, ReviewStatus.PENDING_REVIEW)
        self.assertEqual(len(q.options), 4)
        self.assertEqual(q.metadata, {})  # P00 metadata field now exists
        opts = q.answer_options()
        self.assertTrue(opts[1].is_correct)
        self.assertEqual(sum(1 for o in opts if o.is_correct), 1)

    def test_rejects_bad_structure(self):
        for bad in [
            base_q(options=["a", "b", "c"]),                       # !=4
            base_q(options=["a", "a", "b", "c"]),                  # not distinct
            base_q(options=["a", "", "b", "c"]),                   # empty
            base_q(correct_index=4),                               # out of range
            base_q(correct_index=-1),
            base_q(difficulty="nope"),
            base_q(question_type="nope"),
            base_q(category="nope"),
            base_q(japanese=""),
            base_q(english=""),
        ]:
            with self.assertRaises(Exception, msg=str(bad)):
                GeneratedQuestion(**bad)

    def test_generated_translation_not_trusted_defaults_pending(self):
        q = GeneratedQuestion(**base_q())
        self.assertNotEqual(q.review_status, ReviewStatus.APPROVED)  # never auto-approved


class TestDuplicateDetection(unittest.TestCase):
    def test_duplicate(self):
        a = GeneratedQuestion(**base_q())
        b = GeneratedQuestion(**base_q(english="Bug2"))  # same japanese+category+type -> dup key
        c = GeneratedQuestion(**base_q(japanese="サーバー", options=["Client", "Router", "Server", "Database"], correct_index=2))
        unique, dups = detect_duplicates([a, b, c])
        self.assertEqual(len(unique), 2)
        self.assertEqual(len(dups), 1)
        self.assertEqual(question_key(a), question_key(b))
        self.assertEqual(normalize_key(" バグ "), "バグ")


if __name__ == "__main__":
    unittest.main()
