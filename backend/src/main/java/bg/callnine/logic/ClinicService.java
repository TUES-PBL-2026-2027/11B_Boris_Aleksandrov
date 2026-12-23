package bg.callnine.logic;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Changes the clinic's own settings. */
@Service
public class ClinicService {
    private static final int MAX_NAME_LENGTH = 100;

    private final ClinicRepository clinic;

    public ClinicService(ClinicRepository clinic) {
        this.clinic = clinic;
    }

    /** When required, an employee confirms each new visit. */
    public void setRequiresConfirmation(boolean required) {
        clinic.setRequiresConfirmation(required);
    }

    public void rename(String name) {
        clinic.rename(Input.text(name, MAX_NAME_LENGTH));
    }

    /** The last step of the setup wizard. */
    @Transactional
    public void finishSetup(String name) {
        clinic.lock();
        rename(name);
        clinic.setOnboarded(true);
        clinic.fillMissingSchedules();
    }

    /** Shows the setup wizard again. Nothing already entered is lost. */
    public void restartSetup() {
        clinic.setOnboarded(false);
    }
}
