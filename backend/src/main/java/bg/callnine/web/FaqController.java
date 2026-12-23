package bg.callnine.web;

import bg.callnine.logic.FaqService;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Addresses for the questions the phone assistant can answer. */
@RestController
@RequestMapping("/api/staff/records/faq")
class FaqController {
    private final FaqService faq;

    FaqController(FaqService faq) {
        this.faq = faq;
    }

    record FaqForm(Integer id, String question, String answer) {}

    @PostMapping
    void save(@RequestBody FaqForm form) {
        faq.save(form.id(), form.question(), form.answer());
    }

    @DeleteMapping("/{id}")
    void delete(@PathVariable int id) {
        faq.delete(id);
    }
}
