package bg.callnine;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

class Input {
    static String text(String value, int limit) {
        if (value == null || value.isBlank() || value.strip().length() > limit)
            throw new IllegalArgumentException();
        return value.strip();
    }

    static String phone(String value) {
        String phone = text(value, 40).replaceAll("[ ()-]", "");
        if (phone.startsWith("00")) phone = "+" + phone.substring(2);
        if (phone.startsWith("0")) phone = "+359" + phone.substring(1);
        if (!phone.matches("\\+[1-9][0-9]{7,14}")) throw new IllegalArgumentException();
        return phone;
    }

    static String email(String value) {
        String email = text(value, 254);
        if (!email.matches("[^@\\s]+@[^@\\s]+[.][^@\\s]+")) throw new IllegalArgumentException();
        return email;
    }

    static void found(int count) {
        if (count == 0) throw new Missing();
    }

    static class Missing extends RuntimeException {}
}

@RestControllerAdvice
class Errors {
    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<?> invalid() {
        return ResponseEntity.badRequest().body(Map.of("error", "Check the details you entered."));
    }

    @ExceptionHandler(Input.Missing.class)
    ResponseEntity<?> missing() {
        return ResponseEntity.status(404).body(Map.of("error", "Record not found."));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> conflict() {
        return ResponseEntity.status(409).body(Map.of("error", "This conflicts with an existing record."));
    }

    @ExceptionHandler(SchedulingService.Taken.class)
    ResponseEntity<?> taken(SchedulingService.Taken e) {
        return ResponseEntity.status(409)
                .body(Map.of("error", "This time is no longer free.", "alternatives", e.alternatives));
    }
}
