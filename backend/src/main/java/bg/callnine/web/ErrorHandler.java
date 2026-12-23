package bg.callnine.web;

import bg.callnine.logic.InvalidInputException;
import bg.callnine.logic.NotFoundException;
import bg.callnine.logic.SlotTakenException;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.Map;

/**
 * The translator of bad news. The rules shout in Java (an exception), and this class turns the shout
 * into a number the browser knows: 400 your mistake, 404 not found, 409 someone was faster.
 */
@RestControllerAdvice
class ErrorHandler {
    @ExceptionHandler(InvalidInputException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    Map<String, Object> invalid(InvalidInputException e) {
        return Map.of("error", e.getMessage());
    }

    @ExceptionHandler(NotFoundException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    Map<String, Object> missing() {
        return Map.of("error", "Record not found");
    }

    @ExceptionHandler(SlotTakenException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, Object> taken(SlotTakenException e) {
        return Map.of("error", "This time is no longer free", "alternatives", e.alternatives());
    }

    /** The database refused, for example to delete a doctor who still has visits. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    Map<String, Object> conflict() {
        return Map.of("error", "This conflicts with an existing record");
    }
}
