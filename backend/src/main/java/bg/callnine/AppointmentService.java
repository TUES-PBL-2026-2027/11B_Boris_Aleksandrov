package bg.callnine;

import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
class AppointmentService {
    private final AppointmentRepository appointments;
    private final AvailabilityService availability;

    AppointmentService(AppointmentRepository appointments, AvailabilityService availability) {
        this.appointments = appointments;
        this.availability = availability;
    }

    record Request(Integer bookingId, Integer serviceId, Integer practitionerId, Instant start, String name, String phone) {}

    static void validatePatient(String name, String phone) {
        if (name == null || name.isBlank() || name.length() > 120 || phone == null || !phone.matches("\\+?[0-9]{7,15}"))
            throw new ResponseStatusException(BAD_REQUEST);
    }

    Map<String, Object> change(String action, Request request, boolean voice) {
        if (action.equals("book")) {
            if (request.bookingId != null || request.serviceId == null || request.practitionerId == null)
                throw new ResponseStatusException(BAD_REQUEST);

            validatePatient(request.name, request.phone);
            var slot = requireFreeSlot(request.start, request.serviceId, request.practitionerId, null);
            int patient = appointments.patient(request.name, request.phone);
            return appointments.save(patient, request.serviceId, slot, null, voice);
        }

        if (request.bookingId == null) throw new ResponseStatusException(BAD_REQUEST);
        if (voice) validatePatient(request.name, request.phone);
        var original = appointments.active(request.bookingId, request.name, request.phone, voice);

        if (action.equals("cancel")) {
            appointments.retire(request.bookingId, "cancelled");
            return Map.of("booking_id", request.bookingId, "status", "cancelled");
        }

        if (!action.equals("reschedule")) throw new ResponseStatusException(NOT_FOUND);
        int doctor = request.practitionerId == null ? original.practitioner() : request.practitionerId;
        int service = request.serviceId == null ? original.service() : request.serviceId;
        var slot = requireFreeSlot(request.start, service, doctor, request.bookingId);

        // Both writes share one transaction, so a failed move keeps the original visit.
        appointments.retire(request.bookingId, "rescheduled");
        return appointments.save(original.patient(), service, slot, request.bookingId, voice);
    }

    private AvailabilityService.Slot requireFreeSlot(Instant start, int service, int doctor, Integer previous) {
        if (start == null) throw new ResponseStatusException(BAD_REQUEST);
        var date = start.atZone(AvailabilityService.SOFIA).toLocalDate();
        var search = new AvailabilityService.Search(service, doctor, date, date, null, null);
        var slots = availability.findAvailableSlots(search, previous, start);
        if (slots.isEmpty()) throw new ResponseStatusException(CONFLICT);
        return slots.getFirst();
    }
}
