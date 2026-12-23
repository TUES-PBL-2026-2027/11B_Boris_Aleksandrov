package bg.callnine.logic;

/** The quickest treatment a doctor offers. */
public record ShortestTreatment(int doctorId, String doctor, int treatmentId, int minutes) {}
