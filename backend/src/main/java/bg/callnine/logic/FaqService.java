package bg.callnine.logic;

import org.springframework.stereotype.Service;

/** Changes the questions the phone assistant can answer. */
@Service
public class FaqService {
    private static final int MAX_QUESTION_LENGTH = 200;
    private static final int MAX_ANSWER_LENGTH = 1000;

    private final FaqRepository faq;

    public FaqService(FaqRepository faq) {
        this.faq = faq;
    }

    /** A null id adds a new question. */
    public void save(Integer id, String question, String answer) {
        String cleanQuestion = Input.text(question, MAX_QUESTION_LENGTH);
        String cleanAnswer = Input.text(answer, MAX_ANSWER_LENGTH);
        if (id == null) faq.add(cleanQuestion, cleanAnswer);
        else if (!faq.update(id, cleanQuestion, cleanAnswer)) throw new NotFoundException();
    }

    public void delete(int id) {
        if (!faq.delete(id)) throw new NotFoundException();
    }
}
