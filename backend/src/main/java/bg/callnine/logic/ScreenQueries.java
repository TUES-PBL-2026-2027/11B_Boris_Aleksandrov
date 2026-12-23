package bg.callnine.logic;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Ready-made lists for the screens. They only read and apply no rules, so each row goes to JSON as
 * it is instead of through a class of its own.
 */
public interface ScreenQueries {
    /** Clinic, doctors, treatments and who does what. Safe to show to anyone. */
    Map<String, Object> publicCatalog();

    /** The public catalog plus hours, breaks and questions. */
    Map<String, Object> fullCatalog();

    List<Map<String, Object>> visits(LocalDate firstDay, int days);

    /** Calls, tasks, patients and totals for the dashboard. */
    Map<String, Object> activity();

    /** One patient with their visits and calls. */
    Map<String, Object> patientProfile(int patientId);
}
