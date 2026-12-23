package bg.callnine.logic;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;

/** Changes doctors with their weekly schedule. */
@Service
public class DoctorService {
    private static final int MAX_NAME_LENGTH = 100;

    private final DoctorRepository doctors;
    private final ClinicRepository clinic;

    public DoctorService(DoctorRepository doctors, ClinicRepository clinic) {
        this.doctors = doctors;
        this.clinic = clinic;
    }

    /** A null id adds a new doctor. */
    public void save(Integer id, String name) {
        String clean = Input.text(name, MAX_NAME_LENGTH);
        if (id == null) doctors.add(clean);
        else require(doctors.rename(id, clean));
    }

    // The changes below affect free times, so bookings wait until they are finished.

    @Transactional
    public void delete(int id) {
        clinic.lock();
        require(doctors.delete(id));
    }

    @Transactional
    public void setTreatment(int doctorId, int treatmentId, boolean allowed) {
        clinic.lock();
        if (allowed) doctors.allowTreatment(doctorId, treatmentId);
        else doctors.removeTreatment(doctorId, treatmentId);
    }

    @Transactional
    public void saveHours(WeeklyHours hours) {
        clinic.lock();
        doctors.saveHours(hours);
    }

    @Transactional
    public void deleteHours(int doctorId, int weekday) {
        clinic.lock();
        require(doctors.deleteHours(doctorId, weekday));
    }

    @Transactional
    public void addBreak(WeeklyHours pause) {
        clinic.lock();
        doctors.addBreak(pause);
    }

    @Transactional
    public void deleteBreak(int doctorId, int weekday, LocalTime start) {
        clinic.lock();
        require(doctors.deleteBreak(doctorId, weekday, start));
    }

    private static void require(boolean found) {
        if (!found) throw new NotFoundException();
    }
}
