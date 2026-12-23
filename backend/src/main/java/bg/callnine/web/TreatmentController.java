package bg.callnine.web;

import bg.callnine.logic.TreatmentService;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Addresses for the treatments a clinic offers. */
@RestController
@RequestMapping("/api/staff/records/services")
class TreatmentController {
    private final TreatmentService treatments;

    TreatmentController(TreatmentService treatments) {
        this.treatments = treatments;
    }

    record TreatmentForm(Integer id, String name, int minutes) {}

    @PostMapping
    void save(@RequestBody TreatmentForm form) {
        treatments.save(form.id(), form.name(), form.minutes());
    }

    @DeleteMapping("/{id}")
    void delete(@PathVariable int id) {
        treatments.delete(id);
    }
}
