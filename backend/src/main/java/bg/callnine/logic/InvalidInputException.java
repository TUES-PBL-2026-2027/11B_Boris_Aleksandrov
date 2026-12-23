package bg.callnine.logic;

/** "What you sent breaks a rule." The web layer answers 400. */
public class InvalidInputException extends RuntimeException {
    public InvalidInputException(String message) {
        super(message);
    }
}
