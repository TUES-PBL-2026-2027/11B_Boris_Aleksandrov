package bg.callnine.logic;

import org.springframework.stereotype.Service;

/** Changes the patient list. */
@Service
public class PatientService {
    private static final int MAX_NAME_LENGTH = 100;

    private final PatientRepository patients;

    public PatientService(PatientRepository patients) {
        this.patients = patients;
    }

    /** A null id adds a new patient. */
    public void save(Integer id, String name, String phone) {
        String cleanName = Input.text(name, MAX_NAME_LENGTH);
        String cleanPhone = Input.phone(phone);
        if (id == null) patients.add(cleanName, cleanPhone);
        else if (!patients.update(id, cleanName, cleanPhone)) throw new NotFoundException();
    }

    public void delete(int id) {
        if (!patients.delete(id)) throw new NotFoundException();
    }
}
