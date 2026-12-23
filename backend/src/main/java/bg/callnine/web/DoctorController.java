package bg.callnine.web;

import bg.callnine.logic.DoctorService;
import bg.callnine.logic.WeeklyHours;

import com.fasterxml.jackson.annotation.JsonProperty;

import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalTime;

/**
 * The waiter for doctors and their weekly schedule.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
@RequestMapping("/api/staff")
class DoctorController {
    private final DoctorService doctors;

    DoctorController(DoctorService doctors) {
        this.doctors = doctors;
    }

    record DoctorForm(Integer id, String name) {}

    record TreatmentLink(
            @JsonProperty("practitioner") int doctorId, @JsonProperty("service") int treatmentId, boolean enabled) {}

    @PostMapping("/records/doctors")
    void save(@RequestBody DoctorForm form) {
        doctors.save(form.id(), form.name());
    }

    @DeleteMapping("/records/doctors/{id}")
    void delete(@PathVariable int id) {
        doctors.delete(id);
    }

    @PostMapping("/link")
    void setTreatment(@RequestBody TreatmentLink link) {
        doctors.setTreatment(link.doctorId(), link.treatmentId(), link.enabled());
    }

    @PostMapping("/hours")
    void saveHours(@RequestBody WeeklyHours hours) {
        doctors.saveHours(hours);
    }

    @DeleteMapping("/hours/{doctorId}/{weekday}")
    void deleteHours(@PathVariable int doctorId, @PathVariable int weekday) {
        doctors.deleteHours(doctorId, weekday);
    }

    @PostMapping("/breaks")
    void addBreak(@RequestBody WeeklyHours pause) {
        doctors.addBreak(pause);
    }

    @DeleteMapping("/breaks/{doctorId}/{weekday}/{start}")
    void deleteBreak(@PathVariable int doctorId, @PathVariable int weekday, @PathVariable LocalTime start) {
        doctors.deleteBreak(doctorId, weekday, start);
    }
}
