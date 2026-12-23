package bg.callnine.logic;

import java.time.LocalTime;

/** Stores doctors with their weekly schedule. */
public interface DoctorRepository {
    void add(String name);

    boolean rename(int id, String name);

    boolean delete(int id);

    void allowTreatment(int doctorId, int treatmentId);

    void removeTreatment(int doctorId, int treatmentId);

    void saveHours(WeeklyHours hours);

    boolean deleteHours(int doctorId, int weekday);

    void addBreak(WeeklyHours pause);

    boolean deleteBreak(int doctorId, int weekday, LocalTime start);
}
