package bg.callnine.logic;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Changes the treatments a clinic offers. */
@Service
public class TreatmentService {
    private static final int MAX_NAME_LENGTH = 100;

    private final TreatmentRepository treatments;
    private final ClinicRepository clinic;

    public TreatmentService(TreatmentRepository treatments, ClinicRepository clinic) {
        this.treatments = treatments;
        this.clinic = clinic;
    }

    /** A null id adds a new treatment. */
    @Transactional
    public void save(Integer id, String name, int minutes) {
        String clean = Input.text(name, MAX_NAME_LENGTH);
        if (minutes <= 0) throw new InvalidInputException("A treatment takes at least a minute");
        clinic.lock();
        if (id == null) treatments.add(clean, minutes);
        else if (!treatments.update(id, clean, minutes)) throw new NotFoundException();
    }

    @Transactional
    public void delete(int id) {
        clinic.lock();
        if (!treatments.delete(id)) throw new NotFoundException();
    }
}
