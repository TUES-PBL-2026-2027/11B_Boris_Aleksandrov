package bg.callnine.web;

import bg.callnine.logic.PatientService;
import bg.callnine.logic.ScreenQueries;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * The waiter for the patient list.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
@RequestMapping("/api/staff")
class PatientController {
    private final PatientService patients;
    private final ScreenQueries queries;

    PatientController(PatientService patients, ScreenQueries queries) {
        this.patients = patients;
        this.queries = queries;
    }

    record PatientForm(Integer id, String name, String phone) {}

    @GetMapping("/patients/{id}")
    Map<String, Object> profile(@PathVariable int id) {
        return queries.patientProfile(id);
    }

    @PostMapping("/records/patients")
    void save(@RequestBody PatientForm form) {
        patients.save(form.id(), form.name(), form.phone());
    }

    @DeleteMapping("/records/patients/{id}")
    void delete(@PathVariable int id) {
        patients.delete(id);
    }
}
