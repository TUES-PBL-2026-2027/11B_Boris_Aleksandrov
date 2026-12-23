package bg.callnine.web;

import bg.callnine.logic.ClinicService;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The waiter for the clinic's own settings.
 *
 * A controller is a waiter: it takes the order, gives it to the kitchen (a service) and
 * brings the plate back.
 */
@RestController
@RequestMapping("/api/staff")
class ClinicController {
    private final ClinicService clinic;

    ClinicController(ClinicService clinic) {
        this.clinic = clinic;
    }

    record ConfirmationMode(boolean approval) {}

    /** onboarded: true finishes the setup wizard, false starts it again, null only renames. */
    record ClinicForm(String name, Boolean onboarded) {}

    @PostMapping("/mode")
    void setMode(@RequestBody ConfirmationMode mode) {
        clinic.setRequiresConfirmation(mode.approval());
    }

    @PostMapping("/clinic")
    void save(@RequestBody ClinicForm form) {
        if (form.onboarded() == null) clinic.rename(form.name());
        else if (form.onboarded()) clinic.finishSetup(form.name());
        else clinic.restartSetup();
    }
}
