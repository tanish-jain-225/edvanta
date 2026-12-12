"""Quiz AI helper utilities using the centralized AI system."""

from .ai_utils import generate_quiz_content


def create_quiz(
    topic: str, difficulty: str = "medium", num_questions: int = 10
) -> dict:
    """Create a structured quiz dictionary using the centralized AI system."""
    result = generate_quiz_content(topic, difficulty, num_questions)

    if not result.get("success"):
        raise RuntimeError(result.get("error") or "AI generation failed")

    quiz_data = {
        "topic": topic,
        "difficulty": difficulty,
        "questions": [],
    }

    for i, question in enumerate(result.get("questions", []), 1):
        options = question.get("options", [])
        correct_ans = question.get("correct_answer", 0)
        try:
            correct_idx = int(correct_ans)
        except (ValueError, TypeError):
            correct_idx = 0

        if options and 0 <= correct_idx < len(options):
            correct_val = options[correct_idx]
        elif options:
            correct_val = options[0]
        else:
            correct_val = ""

        quiz_data["questions"].append(
            {
                "id": i,
                "question": question.get("question", ""),
                "options": options,
                "correctAnswer": correct_val,
            }
        )

    return quiz_data
