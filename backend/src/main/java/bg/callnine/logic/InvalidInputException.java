package bg.callnine.logic;

/** The user sent something that breaks a rule. The web layer answers 400. */
public class InvalidInputException extends RuntimeException {
    public InvalidInputException(String message) {
        super(message);
    }
}
